# 项目分析 · 待办清单

配套报告：[`docs/ANALYSIS.md`](./ANALYSIS.md)　｜　生成日期：2026-12-04

> **进度（2026-12-04）：P0 全部完成**，见下方「已完成」。P1 / P2 尚未开始（按约定：先补测试再重构）。
> 业务口径三处（C3 私教营收兜底、C4 `checked_in` 死状态、C7 爽约占席位）已确认「按推荐改」，排在下一批。

## 已完成（2026-12-04）

| ID | 事项 | 实际做法 |
|---|---|---|
| S1 | JWT 默认密钥 | 删除硬编码默认值；未设 `JWT_SECRET` 时生成随机密钥存 `backend/data/.jwt_secret`；生产模式强制显式配置 |
| S2 | 短信验证码绕过 | `dev_code` 永不返回；未接网关且未开开发模式时返回 503（等于关闭 OTP 登录）；开发模式验证码写 `backend/data/dev-sms.log`；`SMS_DEV_MODE` 默认改为 `false`；前端三处与小程序去掉展示，改为提示日志位置 |
| S3 | 一键清除 | 管理员口令改为随机一次性（`Wb-…`，只在响应里返回一次）；`api_keys` 移出保留名单（清除即作废全部密钥）；保留 `operation_logs` / `api_key_usage_logs` 作为留痕；前端文案与 `changelog.ts` 去掉硬编码口令与手机号 |
| S4 | API Key 只读范围 | 新增 `SENSITIVE_GET_SCOPES`：备份、附件、整包导出、系统设置、员工账号、操作日志、密钥列表等 GET 需要对应**写**范围；`read` 的描述同步改写 |
| S5 | 数据库恢复 | 改 `require_interactive_admin` + 必须原样输入「恢复数据库」；恢复期间暂停调度线程、完成后重载权限与类别缓存；前端改用 `window.prompt` 收集口令 |
| S6 | 附件 XSS | MIME 按扩展名强制映射（不信客户端 `content_type`）；可预览类型校验魔数，其余类型拒绝 HTML/脚本；仅 PDF 与图片允许 inline，其余强制 attachment |
| S7 | 安全响应头 | 新增中间件：CSP、`X-Frame-Options`、`nosniff`、`Referrer-Policy`、`Permissions-Policy`、HTTPS 下的 HSTS；`CSP_POLICY` / `CSP_REPORT_ONLY` 可覆盖 |
| S8 | 依赖锁定 | `requirements.txt` 全部锁定到实际安装版本；`python-jose` 换成 `PyJWT`（`security.py`，已验证往返、篡改、过期、错误密钥四种情况） |
| S9 | 必须单 worker | 写进 CLAUDE.md「生产部署自检」 |
| S10 | 演示账号与种子口令 | `LOGIN_DEMO_CREDENTIALS` 默认 `0`、`SEED_DEMO_DATA` 默认 `false`；生产模式种子账号用随机口令并只打印一次；新增 `backend/scripts/reset_admin_password.py` 作为逃生通道 |
| D1–D6 | 文档与仓库卫生 | CLAUDE.md 补小程序章节、权限覆盖表、`ensure_constraints` 正确名称、批次编号说明、新环境变量与生产自检；新增 `.gitattributes` 统一行尾；开发者版日志头部校正（周期、104 次提交、`2f1d1e4`）并把六十八~七十三按编号排回顺序 |

**验证方式**：沙箱里用数据库副本启动后端做真实 HTTP 冒烟——安全响应头齐全、验证码不回显、60 秒重发 429、员工登录、备份列表 200、恢复缺口令 400、只读 API Key 对备份/导出/设置/恢复全部 403、伪装成 PNG 的 HTML 被拒、真 PNG 强制 `image/png` 且 inline、CSV 强制 attachment、生产模式拒绝启动并列出原因；`tsc -b --force` 通过；小程序全部 js `node --check` 通过。

### 同批顺带完成（用户追加的小程序文案调整）

- 小程序去掉全部「购买 / 订购 / 购卡 / 选购」字样，统一为「预约」，流程表述改为「线上预约 → 到店现场支付开卡」：中英词条 46 处、页面标题、README，事件函数名 `buy` → `reserve`。
- 后端会员端 4 处文案同步（`routers/public.py`）：「该产品请联系前台预约」「卡预约不存在」「仅待支付的卡预约可以取消」、流水备注「线上预约 …，到店现场支付后开卡」。
- **未动**：Web 会员端 `src/pages/PublicHome.tsx` 仍有「购卡申请」等文案（本次只要求小程序）；接口路径 `/api/public/orders` 与流水 `kind="purchase"` 属于后端契约，改动会波及后台与历史数据，未动。

