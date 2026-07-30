const modalBackdrops = document.querySelectorAll('.modal-backdrop');
const modalTriggers = document.querySelectorAll('[data-modal]');
const closeTriggers = document.querySelectorAll('[data-close-modal]');

function openModal(id) {
  const modal = document.getElementById(id);
  if (!modal) return;
  modal.classList.add('is-open');
  document.body.classList.add('modal-open');
  const focusable = modal.querySelector('input, button');
  if (focusable) window.setTimeout(() => focusable.focus(), 100);
}

function closeModal(modal) {
  if (!modal) return;
  modal.classList.remove('is-open');
  if (![...modalBackdrops].some((item) => item.classList.contains('is-open'))) {
    document.body.classList.remove('modal-open');
  }
}

modalTriggers.forEach((trigger) => trigger.addEventListener('click', () => openModal(trigger.dataset.modal)));
closeTriggers.forEach((trigger) => trigger.addEventListener('click', () => closeModal(trigger.closest('.modal-backdrop'))));
document.querySelector('[data-close-product]')?.addEventListener('click', () => {
  closeModal(document.getElementById('product-modal'));
  openModal('contact-modal');
});
modalBackdrops.forEach((modal) => modal.addEventListener('click', (event) => {
  if (event.target === modal) closeModal(modal);
}));
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    const open = [...modalBackdrops].find((modal) => modal.classList.contains('is-open'));
    if (open) closeModal(open);
  }
});

const slides = document.querySelectorAll('.hero-art');
const dots = document.querySelectorAll('.dot');
let activeSlide = 0;
let sliderTimer;

function showSlide(index) {
  activeSlide = index;
  slides.forEach((slide, slideIndex) => slide.classList.toggle('is-active', slideIndex === index));
  dots.forEach((dot, dotIndex) => dot.classList.toggle('is-active', dotIndex === index));
}

function restartSlider() {
  window.clearInterval(sliderTimer);
  sliderTimer = window.setInterval(() => showSlide((activeSlide + 1) % slides.length), 4600);
}

dots.forEach((dot) => dot.addEventListener('click', () => {
  showSlide(Number(dot.dataset.slideTo));
  restartSlider();
}));
restartSlider();

