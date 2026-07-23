import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import initSqlJs from 'sql.js';
import { findProduct, allowedProductKeys } from './catalog.js';

const rootDir = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 4173);
const databaseFile = path.resolve(rootDir, process.env.DATABASE_FILE || './data/shiguangji.db');
const authSecret = process.env.AUTH_SECRET || 'development-only-change-me';
const isProduction = process.env.NODE_ENV === 'production';

fs.mkdirSync(path.dirname(databaseFile), { recursive: true });
const SQL = await initSqlJs({ locateFile: (file) => path.join(rootDir, 'node_modules/sql.js/dist', file) });
const sqlite = fs.existsSync(databaseFile) ? new SQL.Database(new Uint8Array(fs.readFileSync(databaseFile))) : new SQL.Database();
const persistDatabase = () => fs.writeFileSync(databaseFile, Buffer.from(sqlite.export()));
const db = {
  exec(sql) { sqlite.run(sql); persistDatabase(); },
  prepare(sql) {
    const bind = (statement, params) => statement.bind(params.length === 1 && typeof params[0] === 'object' ? params[0] : params);
    return {
      get(...params) {
        const statement = sqlite.prepare(sql);
        bind(statement, params);
        const row = statement.step() ? statement.getAsObject() : undefined;
        statement.free();
        return row;
      },
      all(...params) {
        const statement = sqlite.prepare(sql);
        bind(statement, params);
        const rows = [];
        while (statement.step()) rows.push(statement.getAsObject());
        statement.free();
        return rows;
      },
      run(...params) {
        const statement = sqlite.prepare(sql);
        bind(statement, params);
        statement.step();
        statement.free();
        const lastInsertRowid = sqlite.exec('SELECT last_insert_rowid() AS id')[0]?.values[0]?.[0];
        const changes = sqlite.getRowsModified();
        persistDatabase();
        return { lastInsertRowid, changes };
      }
    };
  },
  close() { persistDatabase(); sqlite.close(); }
};
db.exec(fs.readFileSync(path.join(rootDir, 'schema.sql'), 'utf8'));

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet({ contentSecurityPolicy: false }));
const authAttempts = new Map();

function envText(name) {
  return String(process.env[name] || '').replace(/\\n/g, '\n');
}

function base64Url(value) {
  return Buffer.from(value).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function signToken(payload) {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64Url(JSON.stringify(payload));
  const signature = base64Url(crypto.createHmac('sha256', authSecret).update(`${header}.${body}`).digest());
  return `${header}.${body}.${signature}`;
}

function verifyToken(token) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) return null;
  const expected = base64Url(crypto.createHmac('sha256', authSecret).update(`${parts[0]}.${parts[1]}`).digest());
  if (expected.length !== parts[2].length || !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts[2]))) return null;
  const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  return payload.exp > Math.floor(Date.now() / 1000) ? payload : null;
}