---

优先级：**P0** = 上线前必须处理　｜　**P1** = 尽快处理（1–2 个迭代内）　｜　**P2** = 可排期
预估为单人熟悉本仓库的粗略工作量，仅供排期参考。标 ★ 的条目已逐行核对源码。

---

## P0 · 上线前必须处理

| ID | 事项 | 证据 | 建议动作 | 预估 |
|---|---|---|---|---|
| S1 | ★ JWT 密钥有默认值，签到码 HMAC 共用 | `backend/app/config.py:16`、`checkin_service.py:36` | 未设置 `JWT_SECRET` 时直接拒绝启动（不要静默回退默认值） | 0.5h |
| S2 | ★ 短信未接通时验证码固定 `246810` 且回显在响应里 | `sms_service.py:83,91-93`、`routers/public.py:117-130`、`routers/auth.py:89-96` | 生产强制 `SMS_DEV_MODE=false`；未启用短信网关时关闭 OTP 登录；`dev_code` 永不返回（前端 `PublicHome.tsx:246`、小程序 `login.js:88-93` 同步改） | 2h |
| S3 | ★ 一键清除把管理员密码重置为硬编码 `Tpc@2026`，且该值与手机号写进前端公开 bundle | `wipe_service.py:23,33,184`；`src/lib/adminTranslations.ts:6`、`src/lib/changelog.ts:981-982` | 改随机一次性密码并强制改密；清除时作废全部 API Key（`PRESERVED_TABLES` 目前保留 `api_keys`）；从前端文案里删掉具体密码与手机号 | 2h |
| S4 | ★ API Key 的 `read` 范围覆盖所有 GET，含整库备份下载、会员附件、Excel 导出 | `backend/app/deps.py:64-65`、`routers/maintenance.py:107-114`、`admin_documents.py:94-113`、`admin_exports.py:44-56` | GET 改白名单；备份 / 附件 / 导出 / 设置 / 日志单独归类 scope | 3h |
| S5 | ★ 恢复数据库只要 `settings.write`（API Key 带 `maintenance:write` 亦可），校验仅看「有 members 表」 | `routers/maintenance.py:117-131,151-174` | 改 `require_interactive_admin` + 二次确认口令（复用清除码模式）；恢复前停调度线程 | 3h |
| S6 | ★ 会员附件可存储型 XSS（信任客户端 `content_type` + inline 返回） | `routers/admin_documents.py:54,102` | 按扩展名强制映射 MIME；view 改 `attachment` 或加 CSP | 1h |
| S7 | 缺 CSP / X-Frame-Options / HSTS，无 HTTPS 强制 | 全仓 grep 无命中 | 加安全响应头中间件；部署层强制 HTTPS | 2h |
| S8 | 依赖未锁版本（`requirements.txt` 全无版本号；`python-jose` 已停止维护） | `backend/requirements.txt` | `pip freeze` 锁定并提交；评估换 PyJWT | 1h |
| S9 | 生产必须单 worker（captcha / MFA / 微信 session_key / 权限覆盖表都在进程内存） | `captcha_service.py:25`、`mfa_service.py:15`、`wechat_service.py:27-31`、`permissions.py:74` | 部署文档写死；或迁 Redis | 0.5h（文档） |
| S10 | 演示账号默认开 + 种子弱口令 | `runtime_flags.py:20-27`、`seed.py:25` | 生产设 `LOGIN_DEMO_CREDENTIALS=0`、`SEED_DEMO_DATA=false`；停用种子账号 | 0.5h |

## P0 · 文档与仓库卫生

| ID | 事项 | 建议动作 | 预估 |
|---|---|---|---|
| D1 | ★ CLAUDE.md 未提微信小程序（`miniprogram/`、`miniprogram_todo.md`、`docs/MINIPROGRAM_RELEASE.md`、`wechat_service.py`、`WX_APPID/WX_SECRET`、`cryptography` 依赖） | 补「小程序」章节与发布流程 | 1h |
| D2 | CLAUDE.md 权限描述过时（已有 `role_permissions` 可编辑覆盖表） | 改写「只有两份矩阵」的说法 | 0.5h |
| D3 | 两套批次编号（章节号 73 vs 提交/待办「第 58–61 批」，差 12） | 统一为一套编号，或在文档里写明换算 | 1h |
| D4 | 开发者版日志头部过期、章节顺序错乱（六十八→七十一→七十→六十九→七十二→七十三） | 修正头部与顺序 | 0.5h |
| D5 | `git status` 78 个「已修改」是 CRLF 假象（增删行数 25,542/25,542 完全相等） | 加 `.gitattributes` 归一化行尾并一次性提交 | 0.5h |
| D6 | `ensure_booking_constraints()` 实际名为 `ensure_constraints` | 修正 CLAUDE.md | 5min |