const productData = {
  推荐: [
    { name: '会员', price: '￥20/月', tags: ['会员权益', '月度订阅'], sold: '', note: '现在即可开通' },
    { name: 'Netflix', price: '￥99/3个月', tags: ['全球解锁', '4K高清', '支持杜比', '单月起售', '独立子账户', '无限续费', '自动发货'], sold: '已售：193098', note: '1小时前有人购买' },
    { name: 'Spotify', price: '￥59/3个月', tags: ['up主推荐', '最高等级账户', '翻车包赔', '全球最大曲库', '可迁移歌单'], sold: '已售：20464', note: '2小时前有人购买' },
    { name: 'Disney', price: '￥199/年', tags: ['迪士尼所有剧', '所有漫威剧集', '全中文体验', '独立子账户', '翻车包赔'], sold: '已售：13986', note: '3小时前有人购买' },
    { name: 'GeminiPro', price: '￥49/月', tags: ['AI 助手', '高效工作流'], sold: '已售：14947', note: '10分钟前有人购买' },
    { name: 'HBO Max', price: '￥189/年', tags: ['全中文字幕', '冰与火之歌', 'DC宇宙', '海量电影'], sold: '已售：9841', note: '3小时前有人购买' }
  ],
  影音: [
    { name: 'Netflix', price: '￥99/3个月', tags: ['全球解锁', '4K高清', '支持杜比', '独立子账户', '自动发货'], sold: '已售：193098', note: '2小时前有人购买' },
    { name: 'Disney', price: '￥199/年', tags: ['迪士尼所有剧', '家庭必备', '所有漫威剧集', '全中文体验', '翻车包赔'], sold: '已售：13986', note: '2小时前有人购买' },
    { name: 'Spotify', price: '￥59/3个月', tags: ['最高等级账户', '信用卡订阅', '翻车包赔', '全球最大曲库', '可迁移歌单'], sold: '已售：20464', note: '3小时前有人购买' },
    { name: 'iCloud+', price: '￥200/年', tags: ['数据独立不共享', '400G 独立空间', '加密数据保护', '打通苹果生态链'], sold: '已售：1767', note: '3小时前有人购买' },
    { name: 'HBO Max', price: '￥189/年', tags: ['全中文字幕', '冰与火之歌', '龙族前传', 'DC宇宙'], sold: '已售：9841', note: '3小时前有人购买' },
    { name: 'Prime video', price: '￥55/6个月', tags: ['黑袍纠察队', '魔戒', '亚马逊原创剧', '独立子账户', '香港网络'], sold: '已售：10657', note: '3小时前有人购买' },
    { name: 'TV伴侣', price: '￥300/2年', tags: ['infuse Pro', 'Apple Music', 'Apple TV', 'Apple one 台区'], sold: '已售：1351', note: '1小时前有人购买' },
    { name: 'Youtube Premium', price: '￥299/年', tags: ['看视频无广告', '支持后台播放', '附带 Youtube Music'], sold: '已售：4926', note: '3小时前有人购买' },
    { name: 'crunchyroll', price: '￥88/年', tags: ['动漫内容', '会员服务'], sold: '已售：115', note: '1小时前有人购买' }
  ],
  'Vibe Coding': [
    { name: 'Codex Api包月', price: '￥153/月', tags: ['新一代编程神器', '超高性价比', '官方原版安装'], sold: '已售：5941', note: '3小时前有人购买' },
    { name: 'Claude Code Api', price: '按量付费', tags: ['按量付费', '支持开票', '官方价格的1.46折'], sold: '已售：1209', note: '3小时前有人购买' },
    { name: 'Codex API', price: '按量付费', tags: ['按量付费', '支持开票', '原价1折'], sold: '已售：1488', note: '1小时前有人购买' },
    { name: 'API 企业采购', price: '企业专属', tags: ['企业折扣', '对公开票', '专属商务支持'], sold: '企业专属方案', note: '点击进入采购页面' },
    { name: 'Gemini API', price: '按量付费', tags: ['按量付费', '支持开票'], sold: '已售：127', note: '3小时前有人购买' }
  ],
  银河路由器: [
    { name: '金星路由器', price: '¥550 起', tags: ['极致的电视娱乐体验', '家庭影音方案'], sold: '设备方案', note: '等你来电感受' },
    { name: 'Apple TV', price: '¥1749 起', tags: ['极致的电视娱乐体验', 'Apple 生态'], sold: '设备方案', note: '等你来电感受' },
    { name: '至尊软路由', price: '¥1200 起', tags: ['家庭网络', '影音加速方案'], sold: '设备方案', note: '等你来电感受' },
    { name: '银河次时代智能NAS', price: '¥4000 起', tags: ['智能 NAS', '家庭数据中心'], sold: '设备方案', note: '银河次时代智能NAS' }
  ],
  增值: [
    { name: 'Google账号', price: '￥20', tags: ['独立账号', '海外人工注册', 'Gmail', 'Google Play', '质保 48 小时'], sold: '已售：23245', note: '3小时前有人购买' },
    { name: '多邻国Plus', price: '￥150/年', tags: ['全球第一语言APP', '游戏化学习语言', '亿万人首选'], sold: '已售：9074', note: '2小时前有人购买' },
    { name: '补差价', price: '￥1', tags: ['订单补差', '快捷处理'], sold: '已售：1937', note: '3小时前有人购买' },
    { name: 'Gk-xAI代充', price: '￥199/月', tags: ['AI 服务', '代充服务'], sold: '已售：1444', note: '3小时前有人购买' },
    { name: 'Spotify账号注册', price: '￥10', tags: ['有14天限制', '可自助解除', '国内网络直连'], sold: '已售：1967', note: '3小时前有人购买' }
  ],
  软件商城: [
    { name: 'Office 365', price: '￥100/年', tags: ['正版 Office 365', 'Word', 'Excel', 'Power Point', '1TB Onedrive'], sold: '已售：1298', note: '1小时前有人购买' },
    { name: 'UPDF', price: '￥115/年', tags: ['AI 页面管理', '文档加密保护', 'AI 智能 PDF 编辑器'], sold: '已售：39', note: '2小时前有人购买' },
    { name: 'Fences 6', price: '￥45/年', tags: ['懒人图标自动整理', '桌面美化', '支持 Win10 和 11'], sold: '已售：48', note: '2小时前有人购买' },
    { name: 'Internet Download Manager', price: '￥132', tags: ['高速下载', '站点数据保存', '下载工具'], sold: '已售：35', note: '2小时前有人购买' },
    { name: 'Typora', price: '￥89', tags: ['写作大纲', 'Markdown 编辑器', '简约轻巧强大'], sold: '已售：45', note: '2小时前有人购买' },
    { name: 'Downie4', price: '￥88.8', tags: ['知名视频下载工具', '支持 1000+ 网站', 'Mac 4/8K 下载'], sold: '已售：33', note: '3小时前有人购买' },
    { name: 'Aldente pro', price: '￥55/年', tags: ['MAC 电池健康保护', '续航提升电脑体验'], sold: '已售：48', note: '2小时前有人购买' }
  ]
};

