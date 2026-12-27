# 清泉智送 — 开发者与现场部署联调手册（DEVELOPER.md）

> 本文档面向**现场部署、二次开发、微信小程序打包发布**与**外部渠道联合调试**的工程师。所有内容均与当前仓库代码严格一致，明确区分「已真实落地的逻辑」与「现场需填入密钥接通的沙箱通道」。

---

## 1. 目录结构与技术栈

- **前端管理后台 + 送水工 H5 工作台**：React 19 + TypeScript + Vite 8 + Tailwind CSS v4 + Recharts + SheetJS (`xlsx`) + PWA (`vite-plugin-pwa`)
- **后端服务**：Express 4 (`server.ts`)，开发模式挂载 Vite 中间件，生产模式由 `esbuild` 打包至 `dist-server/server.mjs` 并托管 `dist/`
- **数据存储**：本地原子写入 JSON（`data/db.json` + 自动滚动双写备份 `data/db.backup.json`），支持通过 `DATA_DIR` 环境变量挂载持久化目录
- **微信小程序源码**：仓库根目录 `miniprogram/`，可直接导入微信开发者工具调试与发布

```text
├── server.ts                  # Express 后端、自动派单引擎、30s 巡检与订阅调度器
├── server-seed.ts             # 单旗舰店初始种子数据（高新旗舰总站）
├── src/                       # 管理后台 / 送水工台 / 站长掌上极速台 / 小程序模拟器
│   ├── App.tsx                # 统一状态调度、API 封装、全局 Esc 关闭弹窗与独立手机模式
│   ├── types.ts               # 全局数据模型定义
│   ├── utils/                 # format.ts / quickParse.ts（微信一句话识别）/ hooks
│   └── components/
│       ├── MemberSearchSelect.tsx  # 手机尾号快筛会员选择器（inline 核验面板 / combobox 弹窗）
│       ├── WorkflowMap.tsx         # 交互式大图业务流程图（卖水 6 步 / 开业 3 步 / 异常核销）
│       ├── QuickHelpDrawer.tsx     # 顶部「使用帮助」上下文 3 步向导抽屉
│       ├── HelpCenterView.tsx      # 大白话图文帮助中心与新手 FAQ
│       ├── ManagerMobileView.tsx   # 站长掌上极速台（支持页面、居中弹窗、/?mode=mobile 三模式）
│       ├── QuickOrderModal.tsx     # 来电快速录单（尾号核验 + 查无此人一键转新客建档）
│       ├── PrintReportModal.tsx    # A4 打印/PDF 导出（屏蔽后台背景穿帮）
│       └── ...                     # Dashboard / AutoDispatch / Orders / Members / Inventory / Courier / MiniProgram / Finance / Invoices / Marketing / MultiStation / Integrations
├── miniprogram/               # 原生微信小程序工程（4 个真实页面）
│   ├── project.config.json    # 微信开发者工具配置（上线前替换 appid）
│   ├── app.json / app.js / app.wxss
│   ├── utils/api.js           # 统一 REST API 封装
│   └── pages/
│       ├── index/             # 手机号注册/登录 + 剩余水票 + 下单
│       ├── subscribe/         # 周期自动送水订阅（每 3/7/14 天）
│       ├── recharge/          # 充值满赠套餐
│       └── orders/            # 订单列表 + 一键开具电子发票
├── scripts/verify-e2e.mjs     # 一键端到端真实接口冒烟自检脚本
├── data/db.json               # 运行时持久化数据文件（已双写备份）
└── .env.example               # 环境变量模板（所有真实密钥只放服务端）
```

> **已修复的生产路径坑**：`server.ts` 已自动兼容 `tsx server.ts`（开发）与 `node dist-server/server.mjs`（生产），无论从哪个目录启动都能准确找到 `dist/`、`miniprogram/` 与 `data/db.json`。

---

## 2. 真实落地 vs 联调沙箱诚实对照表

到现场联调前，请对照下表明确哪些功能**开箱即真**，哪些需要**现场配置官方凭证**：

