# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 项目概述

音昱 Wellness（Yinyu Wellness）场馆预约管理系统。会员端（公开预约 + 扫码签到）+ 员工后台（排课、会员、财务、报表、运维）+ 开放 API + 微信小程序。

技术栈：**React 19 + TypeScript + Vite 6** 前端，`src/`；**FastAPI + SQLAlchemy 2.0 + SQLite** 后端，`backend/app/`；**微信小程序原生**（WXML/WXSS/JS），`miniprogram/`。UI 为手写 CSS（`src/styles.css`），无 CSS 框架、无组件库。PDF 由 reportlab 生成，短信走欣欣云网关，令牌用 PyJWT 签发。

## 常用命令

```bash
# 一键启动（建 venv、装依赖、起前后端，日志写入 .dev/）
./dev-start.sh          # 会员端 http://127.0.0.1:38733  后台 http://127.0.0.1:38733/login
./dev-stop.sh

# 分别启动
npm run dev             # 前端 38733，strictPort
npm run dev:api         # 后端 38734（cd backend && uvicorn app.main:app --reload）
npm run build           # tsc -b && vite build —— 唯一的自动化检查（类型检查）
npm run preview         # 预览 dist，端口 38735
npm start               # 后端 38734，0.0.0.0

# 后端依赖（venv 位于 backend/.venv）
backend/.venv/Scripts/python -m pip install -r backend/requirements.txt
```

端口约定：前端 38733 / 后端 38734 / preview 38735。Vite 把 `/api` 与 `/uploads` 代理到 `http://127.0.0.1:38734`。

**没有测试框架，也没有 lint 配置。** `npm run build` 里的 `tsc -b` 是唯一的自动化质量闸门（`strict` + `noUnusedLocals` + `noUnusedParameters`，因此未使用的变量会导致构建失败）。后端改动靠手动验证：`curl` 接口或启动后端看日志。

`docs/API.md` 是 API 文档的**唯一来源**；改完接口后运行 `python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（脚本从 Markdown 解析 `#### GET /path` 形式的标题生成页面，缺标题会直接抛错）。

## 架构要点

### 单体部署形态

生产环境是**一个进程**：后端在 `dist/` 存在时把构建产物挂载为 SPA（`SPAStaticFiles`，非 API 路径的 404 回落到 `index.html`），并单独挂载 `/uploads`。所以 `npm run build` 的产物由 FastAPI 直接伺服，不需要额外的静态服务器。

### 数据层：无 Alembic，靠启动时改表

`backend/app/database.py:ensure_schema()` 在每次启动时用 `ALTER TABLE ... ADD COLUMN` 补齐缺失列；`ensure_constraints()` 建两个 SQLite 部分唯一索引（同一会员同一节课只能有一条活跃预约；同一预约的营收流水序号唯一）。

**新增数据库列时必须改两处**：`backend/app/models.py` 里的 ORM 模型，以及 `ensure_schema()` 的 `additions` 字典（否则已有库不会自动获得该列）。**注意 `ensure_schema` 只补列、不补索引**：`models.py` 里新加的 `index=True` 对已有库无效，需要在 `ensure_constraints()` 里一并补建。

数据库文件默认 `backend/data/wellness.db`（已 gitignore）。可用环境变量 `DATABASE_URL` 覆盖。

### 软删除与回收站

所有业务表继承 `SoftDeleteMixin`（`deleted_at` / `deleted_by` / `deleted_state_json`），删除不是 `DELETE` 而是软删除 + 把 `active/status/visible` 快照进 `deleted_state_json`。回收站逻辑集中在 `backend/app/recycle_service.py`：按资源类型做删除前校验（`_validate_delete`）与恢复前冲突校验（`_validate_restore`），保留 180 天后才允许彻底删除。新增可删除实体时，要在 `RESOURCE_MODELS` / `RESOURCE_LABELS` / `_title` / `_subtitle` 四处登记，并在 `backend/app/permissions.py` 的 `RESOURCE_CAPABILITIES` 里声明“删除该类数据所需的能力”。

### 预约与消课的核心语义

**预约只占席位，签到才扣权益。** 这是全系统最重要的约定：

- `ClassSession.reserved_count` 是席位计数器，`create_booking` 用条件 UPDATE（`reserved_count < capacity`）原子占位，`_release_session_slot` 在取消时归还。
- `transition_booking()` 是预约状态的唯一入口，动作有 `check_in` / `undo_check_in` / `complete` / `cancel` / `no_show`。
- 消课在 `consume_booking()`：优先用会员卡（自有卡或家庭共享卡，`find_available_card`），没有卡才用体验券。扣减走**乐观锁**——`member_cards` / `experience_vouchers` 有 `version` 列，UPDATE 语句带上 `WHERE version = 旧值`，影响行数不为 1 就抛 409。
- 撤销签到 / 取消预约会通过 `restore_consumption()` 返还卡次数或体验券次数。
- 爽约（`no_show`）会给会员打上 `no_show_blocked_until`，公开预约接口会拦截。