const productImages = {
  Netflix: './assets/products/netflix.png',
  会员: './assets/products/member.png',
  Spotify: './assets/products/spotify.png',
  Disney: './assets/products/disney.webp',
  GeminiPro: './assets/products/gemini-pro.webp',
  'HBO Max': './assets/products/hbo-max.webp',
  'iCloud+': './assets/products/icloud.png',
  'Prime video': './assets/products/prime-video.png',
  TV伴侣: './assets/products/tv.png',
  'Youtube Premium': './assets/products/youtube-premium.webp',
  crunchyroll: './assets/products/crunchyroll.webp',
  'Codex Api包月': './assets/products/codex-month.webp',
  'Claude Code Api': './assets/products/claude-code.png',
  'Claude Code API': './assets/products/claude-code.png',
  'Codex API': './assets/products/codex-api.png',
  'API 企业采购': './assets/products/api-business.png',
  'Gemini API': './assets/products/gemini-api.jpg',
  Midjourney: './assets/products/midjourney.webp',
  runway: './assets/products/runway.webp',
  'Super Gk': './assets/products/grok.png',
  'Gk-xAI代充': './assets/products/grok.png',
  'Google账号': './assets/products/google-account.webp',
  '多邻国Plus': './assets/products/duolingo.webp',
  补差价: './assets/products/price-difference.webp',
  'Spotify账号注册': './assets/products/spotify-register.png',
  'Office 365': './assets/products/office-365.webp',
  UPDF: './assets/products/updf.png',
  'Fences 6': './assets/products/fences.png',
  'Internet Download Manager': './assets/products/idm.jpg',
  Typora: './assets/products/typora.webp',
  Downie4: './assets/products/downie4.webp',
  'Aldente pro': './assets/products/aldente.webp',
  金星路由器: './assets/routers/venus-router.png',
  'Apple TV': './assets/routers/apple-tv.png',
  至尊软路由: './assets/routers/premium-router.png',
  银河次时代智能NAS: './assets/routers/smart-nas.png'
};

function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[character]));
}

const productGrid = document.getElementById('product-grid');
const productHeading = document.getElementById('product-heading');
const productTotal = document.getElementById('product-total');
const categoryCount = document.getElementById('category-count');
const categoryResult = document.querySelector('.category-result');
let activeCategory = '推荐';
let activeProducts = productData[activeCategory];
let selectedProduct = null;
const collectionCodes = {
  alipay: { href: 'https://qr.alipay.com/2m612760ekkz69vnd23fj74', label: '打开支付宝' }
};
const retainedProductNames = new Set(['会员']);
Object.keys(productData).forEach((category) => { productData[category] = productData[category].filter((product) => retainedProductNames.has(product.name)); });
const retainedCategories = new Set(['推荐']);
document.querySelectorAll('.category-item').forEach((item) => { if (!retainedCategories.has(item.dataset.category)) item.remove(); });