function hashSecret(value) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(value, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifySecret(value, stored) {
  const [salt, expected] = String(stored || '').split(':');
  if (!salt || !expected) return false;
  const actual = crypto.scryptSync(value, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(actual, 'hex'), Buffer.from(expected, 'hex'));
}

function hashResetToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function validEmail(email) {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function authRateLimit(req, res, next) {
  const email = normalizeEmail(req.body.email);
  const key = `${req.path}:${req.ip || 'unknown'}:${email}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  if (authAttempts.size > 10000) {
    for (const [entryKey, entry] of authAttempts) {
      if (now - entry.startedAt >= windowMs) authAttempts.delete(entryKey);
    }
  }
  const current = authAttempts.get(key);
  if (!current || now - current.startedAt >= windowMs) {
    authAttempts.set(key, { startedAt: now, attempts: 1 });
  } else if (current.attempts >= 8) {
    const retryAfter = Math.max(1, Math.ceil((windowMs - (now - current.startedAt)) / 1000));
    res.setHeader('Retry-After', retryAfter);
    return res.status(429).json({ error: '尝试次数过多，请稍后再试' });
  } else {
    current.attempts += 1;
  }
  res.on('finish', () => { if (res.statusCode < 400) authAttempts.delete(key); });
  next();
}

function publicUser(user) {
  return { id: user.id, email: user.email };
}

function setSession(res, userId) {
  const token = signToken({ sub: userId, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 });
  const secure = process.env.COOKIE_SECURE === 'true' || isProduction;
  res.setHeader('Set-Cookie', `sg_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=604800${secure ? '; Secure' : ''}`);
}

function clearSession(res) {
  res.setHeader('Set-Cookie', 'sg_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}

function parseCookies(header) {
  return String(header || '').split(';').reduce((cookies, item) => {
    const [key, ...value] = item.trim().split('=');
    if (key) cookies[key] = decodeURIComponent(value.join('='));
    return cookies;
  }, {});
}

function getUserFromRequest(req) {
  const authorization = String(req.headers.authorization || '');
  const bearer = authorization.startsWith('Bearer ') ? authorization.slice(7) : null;
  const cookies = parseCookies(req.headers.cookie);
  const payload = verifyToken(bearer || cookies.sg_session);
  if (!payload) return null;
  return db.prepare('SELECT * FROM users WHERE id = ?').get(payload.sub) || null;
}

function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) return res.status(401).json({ error: '请先登录' });
  req.user = user;
  next();
}

function setAdminSession(res, email) {
  const token = signToken({ sub: `admin:${email}`, role: 'admin', email, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 8 });
  const secure = process.env.COOKIE_SECURE === 'true' || isProduction;
  res.setHeader('Set-Cookie', `sg_admin_session=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=28800${secure ? '; Secure' : ''}`);
}

function clearAdminSession(res) {
  res.setHeader('Set-Cookie', 'sg_admin_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0');
}

function getAdminFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const payload = verifyToken(cookies.sg_admin_session);
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  if (!payload || payload.role !== 'admin' || !adminEmail || payload.email !== adminEmail) return null;
  return payload;
}

function requireAdmin(req, res, next) {
  const admin = getAdminFromRequest(req);
  if (!admin) return res.status(401).json({ error: '请先登录管理员账号' });
  req.admin = admin;
  next();
}

function publicBaseUrl(req) {
  return String(process.env.PUBLIC_BASE_URL || `${req.protocol}://${req.get('host')}`).replace(/\/+$/, '');
}

function orderNo() {
  return `SGJ${Date.now().toString(36).toUpperCase()}${crypto.randomBytes(3).toString('hex').toUpperCase()}`.slice(0, 28);
}

function amountYuan(amountCents) {
  return (amountCents / 100).toFixed(2);
}

function paymentConfig() {
  return process.env.PAYMENT_MODE || (isProduction ? 'live' : 'demo');
}

function createAlipayPageUrl(order) {
  const privateKey = envText('ALIPAY_PRIVATE_KEY');
  if (!process.env.ALIPAY_APP_ID || !privateKey || !process.env.PUBLIC_BASE_URL) throw new Error('支付宝参数未配置');
  const params = {
    app_id: process.env.ALIPAY_APP_ID,
    method: 'alipay.trade.page.pay',
    format: 'JSON',
    charset: 'utf-8',
    sign_type: 'RSA2',
    timestamp: new Date().toISOString().slice(0, 19).replace('T', ' '),
    version: '1.0',
    notify_url: process.env.ALIPAY_NOTIFY_URL || `${process.env.PUBLIC_BASE_URL}/api/payments/alipay/notify`,
    return_url: process.env.ALIPAY_RETURN_URL || `${process.env.PUBLIC_BASE_URL}/api/payments/alipay/return`,
    biz_content: JSON.stringify({
      out_trade_no: order.order_no,
      product_code: 'FAST_INSTANT_TRADE_PAY',
      total_amount: amountYuan(order.amount_cents),
      subject: order.product_name,
      timeout_express: '2h'
    })
  };
  const content = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
  const sign = crypto.createSign('RSA-SHA256').update(content, 'utf8').sign(privateKey, 'base64');
  const query = new URLSearchParams({ ...params, sign }).toString();
  return `${process.env.ALIPAY_GATEWAY || 'https://openapi.alipay.com/gateway.do'}?${query}`;
}

function markOrderPaid(orderNumber, providerTradeNo) {
  db.prepare(`UPDATE orders SET status = 'paid', provider_trade_no = ?, paid_at = COALESCE(paid_at, CURRENT_TIMESTAMP) WHERE order_no = ? AND status <> 'paid'`).run(providerTradeNo || null, orderNumber);
}

function validateAlipayOrder(params) {
  const order = db.prepare('SELECT order_no, amount_cents FROM orders WHERE order_no = ?').get(params.out_trade_no);
  if (!order || params.app_id !== process.env.ALIPAY_APP_ID) return null;
  if (String(params.total_amount || '') !== amountYuan(order.amount_cents)) return null;
  return order;
}

function verifyAlipayNotification(params) {
  const publicKey = envText('ALIPAY_PUBLIC_KEY');
  if (!publicKey) return !isProduction;
  const content = Object.keys(params).filter((key) => key !== 'sign' && key !== 'sign_type').sort().map((key) => `${key}=${params[key]}`).join('&');
  return crypto.createVerify('RSA-SHA256').update(content, 'utf8').verify(publicKey, params.sign, 'base64');
}

app.post('/api/payments/alipay/notify', express.urlencoded({ extended: false }), (req, res) => {
  try {
    if (!verifyAlipayNotification(req.body)) return res.send('fail');
    if (!validateAlipayOrder(req.body)) return res.send('fail');
    if (req.body.trade_status === 'TRADE_SUCCESS' || req.body.trade_status === 'TRADE_FINISHED') markOrderPaid(req.body.out_trade_no, req.body.trade_no);
    return res.send('success');
  } catch (error) {
    console.error('Alipay notify error', error);
    return res.send('fail');
  }
});

app.get('/api/payments/alipay/return', (req, res) => {
  const params = req.query;
  const verified = verifyAlipayNotification(params);
  const order = verified ? validateAlipayOrder(params) : null;
  if (order && (params.trade_status === 'TRADE_SUCCESS' || params.trade_status === 'TRADE_FINISHED')) markOrderPaid(order.order_no, params.trade_no);
  const result = order ? (order.status === 'paid' || params.trade_status === 'TRADE_SUCCESS' || params.trade_status === 'TRADE_FINISHED' ? 'success' : 'pending') : 'failed';
  return res.redirect(`${publicBaseUrl(req)}/?payment=${result}&order=${encodeURIComponent(params.out_trade_no || '')}`);
});

app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'shiguangji-store' }));