| 模块 | 当前状态 | 现场部署需要做什么 |
| --- | --- | --- |
| 全站订单流、自动派单、取消退回 | **已真实落地** | 无需配置，已持久化到 `data/db.json` |
| 后台 30s 超时催办与自动转派 | **已真实落地** | 后端常驻即可运行（`setInterval` 每 30s 巡检） |
| 客户欠桶账本与平账、净毛利核算 | **已真实落地** | 录入真实商品进货价 `costPrice` 即可 |
| 小程序会员自主注册与周期送水订阅 | **已真实落地** | 后端 `/api/mp/register` 与 `/api/subscriptions` 已就绪，后台到期自动建单派单 |
| 静态收款码支付（Day-1 方案） | **已真实落地** | 下单选 `qr_manual`，到账后在订单页点「核销收款码」完成对账 |
| 原子写入 + 双写备份 + 导入恢复 | **已真实落地** | 每日日结后在「企微/短信/备份」页导出备份保存到 U 盘或网盘 |
| 企业微信群机器人推送 | **支持真实 HTTP Webhook** | 填入 `https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...` 并勾选启用真实推送即可（或设 `WECOM_WEBHOOK_URL`） |
| 阿里云 / 腾讯云短信 | **沙箱记录（待接 SDK）** | 现场在 `sendSmsRecord` 中接入对应云厂商签名/模板 SDK，凭证通过 `SMS_ACCESS_KEY_ID` / `SMS_ACCESS_KEY_SECRET` 注入 |
| 微信 / 支付宝在线支付 | **沙箱模拟 + 静态码降级** | 申请商户号后新增 `/api/pay/wechat/notify` 验签回调，验签成功后再改 `paymentStatus = 'paid'` |
| 微信小程序 `wx.login` 鉴权 | **手机号直登联调版** | 上线前在后端新增 `/api/mp/wx-login`，用 `WECHAT_MP_APPID` + `WECHAT_MP_SECRET` 换取 `openid` |
| 税控数电发票 | **本地电子票面与税额计算** | 接通乐企/航信/百望开票接口替换 `/api/invoices` 的票据生成逻辑 |
| 管理后台访问令牌 | **可选真实护栏** | 设置环境变量 `ADMIN_API_TOKEN` 后，敏感管理接口自动强制校验 `Authorization: Bearer <token>` |

---

## 3. 本地开发、构建与自动化自检

### 3.1 环境准备
- Node.js `>= 20`（推荐 22 LTS）
- 复制 `.env.example` 为 `.env`，按需填入环境变量（切勿把真实密钥提交到 Git）

```bash
# 1. 安装依赖
npm install

# 2. 启动开发模式（Express + Vite，端口 3000）
npm run dev

# 3. 类型检查
npm run lint

# 4. 生产构建（输出 frontend dist/ + server dist-server/server.mjs）
npm run build

# 5. 以生产模式启动
NODE_ENV=production npm start
```

### 3.2 一键端到端自检（现场部署后必跑）
```bash
# 默认检测 http://127.0.0.1:3000，若设置 ADMIN_API_TOKEN 请一并传入
npm run verify

# 检测其他端口或线上地址
BASE_URL=https://water.your-domain.com npm run verify
```
脚本会自动验证：健康探针、未知 API 返回 404 JSON、会员自主注册与重复登录、周期订阅创建与立即触发自动派单、收款码核销对账、回单欠桶记账与平账、订单取消撤回、小程序源码包与 Windows 安装脚本下载、企微 Webhook 白名单校验，并在 `finally` 中**无痕恢复原始数据快照**。

---

## 4. 生产部署方案

### 4.1 云服务器部署（Linux + PM2 + Nginx HTTPS）
> 微信小程序与 PWA 桌面安装**必须使用 HTTPS 域名**。

```bash
npm ci
npm run build

# 使用 PM2 常驻运行
NODE_ENV=production PORT=3000 DATA_DIR=/var/data/qingquan pm2 start dist-server/server.mjs --name qingquan
pm2 save && pm2 startup
```

Nginx 反向代理参考配置：
```nginx
server {
    listen 443 ssl http2;
    server_name water.your-domain.com;

    ssl_certificate     /etc/letsencrypt/live/water.your-domain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/water.your-domain.com/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```
> 已启用 `app.set('trust proxy', 1)`，下载的 Windows `.bat` 启动器与小程序模板会自动识别为 `https://water.your-domain.com`。