function showDirectPaymentLink(status, method, orderNumber, message) {
  status.replaceChildren();
  const title = document.createElement('strong');
  title.className = 'payment-status-title';
  title.textContent = message;
  const orderLine = document.createElement('div');
  orderLine.className = 'payment-order-line';
  const orderLabel = document.createElement('span');
  orderLabel.textContent = '订单号';
  const orderValue = document.createElement('code');
  orderValue.textContent = orderNumber;
  orderLine.append(orderLabel, orderValue);
  const hint = document.createElement('p');
  hint.className = 'payment-status-hint';
  hint.textContent = '请点击下方按钮打开支付宝完成支付';
  const directLink = document.createElement('a');
  directLink.className = 'payment-deeplink';
  directLink.href = collectionCodes[method].href;
  directLink.target = '_blank';
  directLink.rel = 'noreferrer';
  directLink.textContent = collectionCodes[method].label;
  status.append(title, orderLine, hint, directLink);
}

function showPaymentResult(order, fallbackStatus = '') {
  const title = document.getElementById('payment-result-title');
  const text = document.getElementById('payment-result-text');
  const orderNumber = document.getElementById('payment-result-order-number');
  const status = order?.status || fallbackStatus;
  title.textContent = status === 'paid' ? '支付已确认' : status === 'pending' ? '支付结果确认中' : '支付未完成';
  text.textContent = status === 'paid' ? '支付宝已确认收款，订单正在进入处理流程。' : status === 'pending' ? '已返回店铺，支付宝通知可能还在传输，请稍后刷新订单。' : '暂未确认到有效支付，请不要重复付款。';
  orderNumber.textContent = order?.order_no || '—';
  openModal('payment-result-modal');
}

function renderProducts(category) {
  activeCategory = category;
  activeProducts = productData[category] || [];
  productHeading.textContent = `${category}商品`;
  productTotal.textContent = `${activeProducts.length} 件商品`;
  categoryCount.textContent = `共 ${activeProducts.length} 件`;
  categoryResult.textContent = `已为你展示${category}商品`;
  categoryResult.classList.add('is-visible');
  productGrid.innerHTML = activeProducts.map((product, index) => `
    <article class="product-card">
      <button class="product-summary" type="button" data-product-toggle aria-expanded="false">
        <img class="product-image" src="${productImages[product.name] || './assets/products/member.png'}" alt="">
        <span class="product-summary-copy"><span class="product-name">${escapeHtml(product.name)}</span><span class="product-price">${escapeHtml(product.price)}</span></span>
        <span class="product-expand" aria-hidden="true">＋</span>
      </button>
      <div class="product-details" aria-hidden="true"><div class="product-details-inner">
        <div class="product-meta">${product.tags.map((tag) => `<span class="product-tag">${escapeHtml(tag)}</span>`).join('')}</div>
        <p class="product-note">${escapeHtml(product.note)}</p>
        <div class="product-bottom"><span class="product-sold">${escapeHtml(product.sold)}</span><button class="product-detail-button" data-product-index="${index}">立即支付</button></div>
      </div></div>
    </article>
  `).join('');
}

document.querySelectorAll('.category-item').forEach((item) => item.addEventListener('click', () => {
  document.querySelectorAll('.category-item').forEach((category) => category.classList.remove('is-selected'));
  item.classList.add('is-selected');
  renderProducts(item.dataset.category);
  document.getElementById('products').scrollIntoView({ behavior: 'smooth', block: 'start' });
}));

productGrid.addEventListener('click', (event) => {
  const toggle = event.target.closest('[data-product-toggle]');
  if (toggle) {
    const card = toggle.closest('.product-card');
    const shouldOpen = !card.classList.contains('is-open');
    productGrid.querySelectorAll('.product-card.is-open').forEach((openCard) => {
      openCard.classList.remove('is-open');
      openCard.querySelector('[data-product-toggle]')?.setAttribute('aria-expanded', 'false');
      openCard.querySelector('.product-details')?.setAttribute('aria-hidden', 'true');
    });
    card.classList.toggle('is-open', shouldOpen);
    toggle.setAttribute('aria-expanded', String(shouldOpen));
    card.querySelector('.product-details')?.setAttribute('aria-hidden', String(!shouldOpen));
    return;
  }
  const button = event.target.closest('[data-product-index]');
  if (!button) return;
  const product = activeProducts[Number(button.dataset.productIndex)];
  selectedProduct = product;
  document.getElementById('product-category').textContent = `${activeCategory} · PRODUCT DETAIL`;
  document.getElementById('product-image').src = productImages[product.name] || './assets/products/member.png';
  document.getElementById('product-image').alt = product.name;
  document.getElementById('product-title').textContent = product.name;
  document.getElementById('product-price').textContent = product.price;
  document.getElementById('product-description').textContent = `${product.note}。下单前请确认使用范围和设备要求，如需帮助可以直接联系客服。`;
  document.getElementById('product-tags').innerHTML = product.tags.map((tag) => `<span class="product-tag">${escapeHtml(tag)}</span>`).join('');
  document.getElementById('payment-status').textContent = '';
  openModal('product-modal');
});

