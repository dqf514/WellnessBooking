# 音昱 Wellness 预约管理系统 · 项目分析报告

分析日期：2026-12-04　｜　分析范围：`backend/app`、`src`、`miniprogram`、`docs`、需求原始材料、git 历史

> **进度（2026-12-04）**：报告里的 P0 项（安全配置与高危功能、文档卫生）已全部修完，做法与验证见 [`docs/ANALYSIS_TODO.md`](./ANALYSIS_TODO.md) 的「已完成」一节；下面的分析内容保留原样作为背景。

> **证据等级说明**：标 ★ 的结论已逐行核对源码；未标 ★ 的来自并行审阅，均附 `文件:行号`，建议按行号抽查后再排期。
> 配套清单见 [`docs/ANALYSIS_TODO.md`](./ANALYSIS_TODO.md)。

---

## 0. 一页结论

**项目状态**：功能面基本收口。Web 会员端 + 员工后台 + 微信小程序三端齐备，开发者版更新日志已到第 73 节（2026-11-09 起，约 3 周 73 批），当前处于**小程序上线冲刺**：代码已上传 1.0.5，但未设体验版、未提审；线上后端停在第 59 批，落后本地 2 批。

**代码规模**：后端约 12,400 行 Python（21 个 service / 16 个 router），前端约 8,400 行 TS/TSX/CSS，小程序约 40 个文件。生产库 69 MB（会员 5,241 / 预约 13,486 / 课节 8,160 / 流水 1,860）。

**三个结构性判断**：

1. **业务语义设计得扎实。** 「预约只占席位、签到才扣权益」这条主线贯彻得很干净：占位用条件 UPDATE、扣权益用乐观锁（`version` 列）、撤销走返还、营收冲销成对出现。这套设计比多数同类项目严谨。
2. **工程底座薄。** 无测试、无 lint、无迁移工具、无依赖锁定、无 CI。`tsc -b` 是唯一闸门，后端改动只能靠 curl 手验。启动即改数据（建表 → 补列 → 播种 → 修数据 → 对账 → 建索引），没有版本号也没有回滚。
3. **上线就绪度卡在配置与高危功能上，不是功能缺失。** JWT 有默认密钥、短信未接通时把验证码回显在响应里、一键清除把管理员密码重置成硬编码值（而且这个值写进了前端公开 bundle）、只读 API Key 可以下载整库备份。这几项都属于「改一行配置 / 改几行代码就能堵住，但不改就是裸奔」。

---

## 1. 架构与代码质量

### 1.1 分层：约定写在 CLAUDE.md，实际有偏差

CLAUDE.md 要求「routers 只做 HTTP 层，业务放 `*_service.py`」。实际 router 里塞了相当多业务规则：

- `routers/admin_core.py:348-425` —— 77 行的卡状态机；`:308-345` —— 购卡 + 营收口径判定
- `routers/admin_schedule.py:48-97` —— 排课冲突校验；`:420-503` —— ICS 导入
- `routers/maintenance.py:215-283` —— 导出与恢复逻辑

后果不是「不好看」，而是**规则无法复用**：`legacy_import.py`（1,765 行）完全绕开 service 层直接写 ORM ★，因此导入的卡与预约不经过营收口径、税率快照与 `reserved_count` 记账——同一份数据从两条路径进来，口径不同。

另有分层倒置：`scheduler.py:22` 反向 import `routers.maintenance`。

### 1.2 数据与迁移：靠启动时改表，风险随数据量增长

`database.py:ensure_schema()` 只有 `ALTER TABLE ... ADD COLUMN`，`create_all` 不会给已存在的表补索引 ★。这意味着：

- `models.py` 里新加的 `index=True` 对**已有库无效**（例如 `members` 的 `wx_openid/wx_unionid`，微信登录上线后按 openid 查询会走全表扫描）。
- 整批 ALTER 在一个事务里且无 try（`database.py:45-91`），任何一条失败服务直接起不来；而 `ensure_constraints` 里建索引失败却不阻断启动（`:111-114`）——两处容忍度不一致。
- CLAUDE.md 写的 `ensure_booking_constraints()` 实际函数名是 `ensure_constraints`（`database.py:94`）。

