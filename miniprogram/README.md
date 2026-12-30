# 音昱 Wellness 会员与员工工作台小程序

原生微信小程序（无构建步骤、无第三方依赖），直接用微信开发者工具打开 `miniprogram/` 目录即可运行。

## 一、本地跑起来（开发者工具）

1. **选择接口环境**：默认所有环境都请求线上 `https://wb.tsaopc.cn`，无需启动本机后端。只有本机联调时才运行 `./dev-start.sh`（或 `npm run dev:api`），并临时把 `config.js` 的 `USE_LOCAL_BACKEND` 改为 `true`；上传前必须恢复为 `false`。

2. **打开开发者工具**：导入项目 → 目录选 `miniprogram/`。项目里已填好本场馆的小程序 AppID
   （`project.config.json` 的 `appid`），导入后直接用自己的账号打开即可；要用测试号也行，导入时改成「测试号」。

3. **本机联调时关闭域名校验**：右上角「详情 → 本地设置 → 不校验合法域名、TLS 版本以及 HTTPS 证书」打勾。
   仓库里 `project.config.json` 已经预置 `"urlCheck": false`；使用线上域名时无需依赖这个开发选项。

4. **编译运行**：首页是四个快捷入口与今日团课；底栏四个 Tab 是「首页 / 课表 / 我的 / 设置」，
   场馆名称、地址与电话放在「设置」页（地址可跳转导航、电话可跳转拨号）。

### 短信验证码怎么拿

接口响应里**不再回显验证码**。开发模式（后端 `SMS_DEV_MODE=true` 且未接短信网关）下，验证码写在后端本地日志
`backend/data/dev-sms.log`，登录页只提示去哪看；既没接短信网关又没开开发模式时，接口直接返回
「短信通道未启用」，这条登录通道关闭。生产环境接了短信通道后，验证码只走短信。

## 二、目录结构

```
miniprogram/
├── app.js / app.json / app.wxss   小程序入口、全局样式与设计变量
├── config.js                      接口域名配置（唯一需要按环境改的文件）
├── project.config.json            开发者工具项目配置（urlCheck=false）
├── sitemap.json
├── utils/
│   ├── api.js                     wx.request 封装：会员/员工独立令牌、超时、401 与二进制下载
│   ├── staff.js                   员工能力、扫码、课程与预约显示工具
│   └── format.js                  日期、金额、状态文案
└── pages/
    ├── home/      首页：四个快捷入口、今日团课与 5D、我的预约
    ├── schedule/  课表：团课 / 5D 筛选（默认团课）、教练照片、日期切换
    ├── me/        我的：个人信息与快捷入口、我的预约、我的卡
    ├── settings/  设置：场馆信息、语言、微信订阅消息、员工工作台入口
    ├── login/     会员微信一键登录或手机号 + 验证码登录
    ├── code/      出示会员动态码或扫描课程码签到
    ├── cards/     历史卡预约页（会员端入口已关闭，保留兼容）
    ├── guides/    引导者与课程介绍
    ├── staff-login/   员工绑定手机号 + 短信验证码登录
    ├── staff/         员工工作台与今日课程
    ├── staff-scan/    会员码签到、卡预约电子码预览与核销、私教营收
    ├── staff-session/ 课程名单、课程码、代约、签到、撤销与爽约
    ├── staff-members/ 会员搜索、建档、有效卡、提醒与课后跟进
    └── staff-retail/  零售购物车、结算、销售撤销与出入库登记
```

## 三、功能对照