renderProducts(activeCategory);

async function apiRequest(url, options = {}) {
  const response = await fetch(url, { headers: { 'Content-Type': 'application/json', ...(options.headers || {}) }, ...options });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || '请求失败');
  return data;
}

const accountButton = document.getElementById('account-button');
const authMessage = document.getElementById('auth-message');
const authTitle = document.getElementById('auth-title');
const emailAuthPane = document.getElementById('email-auth-pane');
const accountPane = document.getElementById('account-pane');
const accountEmail = document.getElementById('account-email');
const authModal = document.getElementById('auth-modal');
let currentUser = null;
let pendingCheckout = false;

function showAuthMessage(message, success = false) {
  authMessage.textContent = message;
  authMessage.style.color = success ? 'var(--mint-dark)' : '#e28c82';
}

function renderAccountView() {
  const signedIn = Boolean(currentUser);
  authTitle.textContent = signedIn ? '我的账户' : '登录 Magical Shop';
  emailAuthPane.hidden = signedIn;
  accountPane.hidden = !signedIn;
  if (signedIn) accountEmail.textContent = currentUser.email || '邮箱账号';
}

function updateAccountButton(user) {
  currentUser = user;
  accountButton.textContent = user ? `已登录 · ${user.email || '我的账户'}` : '登录 / 注册';
  accountButton.setAttribute('aria-label', user ? '打开账户菜单' : '打开登录注册');
  renderAccountView();
}

accountButton.addEventListener('click', () => {
  showAuthMessage('');
  renderAccountView();
  openModal('auth-modal');
});

async function refreshCurrentUser() {
  try {
    const data = await apiRequest('/api/auth/me');
    updateAccountButton(data.user);
    return data.user;
  } catch {
    updateAccountButton(null);
    return null;
  }
}

async function handleEmailAuth(mode) {
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  try {
    const data = await apiRequest(`/api/auth/${mode}`, { method: 'POST', body: JSON.stringify({ email, password }) });
    updateAccountButton(data.user);
    showAuthMessage(mode === 'login' ? '登录成功' : '注册成功', true);
    window.setTimeout(() => {
      closeModal(authModal);
      if (pendingCheckout) {
        pendingCheckout = false;
        openModal('product-modal');
      }
    }, 650);
  } catch (error) {
    showAuthMessage(error.message);
  }
}

document.getElementById('email-login').addEventListener('click', () => handleEmailAuth('login'));
document.getElementById('email-register').addEventListener('click', () => handleEmailAuth('register'));

document.getElementById('logout-button').addEventListener('click', async () => {
  const button = document.getElementById('logout-button');
  button.disabled = true;
  try {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    updateAccountButton(null);
    showAuthMessage('已退出登录', true);
    window.setTimeout(() => closeModal(authModal), 500);
  } catch (error) {
    showAuthMessage(error.message);
    button.disabled = false;
  }
});