app.post('/api/auth/register', authRateLimit, (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  if (!validEmail(email) || password.length < 8 || password.length > 128) return res.status(400).json({ error: '请输入有效邮箱，密码为 8-128 位' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: '该邮箱已注册' });
  const result = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)').run(email, hashSecret(password));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  setSession(res, user.id);
  return res.json({ user: publicUser(user) });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifySecret(password, user.password_hash)) return res.status(401).json({ error: '邮箱或密码错误' });
  setSession(res, user.id);
  return res.json({ user: publicUser(user) });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const currentPassword = String(req.body.currentPassword || '');
  const newPassword = String(req.body.newPassword || '');
  if (newPassword.length < 8 || newPassword.length > 128) return res.status(400).json({ error: '新密码为 8-128 位' });
  if (!verifySecret(currentPassword, req.user.password_hash)) return res.status(401).json({ error: '当前密码错误' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashSecret(newPassword), req.user.id);
  return res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUserFromRequest(req);
  return res.json({ user: user ? publicUser(user) : null });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSession(res);
  return res.json({ ok: true });
});

app.post('/api/admin/login', (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  const adminEmail = normalizeEmail(process.env.ADMIN_EMAIL);
  if (!adminEmail) return res.status(503).json({ error: '管理员账号尚未配置，请先设置 ADMIN_EMAIL' });
  if (email !== adminEmail) return res.status(401).json({ error: '管理员邮箱或密码错误' });
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(adminEmail);
  if (!user || !user.password_hash || !verifySecret(password, user.password_hash)) return res.status(401).json({ error: '管理员邮箱或密码错误' });
  setAdminSession(res, adminEmail);
  return res.json({ admin: { email: adminEmail } });
});