| 功能 | 使用的接口 |
| --- | --- |
| 场馆信息 / 引导者 / 卡产品 | `GET /api/public/bootstrap` |
| 设置页的场馆名称、地址、电话与坐标 | `GET /api/public/branding` |
| 团课与 5D 列表（预约） | `GET /api/public/sessions`、`POST /api/public/bookings` |
| 取消预约 | `DELETE /api/public/bookings/{id}` |
| 微信一键登录 / 绑定手机号 | `POST /api/public/auth/wechat/login`、`POST /api/public/auth/wechat/bind-phone` |
| 会员资料摘要 / 预约与交易分页 | `GET /api/public/me/summary`、`GET /api/public/me/bookings`、`GET /api/public/me/transactions` |
| 兼容旧客户端的完整会员资料 | `GET /api/public/me` |
| 修改姓名、生日 | `PATCH /api/public/me/profile` |
| 上传/更换照片 | `POST /api/public/me/photo` |
| 更换手机号 | `POST /api/public/me/phone/code`、`POST /api/public/me/phone` |
| 签到二维码 | `GET /api/public/me/check-in-code`、`GET /api/public/me/check-in-code.png` |
| 扫前台课程码自助签到 | `POST /api/public/check-in/scan` |
| 卡预约 / 取消预约 | `POST /api/public/orders`、`DELETE /api/public/orders/{id}` |
| 卡预约核销二维码 | `GET /api/public/orders/{id}/code.png` |
| 微信订阅消息选项与授权 | `GET /api/public/me/notification-options`、`POST /api/public/me/subscriptions` |
| 员工短信登录 | `POST /api/auth/sms/send-code`、`POST /api/auth/login-sms` |
| 员工工作台、课程与双向签到 | `GET /api/staff/workbench`、`GET /api/staff/sessions`、`POST /api/staff/check-in/scan` |
| 课程名单、代约与撤销 | `GET /api/staff/sessions/{id}`、`POST /api/staff/sessions/{id}/bookings`、`POST /api/staff/bookings/{id}/undo-check-in` |
| 会员建档与课后记录 | `POST /api/staff/members`、`POST /api/staff/members/{id}/records` |
| 卡预约预览与核销、私教营收 | `GET /api/staff/orders/preview`、`POST /api/staff/orders/redeem`、`POST /api/staff/bookings/{id}/revenue` |
| 零售结算、撤销与出入库 | 复用 `/api/admin/retail/*` 既有接口 |

## 四、员工工作台本地验收

1. 确认员工账号已在后台绑定手机号，并给教练档案关联对应员工账号；开发短信验证码仍从 `backend/data/dev-sms.log` 读取。
2. 进入「设置」最底部「员工工作台」，用员工绑定手机号登录。会员登录态与员工登录态互不影响，退出员工账号不会退出会员。
3. 前台账号可扫码签到、代客预约、取消签到、处理爽约、核销卡预约和结算零售；教练只能查看本人课程、签到本人团课并填写相关会员的课后记录。
4. 双向签到分别测试：员工扫会员动态码；员工在课程名单里展示课程码，会员在「到店签到」页点「扫课程码签到」。重复扫码不得重复扣次，多课候选必须先选课程。
5. 私教/评估签到后继续确认消课营收；重复入账应返回 409。取消签到后核对卡权益返还与营收冲销。
6. 会员端不再展示卡预约与产品预约入口；历史电子码仍可由员工扫码核对会员、产品和金额并完成开卡，同一订单不能重复核销。
7. 零售结算后核对库存和流水，撤销后核对库存退回；再登记一笔入库、出库或报损，确认库存实时变化。
8. 管理员在「系统设置 → 场馆与预约 → 微信订阅消息模板」填写测试模板后，分别在确认预约、取消预约和预约购卡时检查微信原生授权弹窗。会员之后在小程序右上角「…」→「设置」→「订阅消息」管理接收方式。模板字段约定见 `docs/API.md` 第 23.19 节；未配置、拒绝授权或保存授权失败均不影响业务与短信。

## 五、发布上线（一步步照着做）

### 第 0 步 · 先把后端准备好（线上环境）

小程序的所有数据都来自现有 FastAPI 后端，线上后端必须满足：

| 项目 | 要求 | 环境变量 |
| --- | --- | --- |
| 令牌密钥 | 必须改成自己的随机值，**不能沿用默认值** | `JWT_SECRET` |
| 短信验证码 | 关掉开发模式（开发模式会把验证码直接回在接口里），接通短信通道 | `SMS_DEV_MODE=false`、`SMS_XINXINYUN_SP_ID`、`SMS_XINXINYUN_PASSWORD_MD5` |
| 演示数据 | 不要往线上库里写演示数据 | `SEED_DEMO_DATA=false` |
| 数据库 | 用 `DATABASE_URL` 指向正式库 | `DATABASE_URL` |
| 站点 | 由 Nginx 把 `https://你的域名` 反代到后端 `38734`，证书链完整 | — |

### 第 1 步 · 公众平台先备齐三样东西

1. **小程序备案**：微信公众平台「设置 → 基本设置 → 小程序备案」，未备案无法提审发布。
2. **主体认证与类目**：企业主体需完成认证；类目按实际经营选（健身/瑜伽类目），
   本小程序提供会员预约、双向签到、卡预约到店核销及员工现场管理，**不涉及微信支付**，不需要开通支付类目。零售结算仍表示现场收款，不由微信代收。
