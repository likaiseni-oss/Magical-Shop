# Magical Shop 上线说明

## 本地启动

```bash
npm install
copy .env.example .env
npm start
```

打开 `http://localhost:4173`。

## 账号系统

- 邮箱注册/登录：直接填写 `AUTH_SECRET` 后即可使用。
- 手机验证码：开发模式会把验证码打印到服务端日志；上线前设置 `SMS_MODE=webhook`、`SMS_PROVIDER_URL` 和 `SMS_PROVIDER_TOKEN`，让你的短信服务接收 `{ "phone": "手机号", "code": "验证码", "template": "login" }`。
- 生产环境请把 `NODE_ENV` 设置为 `production`，并设置 `COOKIE_SECURE=true`。

## 支付系统

开发环境默认 `PAYMENT_MODE=demo`，使用项目里的支付宝收款链接进行跳转测试。

上线真实支付时改为 `PAYMENT_MODE=live`，并填写 `.env` 中的支付宝 RSA2 参数：

- 支付宝：应用 AppID、应用私钥、支付宝公钥、异步通知地址。
- `PUBLIC_BASE_URL` 必须是公网 HTTPS 域名，且支付宝商户后台的通知地址必须与 `.env` 完全一致。

## 部署建议

使用支持持久化磁盘的 Node.js 服务部署，并把 `data/` 目录挂载到持久化磁盘。当前数据库采用 SQLite，适合单实例商店；如果部署多实例或需要高并发，建议把数据库层迁移到 PostgreSQL。
