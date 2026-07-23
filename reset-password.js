const form = document.getElementById('reset-form');
const message = document.getElementById('reset-message');
const token = new URLSearchParams(window.location.search).get('token') || '';

function showMessage(text, success = false) {
  message.textContent = text;
  message.className = `message${success ? ' is-success' : ''}`;
}

async function submitReset(event) {
  event.preventDefault();
  const password = document.getElementById('reset-password').value;
  const confirmPassword = document.getElementById('reset-password-confirm').value;
  if (!token) return showMessage('重置链接无效，请联系管理员重新生成。');
  if (password !== confirmPassword) return showMessage('两次输入的密码不一致。');
  const button = form.querySelector('button');
  button.disabled = true;
  showMessage('正在保存…');
  try {
    const response = await fetch('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, password })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || '密码重置失败');
    form.reset();
    showMessage('密码已更新，请返回店铺登录。', true);
  } catch (error) {
    showMessage(error.message);
  } finally {
    button.disabled = false;
  }
}

form.addEventListener('submit', submitReset);