document.getElementById('change-password-button').addEventListener('click', async () => {
  const button = document.getElementById('change-password-button');
  const currentPassword = document.getElementById('current-password').value;
  const newPassword = document.getElementById('new-password').value;
  button.disabled = true;
  try {
    await apiRequest('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) });
    document.getElementById('current-password').value = '';
    document.getElementById('new-password').value = '';
    showAuthMessage('密码修改成功', true);
  } catch (error) {
    showAuthMessage(error.message);
  } finally {
    button.disabled = false;
  }
});

document.getElementById('account-order-button').addEventListener('click', () => {
  closeModal(authModal);
  openModal('order-modal');
});

document.querySelectorAll('[data-pay-method]').forEach((button) => button.addEventListener('click', async () => {
  if (!selectedProduct) return;
  const status = document.getElementById('payment-status');
  status.textContent = '正在创建支付订单…';
  try {
    const data = await apiRequest('/api/orders', { method: 'POST', body: JSON.stringify({ productName: selectedProduct.name, paymentMethod: button.dataset.payMethod }) });
    if (data.redirectUrl) { window.location.assign(data.redirectUrl); return; }
    showDirectPaymentLink(status, button.dataset.payMethod, data.orderNo, data.message || '支付订单已创建');
  } catch (error) {
    status.textContent = error.message;
    if (error.message === '请先登录') {
      pendingCheckout = true;
      closeModal(document.getElementById('product-modal'));
      showAuthMessage('请先登录后再下单');
      openModal('auth-modal');
    }
  }
}));

const orderEmail = document.getElementById('order-email');
const orderResult = document.getElementById('order-result');
document.getElementById('order-submit').addEventListener('click', async () => {
  const email = orderEmail.value.trim();
  if (!email) { orderResult.textContent = '请先输入下单邮箱，再查询进度。'; return; }
  try {
    const data = await apiRequest(`/api/orders?email=${encodeURIComponent(email)}`);
    if (!data.orders.length) {
      orderResult.textContent = '该邮箱暂时没有订单记录。';
      return;
    }
    const orderItems = data.orders.map((order) => {
      const status = order.status === 'paid' ? '已支付' : '待支付';
      const amount = `￥${(order.amount_cents / 100).toFixed(2)}`;
      return `<div class="order-item"><div><strong>${escapeHtml(order.product_name)}</strong><small>${escapeHtml(order.order_no)}</small></div><span>${amount}<b>${status}</b></span></div>`;
    }).join('');
    orderResult.innerHTML = `<div class="order-list">${orderItems}</div>`;
  } catch (error) {
    orderResult.textContent = error.message;
    if (error.message === '请先登录') {
      closeModal(document.getElementById('order-modal'));
      showAuthMessage('请先登录后查询订单');
      openModal('auth-modal');
    }
  }
});
document.querySelector('.order-button')?.addEventListener('click', () => {
  if (currentUser?.email) orderEmail.value = currentUser.email;
});
orderEmail.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') document.getElementById('order-submit').click();
});

document.getElementById('payment-result-order-button').addEventListener('click', () => {
  closeModal(document.getElementById('payment-result-modal'));
  if (!currentUser) {
    showAuthMessage('请先登录后查看订单');
    openModal('auth-modal');
    return;
  }
  orderEmail.value = currentUser.email;
  openModal('order-modal');
  document.getElementById('order-submit').click();
});

document.getElementById('footer-subscribe-form')?.addEventListener('submit', (event) => {
  event.preventDefault();
  const emailInput = document.getElementById('footer-email');
  const message = document.getElementById('footer-subscribe-message');
  if (!emailInput || !message) return;
  message.textContent = `已记录 ${emailInput.value.trim()}，订阅功能即将开放。`;
  emailInput.value = '';
});

async function handlePaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  const paymentStatus = params.get('payment');
  const orderNo = params.get('order');
  if (!paymentStatus && !orderNo) return;
  history.replaceState({}, document.title, window.location.pathname);
  if (!orderNo) {
    showPaymentResult(null, paymentStatus === 'success' ? 'pending' : 'failed');
    return;
  }
  if (!currentUser) await refreshCurrentUser();
  if (!currentUser) {
    showPaymentResult({ order_no: orderNo, status: paymentStatus === 'success' ? 'pending' : 'failed' }, paymentStatus);
    return;
  }
  let order = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      order = (await apiRequest(`/api/orders/${encodeURIComponent(orderNo)}`)).order;
      if (order.status === 'paid' || paymentStatus === 'failed') break;
    } catch {
      break;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 1500));
  }
  showPaymentResult(order || { order_no: orderNo, status: paymentStatus === 'success' ? 'pending' : 'failed' }, paymentStatus);
}

(async () => {
  await refreshCurrentUser();
  await handlePaymentReturn();
})();