### 4.2 门店 Windows PC 部署
1. 安装 Node.js LTS（或直接访问已部署的云端 HTTPS 域名）。
2. 如果门店本地部署后端：在项目目录执行 `npm run build`，用 Windows 任务计划程序或 `pm2-windows-startup` 开机自启 `node dist-server/server.mjs`（记得把 `NODE_ENV=production` 写入环境）。
3. 站长打开系统 ->「企微/短信/备份」-> 点击「下载 Windows 安装脚本 (.bat)」双击生成桌面独立应用图标，或直接在 Edge/Chrome 地址栏右侧点击「安装应用（PWA）」。

### 4.3 数据备份与迁移
- 所有数据存储在 `DATA_DIR/db.json`（每次写入自动通过 `.tmp` 原子替换，并保留上一版本 `db.backup.json`）。
- 正式扩大到多门店或高并发（如日均 500+ 单以上）时，建议将 `loadState/saveState` 替换为 SQLite（单店增强）或 PostgreSQL / MySQL（多店连锁）。

### 4.4 站长掌上极速处理页（企业微信工作台入口）
- 独立移动端地址：`https://<域名>/?mode=mobile`（无侧边栏、大按钮单手操作）。
- 在企业微信管理后台「应用管理 -> 自建应用 -> 应用主页」填入该地址，即可零审核让站长在手机端 3 秒核销收款码、处理异常挂起单、粘贴微信一句话智能建单与老客一键复购。
- 当送水工上报异常时，企业微信待办提醒会自动附带该手机直链。

---

## 5. 微信小程序开发、联调、打包与发布全流程

### 5.1 前期准备（微信公众平台）
1. 登录微信公众平台注册**企业主体微信小程序**（个人主体不支持微信支付和部分商业类目）。
2. 经营类目选择：`商家自营 -> 食品饮料 / 饮用水`。
3. 记录 **AppID** 与 **AppSecret**（`AppSecret` 只能配置在后端 `.env` 的 `WECHAT_MP_SECRET`，绝不能写进小程序前端代码）。
4. 在「开发管理 -> 开发设置 -> 服务器域名」将你的生产 HTTPS 域名加入 **`request` 合法域名**（如 `https://water.your-domain.com`）。

### 5.2 本地导入与真机联调
1. 下载安装**微信开发者工具**。
2. 选择「导入项目」，目录选本仓库的 **`miniprogram/`**（也可在管理后台「微信小程序」页点「导出完整源码包 JSON」还原）。
3. 打开 `miniprogram/project.config.json`，把 `appid` 改为你自己的真实 AppID。
4. 打开 `miniprogram/app.js`，将 `globalData.apiBaseUrl` 改为后端接口地址：
   - 本地联调：`http://127.0.0.1:3000/api`（微信开发者工具勾选「详情 -> 本地设置 -> 不校验合法域名」）
   - 真机调试 / 正式版：`https://water.your-domain.com/api`
5. 开发者工具中可完整测通：
   - **订水页**：输入手机号注册新会员（自动领 `WELCOME5` 券 + 50 积分）→ 查看余票/余额 → 选择水票/收款码/货到付款下单 → 后台自动派单。
   - **周期订阅页**：开启「每 3/7/14 天送 N 桶」自动配送 → 后台 30s 巡检到期自动生成「周期自动单」并推送企微；联调时可在后台模拟器点「立即触发一次」验证。
   - **充值页**：选择充值满赠套餐。
   - **订单/开票页**：查看派单进度并一键申请电子发票。

### 5.3 上传体验版 -> 提审 -> 正式发布
1. 取消勾选「不校验合法域名」，确认所有 `wx.request` 均走 HTTPS 合法域名且接口返回正常。
2. 点击开发者工具右上角 **「上传」**，填写版本号（如 `1.0.0`）和备注。
3. 登录微信公众平台「管理 -> 版本管理」，将刚上传的版本设为**体验版**，扫码让站长和 2~3 位熟客真实下单验收。
4. 验收通过后点击 **「提交审核」**，填写测试手机号账号供微信审核员登录查看。
   - **审核避坑提示**：首次未接入微信支付商户号前，先保留「水票抵扣 / 货到付款 / 收款码转账」，避免出现「无法拉起支付」导致驳回；接入真实微信支付后务必补充「用户协议与隐私政策弹窗」。