3. **用户隐私保护指引**：「设置 → 用户隐私保护指引」里声明会收集的信息——
   **手机号**（会员自己输入，用于登录与换号）、**照片**（会员自选，用于会员档案）。
   未声明的话，正式版里上传照片会被平台拦下。

### 第 2 步 · 配服务器域名

「开发管理 → 开发设置 → 服务器域名」，把生产 API 域名加到：

- **`request` 合法域名** —— 所有接口调用走这个（`wx.request`）。
- **`uploadFile` 合法域名** —— 会员上传照片走这个（`wx.uploadFile`），**容易漏**。

要求：必须 `https`、**已备案**、证书链完整受信任、**不能是 IP 或 localhost**。
若域名带端口（如 `https://x.com:8443`），要勾选「端口」并如实填写，URL 里也要写上端口。

### 第 3 步 · 核对代码里的接口地址

`miniprogram/config.js`：

```js
const PROD_API_BASE = "https://你的域名";
const USE_LOCAL_BACKEND = false;
```

默认开发、预览、体验、审核和正式包都走 `PROD_API_BASE`。本机联调才临时把 `USE_LOCAL_BACKEND` 改为 `true`，使用 `DEV_API_BASE`（默认 `http://127.0.0.1:38734`）并在开发者工具里勾「不校验合法域名」；上传前必须恢复 `false`。

### 第 4 步 · 用开发者工具上传

1. 微信开发者工具导入 `miniprogram/` 目录（用本场馆 AppID）。
2. 右上角「详情 → 本地设置」里的 **「不校验合法域名…」在上传版本里不用管**，它只影响本地调试；
   正式版一律走白名单。
3. 点右上角 **「上传」**，填版本号（如 `1.0.0`）与版本描述。

### 第 5 步 · 提审与发布

1. 公众平台「管理 → 版本管理」→ 看到刚上传的版本 → **提交审核**。
2. 审核期间留意「审核反馈」，被驳回按意见改代码 → 重新上传 → 再提审。
3. 审核通过后回到「版本管理」→ **发布**（可立即发布或定时发布），会员在微信里搜小程序名即可使用。

### 第 6 步 · 发布后自检

- 首次进入：首页四个快捷入口与今日团课是否正常显示，「设置」页的场馆信息（名称、地址、电话）是否完整；
- 「设置」页点地址能否唤起地图导航（需在后台「系统设置 → 场馆资料」填好场馆经纬度，否则会复制地址）、点电话能否唤起拨号；
- 「我的」页头像能否点击上传或更换照片，底部三个快捷入口（更换手机号 / 到店签到 / 退出登录）是否正常；
- 微信一键登录、手机号验证码登录是否都能完成；
- 预约 → 取消是否正常；
- 「到店签到」二维码能否显示，员工手机与前台扫码设备能否签到；会员扫课程码是否只能签到本人预约；
- 前台代约、卡预约预览核销、私教营收、零售结算与撤销是否与后台数据一致；教练是否只能操作本人团课；
- 会员卡预约核销码、历史分页、微信通知授权是否正常；未配置模板时短信是否不受影响；
- 上传照片是否成功（隐私授权弹窗是否正常出现）。

另外提醒：`project.private.config.json` 是开发者工具为本机生成的本地设置文件（个人偏好、编译缓存等），
已加入 `.gitignore`，不随代码提交。

## 六、已知的取舍

- 签到二维码由服务端直接渲染成 PNG 返回，小程序端不做二维码编码，依赖少、也避免引入 npm 构建。
  二维码里的内容与 `GET /api/public/me/check-in-code` 返回的 `token` 完全一致（用 `X-Check-In-Token` 请求头带过去），
  有效期 60 秒，页面到期自动换一张；旧二维码临时文件会清理，不会长期累积。
- 会员自助约课展示 `course_type=group,5d` 的课程，仅提供团课 / 5D 筛选并默认显示团课；私教与评估由前台预约，移动消课后还需确认营收。教练移动端仅签到本人团课。
- 场馆坐标存在后台「系统设置 → 场馆资料」的经纬度两栏；没填坐标时点地址会把地址复制到剪贴板，不会报错。
- 线上预约会员卡只支持 5000 元以内且开启了「线上可售」的产品，其余提示联系前台，与后端 `POST /api/public/orders` 的口径一致。