启动还会跑 `reconcile_booking_inventory`（`booking_service.py:422-433`）：全表 group by 后遍历全部 8,160 节课并逐节懒加载 bookings（N+1），还会**自动把重复预约改成 cancelled**。这是「每次重启都可能改业务数据」的行为，且无日志、无版本号。

### 1.3 事务与并发

事务边界全靠 router 手工 `commit()`，service 只 `flush()` ★（`transition_booking` 到 `:418` 为止不 commit；`admin_schedule.py` 有 25 处、`public.py` 有 13 处 commit）。副作用（发短信）放在 commit 之后（`public.py:345-347`、`admin_schedule.py:142-143`），一旦抛错就是「写入已成功却返回 500」，前台会以为失败而重试。

其他并发/一致性问题：

- `consume_booking` 把未生效卡的 `starts_on` 提前（`booking_service.py:321-325`）**没有走乐观锁**，只有次数/版本被锁。
- `no_show` 不释放席位且不可再 cancel（`:398`），席位永久占用，只靠启动 reconcile 兜底。
- `update_card` 的 adjust 可直接改 `remaining_sessions/benefits`（`admin_core.py:406-414`），除 audit 外**没有任何权益变更记录**——卡次数可以被静默改掉。

### 1.4 口径漂移：最值得优先处理的一类

系统里有几处「唯一事实来源」，但实际被复制了多份并已漂移：

| 规则 | 副本数 | 漂移情况 |
|---|---|---|
| 课程类别中文名 | 6 份 | `booking_service.py:21`、`export_service.py:25`、`member_export_service.py:23-24`、`pdf_service.py:35`、`report_service.py:11` 各自一份，仅后三者走 `category_service.resolve_label` |
| 卡是否可用/过期 | 5 套 | `card_state.py:53-96`（自称统一，但 SQL 版 ACTIVE 条件不含冻结，与 `:72-73` 的 FROZEN 判定矛盾）、`booking_service.py:86-100`（唯一含冻结区间与分项权益）、`export_service.py:39-41`（忽略 `starts_on` 与冻结）、`report_service.py:194-205`、`serializers.py:41-43` |
| 预约状态机 | — | ★ `"checked_in"` 是**死状态**：`check_in` 直接置 `completed`（`booking_service.py:381`），全仓无处写入 `checked_in`，但它仍在 `ACTIVE_BOOKING_STATUSES`（`:13`）、唯一索引、取消/导出/报表过滤里 |

**财务口径有一处需要业务确认**：`finance_service.py:230-261` 的私教营收「隐式兜底」永远不会生效——私教/评估购卡被强制 `revenue_mode="none"`（`:42-43`），因此必然落进 `explicit_card_ids`（`:220`）而被跳过 ★。结论是**私教营收 100% 依赖前台手工入账**（`admin_finance.py:280`）。如果这是设计意图（私教必须人工确认金额），建议把兜底代码删掉以免误导；如果不是，那就是漏计。

金额用 `Float`（`models.py:352,354,109`），均摊按 `amount / validity * days` 逐行算（`finance_service.py:105`），只在汇总处 round——长期累积会有分位漂移。

### 1.5 性能：现在还行，成本随历史线性增长