5. 审核通过后点击 **「发布」**，即可下载小程序二维码张贴到水桶桶身、饮水机和门头，引导老客户扫码注册并开启周期订阅。

---

## 6. 现场联合调试检查清单（Checklist）

- [ ] `GET https://<域名>/api/health` 返回 `ok: true`、`distReady: true`、`miniprogramReady: true`
- [ ] `npm run verify` 全部 11 项通过且无脏数据残留
- [ ] 企业微信群机器人填入真实 Webhook URL，点击「发送测试消息」群内真实收到消息
- [ ] 新增 1~2 位真实送水工（填入其真实 `wecomUserId` 和负责片区）
- [ ] 在「企微/短信/备份」页导出一次 `.json` 备份保存到 U 盘
- [ ] 微信小程序上传体验版，手机扫码实测：注册 -> 订阅 -> 下单 -> 送水工回单 -> 核销收款码 -> 开具电子票
- [ ] 设置生产环境变量 `ADMIN_API_TOKEN`，避免管理接口被公网未授权调用

---

## 7. 环境变量说明（对照 `.env.example`）

| 变量名 | 默认值 | 作用说明 |
| --- | --- | --- |
| `PORT` | `3000` | Express 服务监听端口 |
| `APP_URL` | 空 | 公网访问根地址（用于生成的 Windows `.bat` 启动器与小程序模板回调） |
| `DATA_DIR` | `<root>/data` | `db.json` 与滚动备份 `db.backup.json` 的持久化目录 |
| `ADMIN_API_TOKEN` | 空 | 设置后，敏感管理接口强制校验 `Authorization: Bearer <token>` |
| `WECOM_WEBHOOK_URL` | 空 | 服务端默认企业微信群机器人 Webhook 地址（官方域名白名单校验） |
| `SMS_ACCESS_KEY_ID` / `SMS_ACCESS_KEY_SECRET` | 空 | 接入阿里云/腾讯云真实短信 SDK 时使用（仅服务端） |
| `WECHAT_MP_APPID` / `WECHAT_MP_SECRET` | 空 | 正式环境后端 `wx.login` 换取 `openid` 时使用（严禁暴露至前端） |
| `GEMINI_API_KEY` | 空 | 运行环境预留变量 |

---

## 8. 后端 REST API 速查表

> 所有写操作返回最新完整 `{ state, ... }` 以保持多端状态即时一致；未知 `/api/*` 路径统一返回 JSON `404`。

