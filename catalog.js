export const catalog = [
  { key: 'netflix', name: 'Netflix', amountCents: 9900, displayPrice: '￥99/3个月' },
  { key: 'plus-topup', name: 'Plus代充', amountCents: 19900, displayPrice: '￥199/月' },
  { key: 'member', name: '会员', amountCents: 2000, displayPrice: '￥20/月' },
  { key: 'spotify', name: 'Spotify', amountCents: 5900, displayPrice: '￥59/3个月' },
  { key: 'disney', name: 'Disney', amountCents: 19900, displayPrice: '￥199/年' },
  { key: 'gemini-pro', name: 'GeminiPro', amountCents: 4900, displayPrice: '￥49/月' },
  { key: 'hbo-max', name: 'HBO Max', amountCents: 18900, displayPrice: '￥189/年' },
  { key: 'icloud', name: 'iCloud+', amountCents: 20000, displayPrice: '￥200/年' },
  { key: 'prime-video', name: 'Prime video', amountCents: 5500, displayPrice: '￥55/6个月' },
  { key: 'tv', name: 'TV伴侣', amountCents: 30000, displayPrice: '￥300/2年' },
  { key: 'youtube-premium', name: 'Youtube Premium', amountCents: 29900, displayPrice: '￥299/年' },
  { key: 'crunchyroll', name: 'crunchyroll', amountCents: 8800, displayPrice: '￥88/年' },
  { key: 'codex-month', name: 'Codex Api包月', amountCents: 15300, displayPrice: '￥153/月' },
  { key: 'claude-code-api', name: 'Claude Code Api', amountCents: null, displayPrice: '按量付费' },
  { key: 'codex-api', name: 'Codex API', amountCents: null, displayPrice: '按量付费' },
  { key: 'api-enterprise', name: 'API 企业采购', amountCents: null, displayPrice: '企业专属' },
  { key: 'gemini-api', name: 'Gemini API', amountCents: null, displayPrice: '按量付费' },
  { key: 'midjourney', name: 'Midjourney', amountCents: 6900, displayPrice: '￥69/月' },
  { key: 'runway', name: 'runway', amountCents: 15000, displayPrice: '￥150/月' },
  { key: 'super-gk', name: 'Super Gk', amountCents: 8000, displayPrice: '￥80/月' },
  { key: 'grok-topup', name: 'Gk-xAI代充', amountCents: 19900, displayPrice: '￥199/月' },
  { key: 'google-account', name: 'Google账号', amountCents: 2000, displayPrice: '￥20' },
  { key: 'duolingo-plus', name: '多邻国Plus', amountCents: 15000, displayPrice: '￥150/年' },
  { key: 'price-difference', name: '补差价', amountCents: 100, displayPrice: '￥1' },
  { key: 'spotify-register', name: 'Spotify账号注册', amountCents: 1000, displayPrice: '￥10' },
  { key: 'office-365', name: 'Office 365', amountCents: 10000, displayPrice: '￥100/年' },
  { key: 'updf', name: 'UPDF', amountCents: 11500, displayPrice: '￥115/年' },
  { key: 'fences', name: 'Fences 6', amountCents: 4500, displayPrice: '￥45/年' },
  { key: 'idm', name: 'Internet Download Manager', amountCents: 13200, displayPrice: '￥132' },
  { key: 'typora', name: 'Typora', amountCents: 8900, displayPrice: '￥89' },
  { key: 'downie4', name: 'Downie4', amountCents: 8880, displayPrice: '￥88.8' },
  { key: 'aldente', name: 'Aldente pro', amountCents: 5500, displayPrice: '￥55/年' },
  { key: 'venus-router', name: '金星路由器', amountCents: 55000, displayPrice: '¥550 起' },
  { key: 'apple-tv', name: 'Apple TV', amountCents: 174900, displayPrice: '¥1749 起' },
  { key: 'premium-router', name: '至尊软路由', amountCents: 120000, displayPrice: '¥1200 起' },
  { key: 'smart-nas', name: '银河次时代智能NAS', amountCents: 400000, displayPrice: '¥4000 起' }
];

export const allowedProductKeys = new Set(['plus-topup', 'member']);

export function findProduct(name) {
  return catalog.find((product) => product.name === name);
}