- `finance_service.revenue_breakdown:122-125` **无日期过滤地 `.all()` 全部** transactions / member_cards / members / products，再在 Python 里按日期筛（`:143-159`），循环内还懒加载 `member.advisor`（`:193`、`:252`）。首页看板、`/reports`、报表中心四个数据集、Excel 导出全走它。
- `list_members` 注释写「全部下推到数据库」（`admin_core.py:91`），实际把全部匹配会员与卡载入 Python 排序后切片（`:136-146`），`_card_stats` 另跑全量 group by（`:151`）。
- `build_report` 是 sessions × bookings 双重循环（`admin_finance.py:312`，平方级），而 `report_service.py:146-148` 用字典分组——两处写法不统一。
- ★ `export_csv` 三个 GET 全表 `.all()` + 逐行懒加载 + 内存拼 CSV（`maintenance.py:218-230`），bookings 导出约 5 万次查询；而且 **GET 里做了 audit + commit**（`:228-229`），读接口带写副作用。
- 群发通知在单请求里逐人同步发短信并逐人 commit（`notice_service.py:56-68`），全量会员 = 5,241 次串行网关调用；中途失败会回滚状态但短信已发出，重试即重复发送。scheduler 是单线程（`scheduler.py:16-32`），群发会挤掉备份与提醒。
- 自动备份只按 `now.strftime("%H:%M") == daily_time_hm` 精确匹配（`scheduler.py:21`），进程在那一分钟不在线当天就不备份，无补跑。

### 1.6 巨型文件

`legacy_import.py` 1,765 行，其中 `:302-1762` 是一个 45 个方法的单类；整次导入一个事务（`:416-417`），200 MB 包在 HTTP 请求里跑，期间 SQLite 写锁挡住线上写入。另有 `pdf_service.py` 695 行、`admin_schedule.py` 839 行。

### 1.7 最该补测试的 5 处（改错代价 × 改动频率）

1. `booking_service.transition_booking / consume_booking / restore_consumption`（`:310-419`）——权益与席位，签到/撤销/取消/爽约四条路
2. `finance_service.revenue_breakdown` 四套口径 + `create_consumption_revenue` / `reverse_booking_revenue`（`:115-342`）
3. 卡可用性一致性：`card_state` vs `booking_service._card_usable` vs 导出/报表
4. `recycle_service` 的删除前/恢复前校验（`:1-328`）
5. 启动幂等：`ensure_schema` / `ensure_constraints` / `reconcile_booking_inventory`

好消息是 `database.py:21` 已支持 `:memory:` + StaticPool，**pytest + 内存 SQLite 就能起步，不需要额外基建**。

---

## 2. 安全与上线就绪

### 2.1 上线前必须处理

| # | 问题 | 证据 | 动作 |
|---|---|---|---|
| S1 | ★ JWT 密钥有默认值，签到码 HMAC 也用它 | `config.py:16`、`checkin_service.py:36` | 未设置 `JWT_SECRET` 时拒绝启动 |
| S2 | ★ 短信未接通时验证码固定 `246810` **并回显在响应里**；会员凭手机号即可登录或自动建档 | `sms_service.py:83,91-93`、`public.py:117-130`、`auth.py:89-96` | 生产强制 `SMS_DEV_MODE=false`；未启用短信时关闭 OTP 登录；`dev_code` 永不返回 |
| S3 | ★ 一键清除把管理员密码重置为硬编码 `Tpc@2026`，**且该值与接收手机号写进了前端公开 bundle** | `wipe_service.py:23,33,184`；`src/lib/adminTranslations.ts:6`、`src/lib/changelog.ts:981-982` | 改随机一次性密码；清除时一并作废所有 API Key（`PRESERVED_TABLES` 目前保留 `api_keys`，`:35`） |
| S4 | ★ API Key 的 `read` 范围过宽：所有 GET 一律判为 `read` | `deps.py:64-65`（`required_api_key_scope`） | GET 改白名单；备份下载、会员附件、Excel 导出、操作日志单独归类 |
| S5 | ★ 恢复数据库门槛过低：只要 `settings.write`（API Key 带 `maintenance:write` 亦可）就能用上传的 `.db` 覆盖生产库，校验仅检查「有 members 表」 | `maintenance.py:117-131,151-174` | 改 `require_interactive_admin` + 二次确认口令 |
| S6 | ★ 会员附件可存储型 XSS：信任客户端 `content_type` 并以 inline 返回 | `admin_documents.py:54,102` | 按扩展名强制映射类型；view 改 attachment 或加 CSP |
| S7 | 缺安全响应头与 HTTPS 强制（全仓无 CSP / X-Frame-Options / HSTS） | grep 无命中 | 加 CSP、`X-Frame-Options: DENY`、HSTS，部署层强制 HTTPS |