## P1 · 口径统一与数据安全

| ID | 事项 | 证据 | 建议动作 | 预估 |
|---|---|---|---|---|
| C1 | 「卡是否可用/过期」5 套实现且口径不一致（`card_state` SQL 版 ACTIVE 不含冻结，与 FROZEN 判定矛盾） | `card_state.py:53-96`、`booking_service.py:86-100`、`export_service.py:39-41`、`report_service.py:194-205`、`serializers.py:41-43` | 收敛到 `card_state` 单一模块，其余改为调用；补测试覆盖冻结区间、starts_on、分项权益 | 1–2d |
| C2 | 课程类别中文名 6 份字典，`assessment`/`private` 写法不一 | `booking_service.py:21`、`export_service.py:25`、`member_export_service.py:23-24`、`pdf_service.py:35`、`report_service.py:11` | 全部改走 `category_service.resolve_label` | 3h |
| C3 | ★ 私教营收「隐式兜底」永不生效（私教购卡强制 `revenue_mode="none"`，必然落进 `explicit_card_ids` 被跳过）→ 私教营收 100% 依赖前台手工入账 | `finance_service.py:42-43,220,230-261`、`admin_finance.py:280` | 与业务确认：若为设计意图则删掉兜底代码；若非则修逻辑 | 2h（含确认） |
| C4 | ★ `"checked_in"` 是死状态（`check_in` 直接置 `completed`），但仍在活跃状态集、唯一索引、报表/导出过滤里 | `booking_service.py:13,381`、`database.py:98`、`report_service.py:182` | 决定保留还是移除；统一状态集常量 | 2h |
| C5 | `update_card` 的 adjust 可直接改 `remaining_sessions/benefits`，除 audit 外无权益变更记录 | `routers/admin_core.py:406-414` | 增加权益变更流水表，记录前后值、操作人、原因 | 4h |
| C6 | `consume_booking` 提前 `starts_on` 未走乐观锁 | `booking_service.py:321-325` | 纳入版本校验 | 1h |
| C7 | `no_show` 不释放席位且不可再 cancel，席位永久占用 | `booking_service.py:398` | 明确爽约是否占席位；若是则靠 reconcile 兜底需加日志 | 2h |
| C8 | 启动即改数据：`reconcile_booking_inventory` 全表扫描 + N+1 + 自动把重复预约改 cancelled；`apply_data_fixes` 失败静默 | `booking_service.py:422-433`、`data_fixes.py:81-83`、`main.py:28-40` | 加日志与开关；`apply_data_fixes` 失败要报警 | 3h |
| C9 | 迁移只加列不补索引（`models.py` 新增的 `index=True` 对已有库无效，如 `members.wx_openid`） | `database.py:87-91` | `ensure_schema` 增加索引补齐；启动失败与建索引失败的容忍度统一 | 3h |
| C10 | 导出与附件查看无审计；`members.view` 即可导出含身份证号、合同、体测评估的整包档案 | `admin_exports.py` 全部、`admin_documents.py:94-113`、`serializers.py:16` | 导出/查看写审计；身份证号与附件单列更窄的能力 | 4h |
| C11 | ★ 会员照片无鉴权公开可读 | `main.py:101-102`、`public.py:286` | 改鉴权接口或加私有缓存头 | 2h |
| C12 | 登录无限流、无失败锁定；图片验证码可在设置里关掉 | `admin_settings.py:57`、`sms_service.py:80` | 加 IP 级限流与失败锁定 | 4h |
| C13 | 令牌 7 天且不可吊销，改密后旧令牌仍有效 | `security.py:22`、`deps.py:42` | 缩短有效期或加令牌版本号，改密即失效 | 3h |
| C14 | 备份与生产库同盘、不加密，只写本地 | `config.py:5-6`、`scheduler.py:18-27` | 加密 + 异地存储；定期演练恢复 | 4h |
| C15 | 恢复数据库后不清内存缓存（权限覆盖、类别词典），只靠文案「请重启」 | `maintenance.py:134-148` | 恢复后强制重启或主动刷新缓存 | 2h |
| C16 | `effective_capabilities` 有覆盖行就完全忽略默认矩阵，而 PUT 是「全删再按 payload 写」→ 少传一个角色即静默回默认 | `permissions.py:103-108`、`admin_settings.py:148-151` | PUT 校验角色齐全；缺失时报错而非静默回退 | 2h |
| C17 | `legacy_import` 绕开 service 层直接写 ORM（不经过营收口径、税率快照、reserved_count 记账）；整次导入一个事务，200 MB 包在 HTTP 请求里跑 | `legacy_import.py:302-1762,416-417` | 关键记账改走 service；导入改后台任务 + 分批提交 | 2–3d |
| C18 | `legacy_import._known_booking_pairs` 不过滤软删除，重导入时回收站里的预约会挡住同一组合 | `legacy_import.py:389-395` | 加 `deleted_at` 过滤 | 0.5h |