app.post('/api/admin/logout', (_req, res) => {
  clearAdminSession(res);
  return res.json({ ok: true });
});

app.get('/api/admin/me', requireAdmin, (req, res) => res.json({ admin: { email: req.admin.email } }));

app.get('/api/admin/overview', requireAdmin, (_req, res) => {
  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM users WHERE email IS NOT NULL) AS user_count,
      (SELECT COUNT(*) FROM orders) AS order_count,
      (SELECT COALESCE(SUM(amount_cents), 0) FROM orders WHERE status = 'paid') AS paid_amount_cents
  `).get();
  const users = db.prepare('SELECT id, email, created_at FROM users WHERE email IS NOT NULL ORDER BY id DESC LIMIT 100').all();
  const dailyRegistrations = db.prepare(`
    SELECT
      date(created_at, '+8 hours') AS registration_date,
      COUNT(*) AS count,
      GROUP_CONCAT(email, ',') AS email_list
    FROM users
    WHERE email IS NOT NULL
    GROUP BY date(created_at, '+8 hours')
    ORDER BY registration_date DESC
    LIMIT 90
  `).all().map((row) => ({
    date: row.registration_date,
    count: Number(row.count || 0),
    emails: row.email_list ? String(row.email_list).split(',') : []
  }));
  const orders = db.prepare(`
    SELECT orders.order_no, orders.product_name, orders.amount_cents, orders.payment_method, orders.status, orders.created_at, orders.paid_at, users.email
    FROM orders LEFT JOIN users ON users.id = orders.user_id
    ORDER BY orders.id DESC LIMIT 100
  `).all();
  return res.json({ stats, users, dailyRegistrations, orders });
});

app.post('/api/admin/users/:id/reset-link', requireAdmin, (req, res) => {
  const userId = Number(req.params.id);
  if (!Number.isInteger(userId) || userId < 1) return res.status(400).json({ error: '无效的客户账号' });
  const user = db.prepare('SELECT id, email FROM users WHERE id = ? AND email IS NOT NULL').get(userId);
  if (!user) return res.status(404).json({ error: '客户账号不存在' });

  db.prepare('UPDATE password_reset_tokens SET used_at = COALESCE(used_at, CURRENT_TIMESTAMP) WHERE user_id = ? AND used_at IS NULL').run(user.id);
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 30 * 60 * 1000;
  db.prepare('INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(user.id, hashResetToken(token), expiresAt);
  return res.json({ email: user.email, resetUrl: `${publicBaseUrl(req)}/reset-password?token=${encodeURIComponent(token)}`, expiresAt });
});

app.post('/api/auth/reset-password', (req, res) => {
  const token = String(req.body.token || '').trim();
  const password = String(req.body.password || '');
  if (!/^[a-f0-9]{64}$/i.test(token) || password.length < 8) return res.status(400).json({ error: '重置链接无效或密码少于 8 位' });
  const reset = db.prepare(`
    SELECT id, user_id
    FROM password_reset_tokens
    WHERE token_hash = ? AND used_at IS NULL AND expires_at > ?
  `).get(hashResetToken(token), Date.now());
  if (!reset) return res.status(400).json({ error: '重置链接已失效，请联系管理员重新生成' });
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashSecret(password), reset.user_id);
  db.prepare('UPDATE password_reset_tokens SET used_at = CURRENT_TIMESTAMP WHERE id = ?').run(reset.id);
  return res.json({ ok: true });
});

app.post('/api/orders', requireAuth, async (req, res) => {
  const product = findProduct(String(req.body.productName || ''));
  const paymentMethod = String(req.body.paymentMethod || '');
  if (!product || !allowedProductKeys.has(product.key) || product.amountCents === null) return res.status(400).json({ error: '当前商品暂不支持下单' });
  if (paymentMethod !== 'alipay') return res.status(400).json({ error: '当前仅支持支付宝支付' });
  const order = { order_no: orderNo(), user_id: req.user.id, product_key: product.key, product_name: product.name, amount_cents: product.amountCents, payment_method: paymentMethod };
  db.prepare('INSERT INTO orders (order_no, user_id, product_key, product_name, amount_cents, payment_method) VALUES (?, ?, ?, ?, ?, ?)').run(order.order_no, order.user_id, order.product_key, order.product_name, order.amount_cents, order.payment_method);
  if (paymentConfig() === 'demo') return res.json({ demo: true, orderNo: order.order_no, amount: product.displayPrice, message: '演示支付订单已创建' });
  try {
    const redirectUrl = createAlipayPageUrl(order);
    db.prepare('UPDATE orders SET payment_url = ? WHERE order_no = ?').run(redirectUrl, order.order_no);
    return res.json({ orderNo: order.order_no, redirectUrl, paymentMethod });
  } catch (error) {
    console.error('Payment create error', error);
    return res.status(502).json({ error: error.message || '支付订单创建失败' });
  }
});

app.get('/api/orders/:orderNo', requireAuth, (req, res) => {
  const order = db.prepare(`
    SELECT order_no, product_name, amount_cents, payment_method, status, created_at, paid_at
    FROM orders
    WHERE order_no = ? AND user_id = ?
  `).get(req.params.orderNo, req.user.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  return res.json({ order });
});

app.get('/api/orders', requireAuth, (req, res) => {
  const email = normalizeEmail(req.query.email);
  if (!validEmail(email)) return res.status(400).json({ error: '请输入有效邮箱' });
  if (email !== normalizeEmail(req.user.email)) return res.status(403).json({ error: '只能查询当前登录邮箱的订单' });
  const orders = db.prepare('SELECT order_no, product_name, amount_cents, payment_method, status, created_at, paid_at FROM orders WHERE user_id = ? ORDER BY id DESC LIMIT 20').all(req.user.id);
  return res.json({ orders });
});

app.get('/', (_req, res) => res.sendFile(path.join(rootDir, 'index.html')));
app.get('/admin', (_req, res) => res.sendFile(path.join(rootDir, 'admin.html')));
app.get('/style.css', (_req, res) => res.sendFile(path.join(rootDir, 'style.css')));
app.get('/script.js', (_req, res) => res.sendFile(path.join(rootDir, 'script.js')));
app.get('/admin.css', (_req, res) => res.sendFile(path.join(rootDir, 'admin.css')));
app.get('/admin.js', (_req, res) => res.sendFile(path.join(rootDir, 'admin.js')));
app.get('/reset-password', (_req, res) => res.sendFile(path.join(rootDir, 'reset-password.html')));
app.get('/reset-password.js', (_req, res) => res.sendFile(path.join(rootDir, 'reset-password.js')));
app.get('/reset-password.css', (_req, res) => res.sendFile(path.join(rootDir, 'reset-password.css')));
app.get('/delivery.js', (_req, res) => res.sendFile(path.join(rootDir, 'delivery.js')));
app.get('/delivery.css', (_req, res) => res.sendFile(path.join(rootDir, 'delivery.css')));
app.get('/ka/:code', (req, res) => {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(req.params.code)) return res.status(404).send('Not found');
  return res.sendFile(path.join(rootDir, 'delivery.html'));
});
app.use('/assets', express.static(path.join(rootDir, 'assets'), { immutable: true, maxAge: '7d' }));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: '服务器内部错误' });
});

const server = app.listen(port, () => console.log(`拾光集 server listening on http://localhost:${port}`));
process.on('SIGINT', () => { server.close(); db.close(); process.exit(0); });
process.on('SIGTERM', () => { server.close(); db.close(); process.exit(0); });