改预约相关逻辑时不要直接改 `booking.status`，一律走 `transition_booking`，否则权益返还和营收冲销会漏掉。

### 权限

权限按**能力（capability）**而不是角色名判定，矩阵有两份且必须同步，另有一层可编辑覆盖：

- 后端 `backend/app/permissions.py` —— 默认矩阵的事实来源。`CAPABILITY_GROUPS` 定义 20 项能力，`ROLE_CAPABILITIES` 定义 5 个角色（`admin` / `finance` / `frontdesk` / `teacher` / `viewer`）各自拥有的能力，`RESOURCE_CAPABILITIES` 声明每类可回收资源删除所需的能力。
- 前端 `src/lib/permissions.ts` —— 镜像矩阵，`hasCapability(role, capability, granted?)` 优先用服务端下发的 `user.capabilities`，缺失时回退本地 `ROLE_CAPABILITIES`；组件里用 `useCan("members.write")`。
- **可编辑覆盖**：`role_permissions` 表（后台「系统设置 → 账号权限」）只存与默认矩阵不同的差异项，`effective_capabilities()` 在有覆盖行时**完全忽略默认矩阵**；`load_overrides()` 启动时载入内存缓存，保存时刷新。改默认矩阵时不用管这张表，但要注意 `PUT /api/admin/role-permissions` 是「全删再按 payload 写」，少传一个角色会让该角色静默回到默认权限。

**改权限时两边都要改**，并同步 `docs/API.md` 第 1.4 节的能力矩阵表。

两套鉴权并存，可在 `backend/app/deps.py` 看到：

1. **JWT Bearer**（员工与会员）。token 的 `sub` 带前缀区分身份：`staff:<user_id>` 或 `member:<member_id>`；`get_current_user` / `get_current_member` 分别解析。接口层用能力门 `require_capability("…")` 派生的依赖项：`require_dashboard`、`require_bookings_view/write`、`require_members_view/write`、`require_records_write`、`require_cards_write`、`require_revenue`、`require_catalog_view/write`、`require_products_view/write`、`require_finance_view`、`require_finance`、`require_reports`、`require_recycle_view/write`、`require_settings_view/write`。**新增接口不要再引入 `require_admin` / `require_read` 这类按角色名写死的依赖**，直接复用对应能力门。
2. **API Key**（`X-API-Key: yyk_...`），仅限开放 API，带 scope（`read` / `members:write` / `bookings:write` / `schedule:write` / `catalog:write` / `finance:write` / `settings:write` / `maintenance:write`）。scope 是**按请求路径**映射的（`required_api_key_scope`），新增受保护端点时必须同步更新这个映射，否则 API Key 会以"不支持此接口"被拒。GET 默认算 `read`，但 `SENSITIVE_GET_SCOPES` 里登记的敏感只读接口（备份、会员附件、整包导出、系统设置、员工账号、操作日志、API Key 列表）要求对应的**写**范围——新增会一次性吐出大量敏感数据的 GET 时必须登记进去。`X-API-Key` 与 Bearer 不能同时使用；API Key 不能用于改密码、查询自身信息、恢复数据库和清除数据（`require_interactive_admin`）。

前端令牌存在 localStorage：员工 `wellness_staff_token`，会员 `wellness_member_token`。前端 API 封装在 `src/lib/api.ts`（`apiFetch` / `downloadFile` / `viewFile`）。

后台侧边栏（`src/layouts/AdminLayout.tsx`）用声明式 `navSections()` 描述分组与子项，按能力过滤；路由守卫在 `src/App.tsx` 的 `Protected` 组件里用同一套能力判定。

### 财务口径

`backend/app/finance_service.py` 区分四套口径，报表与导出都基于它：

- **现金实收** `cash_received` —— 由 `Transaction.cash_basis` 控制。
- **确认营收** `recognized` —— 由 `Transaction.revenue_mode` 控制：`none`（不入营收，私教/评估购卡强制此项）、`immediate`（购卡时全额确认，团课卡默认）、`amortized`（按天均摊，365 天年卡/组合套餐默认）。
- **年度营收** / **私教营收** —— 私教按实际消课确认，通过 `create_consumption_revenue` 在签到后单独入一笔 `kind="consumption"` 的流水；撤销签到时由 `reverse_booking_revenue` 生成负数 `kind="consumption_reversal"` 冲销。
- 流水 `kind`：`purchase` / `upgrade` / `manual` / `refund` / `consumption` / `consumption_reversal`。购买、升卡、退款流水是审计凭据，**不允许进回收站删除**（`recycle_service._validate_delete` 会拦截）。