## P1 · 测试（无测试框架是最大的隐性成本）

| ID | 事项 | 建议动作 | 预估 |
|---|---|---|---|
| T1 | 搭 pytest + 内存 SQLite（`database.py:21` 已支持 `:memory:` + StaticPool），无需额外基建 | 加 `backend/tests/`、conftest、CI 里跑 | 4h |
| T2 | `booking_service.transition_booking / consume_booking / restore_consumption` 四条路（签到/撤销/取消/爽约） | 覆盖席位与权益的守恒 | 1d |
| T3 | `finance_service.revenue_breakdown` 四套口径 + `create_consumption_revenue` / `reverse_booking_revenue` | 用固定数据集断言金额 | 1.5d |
| T4 | 卡可用性一致性（配合 C1） | 三处实现同一组用例 | 0.5d |
| T5 | `recycle_service` 删除前/恢复前校验 | 覆盖冲突场景 | 0.5d |
| T6 | 启动幂等：`ensure_schema` / `ensure_constraints` / `reconcile_booking_inventory` | 旧库 → 新库两次启动断言无副作用 | 0.5d |

## P1 · 前端与小程序

| ID | 事项 | 证据 | 建议动作 | 预估 |
|---|---|---|---|---|
| F1 | ★ 会员端首屏被迫下载整个后台（无 `lazy`/`Suspense`；入口脚本 914 KB / gzip 287 KB） | `src/App.tsx:8-19` | 后台路由改 `React.lazy` + `Suspense` | 3h |
| F2 | ★ 主包内含清除后重置密码 `Tpc@2026` 与清除码手机号 | `src/lib/adminTranslations.ts:6`、`src/lib/changelog.ts:981-982` | 删掉具体值，改为「密码见短信/由管理员设置」（与 S3 同步） | 0.5h |
| F3 | `changelog.ts` 208 KB 硬编码更新日志进主包，与 `docs/CHANGELOG_CLIENT.md` 双份维护 | `src/lib/changelog.ts`（1267 行）、`settings/ChangelogSettings.tsx:2` | 改为构建时从 Markdown 生成 JSON，或运行时按需拉取 | 4h |
| F4 | 系统设置 12 个页签几乎无写权限门，只读账号也能看到破坏性按钮 | `SettingsPage.tsx:16-24`（仅 `CategoryDictionarySettings.tsx:17`、`ReceiptSettings.tsx:26` 用了 `useCan`） | 每个面板按 `settings.write` / 更细能力渲染 | 2h |
| F5 | 弹窗内报错看不见（页面级 `<Notice>` 被全屏遮罩盖住） | `BookingsPage.tsx:218,224-225`、`styles.css:200` | 弹窗内加错误位（参照 `:228` 营收入账弹窗） | 2h |
| F6 | 英文界面 14 条中文漏出（员工登录页、`PersonalProfilePanel`） | `LoginPage.tsx`、`PersonalProfilePanel.tsx:28/37/42` | 补进 `adminTranslations.ts` | 1h |
| F7 | 会员端主视觉依赖境外图床 `images.unsplash.com`，无兜底 | `PublicHome.tsx:350` | 本地化图片；加 `width/height`/`srcset` | 1h |
| F8 | 会员端 401 只清 token 不刷新界面 | `api.ts:33`、`AuthContext.tsx:20`、`PublicHome.tsx:123` | AuthContext 同时监听会员 token 失效 | 1h |
| F9 | `Modal` 遮罩 `onMouseDown` 即关闭，误触丢表单 | `UI.tsx:72` | 改为点击遮罩不关闭，或表单有改动时拦截 | 1h |
| F10 | `ResponsiveTable` 的 `useEffect` 无依赖数组，每次渲染重扫整表 | `UI.tsx:77-84` | 加依赖数组 | 0.5h |
| F11 | `QrScanner` effect 依赖每次渲染新建的 `local`，切语言会重启摄像头 | `QrScanner.tsx`、`LanguageContext.tsx:18` | `local` 用 `useCallback`/`useMemo` 稳定引用 | 1h |
| F12 | 后台状态密度极高（`MemberProfileDrawer` 55 个 `useState`），无共享列表/表单 hook | `MemberProfileDrawer.tsx`、`RoomsPage.tsx`、`FinancePage.tsx` | 抽 `useListQuery` / `useModalForm`；大组件拆 reducer | 2–3d |
| F13 | 会员资料编辑表单重复两套 | `BookingsPage.tsx:188-199,232`、`MembersPage.tsx:99` | 抽共享组件 | 2h |
| F14 | `adminTranslations.ts` / `adminMessages.ts` 是超长单行对象，diff 不可读 | 两文件 | 按模块拆行/拆文件 | 1h |
| F15 | CSS 733 KB（gzip 269 KB），主要是 5 份 fontsource 中文子集 | `main.tsx:5-9`、`styles.css` | 按需子集化字体；清理重复选择器（`.members-table` 19 次、`.room-board` 16 次） | 4h |
| F16 | 后台大量自定义按钮缺 `focus-visible` 焦点环 | `styles.css`（仅 5 处） | 统一焦点环样式 | 1h |
| F17 | 会员端 423 行单组件、30+ `useState`；取消预约用 `window.confirm` | `PublicHome.tsx:35-70,219,280` | 拆分组件；改用自定义 `Modal` | 1d |
| F18 | 后端报错靠正则翻译，未命中即吐中文；语言状态存 localStorage | `adminMessages.ts` 末尾、`api.ts:6` | 错误码化，或未命中时回退英文 | 4h |
| F19 | 路由参数未收敛（`/admin/bookings/:type` 任意字符串都进页面） | `BookingsPage.tsx:37` | 加枚举校验或重定向 | 0.5h |
| M1 | 小程序 401 只清 token 不跳转；无重试、无统一 loading、`uploadFile` 无超时 | `miniprogram/utils/api.js:64` | 统一 401 跳转与 loading；`uploadFile` 加超时 | 2h |
| M2 | 签到码 PNG 写进 `USER_DATA_PATH` 从不清理 | `miniprogram/pages/code/code.js:53` | 定期清理旧文件 | 1h |
| M3 | `/auth/wechat/report` 无鉴权可被刷日志 | `miniprogram/pages/login/login.js:202` | 加限流或改为需登录 | 1h |
| M4 | `leave()` 在页面栈深度为 1 且 redirect 非 tab 页时丢跳转意图 | `login.js:239-251` | 兜底用 `reLaunch` | 1h |
| M5 | `project.config.json` 的 `urlCheck:false`、`uploadWithSourceMap:true` 随仓库提交 | `miniprogram/project.config.json` | 上传前人工确认；或改用 `project.private.config.json` | 0.5h |
| M6 | 卡课、引导者、签到码页无下拉刷新 | 各页 `.json` | 补 `enablePullDownRefresh` | 0.5h |
| M7 | tabBar 文案两处维护（`app.json` 硬编码 + `custom-tab-bar/index.js` 按语言渲染） | `app.json`、`custom-tab-bar/index.js:16` | 注释说明降级关系，或从单一来源生成 | 1h |

