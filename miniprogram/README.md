# 音昱 Wellness 会员端小程序

原生微信小程序（无构建步骤、无第三方依赖），直接用微信开发者工具打开 `miniprogram/` 目录即可运行。

## 一、本地跑起来（开发者工具）

1. **先起后端**（小程序所有数据都来自现有 FastAPI 后端，不另起服务）：

   ```bash
   ./dev-start.sh          # 或只起后端：npm run dev:api
   ```

   后端监听 `http://127.0.0.1:38734`。

2. **打开开发者工具**：导入项目 → 目录选 `miniprogram/`。项目里已填好本场馆的小程序 AppID
   （`project.config.json` 的 `appid`），导入后直接用自己的账号打开即可；要用测试号也行，导入时改成「测试号」。

3. **关闭域名校验**：右上角「详情 → 本地设置 → 不校验合法域名、TLS 版本以及 HTTPS 证书」打勾。
   仓库里 `project.config.json` 已经预置 `"urlCheck": false`，导入后一般已经是关闭状态。

4. **编译运行**：首页会显示场馆信息与今日团课；底栏三个 Tab 是「首页 / 课表 / 我的」。

### 短信验证码怎么拿

开发模式下后端不真发短信，验证码会直接在接口响应里回传（`dev_code`），登录页会把它显示出来。
生产环境接了短信通道后，页面上的这行提示自然不会出现。

## 二、目录结构

```
miniprogram/
├── app.js / app.json / app.wxss   小程序入口、全局样式与设计变量
├── config.js                      接口域名配置（唯一需要按环境改的文件）
├── project.config.json            开发者工具项目配置（urlCheck=false）
├── sitemap.json
├── utils/
│   ├── api.js                     wx.request 封装：令牌、超时、中文错误提示、二进制下载
│   └── format.js                  日期、金额、状态文案
└── pages/
    ├── home/      首页：场馆信息、今日团课、我的预约
    ├── schedule/  课表：日 / 周 / 月视图，扫码签到
    ├── me/        我的：个人信息、我的预约、我的卡、购卡申请
    ├── login/     手机号 + 验证码登录
    ├── code/      会员动态签到二维码（60 秒过期，自动刷新）
    ├── cards/     选购会员卡（线上申请 → 到店核销开卡）
    └── guides/    引导者与课程介绍
```

## 三、功能对照

| 功能 | 使用的接口 |
| --- | --- |
| 场馆信息 / 引导者 / 卡产品 | `GET /api/public/bootstrap` |
| 团课列表（预约） | `GET /api/public/sessions`、`POST /api/public/bookings` |
| 取消预约 | `DELETE /api/public/bookings/{id}` |
| 会员资料 / 预约 / 卡 / 订单 | `GET /api/public/me` |
| 修改姓名、生日 | `PATCH /api/public/me/profile` |
| 上传/更换照片 | `POST /api/public/me/photo` |
| 更换手机号 | `POST /api/public/me/phone/code`、`POST /api/public/me/phone` |
| 签到二维码 | `GET /api/public/me/check-in-code`、`GET /api/public/me/check-in-code.png` |
| 扫前台课程码自助签到 | `POST /api/public/check-in/scan` |
| 购卡申请 / 取消申请 | `POST /api/public/orders`、`DELETE /api/public/orders/{id}` |

## 四、发布到线上前必须改的两处

1. **`miniprogram/config.js` 的 `API_BASE`**：改成 Nginx 转发出去的 `https://` 域名，**不要带端口**
   （微信的「服务器域名」里没配端口时，URL 里也不能出现 `:443`）。
2. **微信公众平台 → 开发管理 → 开发设置 → 服务器域名**：把同一个域名加进 `request` 与 `downloadFile` 白名单。
   域名必须已备案、证书链完整且受信任、且不能是 IP 或 localhost。

另外提醒：`project.private.config.json` 是开发者工具为本机生成的本地设置文件（个人偏好、编译缓存等），
已加入 `.gitignore`，不随代码提交。

## 五、已知的取舍

- 签到二维码由服务端直接渲染成 PNG 返回，小程序端不做二维码编码，依赖少、也避免引入 npm 构建。
  二维码里的内容与 `GET /api/public/me/check-in-code` 返回的 `token` 完全一致（用 `X-Check-In-Token` 请求头带过去），
  有效期 60 秒，页面每 30 秒自动换一张。
- 团课只展示 `course_type=group` 的课程；私教与评估类课程仍走前台预约。
- 线上购卡只支持 5000 元以内且开启了「线上可售」的产品，其余提示联系前台，与后端 `POST /api/public/orders` 的口径一致。