S2 与 S3 的组合尤其危险：只要线上没配短信网关（默认就是未配），任何人可以用任意手机号登进任意会员账号；同时公开 bundle 里带着清除后的管理员密码。

### 2.2 建议尽快处理

- 敏感数据访问无留痕且权限过宽：`admin_exports.py` 全部导出接口没有 `audit`；`admin_documents.py:94-113` 查看/下载附件无审计；`members.view`（teacher、viewer 都有）即可导出含身份证号（`serializers.py:16`）、合同与体测评估的整包档案。
- ★ 会员照片无鉴权公开可读：`main.py:101-102` 静态挂载 `/uploads/members`，`public.py:286` 会员自拍就存这里。
- 登录无限流、无失败锁定；唯一防线图片验证码还可在设置里关掉（`admin_settings.py:57`）。
- 令牌 7 天且不可吊销（`security.py:22`），改密后旧令牌仍有效（`deps.py:42` 只看 `active`）。
- 演示账号默认开（`runtime_flags.py:20-27` 设置缺失时返回 True）+ 种子弱口令 `admin/admin123`（`seed.py:25`）。
- 备份与生产库同盘、不加密（`config.py:5-6`），内含全部 PII、口令哈希与短信凭据；`scheduler.py:18-27` 只写本地。
- 依赖未锁版本（`requirements.txt` 全部无版本号）；已装的 `python-jose 3.5.0` 属停止维护的库。

### 2.3 可以排期

- 单进程内存态：captcha / MFA 挑战、微信 `session_key` 缓存、权限覆盖表都在进程内，多 worker 会失效或口径不一致。当前 `npm start` 单进程，暂不成问题，但要在文档里写死「必须单 worker」。
- 恢复数据库时调度线程仍在写（`maintenance.py:134-148`）；且换库后不清内存缓存，权限覆盖与类别词典缓存只在启动/保存时刷新，只靠返回文案「请重启」约束。
- 导出触发 SSRF：`upload_service.py:94-95,136-142` 按 `photo_url` 抓任意 http(s) 地址，可指内网。
- ZIP 无膨胀上限：`admin_import.py:24-33` 校验了路径穿越，但 200 MB 包可解压至数 GB。
- 畸形令牌返回 500：`deps.py:41,53` 的 `int()` 未捕获异常。

### 2.4 做得好的部分（不必改）

- API Key 存哈希、可轮换、有调用日志、默认 90 天过期（`api_key_service.py`、`admin_api_keys.py`）。
- 前后端权限矩阵逐项比对**完全一致**（19 能力 × 5 角色、`RESOURCE_CAPABILITIES` 均无差异）。
- 图片上传校验魔数而非仅扩展名（`upload_service.py:26`）。
- SQL 无用户输入拼接。
- ★ CORS 只允许本机开发端口（`main.py:47`）。
- `git ls-files` 的 399 个文件中无 `.db`、`.env`、密钥或 `historicalData`（含身份证号）入库。

---

## 3. 需求落地与进度

### 3.1 进度总览

- **需求基线**：`Wellness系统需求.xlsx`（竞品评分 + 后台/员工移动端规格）、`20261110/modify.docx`（首批后台改造）、7 份修改单（MODIFY1117 / 1122 / 1125 / 1125-1 / 1128 / 1129 / 1129-2）。
- **迭代节奏**：2026-11-09 起，开发者版更新日志 73 节；第 45 批起转入小程序，第 67–73 批全是微信一键登录、隐私授权与界面统一。
- **切换计划**（1125 材料：11/28 通知、12/1 起用新系统）：勤鸟历史导入（`legacy_import.py`）与 Outlook 日历导入（41/42 批）已做。

### 3.2 已落地（有代码证据）