### 动态二维码签到

`backend/app/checkin_service.py` 实现双向扫码，代码是 HMAC 签名而非 JWT：

- **会员码**（前缀 `YYM1`）：会员端展示，前台扫码签到。60 秒过期、30 秒后需刷新。
- **课程码**（前缀 `YYS1`）：前台展示，会员扫码签到，只签到本人该课的预约。
- 签到窗口是开课前 30 分钟到课程结束（`assert_check_in_window`）。
- 重复扫码幂等，只提示"已签到"不重复扣课。同一会员同时段多节课会返回 `requires_selection` 让前台先选。

### 后台计划任务

`backend/app/scheduler.py` 起一个守护线程，每 20 秒轮询：按 `BackupPlanSettings` 的时间点自动备份并清理旧备份，同时调用 `send_due_reminders` 发到期提醒。

### 员工登录安全

员工账号密码登录（`POST /api/auth/login`）走三道可配置开关，全部存放在 `app_settings`（后台「系统设置 → 场馆与预约 → 登录安全」）：

- `captcha_enabled`（默认开）：需要 `GET /api/auth/captcha` 的 `captcha_id` + `captcha_text`。实现见 `backend/app/captcha_service.py`（Pillow 绘制，挑战存内存、一次一用、5 分钟过期）。
- `mfa_enabled`（默认关）：口令通过后还要短信验证码，换令牌走 `POST /api/auth/login-mfa`。挑战存 `backend/app/mfa_service.py`（内存，单进程部署足够）。
- `demo_login_enabled`（数据库默认开，但**环境变量默认强制关闭**）：登录页预填 `admin / admin123`；`LOGIN_DEMO_CREDENTIALS` 默认 `0`（强制关闭），`dev-start.sh` 里显式设为 `1` 才跟随后台设置（`backend/app/runtime_flags.py`）。
- 登录页据此渲染的开关由公开接口 `GET /api/public/app-config` 下发（`demo_login`、`captcha`）。

**验证码永远不由接口回显。** `send_otp()` 在短信网关未启用时：开了 `SMS_DEV_MODE` 就用固定 `SMS_DEV_CODE` 并把验证码追加到 `backend/data/dev-sms.log`（响应里只带 `dev_mode: true`）；没开就直接返回 503「短信通道未启用」，等于关掉这条登录通道。接口响应、前端、小程序里都不应再出现 `dev_code`。

### 微信小程序

`miniprogram/` 是微信原生小程序（会员约课与签到 + 员工工作台），会员走 `/api/public/*`，员工走 `/api/staff/*` 与按能力开放的 `/api/admin/*`。员工令牌与会员令牌分开保存；教练通过 `Teacher.user_id` 限制为本人团课签到和相关会员跟进。

- 微信一键登录在 `backend/app/wechat_service.py`：`WX_APPID` + `WX_SECRET` 两个都配了才开放（`GET /api/public/app-config` 的 `wechat_login`）；`session_key` 缓存与票据都在进程内存里。手机网页仅使用短信登录，不再提供微信验证。订阅消息在 `wechat_message_service.py`，模板 ID 在后台系统设置维护，授权与发送日志落库。
- 接口地址按环境切换在 `miniprogram/config.js`；中英双语词条在 `miniprogram/utils/i18n.js`；隐私授权在 `miniprogram/utils/privacy.js`。
- 发布流程与待办见 `miniprogram_todo.md` 与 `docs/MINIPROGRAM_RELEASE.md`（备案、认证、设为体验版、提审都是人工动作）。

### 生产部署自检

`WELLNESS_ENV=production` 时，启动阶段会跑 `backend/app/production_guard.py:assert_production_ready()`，以下任一项不合规就**拒绝启动**：未显式设置 `JWT_SECRET`、`SMS_DEV_MODE=true`、`LOGIN_DEMO_CREDENTIALS` 不为 `0`、`SEED_DEMO_DATA=true`、仍有账号停在种子口令上。生产模式下 `seed.py` 给初始账号的是随机口令（只打印一次），忘记时用 `backend/scripts/reset_admin_password.py` 重置。

`JWT_SECRET` 没配时不再回退固定默认值，而是生成随机密钥存在 `backend/data/.jwt_secret`（重启不掉线，换机器必须显式设置）。**部署必须是单 worker**：图片验证码、MFA 挑战、微信 `session_key`、微信接口调用凭证、权限覆盖表都在进程内存里。

安全响应头（CSP / `X-Frame-Options` / `nosniff` / `Referrer-Policy` / `Permissions-Policy` / HTTPS 下的 HSTS）由 `main.py` 的 `security_headers_middleware` 统一加；`CSP_POLICY` 环境变量可覆盖策略，`CSP_REPORT_ONLY=1` 可先观察不拦截。