## P2 · 性能与运维

| ID | 事项 | 证据 | 建议动作 | 预估 |
|---|---|---|---|---|
| PF1 | `revenue_breakdown` 无日期过滤全表 `.all()` 后在 Python 里筛，循环内懒加载 `member.advisor` | `finance_service.py:122-125,143-159,193,252` | 日期与筛选下推到 SQL；`joinedload` 关联 | 1d |
| PF2 | `list_members` 注释称「全部下推到数据库」，实际载入 Python 排序后切片；`_card_stats` 另跑全量 group by | `routers/admin_core.py:91,136-146,151` | 排序分页下推；卡统计合并为子查询 | 1d |
| PF3 | `build_report` 是 sessions × bookings 双重循环（平方级），与 `report_service` 写法不统一 | `routers/admin_finance.py:312`、`report_service.py:146-148` | 统一为字典分组 | 2h |
| PF4 | ★ `export_csv` 三个 GET 全表 `.all()` + 逐行懒加载 + 内存拼 CSV（bookings 约 5 万次查询），且 GET 里 audit + commit | `routers/maintenance.py:218-230` | 改流式输出 + `joinedload`；审计改异步或改 POST | 4h |
| PF5 | 群发通知单请求逐人同步发短信并逐人 commit（5,241 次串行网关调用）；中途失败会重发 | `notice_service.py:56-68,88-92` | 改后台任务 + 批量提交 + 幂等键 | 1–2d |
| PF6 | scheduler 单线程，群发会挤掉备份与提醒；自动备份按分钟精确匹配，进程不在线当天就不备份 | `scheduler.py:16-32` | 备份改「今天没备就补」；群发独立线程/队列 | 3h |
| PF7 | 事务边界靠 router 手工 commit，service 只 flush；短信等副作用在 commit 之后，抛错即「写入成功却返回 500」 | `booking_service.py:418`、`public.py:345-347`、`admin_schedule.py:142-143` | 副作用移出事务或改幂等重试；统一 commit 位置 | 1d |
| PF8 | router 里塞了大量业务逻辑（卡状态机、购卡营收口径、排课冲突、ICS 导入） | `admin_core.py:308-345,348-425`、`admin_schedule.py:48-97,420-503` | 抽到 service，供 `legacy_import` 等复用 | 2–3d |
| PF9 | `scheduler.py:22` 反向 import `routers.maintenance`（分层倒置） | `scheduler.py:22` | 抽公共函数到 service | 1h |
| PF10 | 导出触发 SSRF（按 `photo_url` 抓任意 http(s)，可指内网） | `upload_service.py:94-95,136-142` | 域名白名单 + 禁私网段 | 2h |
| PF11 | ZIP 无膨胀上限（校验了路径穿越，但 200 MB 可解压至数 GB） | `routers/admin_import.py:24-33` | 限制解压总字节与文件数 | 1h |
| PF12 | 畸形令牌返回 500（`int()` 未捕获） | `deps.py:41,53` | 捕获后返回 401 | 0.5h |
| PF13 | `admin_recycle.py` 3 个写接口无 audit | `routers/admin_recycle.py` | 补 `audit()` | 0.5h |
| PF14 | 金额用 Float，均摊逐行算只在汇总处 round | `models.py:352,354,109`、`finance_service.py:105,266-271` | 关键金额改整数分或 Decimal；至少统一 round 策略 | 1d |
| PF15 | `ensure_schema` 整批 ALTER 在一个事务且无 try，任一失败服务起不来 | `database.py:45-91` | 逐条 try + 记录已应用迁移；或引入 Alembic | 4h（前者）/ 2d（后者） |

