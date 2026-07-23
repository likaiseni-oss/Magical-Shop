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
app.use(helmet({ contentSecurityPolicy: false }));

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

function hashOtp(code) {
  return crypto.createHmac('sha256', authSecret).update(code).digest('hex');
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function normalizePhone(phone) {
  return String(phone || '').replace(/[\s-]/g, '').trim();
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPhone(phone) {
  return /^\+?\d{7,15}$/.test(phone);
}

function publicUser(user) {
  return { id: user.id, phone: user.phone, email: user.email, phoneVerified: Boolean(user.phone_verified) };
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

const rateBuckets = new Map();
function allowRate(key, limit, windowMs) {
  const now = Date.now();
  const current = rateBuckets.get(key) || { start: now, count: 0 };
  if (now - current.start > windowMs) {
    current.start = now;
    current.count = 0;
  }
  current.count += 1;
  rateBuckets.set(key, current);
  return current.count <= limit;
}

async function sendSmsCode(phone, code) {
  if (process.env.SMS_MODE === 'webhook') {
    if (!process.env.SMS_PROVIDER_URL || !process.env.SMS_PROVIDER_TOKEN) throw new Error('短信服务未配置');
    const response = await fetch(process.env.SMS_PROVIDER_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.SMS_PROVIDER_TOKEN}` },
      body: JSON.stringify({ phone, code, template: 'login' })
    });
    if (!response.ok) throw new Error(`短信服务返回 ${response.status}`);
    return;
  }
  console.log(`[SMS ${phone}] verification code: ${code}`);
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
    return_url: process.env.ALIPAY_RETURN_URL || `${process.env.PUBLIC_BASE_URL}/?payment=success`,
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

function verifyAlipayNotification(params) {
  const publicKey = envText('ALIPAY_PUBLIC_KEY');
  if (!publicKey) return !isProduction;
  const content = Object.keys(params).filter((key) => key !== 'sign' && key !== 'sign_type').sort().map((key) => `${key}=${params[key]}`).join('&');
  return crypto.createVerify('RSA-SHA256').update(content, 'utf8').verify(publicKey, params.sign, 'base64');
}

app.post('/api/payments/alipay/notify', express.urlencoded({ extended: false }), (req, res) => {
  try {
    if (!verifyAlipayNotification(req.body)) return res.send('fail');
    if (req.body.trade_status === 'TRADE_SUCCESS' || req.body.trade_status === 'TRADE_FINISHED') markOrderPaid(req.body.out_trade_no, req.body.trade_no);
    return res.send('success');
  } catch (error) {
    console.error('Alipay notify error', error);
    return res.send('fail');
  }
});

app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => res.json({ ok: true, service: 'shiguangji-store' }));

app.post('/api/auth/send-code', async (req, res) => {
  const phone = normalizePhone(req.body.phone);
  if (!validPhone(phone)) return res.status(400).json({ error: '请输入有效手机号' });
  if (!allowRate(`sms:${phone}`, 3, 10 * 60 * 1000)) return res.status(429).json({ error: '验证码请求过于频繁，请稍后再试' });
  const code = String(crypto.randomInt(100000, 1000000));
  db.prepare('INSERT INTO otp_codes (phone, code_hash, expires_at) VALUES (?, ?, ?)').run(phone, hashOtp(code), Date.now() + 5 * 60 * 1000);
  try {
    await sendSmsCode(phone, code);
    return res.json({ ok: true, message: '验证码已发送', devCode: !isProduction && process.env.SMS_MODE !== 'webhook' ? code : undefined });
  } catch (error) {
    console.error('SMS error', error);
    return res.status(502).json({ error: '短信发送失败，请稍后再试' });
  }
});

app.post('/api/auth/phone-login', (req, res) => {
  const phone = normalizePhone(req.body.phone);
  const code = String(req.body.code || '').trim();
  if (!validPhone(phone) || !/^\d{6}$/.test(code)) return res.status(400).json({ error: '手机号或验证码格式错误' });
  const otp = db.prepare('SELECT * FROM otp_codes WHERE phone = ? AND purpose = ? AND used_at IS NULL ORDER BY id DESC LIMIT 1').get(phone, 'login');
  if (!otp || otp.expires_at < Date.now() || otp.attempts >= 5 || hashOtp(code) !== otp.code_hash) {
    if (otp) db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(otp.id);
    return res.status(400).json({ error: '验证码错误或已过期' });
  }
  db.prepare('UPDATE otp_codes SET used_at = ? WHERE id = ?').run(Date.now(), otp.id);
  let user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
  if (!user) {
    const result = db.prepare('INSERT INTO users (phone, phone_verified) VALUES (?, 1)').run(phone);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  } else {
    db.prepare('UPDATE users SET phone_verified = 1 WHERE id = ?').run(user.id);
  }
  setSession(res, user.id);
  return res.json({ user: publicUser(user) });
});

app.post('/api/auth/register', (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  if (!validEmail(email) || password.length < 8) return res.status(400).json({ error: '请输入有效邮箱，密码至少 8 位' });
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) return res.status(409).json({ error: '该邮箱已注册' });
  const result = db.prepare('INSERT INTO users (email, password_hash) VALUES (?, ?)').run(email, hashSecret(password));
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(result.lastInsertRowid);
  setSession(res, user.id);
  return res.json({ user: publicUser(user) });
});

app.post('/api/auth/login', (req, res) => {
  const email = normalizeEmail(req.body.email);
  const password = String(req.body.password || '');
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifySecret(password, user.password_hash)) return res.status(401).json({ error: '邮箱或密码错误' });
  setSession(res, user.id);
  return res.json({ user: publicUser(user) });
});

app.get('/api/auth/me', (req, res) => {
  const user = getUserFromRequest(req);
  return res.json({ user: user ? publicUser(user) : null });
});

app.post('/api/auth/logout', (_req, res) => {
  clearSession(res);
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
  const order = db.prepare('SELECT order_no, product_name, amount_cents, payment_method, status, created_at, paid_at FROM orders WHERE order_no = ? AND user_id = ?').get(req.params.orderNo, req.user.id);
  if (!order) return res.status(404).json({ error: '订单不存在' });
  return res.json({ order });
});

app.get('/', (_req, res) => res.sendFile(path.join(rootDir, 'index.html')));
app.get('/style.css', (_req, res) => res.sendFile(path.join(rootDir, 'style.css')));
app.get('/script.js', (_req, res) => res.sendFile(path.join(rootDir, 'script.js')));
app.use('/assets', express.static(path.join(rootDir, 'assets'), { immutable: true, maxAge: '7d' }));

app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: '服务器内部错误' });
});

const server = app.listen(port, () => console.log(`拾光集 server listening on http://localhost:${port}`));
process.on('SIGINT', () => { server.close(); db.close(); process.exit(0); });
process.on('SIGTERM', () => { server.close(); db.close(); process.exit(0); });