卡状态七态口径与多选筛选（`card_state.py`，1129 §1–4）；会员列表卡种/持卡状态多选、按卡种排序、Excel 内嵌照片与「卡种统计」页（`export_service.py:217`，1122 §5 / 1125 §3–5）；财务三口径 + 私教消课单独入营收 + 14.5×7.5cm 小票（1117）；权限矩阵可编辑覆盖表（`admin_settings.py:126-156`，1129 §9）；排课批量取消/回收、按日期复制、复制周（1129 §10）；teachers/products/rooms 排序与可搜索下拉（1128 §3–4）；教室楼层、循环预约（≤52 周）、单教室模式、大屏（20261110 / 1122）；升卡/转卡/共享/续卡/请假停卡/销卡/批量延时；会员端只显示团课、「已约」直接取消、课前 2 小时截止、加入日历、操作指南 PDF；评估消课、签到不关窗、体验券、爽约惩罚、双向扫码、报表分表导出。

### 3.3 部分落地 / 口径存疑（需与客户确认）

- **教室总览导出**：1117 要「表格」发 TLR 群，交付为 PDF（`/api/admin/export/rooms/overview.pdf`）。
- **年卡「一年内不限次」**（1129-2 §5）：第 39 批日志称已改，但同条需求写了「实在不行就设 999 次」，未验代码。
- **会员端卡状态文案**：`PublicHome.tsx:194` 仍显示「开卡日期待定」，后台已统一为「未激活」（1129 §2 要求全系统一致）。
- **公司网络加载慢**（1129 可选项）：客户自述特定网络下持续「加载中」，日志无对应排查记录。
- **线上后端落后本地 2 批**：`miniprogram_todo.md` 第 4 节「更新后端到第 61 批」未勾。

### 3.4 未见落地

| 需求 | 出处 | 备注 |
|---|---|---|
| 线上支付 / 定金 / 5000 元内在线购买 | xlsx「Member card」a)、c) | 现状为申请 + 到店核销（`public.py:390` `payment_method="offline_verify"`） |
| 钥匙柜管理 | xlsx「Class on-site check-in」b) | 材料标注可后期 |
| 手环对接 / 饮食记录 | xlsx「Other convenient functions」b) | 可后期 |
| 工作坊 / 培训课在线报名购买 | xlsx「Production category needs」e) | 1122 明确暂不显示，属刻意 |
| 嵌入「音昱听堂」公众号 | 1125 切换计划 | 需 IT 配合，代码无实现 |
| 小程序发布剩余人工动作 | `miniprogram_todo.md` | 备案（暂缓）、微信认证、手机号组件额度、开发者成员、**1.0.5 设为体验版**、提审、发布、发版后检查 |
| nginx `client_max_body_size` | todo 卡点表末行 | >10 KB POST 返回 500，真机头像上传必现失败，未处理 |

### 3.5 文档不一致

1. ★ **CLAUDE.md 完全未提微信小程序**：`miniprogram/`、`miniprogram_todo.md`、`docs/MINIPROGRAM_RELEASE.md`、`wechat_service.py`、`WX_APPID/WX_SECRET`、新增的 `cryptography` 依赖都没写。
2. **CLAUDE.md 权限描述过时**：称「只有两份矩阵、`permissions.py` 是唯一事实来源」，实际已有 `role_permissions` 可编辑覆盖表（`permissions.py:72`）。
3. **两套批次编号**：开发者版章节号到「七十三」，提交与 todo 用「第 58/59/60/61 批」（差 12），服务器更新指令容易对错。
4. **开发者版日志头部过期**：仍写「更新周期至 2026-12-01 / 14 次提交 / 最终版本 2d110f8」；且六十八→七十一→七十→六十九→七十二→七十三 顺序错乱。
5. **API 文档同步良好**：168 个接口全部在代码中存在；`api-docs.html` 与 `API.md` 同为 12-03 21:54，`changelog-details.html` 与客户版日志同为 23:22。
6. **`git status` 的 78 个「已修改」是假象**：diff 增删行数完全相等（25,542 / 25,542），文件是 CRLF、索引是 LF，无 `.gitattributes` / `core.autocrlf`。**不是未提交的功能改动**，但每次看状态都会被吓一跳，建议加 `.gitattributes` 一次性归一化。