| 分组 | 方法与路径 | 说明 |
| --- | --- | --- |
| 系统与备份 | `GET /api/health` | 健康探针（模式、`distReady`、企微状态等） |
| 系统与备份 | `GET /api/bootstrap` | 拉取全量初始业务状态 |
| 系统与备份 | `POST /api/reset-demo` | 重置为默认单旗舰店演示快照 |
| 系统与备份 | `PATCH /api/settings` | 更新旗舰店基础设置 |
| 系统与备份 | `GET /api/backup/export` · `POST /api/backup/restore` | 导出/恢复数据库 JSON 快照 |
| 门店与会员 | `POST /api/stations` | 新增分站/门店 |
| 门店与会员 | `POST /api/members` · `DELETE /api/members/:id` | 新增/删除会员 |
| 门店与会员 | `POST /api/members/import` | Excel 解析后批量导入历史会员 |
| 门店与会员 | `PATCH /api/members/:id/barrels` | 客户欠桶登记与收桶平账 |
| 门店与会员 | `POST /api/mp/register` | 小程序会员自主注册 / 手机号直登 |
| 周期订阅 | `GET / POST /api/subscriptions` | 查询 / 创建周期自动送水订阅 |
| 周期订阅 | `PATCH / DELETE /api/subscriptions/:id` | 启停/修改/删除订阅 |
| 周期订阅 | `POST /api/subscriptions/:id/trigger` | 立即触发一次订阅自动派单 |
| 送水工 | `POST /api/couriers` · `PATCH /api/couriers/:id/status` | 绑定送水工与切换在岗状态 |
| 订单全链路 | `POST /api/orders` | 创建订单（含自动派单、建档与企微推送） |
| 订单全链路 | `POST /api/orders/simulate-call` | 模拟来电一键触发全自动流转 |
| 订单全链路 | `PATCH /api/orders/:id/dispatch` · `POST /api/orders/:id/escalate` | 手动派单/改派 与 超时升级转派 |
| 订单全链路 | `PATCH /api/orders/:id/accept` · `deliver` · `receipt` | 送水工接单、出发配送与回单记空桶 |
| 订单全链路 | `PATCH /api/orders/:id/exception` · `cancel` | 上报/闭环异常 与 取消订单退回资产 |
| 订单全链路 | `POST /api/orders/:id/verify-qr` | 核销静态收款码转账到账 |
| 财务与开票 | `PATCH /api/orders/:id/reconcile` · `POST /api/finance/reconcile-batch` | 单笔/批量财务对账核销 |
| 财务与开票 | `POST /api/invoices` | 开具电子普通发票 / 增值税专用发票 |
| 库存与营销 | `PATCH /api/inventory/:productId` | 满桶/空桶补货、盘点与报损 |
| 库存与营销 | `POST /api/recharge` · `POST /api/points/redeem` | 会员储值充值 与 积分兑换 |
| 库存与营销 | `POST /api/coupons` · `POST /api/coupons/:id/issue` | 新建优惠券 与 定向群发 |
| 集成与下载 | `PATCH /api/automation/:id` · `PATCH /api/integrations` | 自动化规则阈值 与 企微/短信配置 |
| 集成与下载 | `POST /api/wecom/test-webhook` · `POST /api/sms/send` | 企微 Webhook 测试与短信发送 |
| 集成与下载 | `GET /api/download/windows-launcher` | 下载 Windows `.bat` 独立应用启动器 |
| 集成与下载 | `GET /api/download/miniprogram-template` | 导出原生微信小程序源码包 JSON |

---

## 9. 推送到 GitHub 与协作注意事项

1. 确认 **`.gitignore`** 已忽略 `node_modules/`、`dist/`、`dist-server/`、`.env` 以及本地敏感备份文件，严禁提交真实 `WECOM_WEBHOOK_URL`、`ADMIN_API_TOKEN`、`WECHAT_MP_SECRET` 或真实客户隐私数据。
2. 分享到公开仓库前，建议先在系统内执行一次干净状态重置，或确保 `data/db.json` 仅包含演示用假数据。
3. 提 PR / 演示前统一执行：`npm run lint && npm run build && npm run verify`。

---

## 10. 常见问题排查（FAQ）

1. **`npm run build` 后执行 `npm start` 报 404 或数据不见了？**
   - 检查启动日志打印的 `(data: ...)` 路径，确保部署时设置固定 `DATA_DIR`（如 `/var/data/qingquan`），并确认已先执行 `npm run build`。
2. **微信开发者工具报错 `request:fail url not in domain list`？**
   - 调试期在工具右上角「详情 -> 本地设置」勾选「不校验合法域名」；上线前必须在微信公众平台配置 HTTPS 的 `request` 合法域名。
3. **企业微信测试消息提示沙箱模式，没有发到群里？**
   - 必须填写官方群机器人地址（`https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=...`）并勾选「启用真实 Webhook HTTP POST 推送」，点击「保存企微配置」后再点测试。出于安全考虑，后端会拒绝非官方域名。
4. **公网部署后如何保护管理后台接口？**
   - 在服务器 `.env` 中设置强随机字符串 `ADMIN_API_TOKEN=<随机密钥>`，管理端请求需携带 `Authorization: Bearer <token>`（`GET /api/health` 与小程序会员端接口保持可访问）。建议同时在 Nginx 层启用 Basic Auth 或 IP 白名单作为门店管理后台的双重保护。
5. **交互设计约定（二次开发必读）**
   - **选会员场景**：统一复用 `src/components/MemberSearchSelect.tsx`（支持手机尾号 4 位高亮置顶筛选与无结果一键转新客），避免退回原生 `<select>`。
   - **弹窗/抽屉**：统一支持显式关闭按钮、点击遮罩空白处关闭与全局 `Escape` 关闭。
   - **打印/导出 PDF**：新增全屏弹窗或侧边栏容器需配合 `.no-print` 类名，防止 A4 打印时背景穿帮。