数据库恢复（`/api/admin/maintenance/restore-db/*`）要求管理员登录会话 + 原样输入确认口令「恢复数据库」，恢复期间会暂停调度线程并重载权限/类别缓存。


## 代码风格约定

- **用户可见文案全部中文**（前端界面文案 + 后端 `HTTPException` 的 `detail`）。新增错误提示直接写中文。
- **前端 JSX 极度紧凑**，大量单行表达式、链式 `.then()`、三元内联，这是本仓库的既有风格，不要重排成多行。
- 后端请求体统一用 `payload: dict = Body(...)` 自由字典 + `clean_payload(payload, FIELDS)` 白名单过滤，而不是 Pydantic 模型。
- 响应统一经 `backend/app/serializers.py` 的 `*_dict()` 函数生成，字段命名 snake_case。
- 每个写操作后调用 `audit(db, user, category, action, entity, entity_id, detail)` 写操作日志。
- 后端模块划分：`routers/` 只做 HTTP 层（参数校验 + 调用 service + 返回），业务逻辑放 `*_service.py`。
- 前端页面在 `src/pages/admin/`，共享组件在 `src/components/`，后台通用组件（`PageHeader` / `Field` / `Notice`）在 `src/components/AdminUI.tsx`，基础组件（`Modal` / `Badge` / `Empty` / `Spinner` / `Icon` / `ResponsiveTable`）在 `src/components/UI.tsx`。
- 中英双语：`src/context/LanguageContext.tsx` 提供 `t()`（会员端词条）、`local(zh, en)`、以及 `admin(zh, en?)`——后台文案走 `admin()`，英文回退依次查 `src/lib/adminTranslations.ts`、`src/lib/adminMessages.ts`。新增后台文案要同时补进翻译表。
- 路径别名 `@/` → `src/`（vite 与 tsconfig 都已配置）。

## 本地环境与默认账号

`backend/app/seed.py` 在空库时写入账号；设 `SEED_DEMO_DATA=true` 才额外写入演示数据（**默认 false**，`dev-start.sh` 里显式打开）。种子账号（密码即用户名 + `123`）：`admin/admin123`、`frontdesk/frontdesk123`、`finance/finance123`、`teacher/teacher123`、`viewer/viewer123`——生产模式下初始口令是随机串，只在日志里打印一次。

短信默认**关闭**开发模式：`SMS_DEV_MODE` 默认 `false`（`dev-start.sh` 里显式设为 `true`），此时未接网关就等于关闭验证码登录；开着且未接网关时固定验证码 `SMS_DEV_CODE=246810`，验证码写进 `backend/data/dev-sms.log` 而不是接口响应（`SMS_XINXINYUN_SP_ID` / `SMS_XINXINYUN_PASSWORD_MD5` 未配置时不会真发短信，只写 `sms_send_logs`）。

环境变量一览：`WELLNESS_ENV`（`development` 默认 / `production` 触发启动自检）、`JWT_SECRET`（不设则用 `backend/data/.jwt_secret` 里的随机密钥）、`DATABASE_URL`、`ACCESS_TOKEN_EXPIRE_MINUTES`（默认 10080 = 7 天）、`SMS_DEV_MODE` / `SMS_DEV_CODE`、`LOGIN_DEMO_CREDENTIALS`（默认 `0`）、`SEED_DEMO_DATA`（默认 `false`）、`WX_APPID` / `WX_SECRET` / `WX_API_BASE`、`CSP_POLICY` / `CSP_REPORT_ONLY`。后端依赖版本已在 `backend/requirements.txt` 里全部锁定。

## 文档

- `docs/API.md` —— 完整接口文档，接口变更后需同步并重新生成 HTML。
- `docs/CHANGELOG_CLIENT.md` / `docs/CHANGELOG_DEVELOPER.md` —— 客户版 / 开发者版更新日志，每个功能批次更新一次。**注意有两套批次编号**：开发者版按章节号（目前到「七十三」），提交信息与 `miniprogram_todo.md` 用「第 N 批」（差 12 左右），给运维下「更新到第 N 批」指令时先确认是哪一套，或直接给 commit hash。
- `public/help.html` —— 面向场馆人员的操作指南（后台侧边栏"操作指南"入口指向它）。
- `miniprogram_todo.md` / `docs/MINIPROGRAM_RELEASE.md` —— 小程序发布待办与流程。
- `docs/ANALYSIS.md` / `docs/ANALYSIS_TODO.md` —— 2026-12-04 的全项目分析与按优先级排序的待办清单。
- 仓库根目录的 `MODIFY1117.docx` / `MODIFY1117.pdf` / `20261110/` 是需求变更原始材料（图像与文档），改需求前先看这里。