---

## 4. 前端与小程序体验

### 4.1 最值得改的四件事

1. ★ **会员端首屏被迫下载整个后台。** `App.tsx:8-19` 静态导入全部后台页面，无 `lazy`/`Suspense`；`dist` 唯一入口脚本实测 914 KB（gzip 287 KB），内含 `wellness_staff_token`、「扫码签到」、「系统设置」等后台代码。任何会员打开首页都要加载它。
2. ★ **同一份包里带着敏感文案。** 上述 bundle 中能搜到清除后的重置密码 `Tpc@2026` 与清除码接收手机号 `18602113774`（来自 `adminTranslations.ts:6` 与 `changelog.ts:981-982` 的中英词条），等于对所有匿名访客公开。
3. **`src/lib/changelog.ts` 是 208 KB 的硬编码更新日志。** 1,267 行、约 60 个批次的中英双语全文，被 `settings/ChangelogSettings.tsx:2` 直接 import 进主包；与 `docs/CHANGELOG_CLIENT.md` 双份维护，每批都要手改两处。
4. **系统设置 12 个页签几乎没有写权限门。** `SettingsPage.tsx:16-24` 只按 `settings.view` 渲染全部页签，仅 `CategoryDictionarySettings.tsx:17`、`ReceiptSettings.tsx:26` 用了 `useCan("settings.write")`。账号权限、API 密钥、数据清除、历史导入、短信、回收站等面板对只读账号照样显示破坏性按钮（服务端会拦，但界面误导）。而权限矩阵可由管理员勾选修改（`UsersSettings.tsx:70`），`settings.view` 完全可能落到前台账号上。

### 4.2 体验缺陷

- **弹窗里的报错看不见**：页面级 `<Notice>` 渲染在 `BookingsPage.tsx:218`，而新增预约/一步预约弹窗（`:224`、`:225`）内部没有错误位；`.modal-backdrop` 是 `z-index:100` 的全屏遮罩（`styles.css:200`），提交失败时用户只看到弹窗毫无反应。营收入账弹窗（`:228`）做对了，可作对照。
- **英文界面有中文漏出**：逐条比对 307 个单参 `a("…")` 调用，14 条既不在 `adminTranslations.ts` 也不在 `adminMessages.ts`，集中在员工登录页（图片验证码、短信验证码、完成验证、返回重新登录、点击刷新验证码）与 `PersonalProfilePanel.tsx:28/37/42`。
- **会员端主视觉依赖境外图床**：`PublicHome.tsx:350` 直接引用 `images.unsplash.com`，无本地兜底、无 `width/height`/`srcset`；国内网络下首屏大图大概率裂开。
- 会员端 423 行单组件、30+ `useState`（`PublicHome.tsx:35-70`）；取消预约用 `window.confirm`（`:219`、`:280`），与全站自定义 `Modal` 风格不一致，微信内置浏览器里表现不可控。
- 会员端 401 只清 token 不刷新界面：`api.ts:33` 派发事件，但 `AuthContext.tsx:20` 只监听 staff，`PublicHome` 仅在 `loadMe` 里手动判 401（`:123`），其它请求失败后头像仍显示已登录。
- 后端报错靠正则翻译（`adminMessages.ts` 末尾 12 条 `match`），未命中就原样吐中文；`api.ts:6` 只在 `wellness_language === "en"` 时翻译，语言状态存在 localStorage 而非 Context。
- `ResponsiveTable` 的 `useEffect` 无依赖数组，每次渲染都重扫整表写 `data-label`（`UI.tsx:77-84`）。
- `Modal` 焦点陷阱、Esc、滚动锁都做了（`UI.tsx:45-71`），但遮罩 `onMouseDown` 即关闭（`:72`），误触会丢表单输入。
- `QrScanner` 降级做得不错（懒加载 + 粘贴兜底），但 effect 依赖 `local`，而 `local` 在 `LanguageContext.tsx:18` 每次渲染新建 → 切语言会重启摄像头。
- 无障碍基本线达标（skip-link、`inert`、`aria-live`、`prefers-reduced-motion`），但 `styles.css` 里 `focus-visible` 只有 5 处，后台大量自定义按钮缺焦点环。

