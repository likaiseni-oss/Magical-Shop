const loginView = document.getElementById('login-view');
const dashboardView = document.getElementById('dashboard-view');
const loginForm = document.getElementById('admin-login-form');
const loginMessage = document.getElementById('login-message');
const dashboardMessage = document.getElementById('dashboard-message');

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

function formatDate(value) {
  if (!value) return '—';
  const date = new Date(`${value.replace(' ', 'T')}Z`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('zh-CN', { hour12: false });
}

function formatMoney(cents) {
  return `￥${(Number(cents || 0) / 100).toFixed(2)}`;
}

function statusLabel(status) {
  return status === 'paid' ? '已支付' : status === 'pending' ? '待支付' : status;
}

function formatResetExpiry(value) {
  return new Date(Number(value)).toLocaleString('zh-CN', { hour12: false });
}

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || '请求失败');
  return data;
}

function showLogin(message = '', success = false) {
  loginMessage.textContent = message;
  loginMessage.className = `form-message${success ? ' is-success' : ''}`;
}

function showDashboard(message = '') {
  dashboardMessage.textContent = message;
}

function showDashboardView(email) {
  loginView.hidden = true;
  dashboardView.hidden = false;
  document.getElementById('admin-identity').textContent = `当前管理员：${email}`;
}

function showLoginView() {
  loginView.hidden = false;
  dashboardView.hidden = true;
}

function renderUsers(users) {
  document.getElementById('user-total').textContent = `${users.length} 条记录`;
  document.getElementById('user-list').innerHTML = users.length
    ? users.map((user) => `<tr><td>${escapeHtml(user.email)}</td><td>${escapeHtml(formatDate(user.created_at))}</td><td><button class="table-button reset-user" type="button" data-user-id="${escapeHtml(user.id)}" data-user-email="${escapeHtml(user.email)}">生成重置链接</button></td></tr>`).join('')
    : '<tr><td colspan="3" class="empty-cell">暂无注册客户</td></tr>';
}

function renderDailyRegistrations(rows) {
  document.getElementById('daily-total').textContent = `${rows.length} 天有注册记录`;
  document.getElementById('daily-registration-list').innerHTML = rows.length
    ? rows.map((row) => `<tr><td>${escapeHtml(row.date)}</td><td class="daily-count">${escapeHtml(row.count)}</td><td class="email-list">${row.emails.map((email) => escapeHtml(email)).join('<br>')}</td></tr>`).join('')
    : '<tr><td colspan="3" class="empty-cell">暂无注册记录</td></tr>';
}

function renderOrders(orders) {
  document.getElementById('order-total').textContent = `${orders.length} 条记录`;
  document.getElementById('order-list').innerHTML = orders.length
    ? orders.map((order) => `<tr><td class="order-code">${escapeHtml(order.order_no)}</td><td>${escapeHtml(order.email || '—')}</td><td>${escapeHtml(order.product_name)}</td><td>${formatMoney(order.amount_cents)}</td><td><span class="status status-${escapeHtml(order.status)}">${escapeHtml(statusLabel(order.status))}</span></td><td>${escapeHtml(formatDate(order.created_at))}</td></tr>`).join('')
    : '<tr><td colspan="6" class="empty-cell">暂无订单</td></tr>';
}

async function loadOverview() {
  try {
    const data = await apiRequest('/api/admin/overview');
    document.getElementById('user-count').textContent = data.stats.user_count || 0;
    document.getElementById('order-count').textContent = data.stats.order_count || 0;
    document.getElementById('paid-amount').textContent = formatMoney(data.stats.paid_amount_cents);
    renderDailyRegistrations(data.dailyRegistrations || []);
    renderUsers(data.users);
    renderOrders(data.orders);
    showDashboard(`最后更新：${new Date().toLocaleTimeString('zh-CN', { hour12: false })}`);
  } catch (error) {
    if (error.message === '请先登录管理员账号') showLoginView();
    showDashboard(error.message);
  }
}

loginForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const button = loginForm.querySelector('button');
  button.disabled = true;
  showLogin('正在验证…');
  try {
    const data = await apiRequest('/api/admin/login', { method: 'POST', body: JSON.stringify({ email: document.getElementById('admin-email').value.trim(), password: document.getElementById('admin-password').value }) });
    showDashboardView(data.admin.email);
    await loadOverview();
  } catch (error) {
    showLogin(error.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('refresh-button').addEventListener('click', loadOverview);
document.getElementById('user-list').addEventListener('click', async (event) => {
  const button = event.target.closest('.reset-user');
  if (!button) return;
  const email = button.dataset.userEmail;
  if (!window.confirm(`为 ${email} 生成新的密码重置链接吗？之前生成的链接会失效。`)) return;
  button.disabled = true;
  try {
    const data = await apiRequest(`/api/admin/users/${encodeURIComponent(button.dataset.userId)}/reset-link`, { method: 'POST', body: '{}' });
    const panel = document.getElementById('reset-panel');
    const link = document.getElementById('reset-link');
    document.getElementById('reset-description').textContent = `已为 ${data.email} 生成重置链接，有效期至 ${formatResetExpiry(data.expiresAt)}。`;
    link.href = data.resetUrl;
    link.textContent = data.resetUrl;
    document.getElementById('reset-message').textContent = '链接已生成，请复制后私密发送给客户。';
    panel.hidden = false;
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (error) {
    showDashboard(error.message);
  } finally {
    button.disabled = false;
  }
});
document.getElementById('copy-reset-link').addEventListener('click', async () => {
  const link = document.getElementById('reset-link').href;
  try {
    await navigator.clipboard.writeText(link);
    document.getElementById('reset-message').textContent = '重置链接已复制。';
  } catch {
    document.getElementById('reset-message').textContent = '复制失败，请手动复制链接。';
  }
});
document.getElementById('admin-logout').addEventListener('click', async () => {
  await apiRequest('/api/admin/logout', { method: 'POST' }).catch(() => {});
  showLoginView();
  showLogin('已退出管理员后台', true);
});

(async () => {
  try {
    const data = await apiRequest('/api/admin/me');
    showDashboardView(data.admin.email);
    await loadOverview();
  } catch {
    showLoginView();
  }
})();
