const codeElement = document.getElementById('delivery-code');
const createdElement = document.getElementById('delivery-created');
const toast = document.getElementById('delivery-toast');
const codeMatch = window.location.pathname.match(/\/ka\/([A-Za-z0-9_-]{6,64})$/);
const deliveryCode = codeMatch ? codeMatch[1] : '';

codeElement.textContent = deliveryCode || '—';
createdElement.textContent = new Intl.DateTimeFormat('zh-CN', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date());

let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add('is-visible');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove('is-visible'), 2200);
}

document.querySelectorAll('[data-copy-value]').forEach((button) => {
  button.addEventListener('click', async () => {
    const value = button.dataset.copyValue || '';
    if (!value) return showToast('当前页面没有可复制的交付内容');
    try {
      await navigator.clipboard.writeText(value);
      button.textContent = '已复制';
      window.setTimeout(() => { button.textContent = '复制'; }, 1500);
    } catch {
      showToast('复制失败，请手动选择内容');
    }
  });
});