### 4.3 维护性债务

- 状态密度极高：`MemberProfileDrawer.tsx` 313 行 55 个 `useState`，`RoomsPage.tsx` 37 个，`FinancePage.tsx` 160 行 31 个；没有 reducer、没有共享的列表/表单 hook，各页各自实现「加载-筛选-弹窗-提交-提示」。
- 会员资料编辑表单重复两套：`BookingsPage.tsx:188-199,232` 与 `MembersPage.tsx:99`。
- `styles.css` 1,435 行手写、媒体查询 40+ 段、选择器重复（`.members-table` 19 次、`.room-board` 16 次），构建出的 CSS 733 KB（gzip 269 KB），主要是 `main.tsx:5-9` 引入的 5 份 fontsource 中文子集声明；可考虑按需子集化。
- `adminTranslations.ts`（12 行）与 `adminMessages.ts`（43 行）都是超长单行对象，diff 不可读、冲突必然。
- 路由参数未收敛：`/admin/bookings/:type` 任意字符串都进页面，靠 `BookingsPage.tsx:37` 兜底为 group。

### 4.4 小程序专项

**整体质量明显高于 Web 端**：i18n 覆盖完整（wxml 里只有品牌名硬编码）、接口与后端逐条对得上、隐私授权与摄像头降级都有专门处理。

需要处理的：

- 环境切换清晰（`config.js:9-10`，develop 走本机、其余走 `https://wb.tsaopc.cn`），但 `project.config.json` 里 `urlCheck:false`、`uploadWithSourceMap:true` 随仓库提交，上传前需人工确认。
- `utils/api.js:64` 遇 401 只清 token 不跳转，页面会停在无权限态；无重试、无统一 loading，`uploadFile` 未设超时。
- 签到码图片按 `checkin-${seq}.png` 写进 `USER_DATA_PATH`（`pages/code/code.js:53`），从不清理，会员签到码 PNG 长期留在设备上。
- `pages/login/login.js:88-93` 在短信通道未接通时把 `dev_code` 直接显示给会员（Web 端 `PublicHome.tsx:246` 同样并自动填入）——与 S2 同源。
- `login.js:202` 把客户端原始报错无鉴权 POST 到 `/auth/wechat/report`，可被刷日志；`:239-251` 的 `leave()` 在页面栈深度为 1 且 redirect 非 tab 页时会丢掉跳转意图。
- 下拉刷新只有首页与课表，卡课、引导者、签到码页没有。
- `app.json` 的 tabBar `text` 是硬编码中文，仅作降级；实际由 `custom-tab-bar/index.js:16` 按语言渲染，逻辑正确但两处需同步维护。

---

## 5. 建议的推进顺序

**第一个迭代（上线前，约 1–2 天）**：S1–S7 七项安全配置与高危功能收口；补 `.gitattributes` 消除 CRLF 假改动；更新 CLAUDE.md（小程序、权限覆盖表、批次编号）。

**第二个迭代（口径与数据安全，约 3–5 天）**：统一「卡可用性」与「类别名」到单一模块并加测试；给权益变更（`update_card` adjust）加流水记录；确认私教营收兜底逻辑的取舍；把启动时的 `reconcile_booking_inventory` 改为有日志、可关闭；导出与附件查看补审计。

**第三个迭代（体验与性能，按需）**：前端路由懒加载 + 把 `changelog.ts` 移出主包；设置页按写权限收敛；弹窗内错误位；`revenue_breakdown` 下推日期过滤；`export_csv` 改流式与分页；群发通知改异步任务。

配套的逐条清单（含优先级与预估）见 [`docs/ANALYSIS_TODO.md`](./ANALYSIS_TODO.md)。