## 需求侧待确认（不是代码任务，但会阻塞排期）

| ID | 事项 | 出处 | 需要谁确认 |
|---|---|---|---|
| R1 | 教室总览导出：需求要「表格」发 TLR 群，交付为 PDF | 1117 | 客户 |
| R2 | 年卡「一年内不限次」是否真的实现（第 39 批日志称已改，需求写「实在不行就设 999 次」） | 1129-2 §5 | 开发自查 + 客户 |
| R3 | 会员端卡状态文案仍为「开卡日期待定」，后台已统一「未激活」 | 1129 §2 | 开发（`PublicHome.tsx:194`） |
| R4 | 公司网络下持续「加载中」 | 1129 可选项 | 客户复现环境 |
| R5 | 线上后端落后本地 2 批（待办第 4 节未勾） | `miniprogram_todo.md` | 运维 |
| R6 | nginx `client_max_body_size`：>10 KB POST 返回 500，真机头像上传必现失败 | todo 卡点表末行 | 运维 |
| R7 | 小程序发布剩余人工动作：备案（暂缓）、微信认证、手机号组件额度、开发者成员、1.0.5 设为体验版、提审、发布、发版后检查 | `miniprogram_todo.md` | 客户 + 运维 |
| R8 | 明确「可后期」需求是否还做：线上支付/定金、钥匙柜、手环/饮食记录、工作坊在线报名、嵌入公众号 | xlsx 各处 | 客户 |
