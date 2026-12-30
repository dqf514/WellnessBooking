# 音昱 Wellness OS 更新日志（开发者版）

**更新周期：** 2026-11-09 至 2026-12-30
**交付范围：** 会员端、员工及管理后台、后端服务、开放 API、短信与数据运维、帮助文档
**提交规模：** 104 次 Git 提交
**最终版本：** 1.4.0（第 13 批财务与 5D 课程）
**发布状态：** 历史版本已推送；本次员工工作台仅完成本地实现与验证，尚未提交、部署或发布
**部署提示：** 线上后端版本以 `miniprogram_todo.md` 第 4 节为准，本地 main 可能领先线上若干批

本次迭代完整分析了需求 Excel 的 **3 个 Sheet**，参考 reservation 系统的短信平台、数据维护和备份机制，从初始系统搭建持续完善为覆盖 **资源、商品、预约、履约、财务、报表和运维** 的业务系统。

---

## 2026-12-30：小程序审核合规、主动协议授权与接口环境修复

- 登录页新增默认未勾选的主动授权；微信登录、短信验证码、账号登录及手机号授权前均检查同意状态。两个协议链接打开独立滚动面板，`utils/agreements.js` 提供中英文各 8 节完整文本。
- `config.js` 不再依赖 `envVersion` 自动选择接口；`USE_LOCAL_BACKEND=false` 时开发、预览、体验、审核与正式包统一走 `PROD_API_BASE`，本机联调仅通过显式开关临时启用。
- 请求网络失败统一显示本地化友好提示。移动课表移除“全部”，默认团课，仅保留团课 / 5D；小程序 README、发布指南、后台帮助与更新日志同步。
- 微信开发者工具实测：线上首页 6 节课与 8 张轮播正常，未勾选登录零请求，两个协议均可打开关闭且各含 8 节内容，主动勾选与取消勾选正常；三种 `envVersion` 配置断言及 JS 语法检查通过。

## 2026-12-28：会员自助预约强制校验可用卡项

- `create_booking(public=True)` 移除 `course.price > 0` 的校验前提，所有自助预约均通过 `has_available_entitlement` 检查自有卡、共享卡或体验券。
- 无适用权益统一返回 `400`：`无可用卡项，如需购买，请联系音昱听堂`。小程序现有 `schedule.js` 已在预约失败弹窗展示 `err.message`，本次不修改、不上传小程序。
- 隔离内存数据库真实 HTTP 验证零价格课程、无卡、私教卡误用、过期卡、零次数卡、团课卡、单次余额和体验券；预约成功不提前扣减权益。

## 2026-12-27：手动入账双计与私教营收状态

- 手工入账移除 `exclusive=True` 限制，`record_cash` 与 `revenue_mode` 可独立组合；普通即时消费默认 `cash_basis=true,revenue_mode=immediate`，预售与消课营收口径不变，编辑保留原标志，退款继承并冲减两项。
- `GET /api/admin/sessions?detailed=true` 批量汇总预约的 `consumption / consumption_reversal` 净额，返回 `revenue_posted / revenue_amount`；电脑预约名单按状态显示入账按钮或已入营收金额，冲销后恢复待入账。
- 隔离内存数据库真实 HTTP 验证双计、预售、消课、空选项校验、编辑、退款、报表及私教重复入账和取消签到；前端构建与 Playwright 交互验证通过。

## 2026-12-26：第 13 批财务月报、组合支付与 5D 全链路

- 统一 `src/lib/date.ts` 与 `miniprogram/utils/format.js` 金额格式为两位小数，员工零售展示同步格式化。
- 新增 `member_card_report_service.py` 与 `GET /api/admin/export/member-cards.xlsx`：按截止日还原本地次卡使用、期限卡天数和金额，输出财务 13 列模板及合计公式。
- 新增 `transaction_payments` 表，手工入账保存逐渠道金额；`revenue_breakdown`、支付筛选、退款和小票均按明细分摊。手工入账通过 `exclusive=True` 强制流水/营收互斥，私教与挂账允许人工特例。
- 新增 `course_categories` 表及查询、新建、修改三个接口，默认播种 `5d`；后台课程库、预约、排课、体验券和年卡权益共用课程类别。
- `create_booking` 的开课时间拦截仅保留给 `public=True`，员工课后补约可继续走统一签到消课状态机。
- 公共课表 `course_type` 支持逗号多选；小程序、手机网页和桌面网页提供全部 / 团课 / 5D 筛选及教练照片，关闭卡预约与产品预约入口。
- API 文档更新至 229 个接口；验证覆盖 SQLite 月报金额、三渠道支付及退款、小票、5D 权益、课后补约、真实 HTTP、前端构建与微信开发者工具预览。

## 2026-12-23：小程序员工工作台、订阅消息与移动业务闭环

### 员工权限与移动接口

- 新增 `checkin.write` 能力及前后端镜像矩阵。前台/管理员保留完整预约权限，教练只能查看本人课程并签到本人团课；`bookings.write` 继续控制代约、取消、爽约和取消签到。
- 新增 `/api/staff` 18 个员工移动接口，覆盖工作台、课程、双向签到、预约名单、会员、跟进、卡核销和私教营收。教练通过 `Teacher.user_id` 做服务端课程归属过滤，扫码候选也按相同范围收敛。
- 移动会员档案使用精简序列化：教练只看相关会员、脱敏手机号和工作所需卡权益/提醒/记录，不返回证件、紧急联系人、内部备注与完整财务历史。

### 小程序与业务功能

- 新增员工短信登录、独立 `wellness_staff_token` 和工作台；会员令牌与员工令牌分别处理 401 和退出。
- 员工可扫会员码，课程名单可展示课程码；会员「到店签到」新增扫课程码。保留动态码有效期、签到窗口、多课选择、幂等防重、统一消课状态机和撤销返权益。
- 前台支持会员搜索建档、代约、取消/爽约、卡预约订单预览与核销；会员订单新增电子码 PNG。私教/评估签到后可继续消课营收，重复入账返回 409。
- 教练支持本人课程名单和课后记录，只能修改本人记录；私教/评估仍由前台完成消课和营收。
- 新增零售购物车、5D、折扣、实收、会员、支付、销售详情与撤销回库，以及入库、出库、报损登记，全部复用既有零售服务。

### 订阅消息、性能与文档

- 新增四类订阅模板配置、会员一次性授权、预约/取消/课前/卡到期发送与日志。模板字段约定写入 API 23.19；微信失败不回滚业务，短信通道独立保留。
- 新增 `member_wechat_subscriptions` 与 `wechat_message_logs` 表，授权请求编号防重；卡到期由调度任务检查，操作日志类别为 `wechat_message`。
- 首页改用 `/api/public/me/summary`；预约与交易各新增 20 条分页接口。小程序统一会员/员工 401、上传超时和二维码临时文件清理。
- 更新 `docs/API.md` 至 23 章 225 个接口，并同步后台帮助、会员 PDF、README、发布指南、客户/开发者日志和权限矩阵。
- 验证：TypeScript/Vite 构建、后端 compileall、全部小程序 JS `node --check`、微信开发者工具真实编译预览；隔离 SQLite 真实 HTTP 覆盖员工登录、课程隔离、双向签到扣卡、重复扫码、撤销返还、教练越权、课后记录、私教营收防重、卡核销防重、零售撤销回库、订阅授权防重与会员分页。

## 2026-11-30：预约权益、附件安全与并发一致性修复

- 撤销签到只返还本次实际使用的卡或体验券，并同步清理 ORM 关系，修复切换权益后重复返券。
- 会员卡有效期改为包含开卡日的 `validity_days` 天；新开卡、待定卡、手工开卡和历史导入统一口径，旧默认日期启动时自动校正。
- 线上购卡申请改用与后台一致的全局营收口径。
- 合同与评估附件改存私有目录，公开静态目录仅保留品牌、课程、会员和教练图片，旧附件继续经受权接口读取。
- 排课、教室占用和回收站恢复使用统一写锁，避免并发请求绕过冲突检查。
- 修复 Web 与小程序购卡申请筛选、核销状态及过期令牌处理；网络错误不再误清 Web 登录态。
- CSV 导出对用户可控文本做公式注入转义。
- 验证：Web 构建、后端与小程序语法检查、隔离数据库权益回归，以及真实 HTTP 并发排课、附件访问和线上营收接口检查。

---

## 一、新增功能

### 1. 会员预约与课表

- 支持手机号短信验证码登录，新会员验证后自动建立档案。
- 课程支持团课、私教、评估、工作坊、培训分类筛选。
- 新增**日、周、月三种课表视图**，支持日期切换、回到今天及手机左右滑动翻页。
- 按剩余席位显示不同状态颜色：
  - 绿色：余位充足。
  - 琥珀色：席位紧张。
  - 红色：已经约满。
  - 灰色：课程开始或结束。
- 支持课程详情、预约、取消预约和下载手机日历 `.ics` 文件。
- 预约只占用席位，**签到时才扣除卡权益或体验券**。
- 增加预约截止时间、重复预约、课程容量、会员状态、爽约限制和卡权益校验。
- 未登录会员完成验证后，可继续之前发起的预约或购卡操作。

### 2. 双向动态二维码签到

新增会员与前台双向扫码能力：

- **会员出示个人码，前台扫码签到**：通过后台手机端扫描会员动态码，自动匹配当前可签到预约。
- **前台展示课程码，会员扫码签到**：适用于团课集中到店，会员只能签到本人已预约的课程。
- 支持团课、私教、评估和工作坊，复用统一的签到与消课逻辑。
- 会员码与课程码采用独立签名，不包含手机号等敏感信息。
- 二维码 **60 秒过期、30 秒自动刷新**，接口禁止缓存。
- 可签到时间为**开课前 30 分钟至课程结束**。
- 同一会员存在多个同时段预约时，先由前台选择课程，确认前不会扣次。
- 重复扫码保持幂等，只提示已签到，不会重复消课。
- 支持撤销签到并返还原卡权益或体验券。
- 摄像头不可用时，可粘贴完整签到码，或继续使用预约名单手动签到。

### 3. 购卡申请、确认、取消与核销

- 点击“申请购卡”后，先显示系统风格确认框，不再直接生成订单。
- 未登录用户完成登录后，仍需再次确认申请。
- 确认后生成待核销订单及唯一电子码，并自动进入“我的 → 购卡记录”。
- 待核销订单不会开卡，也不会计入现金实收。
- 会员可取消本人尚未核销的申请，取消前需要二次确认。
- 取消后电子码永久失效，不能恢复或继续核销。
- 已核销、已取消订单不可重复取消。
- 取消与核销采用条件原子更新，防止并发情况下同时成功。
- 后台财务新增明确的“已取消”状态，不再错误归入“已退款”。
- 创建和取消申请均写入操作日志。

### 4. 排课与教室资源管理

- 支持单节排课、编辑排课、调整容量、调课、取消课程和复制上周课表。
- 复制课表时逐节检查重复课程、教练冲突和教室冲突，并返回跳过原因。
- 新增私教一步预约：一次完成排课、会员预约、教练和教室冲突检查。
- 新建或编辑排课时，根据所选时间即时查询教室占用：
  - 冲突教室直接禁用。
  - 显示冲突课程或内部占用的时间、课程和教练信息。
  - 编辑课程时排除课程自身，避免误报。
  - 保存时仍由服务端进行最终冲突校验。
- 课程容量不能低于当前有效预约人数。
- 取消整节课程会处理预约、席位、已扣权益及会员通知，同时保护已经完成的消课历史。
- 教室总览支持：
  - 15 分钟精度排期。
  - 楼层筛选。
  - 卡片和列表视图。
  - 教室自定义排序。
  - 内部活动、公司活动、企业课等占用登记。
  - 占用编辑、取消及冲突检查。
- 教练支持独立管理和照片上传。

### 5. 会员档案与卡课权益

- 建立会员完整档案，整合基本资料、会员卡、预约历史、训练及评估记录、合同附件。
- 支持按姓名、英文名和手机号检索，避免重复建档。
- 卡课产品支持次卡、周期卡、私教卡和组合套餐。
- 套餐按课程类型维护独立权益，不再简单共用一个次数池。
- 支持会员卡：
  - 延期与批量延期。
  - 冻结与恢复。
  - 剩余次数人工校正。
  - 升卡并生成补差流水。
  - 转卡。
  - 家庭共享及移除共享。
- 自有卡和共享卡均可用于预约及消课。
- 新增真实可用的免费体验券，支持发放、停用、消课和撤销返还。
- 新增会员提醒、到期提示及生日前 7 天提醒。
- 合同、评估和会员附件支持上传、下载、编辑分类、删除和恢复。

### 6. 财务入账与经营报表

- 到店售卡实现**开卡与购买流水同时生成**，避免只有卡没有账或只有账没有卡。
- 支持电子码核销开卡、手工入账、流水编辑、退款及 CSV 导出。
- 全额退款可关联销卡，同时保留历史预约与消课记录。
- 购买、升卡和退款流水作为审计凭据保留，不允许随意删除。
- 区分以下财务口径：
  - 现金实收。
  - 购买及升卡入账。
  - 退款支出。
  - 确认营收。
- 确认营收支持：
  - 365 天年卡及相关套餐按天分摊。
  - 私教按实际消课确认。
  - 团课卡按购买确认。
- 经营报表覆盖预约人次、实际上课、取消率、开课率、教练课时、教室使用率、内部占用及重点时段分析。

---

## 二、系统管理与安全

### 短信通知

- 沿用 reservation 系统的欣欣云短信平台及接入方式。
- 支持演示发送和真实发送两种模式。
- 支持预约成功、预约取消和课前提醒场景独立开关。
- 支持短信签名、模板变量、发送接口、余额接口及提醒时间配置。
- 提供余额查询、测试短信、运营商回包和短信发送日志。
- 短信密码仅保存 MD5，不在后台回显。
- 课前提醒增加防重复发送机制。

### 账号与权限

- 支持管理员、前台、财务、教练及只读角色。
- 支持员工新增、编辑、角色调整、密码重置和停用。
- 权限不仅在导航中隐藏，也由服务端再次校验。
- 预约、签到、购卡、核销、退款、备份等关键操作保留审计记录。

### API Key 管理

- 新增 API Key 完整管理页面，不再以无管控方式开放接口。
- 支持创建、编辑、复制、权限范围、有效期、启停、轮换和删除。
- 完整密钥仅在创建或轮换时显示一次，之后只展示掩码。
- 默认建议 90 天有效期，也可按业务需要设置。
- 实际权限同时受创建人角色和 Key 权限范围限制。
- API Key 不能管理其他密钥、修改登录密码或访问会员个人接口。
- 使用日志记录请求路径、状态码、IP、时间和客户端信息。
- 无效、过期及被拒绝的调用同样记录，日志不保存完整密钥或查询字符串。

### 数据维护与回收站

- 支持会员 CSV 模板下载、批量导入及重复手机号跳过或更新策略。
- 支持会员、预约和财务流水 CSV 导出。
- 提供 SQLite 在线一致性备份、备份下载、自动备份计划和保留份数管理。
- 支持从已有备份或上传数据库恢复。
- 恢复前自动备份当前数据库，并校验文件头、完整性和必要业务表。
- 可编辑业务数据、合同及附件补齐完整 CRUD。
- 删除数据统一进入回收站，日常列表、权益、报表、导出和自动短信立即排除。
- 管理员可检索并恢复误删数据；恢复时重新校验关联关系和排课冲突。
- **仅管理员且数据保留满 180 天后才能彻底删除**。
- 合同及附件在回收站期间保留文件，彻底删除时才清理磁盘文件。
- 对存在有效预约、未来排课或到课历史的数据实施删除保护。

---

## 三、界面与交互优化

- 项目品牌统一为“音昱 Wellness”，修正后台品牌文字与背景颜色相近的问题。
- 支持上传和替换站点 Logo、favicon，并可恢复默认品牌图片。
- 前后端开发端口调整为：
  - 前端：`38733`
  - 后端：`38734`
- 管理后台补齐中英文双语，包括页面、状态、表单、提示和财务文案。
- 手机端将客户等高密度表格转换为卡片布局，系统检查会员端和员工端的响应式展示。
- 手机左右滑动用于课表或内容翻页，避免依赖横向滚动条。
- 会员端导航滚动时贴顶，方便长页面中随时切换。
- 预约、取消等反馈改为更明显、位置稳定的通知。
- 退出登录增加确认，并统一为系统风格的确认框。
- 移除数字输入框原生上下箭头。
- 对外首页及课表翻页增加方向性过渡动效。
- 后台导航重新整理为经营概览、教室总览、预约与签到、排课中心、会员管理、资源管理、财务入账、报表分析和系统设置。
- 教室管理、教练管理从系统设置中拆出，归入资源管理独立页面。
- 桌面端父子导航改为**鼠标悬停右侧弹出、移开自动消失**，不再采用展开或折叠模式。
- 手机端继续使用完整汉堡菜单，不受桌面悬停导航影响。
- 帮助入口仅保留在员工登录和后台区域，不在对外网站展示。

---

## 四、问题修复

- 修复后台切换页面时，滚动条出现或消失导致内容区域先偏移、再回正的横向抖动。
- 修复后台直接访问或刷新 `/admin/bookings` 等前端路由时返回 `{"detail":"Not Found"}` 的问题。
- 修复帮助文档内部链接及后台深层链接刷新后的路由匹配问题。
- 修复签到、完成、取消之间可能产生的状态衔接和权益返还问题。
- 修复重复预约、重复签到、重复核销和并发扣次风险。
- 修复已取消购卡订单被错误展示为退款的问题。
- 修复品牌标题对比度、手机端表格和反馈通知位置等体验问题。

---

## 五、文档与开发者支持

- 新增完整的双语系统操作指南：
  - 支持搜索、章节跳转、打印和保存 PDF。
  - 覆盖会员、前台、排课、会员卡、财务、报表、短信、权限、备份、回收站及故障排查。
  - 增加每日、每周和每月运营检查清单。
- 新增并持续同步完整 API 文档：
  - 当前共 **123 个接口**（本批次后为 125 个）。
  - 包含鉴权、角色、API Key、数据结构、错误码、分页、并发规则及典型业务调用顺序。
  - 提供 `docs/API.md` 和可视化 `public/api-docs.html`。
- 二维码签到、购卡取消、回收站和教室冲突查询等最新能力均已同步到帮助与 API 文档。

---

## 六、验证与交付

本次迭代完成了真实业务链路及边界验证，包括：

- 课程、预约、取消、签到、消课、撤销、爽约和权益返还。
- 双向二维码签到、重复扫码、过期码、篡改码、越权访问和时间窗口。
- 多课程候选签到，以及摄像头真实识别流程。
- 购卡申请、确认、取消、核销、重复取消、他人订单访问和并发互斥。
- 卡次数准确扣减，重复操作不会重复扣次。
- 320px、390px 等手机宽度下的二维码、扫码和业务页面适配。
- 前端生产构建、后端 Python 编译检查和 Git 差异检查均通过。
- 测试产生的临时会员、订单、预约、卡、日志及验证码数据已清理。

**最终业务闭环：**

> 课程与资源维护 → 会员购卡与入账 → 课程预约 → 双向扫码签到 → 自动消课 → 撤销与异常处理 → 财务及经营报表 → 短信通知与审计 → 数据备份与恢复

---

## 八、后台导航重构与角色能力矩阵（2026-11-18）

### 1. 能力模型（单一事实来源）

- 新增 `backend/app/permissions.py`：全系统唯一的“角色 → 能力”定义处，含 19 项能力、5 个角色、`RESOURCE_CAPABILITIES`（可回收资源 → 所需能力）与 `permission_matrix()`。
- 新增 `src/lib/permissions.ts`：前端镜像矩阵（`Capability`、`ROLE_CAPABILITIES`、`hasCapability()`、`useCan()`、`RESOURCE_CAPABILITIES`），优先使用服务端下发的 `user.capabilities`，缺失时才回退本地矩阵。
- `serializers.user_dict` 增加 `capabilities` 字段，登录与 `GET /api/auth/me` 均返回，菜单与按钮显隐不再硬编码角色名。

### 2. 后端鉴权改造

- `deps.py` 新增 `require_capability(capability)` 能力门，取代 `require_admin` / `require_read` / `require_staff` 等按角色名写死的依赖；新增 `require_dashboard`、`require_bookings_view/write`、`require_members_view/write`、`require_records_write`、`require_cards_write`、`require_catalog_view/write`、`require_products_view/write`、`require_finance_view`、`require_reports`、`require_recycle_view/write`、`require_settings_view/write`。
- 全部 `routers/*.py` 依赖项重映射到对应能力门；`checkin.py` 的课程码与前台扫码改用 `require_bookings_write`。
- `recycle_service._check_write_role` 改为按 `can_manage_resource(role, resource)` 校验，移除 `FRONTDESK_RESOURCES` / `FINANCE_RESOURCES` / `ADMIN_RESOURCES` 三份角色白名单常量。
- `GET /api/admin/meta` 按能力裁剪：`products` 仅在 `products.view` 时返回，`users` 仅在 `settings.view` 或 `members.write` 时返回。
- `deps.py` 移除 `require_roles` 与 `require_admin` / `require_staff` 别名，接口层只保留能力门，避免再次出现按角色名写死的分支。
- `checkin.py` 的课程码与前台扫码改用 `require_bookings_write`；`recycle_service` 的删除校验改为 `can_manage_resource(role, resource)`。

### 4. 组合权限入口

- 前端新增 `hasAnyCapability()`，导航项与路由守卫支持“满足其中之一即可”，用于“财务入账”这类既能看流水、也能只做电子码核销的组合入口。
- `FinancePage` 拆分渲染：具备 `finance.view` 的角色看到完整流水、汇总与导出；仅有 `revenue.write` 的前台只看到电子码核销，并给出说明，避免前台被挡在核销流程之外。
- `GET /api/admin/maintenance/export/{kind}.csv` 改为按导出类型判定能力（`members.view` / `bookings.view` / `finance.view`），不再一律要求管理员；API Key 仍需 `maintenance:write`。
- `App.tsx` 的路由守卫在概览页本身无权访问时给出提示页，避免反复跳回同一路由形成死循环。

### 3. 新增接口

- `GET /api/admin/courses`：课程库列表，支持 `course_type`、`q`、`active_only` 筛选，供独立页面渲染卡片/表格两种视图。
- `GET /api/admin/role-permissions`：返回角色能力清单与权限矩阵；`required_api_key_scope` 对该路径强制要求 `settings:write`，只读 scope 不返回。

### 4. 前端导航与页面

- `AdminLayout` 导航改为声明式 `navSections()`，按能力过滤菜单项与分组；分组无可见子项时整体隐藏。
- `App.tsx` 的 `Protected` 组件新增能力守卫，路由与菜单使用同一份能力判定，无权访问时回落到经营概览。
- 新增 `src/pages/admin/CoursesPage.tsx`：课程库独立页面，支持筛选、搜索、增删改查、图片上传与移除、卡片/表格视图切换、移入回收站。
- 删除 `src/components/CourseLibraryModal.tsx`，排课页改为跳转新页面。
- `RecycleDeleteButton` 按 `RESOURCE_CAPABILITIES` 自动隐藏无权删除的按钮；`MemberProfileDrawer` 改为接收 `can(capability)` 回调，按能力逐项控制购卡、赠券、共享、转卡、跟进记录等操作。
- `ProductsPage` / `FinancePage` / `BookingsPage` / `RoomsPage` / `MembersPage` 的写操作按钮统一改为 `useCan(...)` 判定。

### 5. 文档

- `docs/API.md` 新增 1.4 节角色能力矩阵、第 8 章课程库列表、第 10 章角色权限矩阵接口，接口总数更新为 **125 个**（与 `/openapi.json` 逐条比对一致）。
- `public/api-docs.html` 由 `python docs/build_api_docs.py` 重新生成（17 章节 / 125 接口）。

**验证：** `npm run build`（`tsc -b` + `vite build`）通过；`python -m compileall -q backend/app` 通过；五个角色冒烟测试覆盖课程库、权限矩阵、流水、报表、产品、会员与回收站接口的读写，权限外请求均返回 `403` 且未落库。

---

## 七、教练账号关联与业务逻辑加固（2026-11-18）

### 1. 教练与员工账号关联

- `teachers.user_id` 用于把教练绑定到角色为 `teacher` 的员工账号；未关联时为 `null`，一名教练最多关联一个账号，一个账号最多被一名教练占用。
- `POST/PATCH /api/admin/teachers` 增加关联校验：账号必须存在、未删除、角色为 `teacher`，且未被其他教练占用，否则返回 `400` / `409`；传入与当前一致的 `user_id` 时跳过重复校验。
- `database.ensure_constraints()` 启动时清理历史重复关联后建立部分唯一索引 `ux_teachers_user_id`；建索引失败只记录日志，不阻断服务启动。
- 回收站链路对称化：教练移入回收站时停用关联账号，恢复或彻底删除后还原账号启用状态，并写入 `restore_linked_account` 审计。

### 2. 照片与图片管理

- 新增 `DELETE /api/admin/teachers/{teacher_id}/photo` 与 `DELETE /api/admin/courses/{course_id}/image`：清空 `image_url` 并删除服务器上的旧文件。
- 前端教练与课程表单移除冗余的图片 URL 输入框，只保留上传控件。

### 3. 员工自助资料与密码

- 新增 `PATCH /api/auth/me` 与 `POST /api/auth/me/password`：任意角色的登录员工均可修改自己的姓名、绑定手机号与密码。
- 手机号唯一性与格式校验；改密需校验原密码，新旧密码相同直接拒绝；API Key 不具备修改登录密码的能力。
- 前端新增 `PersonalProfilePanel`，挂在后台侧边栏左下角头像上，取代原先仅管理员可见的账号编辑入口。

### 4. 座位计数缺陷修复（超卖风险）

- `booking_service._release_session_slot()` 原先在条件 UPDATE 之后又对 ORM 实例做了一次自减，导致后台取消预约时名额被扣两次。
- 修复后只保留原子 UPDATE，并通过 `db.refresh()` 同步实例状态；10 个名额的课程不会再被约到 12 人。

### 5. 输入校验与错误码治理

- `utils.py` 新增 `as_int` / `as_float` / `as_bool` / `valid_benefits`，非法数值统一返回 `400` 而不是 `500`。
- 应用范围：会员与会员卡、产品与手工入账、升额、提醒与体验券、排课与课程 / 教室 / 教练、系统设置、公开端购卡申请。
- 外键校验：`Member.advisor_id`、`MemberRecord.teacher_id` 写入前校验目标存在，非法编号返回 `400`。
- 排课接口统一归一化日期、时间、容量、状态与外键，并拒绝结束时间早于开始时间。
- `card_service` 与 `public` 生成卡号 / 电子码时增加去重重试，随机撞码不再直接 500。

### 6. 并发与一致性

- `PATCH /api/admin/cards/{id}` 改为基于 `member_cards.version` 的乐观锁更新，版本不符返回 `409`，避免与并发签到扣次互相覆盖。
- `card_dict` 暴露 `version`，前端 `MemberProfileDrawer` 在卡权益操作时携带版本号；遇到 `409` 自动关闭编辑框并刷新数据。
- 版本比较统一对历史 `NULL` 版本号做兼容（`version IS NULL` 视同 `0`），避免老数据上的并发校验永远失败。
- 会员卡剩余次数调整后按 `total_sessions` 截断；套餐分项权益在写入前做结构校验。
- CSV 会员导入在 `autoflush=False` 下无法感知同文件内新建会员，改为维护本次导入的手机号索引，避免唯一约束冲突导致整批回滚。

### 7. 权限模型调整

- 新增 `require_revenue = require_roles("admin", "finance", "frontdesk")`，用于购卡、升额、电子码核销与私教消课营收入账。
- 保留 `require_finance` 给纯财务操作，避免前台与财务互相锁死。
- `deps.required_api_key_scope()` 修正 `PATCH /api/admin/records/{id}` 无规则可匹配的问题（此前任何凭证都是 403），并把收入账与升额划入 `finance:write`。

### 8. 前端体验

- 后台侧边栏头像与角色标签按新角色体系补全；只读账号在排课与教室页面禁用编辑按钮并给出说明。
- 员工停用增加二次确认弹窗；回收站显示总条数。
- `adminMessages.ts` 补充约 90 条后端提示的中英映射，并新增“必须是数字 / 有限数字 / 布尔值 / 不能为空”四种通用句式翻译。
- `apiFetch` 在英文界面下自动翻译后端 `detail`，错误对象附带 HTTP 状态码，便于前端区分冲突（`409`）等情形。

### 9. 文档

- `docs/API.md` 同步教练账号关联规则、`PATCH /api/auth/me`、两张图片删除接口、权限措辞与 API Key 范围说明，共 **123 个接口**（本批次后为 125 个）。
- `public/api-docs.html` 由 `python docs/build_api_docs.py` 重新生成。

**验证：** `npx tsc -b` 无错误；`npm run build` 通过；`python -m compileall -q backend/app` 通过。

**最新提交：** `2d110f883117886079c4cc64af9269661d218d8f`
**GitHub：** `https://github.com/dqf514/WellnessBooking`

---

## 九、更新说明页面与侧边栏底部快捷操作（2026-11-18）

### 1. 图文更新说明页面

- 新增 `public/changelog-2026-11-18.html`（该文件已于 2026-11-23 更名为 `public/changelog-details.html`）：独立静态页面（无构建依赖，直接由 `SPAStaticFiles` 伺服），按“需求 → 实现 → 画面”逐条对照 2026-11-17 的 14 条需求与 2026-11-18 的 6 组改动，并附 26 张界面截图与图注。
- 截图资源置于 `public/changelog-2026-11-18/`（现已更名为 `public/changelog-images/`），统一压缩到宽 1500px 以内，四张大图转 JPEG 控制体积（合计约 5MB）。
- 页面复用 `public/help.html` 的 pine/sage 设计变量，含目录锚点、打印样式（可直接“打印 / 保存 PDF”）、响应式布局与移动端适配。
- 权限矩阵表直接取自 `backend/app/permissions.py` 的 `CAPABILITY_GROUPS` 与 `ROLE_CAPABILITIES`（19 项能力 × 5 种角色）。

### 2. 侧边栏底部快捷操作

- `AdminLayout.tsx`：侧边栏底部原“English / 操作指南 / 会员预约端”三项，收起为 `.sidebar-quick` 横向排列的三个图标按钮（语言用新增的 `globe` 图标，操作指南用 `book`，会员预约端用 `home`），保留 `aria-label` 与 `title` 说明。
- `UI.tsx`：`IconName` 新增 `globe`，并补充对应路径。
- `styles.css`：新增 `.sidebar-quick` / `.sidebar-quick-btn` 样式（深色底 40×40 方钮、悬停高亮、移动端 44×44）。

**验证：** `npm run build`（`tsc -b` + `vite build`）通过；桌面端与 432px 手机端均已截图核对。

---

## 十、系统设置“更新日志”页（2026-11-18）

### 1. 数据与组件

- 新增 `src/lib/changelog.ts`：版本常量（`APP_VERSION` / `APP_RELEASE_DATE` / `API_VERSION` / `API_ENDPOINT_COUNT`）与结构化更新日志（`changelogReleases`，按日期为分界，每条含版本号、概述与分组要点，中英双语）。
- 新增 `src/pages/admin/settings/ChangelogSettings.tsx`：版本卡片 + 按日期分界的时间线，右上角链接到完整图文说明页 `/changelog-2026-11-18.html`（现为 `/changelog-details.html`）。
- `SettingsPage.tsx` 新增 `changelog` 标签页（“更新日志”），位于“操作日志”之后。
- `src/styles.css` 新增 `.changelog-version` / `.changelog-timeline` / `.changelog-release` / `.changelog-group` 样式，窄屏下时间线转为单列。
- `src/lib/adminTranslations.ts` 补入“更新日志 / 当前版本 / 接口版本 / 更新批次 / 查看完整图文更新说明”等后台文案的中英映射。
- `package.json` 版本号由 1.0.0 提升为 1.1.0；API 契约版本仍为 v1.0.0（无破坏性变更，接口总数仍为 125）。

**验证：** `npm run build`（`tsc -b` + `vite build`）通过；后台“系统设置 → 更新日志”已截图核对中英文渲染。

---

## 十一、会员自助资料与获客来源下拉（2026-11-18）

### 1. 会员端自助维护个人资料

- `backend/app/routers/public.py` 新增三个会员端接口：
  - `PATCH /api/public/me/profile` —— 会员自助修改姓名与生日（姓名非空、≤ 40 字；生日须为 `YYYY-MM-DD`、不晚于今天、不超出 120 年；空生日视为清空）。
  - `POST /api/public/me/phone/code` —— 发送换号验证码，`purpose` 取 `current` / `new`，分别复用 `send_otp` 的 `member_phone_current`、`member_phone_new` 两个用途，验证码 5 分钟有效、60 秒防重发。
  - `POST /api/public/me/phone` —— 原号与新号两段验证码均通过后才改号，改号前校验新号未被其他会员占用，写入 `member / change_phone` 操作日志（日志中手机号掩码）。
- 短信验证码表沿用既有 `SmsOtpCode`，未新增表；`ensure_schema()` 无需改动（未新增数据库列）。
- 新增 `src/components/MemberProfilePanel.tsx`：会员端“个人信息”面板，含会员编号、入会时间、绑定手机号（掩码）、姓名与生日表单、双验证码换号流程，演示模式下显示 `dev_code`。
- `src/pages/PublicHome.tsx`：“我的”弹窗新增 `profile` 标签页并设为默认页签，渲染 `MemberProfilePanel`，保存后调用既有的 `loadMe` 刷新。
- `src/styles.css` 新增 `.member-profile-panel` / `.profile-block` / `.profile-summary` / `.profile-notice` 样式，窄屏下摘要转单列。

### 2. 获客来源改为下拉选择

- `backend/app/membership_service.py` 新增 `MEMBER_SOURCE_OPTIONS`（16 个行业常用渠道）、`normalize_member_source()`（空白规整与 20 字上限）与 `split_member_source()`（拆出“其他 · 说明”）。
- `backend/app/routers/admin_core.py`：`GET /api/admin/meta` 增加 `member_sources`；`create_member` / `update_member` 对 `source` 做归一化校验，保留历史自定义写法（不做枚举拒绝，避免开放 API 写入被拦截）。
- `src/pages/admin/MembersPage.tsx`：“获客来源”输入框改为 `<select>`，选项取自 `meta.member_sources`；选择“其他”时展开“来源说明”输入框，保存时拼成 `其他 · 说明`；档案中的历史自定义值以“历史记录”选项形式保留，不会被静默改写。
- `src/types.ts`：`Meta` 增加 `member_sources` 字段。

### 3. 文档

- `docs/API.md`：会员端章节由 12 个接口增至 15 个（新增 4.13 ~ 4.15），`GET /api/admin/meta` 补充 `member_sources` 说明，`POST /api/admin/members` 补充来源字段规则。
- `python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（接口总数 125 → 128）。
- `src/lib/changelog.ts`：`API_ENDPOINT_COUNT` 同步为 128，并在 2026-11-18 批次新增“会员自助资料与获客来源”分组。

**验证：** `npm run build`（`tsc -b` + `vite build`）通过；`curl` 覆盖 11 项接口行为（含未来生日、空姓名、验证码用途错误、换号后旧号失效、新号被占用等异常分支）；会员端桌面/移动端与后台会员编辑弹窗均已截图核对。

---

## 十二、教室总览横向导航与列宽优化（2026-11-18）

### 1. 顶部滚动按键与教室色块

- `src/pages/admin/RoomsPage.tsx` 新增 `scrollRef`（表格横向滚动容器）、`stripRef`（色块条容器）与 `scroll` 状态（`scrollLeft` / `scrollWidth` / `clientWidth`）。
- 滚动监听：容器 `scroll` 与 `window` `resize` 时同步状态，并把色块条 `scrollLeft` 按比例对齐到表格位置（色块条相当于缩略滚动条）。
- `columnWidth` 由 `scrollWidth / 可见教室数` 推导，`firstVisible` / `lastVisible` 由滚动位置换算，用于高亮当前可见教室。
- `scrollRooms(direction)` 以 0.8 屏宽为步长平滑平移；`jumpToRoom(index)` 精确定位到某间教室并把对应色块带入可视区。
- 左右按键的 `has-course` 样式由该方向是否存在有排课的教室决定（`rooms.slice(...)`），到两端时按键 `disabled`。
- 顶部操作带仅在宽屏渲染（`compact` 为移动端分页模式），CSS 侧 `@media (max-width: 700px)` 隐藏 `.room-scroll-strip`。

### 2. 结构与样式调整

- 新增 `.room-scroll-strip` / `.room-scroll-arrow` / `.room-scroll-track` / `.room-chip`（`course` / `reserved` / `free` 三种配色）与 `.room-scroll-hint` 样式。
- 教室列最小宽度由 150px 压缩为 104px（`.room-columns { min-width: calc(var(--room-count) * 104px) }`），同样宽度下可见教室由约 10 间增加到约 13 间。
- 时间轴从滚动容器中独立出来：`.room-timeline` 改为 `.room-timeline-frame`（`grid-template-columns: 54px minmax(0, 1fr)`），左列为时间轴、右列为 `.room-timeline-scroll` 滚动容器，`.room-columns` 变成滚动容器内的网格；横向滚动时时间刻度保持可见。
- 移动端媒体查询同步调整：`.room-timeline-frame` 在窄屏恢复 `display: block` 并去掉边框，时间轴继续隐藏，教室卡片竖排。

### 3. 验证

- `npm run build`（`tsc -b` + `vite build`）通过，无新增类型错误。
- 以 16 间教室的临时数据做了截图核对：初始位置左键置灰、点击右键后表格平移且时间轴不动、点击色块可定位到指定教室；移动端分页卡片布局与顶部操作带隐藏均正常。
- 验证用临时教室与当日课程已在核对完成后从 `backend/data/wellness.db` 删除，数据库恢复为 5 间教室的原状。

---

## 十三、会员档案头部重排（2026-11-18）

### 1. 问题定位

上一批新增的会员端 `MemberProfilePanel` 复用了通用类名 `.profile-summary`，其样式写在 `src/styles.css` 靠后位置（`.member-profile-panel .profile-summary` 之前是裸 `.profile-summary`），特异性与出现顺序都压过后台抽屉的同名规则，导致：

- `.profile-summary span { background: var(--paper) }` 把后台抽屉的头像 `.profile-avatar` 也染成浅灰，出现“文字与背景没反差、看不清”的问题。
- `.profile-summary { grid-template-columns: repeat(3, minmax(0, 1fr)) }` 把后台抽屉的资料区压成三列堆在中间，纵向占位变高。

### 2. 实现

- `src/styles.css`：会员端规则收窄作用域为 `.member-profile-panel .profile-summary`（含 `span` / `small` / `strong` 与 640px 媒体查询），后台抽屉的 `.profile-summary` / `.profile-avatar` 样式恢复正常。
- `src/components/MemberProfileDrawer.tsx`：头部结构由“头像 + h2 + `.profile-contact-grid` + `.profile-meta` + 备注”改为三段式：
  - `.profile-head`：头像 + 中文名（大字）与英文名（小字）同一行；
  - `.profile-facts`：手机号 / 性别 / 出生日期 / 获客来源 / 会籍归属 / 微信号 / 紧急联系合并为一行，`repeat(auto-fit, minmax(130px, 1fr))` 自适应铺满宽度；
  - `.profile-note`：备注单独一行，图标由 `bell` 改为 `book`，颜色沿用 `--amber-soft`。
- 样式新增 `.profile-head` / `.profile-facts` 系列规则，`.profile-avatar` 由 84×100 圆角块改为 54×54 方块；删除已无引用的 `.profile-contact-grid`、`.profile-meta` 及其在各档媒体查询中的覆盖规则。
- 移动端（≤700px）头部压缩为 46px 头像与 20px 姓名，`.profile-facts` 最小列宽降到 112px；≤480px 时 `.profile-facts` 固定两列。

### 3. 验证

- `npm run build`（`tsc -b` + `vite build`）通过。
- 截图核对：后台抽屉宽屏（1600px）与窄屏（390px）下姓名行、信息行、备注行均按预期排布；会员端“个人信息”面板（`.member-profile-panel`）显示未被影响。

---

## 十四、教室总览全屏大屏视图与自适应排课块（2026-11-18）

### 1. 全屏排课表

- 新增 `src/components/RoomScheduleBoard.tsx`：通过 `createPortal` 挂到 `document.body`，全屏铺满视口（`.room-board`），标题栏保留标题、居中的日期与时钟、操作提示与关闭按钮。
- 布局按可用空间自适应：`.room-board-body` 为 `grid-template-columns: 52px minmax(0, 1fr)`，列宽 `roomWidth = floor((bodyWidth - 52) / 教室数)`，行高 `hourHeight = floor((bodyHeight - 30) / 小时数)`，分别写入 CSS 变量 `--board-room-width` 与内联高度，保证所有教室与 07:00–22:00 全部落在视口内，无需横向或纵向滚动。
- 键盘：`document` 上的 `keydown` 监听 `ArrowLeft` / `ArrowRight` 切换日期（复用 `addDays`）、`Escape` 关闭；打开时给 `body` 加 `room-board-open` 类以锁定页面滚动，卸载时移除。
- 打印：`@media print` 中隐藏 `#root`、把 `.room-board` 改为静态定位、列宽改为 `minmax(0, 1fr)` 均分，并声明 `@page { size: A3 landscape; margin: 8mm }`，实测 `Page.printToPDF` 输出单页 A3 横向（1191×842pt）。
- 入口：`RoomsPage` 新增 `.room-board-action` 按钮（`Icon name="expand"`，图标在 `src/components/UI.tsx` 补充），现位于右上角 `PageHeader` 的按钮区（详见第十六节），`≤700px` 时隐藏（移动端为分页卡片视图，不提供大屏）。
- `RoomsPage` 新增 `shiftDate(delta)`，全屏下的前后翻日不与移动端的“翻页”逻辑冲突。

### 2. 浏览器全屏（等同 F11）

- 新增导出函数 `requestBoardFullscreen()`：调用 `document.documentElement.requestFullscreen()`，失败时静默降级（`.catch(() => {})`）为整页浮层，不影响大屏本身。
- 组件内监听 `fullscreenchange`：进入全屏后浏览器地址栏与工具栏自动隐藏；退出全屏时同步关闭大屏；组件卸载时若仍处于全屏则调用 `exitFullscreen()` 还原。
- 样式补充 `html:fullscreen, html:fullscreen body { overflow: hidden; background: #fff; }`，避免全屏时出现滚动条与白边。
- 说明：自动化浏览器 profile 未授予 Fullscreen 权限（`Runtime.evaluate` 报 “Permissions check failed”，真实 CDP 鼠标点击同样被拒），因此该路径只能在真实浏览器中验证，代码保留降级兜底。

### 3. 居中日期与实时时钟

- 标题栏改为 `grid-template-columns: 1fr auto 1fr` 三列：左侧标题、中间日期 + 时钟、右侧提示与关闭按钮；`.room-board-title` 用 `justify-self: start`，`.room-board-tools` 用 `justify-self: end`。
- 新增 `useClock()`：`setInterval` 每秒更新 `new Date()`，卸载时清理定时器；显示格式 `HH:MM:SS`，`.room-board-clock` 字号 32px、日期 22px。
- 星期由 `new Date(`${date}T00:00:00`).getDay()` 映射到 `WEEKDAYS`。

### 4. 排课块高度覆盖时间段 + 文字随格子自适应

- `RoomsPage.blockStyle()` 与 `RoomScheduleBoard.sizeOf()` 均改为按 `结束时间 - 开始时间` 计算高度（`Math.max(26/24, 时长 / 60 * 行高)`），`top` 仍按开始时间定位。
- 样式侧使用 **CSS 容器查询**：`container-type: size` 让排课块成为独立容器，字号用 `cqh` / `cqw` 单位取小值自适应（`max(10px, min(30cqh, 12cqw))` 与 `max(12px, min(42cqh, 20cqw))`），并以 flex 垂直居中、单行省略号收尾。
- 需注意 CSS 层叠：文件后段的 `.room-block > span { font-size: 12px }` 等同优先级规则会覆盖新规则，已删除/改写；`noUnusedLocals` 下 `tsc -b` 是唯一质量闸门。

### 5. 左侧时间刻度对齐修复

- 原 `.time-axis > span` 用绝对定位相对 `.time-axis` 定位，而 `.time-axis` 含 78px 表头，导致刻度整体上移约一小时（实测标签 450.39px vs 网格线 516.39px）。
- 改为新增 `.time-axis-track` 容器（`height: 900px`）承载刻度，`.time-axis-track > span` 相对该容器定位并 `translateY(-6px)`，与网格线、课程块严格对齐；`≤700px` 媒体查询同步调整字号与右偏移。

### 6. 验证

- `npm run build`（`tsc -b` + `vite build`）通过。
- CDP 脚本核对：全屏打开后 `ArrowRight` 日期由 2026-11-18 变为 2026-11-19、`ArrowLeft` 还原、`Escape` 关闭且 `body` 类名复位；时钟从 `14:44:45` 走到 `14:47`，再次采样从 `14:48:45` 走到 `14:48:47`。
- 字体测量：普通排课块 60px×93px 对应 `span` 11.7px / `strong` 16.38px；大屏排课块 55px×83px 对应 `span` 10px / `strong` 14px。
- 截图核对：1600px 下 17 间教室全部可见且无滚动条；打印媒体模拟与 `printToPDF` 均只输出排课表本身（无后台侧边栏与工具栏）。
- 验证用临时教室、当日课程与占用记录已在核对完成后从 `backend/data/wellness.db` 删除，数据库恢复原状。

---


## 十五、经营概览今日安排与教室大屏直达（2026-11-18）

### 1. 后端数据复用

- 无需新增接口：概览面板直接复用 `GET /api/admin/rooms/overview?date=YYYY-MM-DD`（已具备 `require_catalog_view` 能力门），返回的 `rooms[]` 含 `sessions[]` 与 `reservations[]`。
- `DashboardPage` 新增 `OverviewRoom` / `RoomReservation` / `TimelineItem` 三个本地类型，`USAGE_TYPES` 映射 `internal` / `company` / `enterprise` 三种教室占用类型到中文名、标签色调与色值。

### 2. 今日安排面板

- 面板标题由“今日课程”改为“今日安排”，`timeline` 用 `useMemo` 把 `data.upcoming` 的课程与 `overview[].reservations` 的教室占用合并，按 `start_time` 再按 `end_time` 排序。
- 课程条目渲染为 `<Link to="/admin/bookings">`，教室占用渲染为只读 `<div class="timeline-row reservation">`（`cursor: default`），避免误触。
- 徽标：课程显示 `已约/容量`（余位为 0 时红色），教室占用显示类型标签（琥珀/蓝色）。
- 文案补入 `src/lib/adminTranslations.ts`（“今日安排”“打开教室大屏”），英文回退查 `adminTranslations` → `adminMessages`。

### 3. “完整课表”直达教室大屏

- 面板右上角新增 `.panel-action` 按钮（原为无按钮的静态标题），点击时 `setBoardOpen(true)` 并调用 `requestBoardFullscreen()`。
- 大屏数据按 `boardDate` 独立拉取：`useEffect` 依赖 `[boardOpen, boardDate]`，左右方向键切日时自动按新日期重新请求 `/api/admin/rooms/overview`。
- `RoomScheduleBoard` 组件本身可复用，教室总览页与经营概览页共用同一实现。

### 4. 验证

- `npm run build` 通过。
- CDP 核对：经营概览渲染 12 行，其中 4 行为教室占用，徽标分别为“内部使用 / 公司活动 / 企业活动”；点击“完整课表”后大屏打开，含 17 间教室、68 个排课块。
- 截图：`public/changelog-images/32-room-board.jpg`、`33-rooms-blocks.jpg`、`34-dashboard-schedule.jpg`。

---

## 十六、教室总览布局收紧（2026-11-18）

### 1. 日期选择并入筛选区

- `RoomsPage` 中原本的 `<Field label="查看日期">` 换成自定义的 `.room-date-field`（`div.field` + `span` 标签 + `.room-date-picker`），下拉框左右各放一个 `.icon-button`，分别调用 `shiftDate(-1)` / `shiftDate(1)`。
- 不用 `Field` 组件的原因：`Field` 渲染的是 `<label>`，内嵌两个 `<button>` 会造成 label 与多个可标记控件关联的无效嵌套。
- 移动端（`≤700px`）下 `.filter-panel .room-date-field` 占满整行，两个箭头放大到 40×42px 便于点按。
- `shiftDate()` 原本只被全屏大屏的翻日使用，现在同时服务筛选区箭头；移动端底部“教室 N / M 页”的翻页仍走 `previous()` / `next()`（内部含翻页与翻日的兼容逻辑），行为不变。

### 2. 全屏按钮移到右上角按钮区

- `.room-board-trigger` 从 `.room-date-navigation` 中删除，改为 `.room-board-action`，放进 `PageHeader` 的 `actions`，位置在“导出安排 PDF”与“预约教室”之间，文案为“全屏排课表”，样式沿用 `button-outline`。
- 移动端隐藏：原先的 `@media (max-width: 700px) { .room-board-trigger { display: none } }` 同步改为 `.room-board-action`。

### 3. 移除中间行

- `.room-date-navigation` 现在只在 `compact`（移动端卡片视图）下渲染，且只保留教室翻页信息与箭头；桌面端整行不再输出，`date` 由筛选区的日期下拉承载。

### 4. 行高压缩（60px → 44px）

- `RoomsPage` 新增模块级常量 `HOUR_HEIGHT = 44`：`blockStyle()` 的 top/height、`.room-slot-button` 的 top、时间刻度的 top 全部改用它。
- 样式侧不再写死像素：`.room-slots` 与 `.time-axis-track` 高度改为 `calc(var(--room-hour, 60px) * 16)`，`.time-axis` 高度改为 `calc(78px + var(--room-hour, 60px) * 16)`，`.room-slot-button` 高度改为 `var(--room-hour, 60px)`；变量由 `.room-timeline-frame` 的内联样式 `--room-hour` 提供。
- 用 CSS 变量而不是内联 height 的原因：`≤700px` 媒体查询里 `.room-slots { height: auto }`、`.time-axis { display: none }` 需要继续生效，内联 height 优先级更高会破坏移动端卡片视图。
- 排课块字号随之微调：`strong` 的容器查询上限由 `min(42cqh, 21cqw)` 改为 `min(38cqh, 19cqw)`（44px 行高下约 16.7px），让课程名多显示一两个字。

### 5. 验证

- `npm run build`（`tsc -b` + `vite build`）通过。
- CDP 核对：`.room-date-picker` 两个箭头的 aria-label 正确，点击后日期 2026-11-18 → 2026-11-17 → 2026-11-18；页面按钮顺序为「导出安排 PDF / 全屏排课表 / 预约教室」；`.room-date-navigation` 在桌面端不存在；`.room-slots` 高 704px、`.time-axis` 高 782px、`.room-slot-button` 高 44px。
- 移动端（390px）核对：全屏按钮隐藏，底部仍显示“教室 1 / 9 页”翻页条，日期下拉左右箭头可点。
- 桌面端点击右上角“全屏排课表”可正常打开大屏，时钟逐秒走动。

---

---

## 十七、对外页面的员工入口直达后台（2026-11-18）

- 会员端页脚的“员工后台”链接由 `/login` 改为 `/admin`：`/admin` 路由由 `Protected` 守卫，未登录时自动 `<Navigate to="/login" replace/>`，已登录时直接进入后台首页，已登录的同事不必再经过登录页。
- `public/help.html` 顶部的“进入员工后台”、内页的“打开员工后台”，以及 `public/changelog-details.html` 顶部的“进入员工后台”同步改为 `/admin`。
- `LoginPage` 路由与退出登录后的跳转保持 `/login` 不变；`/admin` 与 `/login` 由后端 `SPAStaticFiles` 回落 `index.html`，直接访问均可正常打开。
- 验证：CDP 实测未登录点击页脚入口后跳到 `/login` 并渲染登录表单；写入员工令牌后点击同一入口停在 `/admin`，渲染后台框架与“今天，从容开始。”概览页。

---

## 十八、全屏排课表深色模式（2026-11-18）

### 1. 组件

- `RoomScheduleBoard.tsx` 新增 `useBoardTheme()`：`theme` 状态为 `"light" | "dark"`，初始值读 `localStorage.getItem("wellness_board_theme")`，变化时写回；根节点 class 由 `room-board` 改为 `room-board ${theme}`。
- 标题栏 `.room-board-tools` 内、关闭按钮之前插入切换按钮 `.room-board-theme`，图标按当前模式取 `moon`（浅色态）/ `sun`（深色态），`title` 与 `aria-label` 均为中文提示。
- `src/components/UI.tsx` 的 `IconName` 与 `paths` 补充 `sun`、`moon` 两个图标（24×24 线性图标，风格与既有图标一致）。

### 2. 样式

- 深色配色统一写在 `.room-board.dark` 作用域下（`src/styles.css` 末尾），只覆盖大屏自身的类，不影响后台其他页面：底色 `#0c1917`、表头 `#162522`、网格线 `rgba(255,255,255,.07)`、次要文字 `#8ba79b`、主文字 `#eef5f0`。
- 课程色块用 `color-mix(in srgb, var(--course-color) 42%, #101d1a)`，保留课程色相的同时适配深底；教室占用块用深琥珀 `#33291a` 与深蓝 `#1a2e39`。
- `@media print` 中补一组覆盖：无论大屏当前是哪种模式，打印一律输出浅色版本（背景、网格线、文字与色块全部还原为浅色），避免白纸上打印出浅色字。

### 3. 验证

- `npm run build` 通过。
- CDP 实测：打开大屏时 class 为 `room-board light`、`localStorage` 写入 `light`；点击切换按钮后 class 为 `room-board dark`、背景 `rgb(12, 25, 23)`、标题文字 `rgb(243, 248, 245)`、`localStorage` 为 `dark`；关闭后重新打开仍为 `room-board dark`。
- 截图核对：浅色与深色两版大屏（`public/changelog-images/32-room-board.jpg`、`35-board-dark.jpg`）。

---

## 二十、报表中心：多维度报表与 Excel 导出（2026-11-22）

### 1. 新增 `backend/app/report_service.py`

- 统一报表引擎：`DATASETS` 定义四个数据源（`transactions` 财务流水、`sessions` 课程排课、`bookings` 预约消课、`members` 会员经营），每个数据源声明可分组维度与可统计指标。
- 指标汇总方式支持 `sum` / `count` / `avg` / `rate`（`num`/`den` 比率），维度可多选组合，输出统一为 `{ columns, rows, totals, row_count }`。
- `REPORT_PRESETS` 预置销售、财务、教学管理、总经理、会员经营五类报表，前端可在预设基础上自由调整维度与指标。
- 维度值在服务端统一转为中文（类别、结账方式、入账类型、课程类型、排课/预约状态、到期状态），前端与 Excel 无需再做映射。

### 2. `finance_service` 拆分到流水级

- `recognized_revenue()` 拆出 `revenue_breakdown()`：返回 `ledger_rows`（按流水发生日归属期间）与 `revenue_rows`（按确认日归属期间，均摊取摊销起始日）以及原有汇总口径，`recognized_revenue()` 保持为汇总视图，报表数字与 `/api/admin/reports` 完全一致。
- 新增 `_amortization_date()` 处理均摊营收的期间归属；私教消课隐含营收同样生成 `revenue_rows`，不再只进汇总不进明细。

### 3. 新接口与导出

- 新增路由 `backend/app/routers/admin_reports.py`：`GET /api/admin/reports/options`（数据集、维度、指标、预设）、`GET /api/admin/reports/table`（按维度汇总）、`GET /api/admin/reports/table.xlsx`、`GET /api/admin/reports.xlsx`（经营总览多页签）；权限统一用 `require_reports`，GET 自动走 API Key `read` scope。
- `export_service` 新增 `build_sheets_workbook()`（多页签工作簿），`build_table_workbook()` 改为其单页包装。
- 移除 `GET /api/admin/reports.pdf` 与 `pdf_service.report_pdf()`，报表一律导出 Excel；`transactions.pdf` 与账单小票 PDF 保持不变。

### 4. 前端

- `ReportsPage` 重写为报表中心：顶部标签切换经营总览与五类预设报表及自定义报表；自定义区提供数据源、分组维度、统计指标、统计区间四个选择区，改动即时重查；表格含合计行。
- 新增样式 `.report-builder`、`.picker-chip` 与表头合计行样式；后台菜单“报表分析”更名为“报表中心”，新增后台文案翻译。

### 5. 验证

- `npm run build` 通过；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（17 章、137 个接口）。
- 接口实测：四个数据源分组统计结果与既有报表口径一致（现金实收 30064、确认营收 10064）；`table.xlsx` 与 `reports.xlsx` 用 openpyxl 复读校验，表头、页签与合计行正确。
- 截图核对：经营总览、销售业绩、财务报表与自定义报表四个标签页。

---

## 十九、会员照片、Excel 名单导出与会员卡操作重构（2026-11-22）

### 1. 会员照片

- `Member` 新增 `photo_url`（`models.py` + `ensure_schema()` 同步补列），`upload_service.save_image()` 校验 PNG/JPG/WebP 魔数并落盘到 `backend/uploads/members/`；替换照片时调用 `remove_upload()` 清理旧文件。
- 后台：`POST /api/admin/members/{member_id}/photo`（multipart `file`）、`DELETE /api/admin/members/{member_id}/photo`；会员端：`POST /api/public/me/photo`、`DELETE /api/public/me/photo`。写操作均写操作日志。
- `upload_service.image_size()` 用 `seek/tell` 取字节数，避免 `SpooledTemporaryFile` 没有 `getvalue()` 的异常。

### 2. Excel 名单导出

- 新增 `backend/app/export_service.py`：`build_member_workbook()` 用 openpyxl 生成 `.xlsx`，会员照片以 `openpyxl.drawing.image.Image` 嵌入 `B{row}` 单元格（行高 72、冻结首行），`build_table_workbook()` 提供通用表头 + 数据行的工作簿生成器。
- 导出范围：`all`（全部会员）/ `new`（统计月份新进）/ `renew_pending`（统计月份未续会）；`GET /api/admin/export/members.xlsx`（GET 走 `read` 权限，无需改 API Key scope 映射）。
- `ensure_schema()` 之外无表结构变更；`openpyxl` 与 `Pillow` 加入 `backend/requirements.txt`。

### 3. 会员卡操作重构

- `MemberCard` 新增 `frozen_from`（冻结开始日）、`is_renewal`（续卡标记），`Transaction` 新增 `is_renewal`；`card_service.issue_card()` 增加 `is_renewal` 参数并同步写入流水。
- `PATCH /api/admin/cards/{card_id}` 新增 `edit` 动作（直接改 `starts_on` / `expires_on` / `note`）与 `freeze` 动作的 `frozen_from`；`booking_service._card_usable()` 的冻结判断改为区间内停用，区间外照常可用。
- 升卡放开同类目限制，升级目标按卡种分组（前端 `<optgroup>`）。

### 4. 开卡日期待定

- `MemberCard` 新增 `start_pending`、`opened_booking_id`；`issue_card(start_pending=True)` 时 `starts_on` / `expires_on` 留空。
- `booking_service.find_available_card()` 放宽有效期过滤并把待定卡排在最后（优先消耗已开卡的卡）；`consume_booking()` 首次签到时调用 `_open_pending_card()`：起始日为签到当天、到期日 = 起始日 + 产品有效期，均摊口径的购卡流水同步改写 `revenue_start_on` / `revenue_days`。
- `restore_consumption()` 调用 `_revert_pending_card()`：撤销签到把卡退回待定状态并清空均摊起始日。
- `finance_service._amortized_amount()` 对待定卡返回 0，未开卡不确认营收；`admin_core.list_members` 的 `card_status` 新增 `pending`。

### 5. 营收口径收归系统设置

- `AppSettings` 新增 `revenue_mode`（`auto` / `immediate` / `amortized`），`finance_service.system_revenue_mode()` 读取设置，`resolve_purchase_revenue_mode()` 结合卡种给出实际口径（私教与评估恒为 `none`）。
- 购卡与升卡不再接受前端传入的 `revenue_mode`；`GET /api/admin/revenue-policy?product_id=` 返回当前口径供前端展示（权限 `revenue.write`，GET 走 `read` scope）。
- 前端 `EntryOptionsFields` 新增 `lockedRevenueMode` 只读模式；`GeneralSettings` 新增“营收确认口径”下拉。

### 6. 验证

- `npm run build` 通过；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（17 章、134 个接口）。
- 接口实测：待定卡购买 → 签到自动开卡（起始日 = 课程日期、到期日 = +有效期、次数扣减）→ 撤销签到退回待定（次数返还）；系统设置切换 `amortized` / `immediate` / `auto` 后购卡流水的营收方式随之变化，私教卡始终为 `none`；非法 `revenue_mode` 返回 400。
- 截图核对：购卡弹窗（开卡方式 + 营收口径只读提示）、系统设置营收口径区块。

---

## 二十一、财务：结账方式筛选与合计口径（2026-11-22）

### 1. 结账方式筛选

- `finance_service.revenue_breakdown()` 新增可选筛选参数 `category`、`member_id`、`payment_methods`，在遍历流水与追加私教消课营收行时统一过滤；`recognized_revenue()` 透传同样的筛选。
- `finance_service.category_matches()` 统一类别归类（私教/评估、年卡/组合套餐），`CATEGORY_ALIASES` 与 `query_transactions` 的历史类别映射保持一致。
- `admin_finance.query_transactions()` 新增 `payment_method`（逗号分隔，支持多选）；`GET /api/admin/transactions` 与 `GET /api/admin/transactions.pdf` 均支持该参数。

### 2. 合计口径

- `admin_finance.finance_totals()` 返回流水总额（已扣退款）、营收总额（已扣退款，按系统设置口径确认）、退款总额三项；流水列表接口一并返回 `revenue_amount` 与 `refund_amount`。
- `pdf_service.transactions_pdf()` 抬头合计改为「记录数量 / 流水总额（已扣退款）/ 营收总额（已扣退款）/ 退款总额」，副标题补充当前类别与结账方式。
- 前端 `FinancePage` 三张合计卡同步改名，并新增结账方式多选筛选条（`.picker-chip` 样式，导出 PDF 沿用当前筛选）。

### 3. 报表中心结账方式筛选

- `report_service._apply_filters()` 支持 `payment` 过滤（结账方式 key → 中文标签）；`report_options()` 的 `filters` 增加结账方式可选项。
- `GET /api/admin/reports/table` 与 `/api/admin/reports/table.xlsx` 新增 `payment` 查询参数；前端报表中心在财务流水数据源下显示结账方式下拉。

### 4. 验证

- `npm run build` 通过；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（17 章、137 个接口）。
- 接口实测：`/api/admin/transactions` 全量返回 `total_amount=30064`、`revenue_amount=10064`、`refund_amount=0`；按 `payment_method=wechat,cash` 过滤后一致；`/api/admin/transactions.pdf` 抬头显示四项合计与结账方式。

---

## 二十二、会员端交互改版与手机端教室总览（2026-11-22）

### 1. 会员端登录简化

- `public.py` 的 `member_login` 接受仅 `phone` + `code` 的请求体，姓名为空时自动生成 `会员{后四位}` 显示名（新会员自动建档），前端 `PublicHome` 移除姓名输入框。
- `src/context/LanguageContext.tsx` 新增 `PHONE_KEY = "wellness_member_phone"`，登录成功后写入手机号，下次打开自动回填。
- 验证码改为打开登录弹窗即自动发送：`PublicHome` 用 `codeSent` ref 记录已发送的手机号号码，配合 60 秒倒计时避免重复发送；换号后需手动重发。

### 2. “已约”状态与一键取消

- `public.py` 的 `public_sessions` 新增可选依赖 `optional_member`（`Depends(bearer)` 解析 `sub` 前缀为 `member:` 的令牌），命中会员时按 `session_id` 汇总其 `booked` 预约并在返回项上打 `booked` 标记，匿名访问恒为 `false`。
- `src/types.ts` 的 `Session` 增加可选字段 `booked?: boolean`。
- 前端课表行与详情弹窗共用同一按钮：`session.booked` 为真时显示「已约」并改为调用 `cancelSessionBooking()`（`DELETE /api/public/bookings/{id}`），取消成功后刷新课表与我的预约。

### 3. 手机端折叠区与大字体适配

- `PublicHome` 的「身心引导者」「会员卡课」在 ≤700px 时改为 `<button class="section-toggle">` 点按展开，桌面端 `.section-toggle` 为 `display: none`，布局保持原样。
- 日期条改为 `grid-template-columns: repeat(7, minmax(0, 1fr))` + `clamp()` 字号 + `white-space: nowrap`，修复大字体下最后一天被裁切的问题。

### 4. 弹窗内报错可见性（需求 9）

- `styles.css` 新增规则：`.modal-backdrop` 存在时，页面级 `.notice-error`（不含弹窗内部的那条）改为 `position: fixed; z-index: 220` 浮到弹窗之上；若弹窗内部已有 `.notice-error`，则隐藏页面级那一条，避免同一条错误显示两遍。
- 未引入额外的事件总线，所有后台页面零改动即可生效。

### 5. 手机端教室总览（需求 16）

- `RoomsPage`：教室色块条在手机端改为显示（`.room-scroll-strip` 不再在 ≤700px 隐藏），点击色块跳转到对应分页；新增 `room-compact-list` 紧凑列表，按教室列出当天全部课程与占用，手机端一次看全所有教室。
- `RoomScheduleBoard`：新增 `compact` 判定（`matchMedia("(max-width: 700px)")`），手机端改用固定格宽（列 132px、行高 46px）并把时间轴与列网格包进 `.room-board-canvas`，通过 `transform: translate() scale()` 实现双指捏合缩放（0.5–3 倍）与单指拖动画布，另加缩放比例、放大、缩小与复位按钮；桌面端布局与铺满逻辑完全不变。
- `.room-board-action`（全屏排课表）在手机端不再隐藏。

### 6. 验证

- `npm run build` 通过（`tsc -b` 无报错）。
- CDP 截图核对：手机端教室总览（色块条 5 个、紧凑列表 5 张卡片）、手机端全屏排课表（缩放控件存在、缩放后 `transform: translate(-39px, -73.8px) scale(1.2)`）、弹窗打开时页面级报错 `position: fixed`、`z-index: 220`。
- `python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（17 章、137 个接口），`docs/API.md` 补充 `/api/public/sessions` 的 `booked` 字段说明。

---

## 二十三、会员端手机多页模式（2026-11-23）

### 1. 页面模型

- `src/pages/PublicHome.tsx` 新增 `type MobilePage = "home" | "schedule" | "guides" | "cards" | "me"` 与 `mobilePage` / `compact` 状态；`compact` 由 `window.matchMedia("(max-width: 700px)")` 驱动并监听 `change` 事件实时切换。
- 根节点 `<div className="public-site">` 上带 `data-mobile-page={mobilePage}`，各内容区块带 `data-page`（`home` / `schedule` / `guides` / `cards` / `me`）与 `data-active`（仅当前页为 `"true"`）。

### 2. 显示逻辑（CSS 驱动，不改动桌面端）

- `styles.css`：`@media (max-width: 700px)` 下 `.public-site [data-page]:not([data-active="true"]) { display: none !important; }`；`@media (min-width: 701px)` 下 `.public-site [data-page="me"] { display: none !important; }`。
- 桌面端所有 `data-page` 区块照旧整页滚动，底部导航 `.mobile-bottom-nav` 仍为 `display: none`。

### 3. 底部导航

- 底部导航由 3 个入口改为 5 个按钮（首页 / 预约 / 引导者 / 卡课 / 我的），当前页按钮加 `.active`（加深加粗）。
- `grid-template-columns` 由 `repeat(3, 1fr)` 改为 `repeat(5, 1fr)`。

### 4. 「我的」独立页面

- 抽出 `mePanel()` 函数复用原弹窗内容（个人信息 / 我的预约 / 我的会员卡 / 购卡记录 / 到店签到 / 退出登录）：桌面端仍走 `Modal`，手机端渲染在 `<section className="me-page" data-page="me">` 中。
- `openMe(tab?)` 统一入口：手机端切到 `me` 页面，桌面端打开弹窗；`completeOrder()` 改为 `await loadMe(); openMe("orders")`。
- 未登录时手机端「我的」页展示登录按钮，点击直接打开登录弹窗。

### 5. 移除折叠区

- 删除上一批引入的 `.section-toggle` 折叠按钮与 `.teacher-grid:not(.is-open)` / `.product-grid:not(.is-open)` 隐藏规则——多页模式已承担「按需展开」的职责。

### 6. 验证

- `npm run build` 通过（`tsc -b` 无报错）。
- CDP 截图核对：手机端（390×844）底栏 5 个按钮，逐个点击后可见区块分别为 `home` / `schedule` / `guides` / `cards` / `me`；未登录点「我的」弹出登录窗口；登录后「我的」页 `me-tabs` 6 个标签、我的预约 14 条；桌面端（1440×900）可见区块 `home, home, schedule, guides, cards`，底栏 `display: none`。

---

## 二十四、更新说明页面固定为 changelog-details.html（2026-11-23）

### 1. 文件更名与链接固定

- `public/changelog-2026-11-18.html` 更名为 `public/changelog-details.html`，截图目录 `public/changelog-2026-11-18/` 更名为 `public/changelog-images/`，页面内 35 处图片路径同步替换。
- `src/pages/admin/settings/ChangelogSettings.tsx` 的“查看完整图文更新说明”按钮指向 `/changelog-details.html`。
- **约定**：该文件名固定，不再带日期；后续每次更新都在这一页上追加章节，不另建新文件，链接始终使用 `/changelog-details.html`。

### 2. 页面内容更新到 2026-11-23

- 新增 5 个批次章节（BATCH 10 – BATCH 14），覆盖会员照片与名单导出、会员卡操作与开卡日期待定、报表中心与 Excel 导出、财务结账方式筛选与三项合计、会员端交互改版与手机端教室总览、会员端手机多页模式。
- 概览区新增 5 张批次卡片，目录（TOC）同步扩充，接口表补 10 个新接口并注明 `reports.pdf` 已改为 Excel，修复清单补 6 条。
- 新增 28 张界面截图（编号 36 – 63），统一压缩到宽 1500px 内并转 JPEG（q86），`public/changelog-images/` 目录合计约 9MB。

### 3. 验证

- `npm run build` 通过。
- 页面标签配平校验通过（section / article / figure / div / table 等无失衡），65 处图片引用全部存在。
- 后台“系统设置 → 更新日志”的链接指向 `/changelog-details.html` 且可正常打开。

---

## 二十五、图文更新说明改为时间倒叙（2026-11-23）

### 1. 排序规则

- `public/changelog-details.html` 全部按**时间倒叙**排列：最新批次章节在最前、最旧的批次在最后，概览批次卡片、目录（TOC）、修复清单同步倒序。
- 章节顺序：`overview` → `batch-1123`（2026-11-23）→ `batch-1122d` → `batch-1122c` → `batch-1122b` → `batch-1122a` → `batch-1118h` … → `batch-1117`（2026-11-17）→ `matrix` → `fixes` → `api` → `member-site`。
- 概览卡片按 `BATCH 14` → `BATCH 01` 倒序；目录日期从 `2026-11-23` 递减到 `2026-11-17`。
- **后续约定**：每批更新追加的新章节一律插在 `overview` 之后、`matrix` 之前，概览卡片插到最前，TOC 条目插到批次列表首位。

### 2. 图片编号

- 63 张截图的题注按新顺序重新连续编号（图 1 – 图 63），原有“图 57 – 图 63”交叉引用已删除。

### 3. 首屏文案

- 主标题改为「会员端全面改版，报表与财务口径再收紧」，两段导语调换为先 11-22/23 后 11-17/18；修复数量统计由 13 修正为 12。

### 4. 验证

- `npm run build` 通过。
- 页面标签配平校验通过，63 处图片引用全部存在、题注编号 1–63 连续无断号。
- CDP 截图核对（1440×1000）：目录与概览卡片均为倒序，最新章节 `BATCH 14` 位于正文最前。

---

## 二十六、操作指南同步更新（2026-11-23）

### 1. `public/help.html` 补充内容

- **会员档案与会员卡**：新增「上传会员照片」步骤（后台档案上传 / 会员端自助拍照，照片显示在档案头像、会员清单与签到名单）；新增「4. 会员卡操作速查」小节（续卡＝重新购卡、请假 / 停卡与解冻、跨类目升卡、开卡日期待定于首次签到时起算）与「5. 导出会员名单」小节（全部会员 Excel 含照片列、当月新进会员、当月未续会会员、CSV 档案）。
- **场馆、预约规则与品牌**：新增「3. 营收确认口径」小节，说明「系统设置 → 场馆与预约 → 营收确认口径」的三种选项（自动按卡种判定 / 购买时全额确认 / 按有效期每日摊销），并注明私教与评估卡始终按实际消课确认营收。
- 同步扩充 `data-search` 关键词（照片、续卡、请假、停卡、开卡日期待定、跨类目升卡、导出名单、excel、营收口径等），侧边栏搜索可直接命中。

### 2. 约定

- 每次功能更新收尾时，除 `public/changelog-details.html` 外，还要检查 `public/help.html`（后台侧边栏「操作指南」入口）是否需要补充对应章节——操作步骤变化或新增入口必须同步。

### 3. 验证

- `npm run build` 通过。
- `public/help.html` 标签配平校验通过（details / div / article / ul / ol / li / p / h3 无失衡），新增 4 个小节渲染正常（CDP 截图核对 1440×1000）。

---

## 二十七、照片上传增加裁剪窗口（2026-11-23）

### 1. 新增 `src/components/PhotoCropper.tsx`

- 通用裁剪弹窗：入参 `file` / `aspect` / `allowOriginal`，回调 `onConfirm(file)` 与 `onCancel()`。
- 预览用 `<canvas>` 绘制，与导出共用同一套换算，保证“所见即所得”；导出为 640 × 640 的 JPEG（q0.9，白底）。
- 交互：指针拖动平移（Pointer Events，兼容触屏）、滑块缩放 1×–3×、滚轮缩放、重置；偏移量按 cover 比例夹取，不会拖出空白。
- 不引入任何第三方依赖，手写 CSS 放在 `src/styles.css`（`.photo-cropper` / `.photo-crop-frame` / `.photo-crop-zoom` / `.photo-crop-actions`）。

### 2. 接入点

| 位置 | 文件 | 比例 | 说明 |
| --- | --- | --- | --- |
| 会员端“我的 → 个人信息 → 会员照片” | `src/components/MemberProfilePanel.tsx` | 1:1 | 选图后先裁剪，确认才上传 |
| 后台会员档案“上传照片” | `src/components/MemberProfileDrawer.tsx` | 1:1 | 前台可代会员调整取景 |
| 后台教练管理“教练照片” | `src/pages/admin/settings/CatalogSettings.tsx` | 120:140 | 竖版取景，与列表展示框一致 |
| 后台课程库“课程图片” | `src/pages/admin/CoursesPage.tsx` | 1:1 | 另提供“使用原图”跳过裁剪 |

- 上传接口未变（`POST /api/admin/members/{id}/photo`、`POST /api/public/me/photo`、`/api/admin/teachers/{id}/photo`、`/api/admin/courses/{id}/image`），仍接收 PNG / JPG / WebP；裁剪后前端统一提交 JPEG。
- 文件输入框在选择后清空 `value`，可重复选择同一张图片。

### 3. 文档同步

- `public/help.html`：会员端新增「6. 上传本人照片」，会员档案新增「裁剪成头像的样子」步骤，课程与教室排期新增图片裁剪说明，并扩充相关 `data-search` 关键词。
- `public/changelog-details.html`：新增 BATCH 15 章节与概览卡片，目录置顶；原 63 张截图整体后移 4 位（编号 01–63 → 05–67），新增 4 张裁剪窗口截图，题注重新连续编号（图 1 – 图 67）。
- `docs/CHANGELOG_CLIENT.md`、`src/lib/changelog.ts`（后台“系统设置 → 更新日志”）同步新增本次条目。

### 4. 验证

- `npm run build` 通过（`tsc -b` 无报错）。
- CDP 实测：会员端（390×844）上传照片 → 裁剪窗口弹出 → 确认裁剪 → 提示“照片已更新”，保存结果为 640 × 640；后台会员档案同样流程通过；教练照片裁剪框为 300 × 350（竖版），课程图片裁剪框为 300 × 300 且带“使用原图”按钮。

## 二十八、登录安全：图片验证码 + 短信二次验证 + 演示账号开关（2026-11-23）

### 1. 后端新增

| 文件 | 作用 |
| --- | --- |
| `backend/app/captcha_service.py` | 生成 4 位图片验证码（Pillow 绘制：旋转、干扰线、噪点），一次一用、5 分钟过期、同图最多 5 次；答案用 `hash_otp` 哈希存放，内存保存挑战 |
| `backend/app/mfa_service.py` | 二次验证挑战令牌（内存、5 分钟、5 次上限）与手机号掩码 |
| `backend/app/runtime_flags.py` | `demo_login_enabled(db)` / `demo_login_locked()`：后台开关与环境变量 `LOGIN_DEMO_CREDENTIALS` 的合并判断 |

- `app_settings` 新增三列：`demo_login_enabled`（默认 1）、`captcha_enabled`（默认 1）、`mfa_enabled`（默认 0），同步写入 `ensure_schema()` 的 `additions`。
- `config.py` 新增 `LOGIN_DEMO_CREDENTIALS`：留空跟随后台设置，值为 `0/false/no/off` 时强制关闭演示账号。
- `POST /api/auth/login` 现在先校验图片验证码（`captcha_id` + `captcha_text`），再校验口令；开启 MFA 时返回 `{ mfa_required, mfa_token, phone_masked }` 而不发令牌。
- 新增 `GET /api/auth/captcha`（返回 `captcha_id` + base64 PNG）与 `POST /api/auth/login-mfa`（校验挑战令牌 + 短信验证码换取令牌）。
- `GET /api/public/app-config` 返回 `{ demo_login, captcha }`，登录页据此决定是否预填与是否显示验证码框。
- `GET/PUT /api/admin/settings` 增加 `demo_login_enabled`、`demo_login_locked`（只读）、`captcha_enabled`、`mfa_enabled`。

### 2. 前端

- `src/pages/LoginPage.tsx`：改为拉取 `app-config` 后再决定预填；新增验证码图片（点击刷新）与输入框；MFA 步骤独立成「二次验证」面板（显示掩码手机号、返回重新登录）；提交失败自动换一张新验证码。
- `src/pages/admin/settings/GeneralSettings.tsx`：新增「登录安全」分区（图片验证码 / 短信二次验证）与「测试期登录便利」分区（演示账号开关，环境变量强制关闭时置灰并给出说明）。
- `src/styles.css`：新增 `.captcha-row` / `.captcha-input` / `.captcha-image` / `.login-back-step`。

### 3. 短信默认措辞

- `sms_service.DEFAULT_BOOKING` / `DEFAULT_CANCEL` 去掉「预约编号{id}」，避免被运营商判为敏感词导致发送失败；模板仍可在后台自由改写（接口与界面不变）。

### 4. 验证

- `npm run build` 通过（`tsc -b` 无报错）。
- 接口级：错误验证码 / 缺验证码均返回 `400 图片验证码错误或已过期`；正确验证码登录成功；开启 MFA 后登录返回 `mfa_required`，错误验证码 `400`，正确验证码换取令牌 `200`。
- CDP 实测：登录页自动带出验证码图片与演示账号 → 输入验证码 → 进入工作台；开启 MFA 后页面切换到「二次验证」并显示掩码手机号，输入短信验证码后进入工作台；后台「登录安全」开关渲染与保存正常。

## 二十九、需求修订批次：名单卡种、评估独立、通知群发与 Outlook 导入（2026-11-26）

依据 `modify1125.pdf`（6 页 12 条修订）实现，覆盖前端、后台接口、计划任务与文档。

### 1. 会员名单与导出按卡种筛选

- `finance_service` 新增 `category_matches_any(category, wanted_list)`，复用既有 `CATEGORY_ALIASES`（`assessment→private`、`package→annual`），使列表筛选、导出筛选、排序与统计四处的卡种口径完全一致。
- `GET /api/admin/members` 新增 `sort` 参数（`card` 默认 / `name` / `joined`），响应新增 `card_stats`（按卡种统计人数）。`category` 多选改用 `category_matches_any`。
- `export_service` 新增 `member_card_sort_key` 与 `member_card_stats`；`GET /api/admin/export/members.xlsx` 新增 `categories`（卡种多选）与 `only_cards`（默认 `true`，只导出真正买过卡的客户）参数，`scope=new|renew_pending` 同样受此约束。
- 前端 `MembersPage` 增加排序下拉、导出弹窗（范围 + 月份 + 仅导出已购卡客户 + 卡种多选）、卡种人数统计条；「新建会员」改称「新建客户」，「套餐」改称「年卡/组合套餐」。

### 2. 评估预约独立与会员档案直达

- `BookingsPage` 支持 `assessment` 路由类型：课程查询用 `course_type=assessment`，签到只匹配卡权益里的评估项，避免误扣私教次数；新增「评估预约」侧边栏入口与 `/admin/bookings/assessment` 路由（`/admin/schedule/assessment` 旧路径重定向）。
- 私教/评估名单中的会员名改为按钮，点击直接打开 `MemberProfileDrawer`（可同时编辑姓名、英文名、手机号、性别、生日、备注，保存后刷新名单）。
- `MemberProfileDrawer` 档案头部样式整体放大（照片 96px、标题 30px、事实项最小列宽 190px，auto-fit 自动折行）；后续按需求二次优化为「照片与姓名在左（100px 头像 / 30px 标题）、详细信息在右固定 4 列两行（标签 15px / 数值 18px，列间距 18px）」，`.profile-summary` 改为 `grid-template-columns: max-content minmax(0, 1fr)`，备注行 `grid-column: 1 / -1` 整行铺开；≤1200px 改为上下堆叠、≤960px 与 ≤700px 事实项降为 2 列，`.profile-facts > span` 允许换行兜底，长内容不会被截断。`.profile-head h2` 再改为纵向排列（`flex-direction: column`），英文名改到中文名下方，标题栏宽度随之收窄。

### 3. 购卡与升卡的入账口径可逐单选择

- `POST /api/admin/members/{id}/cards` 与 `POST /api/admin/cards/{id}/upgrade` 统一改为「系统默认口径 + 前台逐单调整」：请求可传 `record_cash`、`revenue_mode`、`revenue_start_on`、`revenue_days`，未传时回落到 `resolve_purchase_revenue_mode` 的设置值。
- 均摊模式下校验 `revenue_days`（1–3650）与 `revenue_start_on`；升级流水的 `cash_basis` 现在随选项写入，审计详情补充 `record_cash` 与 `revenue_mode`。
- 前端购卡与升卡弹窗恢复 `EntryOptionsFields`，并显示当前默认口径与「系统设置 → 财务口径」提示。

### 4. 会员群发通知（新增 `member_notices`）

- `models.py` 新增 `MemberNotice`（`title`、`content`、`send_on`、`scope`、`member_ids`、`status`、`sent_count`、`failed_count`、`sent_at` 等），`create_all` 自动建表。
- `notice_service.py`：`SCOPE_LABELS`、`notice_dict`、`_target_members`、`send_notice`（走 `sms_service.deliver`，失败不中断）、`send_due_notices`。
- `routers/admin_notices.py`：`GET/POST /api/admin/notices`、`POST /api/admin/notices/{id}/send`、`POST /api/admin/notices/{id}/cancel`，均带能力门与 `audit()`。
- `scheduler.py` 在 20 秒轮询里于 `send_due_reminders` 之后调用 `send_due_notices`；`deps.required_api_key_scope` 把 `/api/admin/notices` 归入 `members:write`。
- 前端新增 `NoticesPage`：列表、创建（标题/内容/日期/范围/指定会员多选）、立即发送、取消，内置「预约系统切换」模板与「下载会员操作指南」按钮。

### 5. 会员手机端操作指南 PDF

- `member_guide_service.py`：7 个章节（桌面快捷方式、登录、预约团课、取消团课、课程介绍、老师资料、会员卡与预约），`PhoneScreen` 自绘示意图 + 步骤表 + 提示框，A4 纵向、`STSong-Light` 中文字体。
- 新增 `GET /api/public/member-guide.pdf`（公开、`inline`、不缓存）；前端在通知页一键下载。

### 6. Outlook 会议室日历导入

- `ics_service.py`：手写 ICS 解析，支持折行展开、`DTSTART;TZID=`、UTC（`Z` 转 +8）、全天事件与 `RRULE:FREQ=WEEKLY` 重复展开（上限 60 条）。
- `POST /api/admin/room-reservations/import-ics`：按 `room_id` 或 `LOCATION` 匹配教室，按 `UID` 去重，冲突跳过；`room_reservations` 新增 `external_uid`、`source` 两列（同步写入 `ensure_schema()` 的 `additions`），导入的占用 `usage_type="outlook"`。
- 前端 `RoomsPage` 新增「导入 Outlook 日历」弹窗（导出说明、教室选择、.ics 选择、冲突提示），占用类型新增「Outlook 会议」与图例。

### 7. 其他修正

- `ColorPicker` 移除无法展开的「更多颜色」，改为提示点击左侧色块，并补齐常用色。
- `docs/API.md` 新增第 4.19、8.30、18 节并更新成员列表 / 导出参数与 API Key scope 描述；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / 146 个接口）；`API_ENDPOINT_COUNT` 同步为 146。

## 三十、后台导航栏可折叠为图标栏（2026-11-26）

### 1. 组件与状态

- `src/layouts/AdminLayout.tsx`：新增常量 `SIDEBAR_KEY = "wellness_admin_sidebar_collapsed"` 与 `collapsed` state（`useState` 初始化时读 `localStorage`，避免刷新后闪烁）；`toggleSidebar()` 切换时写入 `"1"` / `"0"` 持久化。
- 侧边栏头部抽出 `.admin-sidebar-head` 容器，把品牌区与折叠按钮并排（品牌链接 `flex: 1`，按钮 `flex: 0 0 auto`）；按钮用 `Icon name="chevron"` 旋转 180° 指向左侧表示「折叠」，折叠态下取消旋转表示「展开」，并带 `title` / `aria-label` / `aria-expanded`。
- `.admin-shell` 增加 `collapsed` 修饰类，折叠时整体收窄到 78px；所有导航项（含分组标题、子项、个人中心）补 `title` 属性，图标态下悬停即可看到名称。
- 分组子菜单在折叠态沿用原有的 `:hover` 浮层机制（`.admin-nav-children` 绝对定位在 `left: 100%`），并用 `.admin-shell.collapsed .admin-nav .admin-nav-children a span { display: inline; }` 保证浮层内的文字不被隐藏。

### 2. 样式

- `src/styles.css` 新增 `.admin-sidebar-head` / `.sidebar-collapse-btn` 基础样式与 `@media (min-width: 961px)` 下的 `.admin-shell.collapsed` 规则集：栅格列 `78px minmax(0, 1fr)`、隐藏品牌文字与各菜单文字、菜单项居中、`.sidebar-quick` 与 `.sidebar-user` 改为纵向排列、`.sidebar-profile-glyph` 显示为图标。
- `@media (max-width: 960px)` 内隐藏折叠按钮（该断点侧边栏本就是自动图标栏，避免出现两个含义相同的状态），并同步给 701–960px 的自动图标模式补上 `.sidebar-quick` / `.sidebar-user` 纵向排列，避免 78px 窄栏溢出；≤760px / ≤700px 恢复横向排列。

### 3. 验证

- `npm run build` 通过（`tsc -b` 无报错）。
- CDP 实测：1600px 展开态点击折叠按钮后 `.admin-shell` 变为 `collapsed`、栅格列变为 `78px 1507px`；底部快捷按钮与个人中心全部可见不溢出；用 `Input.dispatchMouseEvent` 悬停分组标题，子菜单浮层在右侧正常展开且文字完整。

## 三十二、会员名单分页与表格排版（2026-11-26）

### 1. 后端：向后兼容的分页参数

- `GET /api/admin/members` 新增可选查询参数 `page: int | None = Query(None, ge=1)` 与 `page_size: int = Query(50, ge=1, le=200)`。
- **不传 `page` 时仍返回整份名单**（旧行为保留），其它调用方（导出、报表）不受影响；传 `page` 时返回 `{ items, total, page, page_size, pages, card_stats }`。
- `card_stats` 始终按**筛选后的全量集合**统计，卡种人数不会因为分页而变少。
- 新增 `GET /api/admin/members/options`：只返回 `{id, name, name_en, phone, active}` 的精简名单，带 `q` / `active_only` / `limit`（上限 20000）参数，供下拉与侧边清单使用。
- **路由顺序**：`/api/admin/members/options` 必须声明在 `/api/admin/members/{member_id}` 之前，否则会被 int 路径参数捕获并返回 422。

### 2. 前端：分页与下拉数据源拆分

- `src/pages/admin/MembersPage.tsx` 增加 `page` / `pageSize` / `total` / `pages` 状态，`loadMembers` 带上分页参数；切换搜索、卡种、排序、每页条数时统一 `setPage(1)`。
- 新增 `loadMemberOptions()`（`useRef` 守卫，只加载一次）拉取精简名单，供会员档案侧边清单使用；未加载完成时回退到当前页数据。
- `src/components/MemberPicker.tsx` 与 `src/components/MemberProfileDrawer.tsx` 的入参改为 `MemberOption[]`；`MemberPicker` 客户端过滤并把 datalist 限制在 60 条，`MemberProfileDrawer` 增加搜索框且列表限制在 40 条。
- `src/types.ts` 新增 `MemberOption` 接口，`Member` 继承自它。
- `BookingsPage` / `FinancePage` / `NoticesPage` 改用 `/api/admin/members/options`，避免拉取含卡课与档案详情的完整名单。

### 3. 样式

- `src/styles.css` 新增 `.members-table`：`table-layout: fixed` + `min-width: 1180px` + 各列百分比宽度，长内容不再压缩相邻列。
- 全局 `overflow-wrap: anywhere` 会让手机号在数字中间断行，表格内统一覆写为 `normal` / `keep-all`，仅姓名列保留 `anywhere`。
- 全局 `input, select, textarea { width: 100% }` 会让分页栏的「每页条数」下拉占满整行导致按钮被压扁，`.member-pagination select { width: auto }` 覆写，并给按钮加 `flex: 0 0 auto`。
- 卡片标签 `.member-cards .badge` 改为可换行、`text-align: left`，多张卡依次排列。

### 4. 验证

- 实测：不分页 5,240 条 / 2.79 MB / 0.89 s；分页（每页 50）返回 50 条 / 194 KB / 0.27 s，`total=5240`、`pages=105`。
- `GET /api/admin/members/options?limit=20000` 返回全部精简名单；带 `q` 时响应体大幅缩小。
- CDP 截图核对桌面端、移动端、长姓名行、分页栏、档案侧边搜索框；`/admin/bookings`、`/admin/finance`、`/admin/notices`、`/admin/members` 四个页面无报错提示。
- `npm run build` 通过。

### 5. 文档

- `docs/API.md` 第 6 章接口数 22 → 23，新增 `GET /api/admin/members/options` 说明并补充分页参数；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / 149 个接口）。
- `public/help.html` 会员档案章节新增「名单分页翻看」并补充档案侧边搜索说明。
- `public/changelog-details.html` 追加 BATCH 20（3 张截图）、`docs/CHANGELOG_CLIENT.md` / `docs/CHANGELOG_DEVELOPER.md` / `src/lib/changelog.ts` 同步；`API_ENDPOINT_COUNT` 同步为 149。

## 三十一、勤鸟历史数据导入（2026-11-26）

### 1. 数据模型与表结构对齐

- `models.py` 新增 `external_id` 字段（`Member` / `Teacher` / `Room` / `Course` / `ClassSession` / `CardProduct` / `MemberCard` / `Booking` / `ExperienceVoucher` / `MemberRecord` / `Transaction` / `OperationLog`），统一作为导入数据的幂等键（勤鸟主键或可复现的复合键）。
- 按需保留勤鸟原始字段以便追溯：`Member.legacy_category` / `legacy_customer_level`、`Teacher.legacy_position` / `legacy_teacher_type`、`CardProduct.legacy_card_type`、`MemberCard.legacy_card_type` / `legacy_status` / `legacy_source` / `legacy_total` / `legacy_remaining`、`Booking.legacy_source`、`Transaction.legacy_flow_no` / `legacy_business_type` / `legacy_contract_no`。
- `database.py` 的 `ensure_schema()` `additions` 字典同步补齐上述全部列（新增列必须同时改 ORM 模型与 `ensure_schema()`，否则已有库不会自动获得该列）。

### 2. 导入器 `backend/app/legacy_import.py`

- `RocketbirdImporter.run()` 按依赖顺序执行：教室 → 教练 → 课种 → 卡产品 → 会员 → 会员卡 → 补建卡 → 团课排课 → 团课签到 → 私教 → 流水 → 档案记录 → 操作日志。
- 字段映射集中在模块级常量：`PRODUCT_CATEGORY` / `PRODUCT_ALIASES`（月卡→团课月卡、年卡→会员年卡、邀请体验-测试→邀请单次体验卡 等）、`PRODUCT_DEFAULT`（卡名→有效天数与总次数）、`PAYMENT_METHODS`（现金/刷卡/支付宝/微信）、`TRANSACTION_KINDS`（购卡/购私教→purchase、换卡→upgrade、销卡/商品退款→refund、请假/转卡→manual）、`BOOKING_SOURCES`（0/1→后台、2→会员端）。
- 勤鸟各表的课程名存在截断，用 `_name_key()`（归一化后取前 12 个字符）做前缀匹配：12,522 条精确命中、189 条同日同区间模糊命中（`SequenceMatcher ≥ 0.6`）、约 52 条生成合成场次。
- 体验卡（是否体验卡=是）落到 `ExperienceVoucher`，期限卡（总计以「天」结尾）建成不限次的团课卡，会籍套餐用 `benefits_json` 表达有效期权益；状态映射已用完→used、未激活→`start_pending`、请假中→冻结区间。
- `_import_cards_from_purchases()`：勤鸟「会员卡明细」未覆盖的购卡订单按流水补建会员卡（118 张，`external_id="cardx:<流水ID>"`）。
- `_import_private()`：私教排课 + 私教签到按 ±6 小时匹配，消课生成显式的 `kind="consumption"` 流水（金额 = 卡购买价 ÷ 总次数，`revenue_mode="immediate"`、`revenue_sequence=1`、`cash_basis=False`），配合 `finance_service` 对已有购卡流水的私教卡屏蔽隐式确认路径，避免重复计营收。
- `_import_transactions()`：`finance_flow` 落 `Transaction`，`cash_basis` 取「流水号 ∈ 收银流水单号」；勤鸟「收银流水」并入现金口径而不单独建表；退款金额取负并继承原流水的 `revenue_mode`。
- `_import_records()`：协议、同意书、请假与处罚记录落 `MemberRecord(record_type="note")`，仍在生效期的处罚同时写 `Member.no_show_blocked_until`。
- `_import_logs()`：6 个 `uplog_*.csv` 落 `OperationLog`（`actor_role="legacy"`），可用 `include_logs=False` 跳过。
- 入口函数 `import_rocketbird(db, source_dir, *, dry_run=False, include_logs=True)`，演练模式整体回滚。

#### 幂等设计（重复导入同一批数据不产生第二份）

- **外部 ID 必须可复现**：不能用「本次运行的第 N 条」这种计数器写进 `external_id`，否则第二次导入认不出旧数据。全部改成由来源字段拼出来的组合键（`_occ_key()`）：会员卡 `card:<用户ID>:<卡课ID>:<购卡日期>:<同组序号>`、体验券 `voucher:<用户ID>:<卡课ID>:<购卡日期>:<同组序号>`、补建卡 `cardx:<流水ID>`、团课签到 `sign:<签到ID>`、私教 `pt:<排课ID>` / `ptconsume:<排课ID>`、业务流水 `<流水ID>`、档案记录 `rec:op|agr|consent|punish:<主键>`、操作日志 `log:<文件名>:<记录ID>`。组合键超过 `external_id` 的 64 位时用 SHA-1 摘要收敛。
- **同组序号可复现**：勤鸟「会员卡明细」「操作记录」等表没有主键，用 `_occ(base)` 记录同一组合键下的出现序号。CSV 行序固定，所以每次导入算出的序号一致。
- **卡号可复现且唯一**：`member_cards.card_no` 有 UNIQUE 约束，旧实现用运行内自增序号会二次导入直接冲突。改成 `RB<用户ID><卡课ID><购买日><序号>`（补建卡用 `RBX<流水ID>`），由同一组来源字段推导，重跑必然一致。
- **插入前先查**：`_known(kind)` 一次性载入库里已有的 `external_id → 实体 id`，`_claim(kind, external_id)` 判断这条是否已经导过；已存在的会员卡 / 体验券会把实体挂回 `self.cards` / `self.vouchers`，后续「卡 × 会员」匹配与营收计算不受影响。
- **预约另有一道防线**：`bookings` 上有 `(session_id, member_id)` 部分唯一索引（同一会员同一节课只能有一条活跃预约），导入时用 `_known_booking_pairs()` 载入库里已有的「课 × 会员」组合，避免同一场课被拆成多条预约。
- **补建卡要认领已存在的卡**：按流水补卡时会跳过「同会员同产品同日期」已覆盖的卡；重复导入时若流水对应的卡已存在，必须把它挂回 `owned` 索引，否则第二次导入会误判成「还没补过」而多建一张。
- **「找或建」也要查库**：`_course_for()` / `_teacher_for()` / `_room_for()` / `_synthetic_session()` 在新建前先按 `external_id` 或名称查库，避免重复导入多出一批课种 / 教练 / 教室 / 合成场次。

### 3. 命令行脚本

- `backend/scripts/import_rocketbird.py`：参数 `--dir`（必填，导出目录）、`--db`、`--dry-run`、`--no-logs`、`--report`（写出 JSON 报告路径）。启动时先设置 `DATABASE_URL` 再导入 app 模块，调用 `Base.metadata.create_all()` / `ensure_schema()` / `ensure_constraints()`（`create_all` 让脚本也能对空库直接跑），逐表打印读取 / 导入 / 跳过统计与提示信息。
- `backend/scripts/package_rocketbird_export.py`：把导出目录里的 CSV 打包成可上传的 ZIP（只打 CSV，不含 Excel 汇总表与说明文档；缺少 `members.csv` / `member_cards.csv` / `sign_logs.csv` / `finance_flow.csv` 时拒绝打包），供后台「历史数据导入」上传。

### 4. 后台接口与页面

- 新增 `backend/app/routers/admin_import.py`：
  - `POST /api/admin/import/rocketbird/upload`：multipart 上传 ZIP（≤200MB），解压前逐条校验路径拒绝目录穿越，自动定位存放 CSV 的目录层。
  - `POST /api/admin/import/rocketbird/path`：JSON `{path, dry_run?, include_logs?}`，从服务器目录导入。
  - 两个接口都用 `require_interactive_admin`（`settings.write` + 仅限登录会话，API Key 一律拒绝），正式导入后写 `audit()` 操作日志。
- `deps.required_api_key_scope()` 增加 `/api/admin/import` → `settings:write` 映射，保证 API Key 命中时给出明确的范围提示而不是「不支持此接口」。
- 前端新增 `src/pages/admin/settings/LegacyImportPanel.tsx`，在 `SettingsPage` 增加「历史数据导入」标签页：演练 / 操作日志两个勾选项、ZIP 上传、逐表统计表格与提示信息；`src/lib/adminTranslations.ts` 补齐中英文案。

### 5. 营收口径与验证

- 营收按本系统口径重算：团课购卡全额确认、365 天年卡与组合套餐按天均摊、私教与评估只在消课时确认。
- 导入后核对：现金实收 3,414,790.14 元，确认营收 2,990,348.89 元（团课 2,060,344.80 / 私教 376,316.39 / 年卡 553,687.69），分年度现金实收 2023 年 643,358.02 元 … 2026 年 880,430.00 元。
- 幂等实测：同一份导出连续导入三次，第二次与第三次 **所有表 created = 0**（会员 / 会员卡 / 体验券 / 排课 / 预约 / 流水 / 档案记录 / 操作日志全部跳过），三次导入后各表行数完全一致（会员 5,240、会员卡 1,419、体验券 1,265、排课 8,237、预约 13,494、流水 1,863、档案记录 4,795）。HTTP 接口侧同样验证：演练 → 正式导入 → 再正式导入，第二次全部跳过。
- `npm run build` 通过；HTTP 接口实测全量导入（含 2.2 万条操作日志）约 18 秒，演练模式完整回滚（导入后数据库计数与演练前一致），解压出来的临时目录在导入结束（含出错）后自动清理。

### 6. 文档

- `docs/API.md` 新增 13.12 / 13.13 两节（接口总数 137 → 148），`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / 148 个接口）。
- `public/help.html` 「数据导入、备份与恢复」新增第 4 节「导入勤鸟（RocketBird）历史数据」，含准备压缩包、先演练后正式导入、营收口径与幂等说明。
- `public/changelog-details.html` 追加 BATCH 19（含三张后台界面截图，其中第三张展示「重复导入时各表导入数为 0」）、`docs/CHANGELOG_CLIENT.md` / `docs/CHANGELOG_DEVELOPER.md` / `src/lib/changelog.ts` 同步；`API_ENDPOINT_COUNT` 同步为 148。

### 7. 数据安全

- 勤鸟导出目录 `historicalData/` 含会员姓名、手机号、身份证号等个人信息，仓库是公开的，因此连同本地临时目录 `.tmp/` 一起写进 `.gitignore`，不入库；数据通过后台「历史数据导入」上传 ZIP 或服务器目录导入线上库。

## 三十三、中英文名称分家与原始数据适配（2026-11-26）

### 1. 名称拆分器 `backend/app/name_normalizer.py`

- `split_bilingual(text) -> (chinese_name, english_name)`：把勤鸟导出里中英文写在一起的名称拆到两个字段。
- `MIN_LATIN_LENGTH = 4`：短拉丁串（FIT / Pro / DMT / mbti）判定为中文名的一部分，原样留在中文侧；「呼吸Pro®️伸展复原」「国庆疗愈季 活力zumba舞蹈」因此不被误拆。
- 混合 token 处理：拉丁串必须延伸到 token 结尾或开头才判定为英文侧，避免把「垫上普拉提-Arc练习」这类中缀英文切碎。
- 纯标点 token 跟随相邻语种归属；括号做 `_balance_brackets()` 配平。

### 2. 导入器改造 `backend/app/legacy_import.py`

- 新增 `_explicit_names(row, prefix, raw)`：优先读适配包里的「课程中文名 / 课程英文名」等显式列，缺列时回退 `split_bilingual(raw)`。
- 新增 `_apply_bilingual(entity, display, english)`：把已存库的混排名称改写为 `name` / `name_en`，仅在 `name_en` 为空时补写英文。
- 新增 `_normalize_catalogue()`：`run()` 的第一步，遍历 Course / Room / Teacher / CardProduct，把混排名称统一拆分；**目标中文名已被别的行占用时跳过**，避免与既有资料撞车；卡产品额外先过 `PRODUCT_ALIASES` 归一。
- `_import_rooms` / `_import_teachers` / `_import_courses` 改用显式列；匹配键同时登记原始名与拆分后的名字（`rooms_by_key` 等），排期与签到仍以原文匹配，两种写法都能命中。
- `_course_for` / `_teacher_for` / `_room_for` 重写：新建时存拆好的 `name` + `name_en`；命中已存在的行且其名称仍是混排时顺手改写。
- `_private_room()` 用 `split_bilingual("私教室 Private Studio")`，查找时同时匹配拆分名与旧混排名。
- `_product_specs` 增加 `name_zh` / `name_en`，`card_products.csv` / `member_cards.csv` / `contract_orders.csv` 统一走同一套命名。

### 3. 适配脚本 `backend/scripts/adapt_rocketbird_export.py`

- `--dir <源目录> --out <输出目录> --zip`：复制全部 CSV / xlsx / md，并给目录类表追加中英文分列。
- `CATALOGUE_COLUMNS` 覆盖 `class_types.csv`（课程名称 / 课程中文名 / 课程英文名）、`classrooms.csv`（教室…）、`staff_coaches.csv`（教练…）、`card_products.csv` / `member_cards.csv` / `contract_orders.csv`（卡…）；卡类三表额外过 `PRODUCT_ALIASES`。
- 生成 `适配说明.md`（适配内容、导入步骤、表清单与隐私提醒），并打包 `rocketbird_export_adapted.zip`。
- **原始导出不改写**：排期与签到表引用的是原文，改写原文会让 `SequenceMatcher` 匹配率跌破 0.6，进而生成重复的合成场次；适配包只增加分列，原文仍作匹配键。

### 4. 验证

- 适配包导入与原始包导入产出的课种 / 教室 / 教练 / 卡产品四张表**逐行字节一致**。
- 幂等复测：重复导入各表 created = 0、skipped = read，各表行数与改动前备份一致。
- 库内残留混排名复扫：课种 8 条、教室 1 条、教练 9 条、卡产品 1 条，其中英文为纯拉丁人名（`Siri Nordhem`、`Freja` 等）与中文名自带缩写（`太极FIT`）属预期保留；`私教室 Private Studio` 为旧导入遗留，已由 `_private_room()` 归一。

## 三十四、一键清除全部数据（短信清除码）（2026-11-26）

### 1. 后端 `backend/app/wipe_service.py`

- 常量：`WIPE_TARGET_PHONE = "18602113774"`、`WIPE_PHONE_MASKED = "186****3774"`、`WIPE_CODE_PURPOSE = "wipe_code"`、`WIPE_CODE_TTL_MINUTES = 10`、`WIPE_CODE_RESEND_SECONDS = 60`、`WIPE_CODE_MAX_ATTEMPTS = 5`、`WIPE_CONFIRM_TEXT = "清除全部数据"`、`WIPE_ADMIN_PASSWORD = "Tpc@2026"`。
- `PRESERVED_TABLES = ("app_settings", "sms_settings", "backup_plan_settings", "api_keys")`：场馆名称 / Logo / 备份计划 / 短信运营商 / API 密钥等与商业无关的数据原样保留。
- `request_wipe_code(db, actor)`：60 秒内重复请求直接拒绝；随机 6 位码经 `sms_service.deliver()` 发到内置手机号（**不使用 `send_otp`**，避免开发模式下 `dev_code` 随接口返回）；短信通道未启用或服务商账号未配置时返回 502「清除码发送失败，请先在「短信通知」里启用短信通道并配置服务商账号」；挑战以 `hash_otp(code)` 存 `SmsOtpCode`，此前未用的同类挑战作废；**返回值只含掩码手机号与提示语，绝不回显清除码**。
- `_verify_code(db, code)`：最多 5 次尝试，单次有效。
- `_delete_tables(keep_user_id)`：SQLite 的 `PRAGMA foreign_keys` 在事务内是空操作，因此整库清空必须走**裸 DBAPI 连接**并 `PRAGMA foreign_keys=OFF`；遍历 `sqlite_master` 删除所有表数据（跳过 `PRESERVED_TABLES` 与 `sqlite_%`），`users` 表保留当前管理员，其余删除；非保留表的 `sqlite_sequence` 一并复位。
- `_clear_uploads()`：清空 `backend/uploads`（会员照片等附件）。
- `wipe_data(db, actor, *, code, confirm)`：校验确认口令 → 校验清除码 → 提交 → 清表 → `expire_all()` → 重置管理员密码为 `Tpc@2026` 并启用账号 → 置 `settings.demo_data_disabled = True` → 清附件 → 写 `audit(db, actor, "maintenance", "wipe_data", "database", …)`（这是清除后仅存的痕迹）。

### 2. 数据模型与启动行为

- `AppSettings` 新增 `demo_data_disabled: Mapped[bool]`；**新增列必须同时改 `models.py` 与 `database.py` 的 `ensure_schema()` additions 字典**（`"demo_data_disabled": "BOOLEAN DEFAULT 0"`），否则已有库不会自动获得该列。
- `seed.py`：用户与系统设置仍照常初始化，但 `demo_data_disabled` 为真时**不再写入演示数据**——否则清空后重启会重新冒出示例会员与示例课种。

### 3. 接口

- `backend/app/routers/maintenance.py` 新增 `POST /api/admin/maintenance/wipe/request-code` 与 `POST /api/admin/maintenance/wipe/execute`。
- 两个接口都用 `require_interactive_admin`（仅限登录会话，**API Key 一律拒绝**），与「改密码 / 查自身信息」同一道闸；`deps.required_api_key_scope()` 中 `/api/admin/maintenance` 映射到 `maintenance:write`，命中时给出明确范围提示。
- 请求体沿用仓库惯例：`payload: dict = Body(...)` + 自由字典取值；`detail` 全部中文。

### 4. 前端

- 新增 `src/pages/admin/settings/WipeSettings.tsx`：`useAuth()` 取 `logout()`，清除成功后强制退出登录（清除后原令牌对应的会话已不再有效）。
- `SettingsPage.tsx` 标签页新增「数据清除」（位于「历史数据导入」与「回收站」之间）。
- `src/styles.css` 新增 `.wipe-notes` 与 `.wipe-actions`；危险按钮复用既有 `.button-danger-ghost`（仓库无 `.button-danger`）。
- `src/lib/adminTranslations.ts` / `adminMessages.ts` 补齐中英文案。

### 5. 验证

- 服务级与 HTTP 级各跑通一次全量清除：仅剩 admin 账号且密码为 `Tpc@2026`；`app_settings` / `sms_settings` / `backup_plan_settings` 完整保留；全部业务表清空；`uploads` 清空；`demo_data_disabled = 1`；操作日志只剩一条 `wipe_data`。
- 短信通道用本地假网关（`http.server`）验证：`request-code` 响应体不含 `code` 字段，清除码只出现在短信内容里；错误码返回「清除码错误或已过期」。
- `npm run build` 通过。

### 6. 文档

- `docs/API.md` 新增 13.14 节「一键清除全部数据（短信清除码）」，接口总数 149 → 151；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / 151 个接口）。
- `public/help.html`「数据导入、备份与恢复」新增第 5 节「中英文名称分家」与第 6 节「一键清除全部数据（短信清除码）」。
- `public/changelog-details.html` 追加 BATCH 21 / 22（3 张界面截图）、`docs/CHANGELOG_CLIENT.md` / `docs/CHANGELOG_DEVELOPER.md` / `src/lib/changelog.ts` 同步；`API_ENDPOINT_COUNT` 同步为 151。
- `historicalData/`（含会员姓名、手机号、身份证号）与适配包产物均不入库，`.gitignore` 已覆盖。

---

## 三十五、MODIFY1128 需求批次：签到不关窗、健康评估消课与列表检索排序（2026-11-28）

### 1. 团课签到留在弹窗内（`src/pages/admin/BookingsPage.tsx`）

- `action()` 不再在成功后调用 `setSelected(null)`；`load()` 之后 `setSelected((current) => current ? sessionResult.items.find(...) ?? null : null)` 会把弹窗重新选中，因此「签到消课 / 取消签到 / 取消 / 爽约」都留在名单弹窗内完成。
- 弹窗内新增 `rosterMessage` / `rosterError` 两个状态，渲染在 `.roster-feedback` 容器里（`Notice` 组件），成功与失败都给出中文提示；`.roster-feedback:empty` 时不占位。

### 2. 权益匹配由「单一课种」改为「类别集合」（`backend/app/booking_service.py`）

- 新增 `session_categories(course)` 与 `product_categories(product)`：根据课程 / 卡产品的类别与名称归出一组可用类别；`looks_like_assessment()` 依据「健康评估」「体测」「assessment」判定评估课，团课名健康评估优先用评估卡。
- `find_available_card()` / `has_available_entitlement()` 按类别集合匹配，`_card_quantity_for()` 相应放宽。
- 空有效期起止日期的卡不再按「已过期」处理（`_card_reject_reason`）。
- 消课失败时的报错由固定文案改为 `_no_entitlement_hint()`：在「会员无可用卡、体验券或对应权益不足，请先购卡/续卡」后追加会员现有卡与被拒原因（最多 4 条）。
- **新增列** `bookings.consumed_type`（`String(24)`，默认 `""`）：记录本次消课用的是 `card` / `benefit:<类别>` / `voucher`，`restore_consumption()` 据此原样退回，避免退错权益。`models.py` 与 `database.py` 的 `ensure_schema()` additions 两处都已补齐。

### 3. 教练与卡课产品自定义排序

- **新增列** `teachers.sort_order`、`card_products.sort_order`（`models.py` + `ensure_schema()` 的 additions 两处同步）。
- 新增接口 `POST /api/admin/teachers/reorder`（`catalog:write`）与 `POST /api/admin/products/reorder`（`finance:write`）：请求体提交**完整**的 id 顺序列表，缺项返回「请提交完整的教练排序 / 产品排序」；沿用既有 `/api/admin/rooms/reorder` 的模式。
- `admin_core.py` 的 `meta` 接口：`teachers` 按 `(sort_order, id)` 排序；`products` 按 `(PRODUCT_GROUP_ORDER[category], sort_order, id)` 排序（`finance_service.PRODUCT_GROUP_ORDER` 定义 group 0 / private 1 / assessment 1 / annual 2 / package 2 / workshop 3 …）。
- `public.py` 的 bootstrap 引导者列表同步按 `(sort_order, id)` 排序。

### 4. 前端检索与排序

- 新增 `src/components/SortableTable.tsx`（`useTableSort` + `SortableTh`）、`src/components/SearchableTeacherSelect.tsx`、`src/components/SearchableProductSelect.tsx`。
- `SessionEditor.tsx` 的「教练」字段换成可检索选择器；`BookingsPage.tsx`（课表）、`ProductsPage.tsx`、`CoursesPage.tsx`、`NoticesPage.tsx`、`FinancePage.tsx`、后台教练列表（`settings/CatalogSettings.tsx`）均接入关键词检索与表头排序；`MemberProfileDrawer.tsx` 的购卡弹窗换成可检索分组的产品选择器。

### 5. 界面细节

- `RoomsPage.tsx`：教室列头改为中英文上下两行（`.room-column > header .room-name-en`），窄屏紧凑列表同样上下两行（`.room-compact-names`）；使用类别下拉移除「Outlook 会议」选项（ICS 导入路径与 `usage_type="outlook"` 样式保留，导入的历史日程仍需该标签）。
- `MemberProfileDrawer.tsx`：「团课预约记录 / 私教预约记录 / 消费记录」统一使用 `.member-resource-section` 白底卡片，与「体测 / Assessment」一致。

### 6. 文档与验证

- `docs/API.md`：Teacher / CardProduct 结构体补 `sort_order`，Booking 补 `consumed_type`；新增 §8.31 教练自定义排序、§9.16 卡课产品自定义排序；§8.7 补充评估课的类别匹配说明与新的 400 报错；接口总数 151 → 153。`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / 153 个接口）。
- `public/help.html` 同步：「签到后名单不会关闭」「健康评估也能消课」、排课步骤 2 的可检索教练字段、「教练可以自己排序」「教室名中英文上下两行显示」「使用类别不再有 Outlook 会议」「产品顺序可以自己定」与购卡弹窗的可检索分组产品选择器。
- `public/changelog-details.html` 追加 BATCH 23（8 张界面截图，图 89–96）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts`（`API_ENDPOINT_COUNT` 151 → 153、`APP_RELEASE_DATE` → 2026-11-28）同步。
- 验证：`npm run build`（`tsc -b` + vite）通过；`.shot/test_entitlement.py` 验证评估课消课与撤销签到退卡（`consumed_type: card` → 撤销后 `consumed: False`）；`/api/admin/teachers/reorder` 与 `/api/admin/products/reorder` 实测返回 `{"ok": true}`。

## 三十六、部署端反馈修复批次：员工手机号占用与前端构建依赖（2026-11-28）

来源：`wellnessbooking-fixes-20261128.zip`（部署环境打包的两个 fix，基于上游提交 `f9b68d5`），本节记录整合后的落地方式与取舍。

### 1. 员工手机号占用统一处理（新增 `backend/app/phone_service.py`）

- **根因**：`User.phone` 上有数据库级唯一约束（`models.py`：`mapped_column(String(32), unique=True)`），而唯一约束**包含回收站（软删）行**；`create_user` / `update_user` / `update_me` 三处的重复校验只查 `deleted_at IS NULL`，校验放行但数据库拒绝 → `IntegrityError` → 500。
- **处理规则**（与产品确认一致）：
  - 与**在职账号**冲突 → `400 该手机号已被 {full_name or username}（{username}）绑定`；
  - 与**回收站账号**冲突 → 自动清空对方 `phone` 完成号码转移，操作继续，不报错；
  - `phone` 为空串 → 直接放行（清空号码）；格式错误仍由 `utils.valid_phone()` 抛 `400 手机号格式不正确`。
- **实现要点**：释放占用方必须**立即执行 SQL 并 `db.flush()`**——同表多行 UPDATE 的 ORM 提交顺序不保证，若先写占用方再释放方，唯一约束会在语句级立刻失败（第一版实现即栽在这里）。
- 接入点：`backend/app/routers/admin_settings.py`（`create_user` / `update_user`）与 `backend/app/routers/auth.py`（`update_me`，员工自助改绑）。三处原有「该手机号已被其他员工账号使用」的校验与提示统一替换为 `claim_phone()`。

### 2. 前端提示可见性（`src/pages/admin/settings/UsersSettings.tsx`）

- 原实现里保存失败时 `error` 只渲染在设置区块里，弹窗打开时被遮罩挡住，用户必须关掉弹窗才知道没保存成功。改为在 `Modal` 内也渲染 `{error && <Notice error message={error}/>}`，并在 `openCreate()` / `openEdit()` 时清空 `error` / `message`，避免上一次加载错误残留。
- `src/lib/adminMessages.ts` 的 `translateAdminMessage()` 新增动态文案规则 `/^该手机号已被 (.+)（(.+)）绑定$/` → `This mobile number is already bound to {name} ({username}).`，英文后台不再显示中文。

### 3. 构建依赖补齐（`package.json` / `package-lock.json`）

- **根因**：`src/components/QrCode.tsx` 动态 `import("qrcode")`，但仓库既没有 `@types/qrcode`，也没有本地声明文件；本机 `node_modules/@types/qrcode` 是 extraneous（未写进 `package.json`），干净环境 `npm install` 后 `tsc -b` 报 `TS7016: Could not find a declaration file for module 'qrcode'`。
- **处理**：与上游 fix 的「加本地 `src/qrcode.d.ts`」不同，这里选择把 `@types/qrcode@^1.5.6` 正式写进 `devDependencies` 并更新 `package-lock.json`（`lockfileVersion` 3，新增 `@types/qrcode` / `@types/node` / `undici-types` 三个 dev 包），让 `npm ci` 之后类型一定存在；类型来自官方包而不是手写声明，后续用到其他 API 也不会缺类型。
- 代价：本地 `node_modules/@types/qrcode` 由 extraneous 变为正式依赖，`package.json` / `package-lock.json` 有小幅改动。

### 4. 文档与验证

- `docs/API.md`：§3.8（`PATCH /api/auth/me`）、§10.6（`POST /api/admin/users`）、§10.7（`PATCH /api/admin/users/{user_id}`）补充手机号冲突规则；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / 153 个接口，接口总数不变）。
- `public/help.html`：「账号与角色权限 → 新建、停用和重置密码」新增「手机号撞号怎么办」条目，说明在职冲突与回收站自动转移两种情况。
- `public/changelog-details.html` 追加 BATCH 24（1 张界面截图，图 97）；`docs/CHANGELOG_CLIENT.md`（97 张截图）、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。
- 验证：`npm ci` + `npm run build` 通过（此前无 `@types/qrcode` 时 `tsc -b --force` 稳定复现 TS7016）；`.shot/test_phone_fix.py` 实测：回收站冲突 → 200 且对方 `phone` 置空，在职冲突 → 400「该手机号已被 系统管理员（admin）绑定」，格式错误 → 400「手机号格式不正确」，`PATCH` 走同一套规则；测试产生的临时账号已从本地库清理。

## 三十七、MODIFY1129 需求批次：会员卡状态口径、权限矩阵可编辑与排课批量操作（2026-11-28）

来源：`modify1129.pdf`（最终编辑列表，12 条）。R1–R10 为代码改动，R11、R12 为评估与排查。

### 1. 会员卡状态口径统一（新增 `backend/app/card_state.py`）

- 原来「卡状态」在列表、档案、筛选、导出各处各写一套判断，措辞也不一致（「有有效卡 / 未开卡 / 开卡日期待定」）。新增 `backend/app/card_state.py` 作为**单一事实来源**：
  - `card_display_status(card)` 返回 7 种显示状态：`active` 正常 / `pending` 未激活 / `expired` 已过期 / `used_up` 已用完 / `void` 已销卡 / `upgraded` 已升卡 / `frozen` 已冻结；勤鸟历史数据的 `status="used"` 归入「已用完」；
  - `card_status_condition(status)` 返回对应的 SQLAlchemy `ColumnElement`，把筛选**下推到数据库**而不是在 Python 里遍历卡片。
- `serializers.card_dict()` 新增 `display_status` 字段（`src/types.ts` 的 `MemberCard` 同步），前端 `src/lib/cardCopy.ts` 提供同名判断作为兜底，两端口径一致。
- 配色口径：正常＝绿、未激活＝黄、已过期与已用完＝红、无会员卡＝灰。

### 2. 会员名单筛选下推到 SQL（性能）

- `GET /api/admin/members` 原先 `query.all()` 读出**全表 ORM 对象**再用 Python 过滤与排序（`member_card_sort_key` 等），会员上千时明显变慢。改为：
  - 用 `select(Member.id).where(...)` 子查询承载搜索、卡种、持卡状态三类条件，`or_(*clauses)` 实现多选状态的**或**语义；
  - `total` 用 `func.count().select_from(subquery)` 统计，`_card_stats()` 用 `func.count(func.distinct(MemberCard.member_id))` + `GROUP BY` 统计卡种人数；
  - `_member_id_order()` 只查 `Member.id` 等轻量字段完成排序，再按 ID 窗口回表取当页数据。
- `card_status` 参数由单值改为**逗号分隔的多值**（`active,expired`），前端 `MembersPage.tsx` 的筛选项从 `<select>` 换成复选 `Dropdown`，选项文案统一为「有效卡 / 未激活 / 已过期 / 已用完 / 无会员卡」。
- 实测：单次列表查询由约 0.222 s 降到 0.09～0.15 s（对应 R12 的排查结论）。

### 3. 会员档案的卡分组与筛选（`MemberProfileDrawer.tsx`）

- `cardRows` useMemo：把本人卡与共享卡合并后按 `CARD_CATEGORY_GROUPS`（团课 / 私教 / 体测评估 / 年卡·组合套餐 / 工作坊 / 其他）分组渲染，每组先出标题与张数，组内按 有效 → 未激活 → 其余 排序（有效卡排最前）。
- 新增「全部卡 / 有效卡 / 失效卡」三个筛选按钮（`cardFilter`），「有效」口径为 `active` 与 `pending`。
- **移除卡外侧的 `RecycleDeleteButton`**（R7）：作废一张卡统一走卡操作里的「销卡」，避免两个删除入口。
- 卡状态徽章改用 `cardStatusTone()` / `cardStatusLabel()`，与名单配色一致；`start_pending` 文案由「开卡日期待定」改为「未激活（首次签到自动开卡）」。
- 备注区：`.profile-note` 字号加大 2 号（14px / 行高 1.7），`.profile-note span` 设 `max-height: 168px` + `overflow-y: auto`，超出内部滚动而不撑开页面（R8）。

### 4. 名单翻页跳页（`MembersPage.tsx`）

- 翻页条新增「首页」「末页」按钮与 `page-jump` 页码输入框（`onBlur` / `Enter` 触发跳转，越界时回填当前页），样式见 `.member-pagination .page-jump`。

### 5. 权限矩阵改为可编辑（新增 `role_permissions` 表）

- `models.py` 新增 `RolePermission(role, capability, allowed)`（`Base.metadata.create_all` 自动建表）；`permissions.py` 增加 `_ROLE_OVERRIDES` 内存缓存、`refresh_overrides()` / `load_overrides()` / `effective_capabilities()`，`has_capability()` 与 `role_capabilities()` 改为读**默认矩阵 + 覆盖**。
- 覆盖表在 `main.py` 的 lifespan 里启动载入，保存后由 `admin_settings.update_role_permissions` 立即 `load_overrides(db)` 刷新，接口校验、菜单可见性与前端按钮口径一致。
- 新增 `PUT /api/admin/role-permissions`（`require_settings_write`）：整体覆盖保存，**忽略 `admin` 角色**（避免把管理员锁在系统外），未知能力返回 400「存在未知的能力：…」，保存后写 `audit`。
- `GET /api/admin/role-permissions` 增加 `matrix` 与 `editable` 字段；前端 `UsersSettings.tsx` 渲染 `.permission-matrix` 勾选表格并调用保存接口。
- 默认矩阵调整：`frontdesk` 增补 `catalog.write`（R9 开放「教练管理 / 教室管理 / 课程库」的维护权限），`backend/app/permissions.py` 与 `src/lib/permissions.ts` 同步，并更新 `docs/API.md` §1.4。

### 6. 排课批量删除与按日期复制（`admin_schedule.py` / `SchedulePage.tsx`）

- 新增 `POST /api/admin/sessions/batch`（`require_bookings_write`）：`action=cancel` 取消课程（走 `transition_booking` 取消关联预约并触发 `notify_booking`），`action=recycle` 移入回收站（**有预约的课程拒绝回收**，逐条写入 `skipped`）；空 ID 返回 400「请先选择要处理的排课」。
- 新增 `POST /api/admin/sessions/copy-dates`：支持 `source_date`/`target_date` 单组或 `source_dates`/`target_dates` 多组一一对应，`course_type` 可限定课种；复制时按「课程 + 教练 + 教室 + 日期 + 开始时间」判重，来源与目标同日期跳过并提示「来源与目标日期相同」，`_validate_session` 冲突逐条说明。
- 前端 `SchedulePage.tsx` 增加复选框与 `.schedule-bulk` 批量操作条（含批量删除与按日期复制两个入口）；样式见 `.schedule-bulk` / `.schedule-class-wrap`。

### 7. 文档与验证

- `docs/API.md`：新增 §8.6 批量处理排课、§8.7 按日期复制课表；§10.9 增加 `PUT /api/admin/role-permissions`；§2.4 增加 `display_status` 字段；§6.1 说明 `card_status` 多选语义；§1.4 能力矩阵补 `catalog.write`。`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / **156** 个接口，较上批 153 个新增 3 个）。
- `public/help.html` 同步：排课章节新增「批量处理与按日期复制课表」，会员章节新增「按持卡状态筛选会员」与「会员卡状态与分组」，权限章节新增「自定义权限矩阵」，翻页说明补充首页 / 末页 / 页码跳转。
- `public/changelog-details.html` 追加 BATCH 25（7 张界面截图，图 98–104）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts`（`API_ENDPOINT_COUNT` 153 → 156）同步。
- 验证：`npm run build`（`tsc -b` + vite）通过；后端实测 `POST /api/admin/sessions/batch` 空 ID → 400「请先选择要处理的排课」，`POST /api/admin/sessions/copy-dates` 同日期 → 「来源与目标日期相同」，`GET/PUT /api/admin/role-permissions` 往返一致且前台已含 `catalog.write`。

### 8. R11 Outlook 会议室预定导入（评估结论：可实现）

系统已有 `POST /api/admin/room-reservations/import-ics`（后台 → 教室管理 → 导入 Outlook 日历），按 .ics 的 `LOCATION` 与系统教室名匹配，命中后生成 `usage_type="outlook"` 的教室预定，并以 `external_uid` 幂等去重。**2027 年底之前的会议室预定只要能导出 .ics 即可批量导入**；限制是教室名必须与系统完全一致，不匹配的记录会被跳过（可先在 .ics 里改成与系统一致）。

### 9. R12 公司网络加载慢（代码层排查结论）

- 服务端不是瓶颈：已把会员列表等接口从「整表 ORM 读出 + Python 过滤」改为 SQL 层过滤，实测单次 0.222 s → 0.09～0.15 s；不再有整表实例化开销。
- 剩余等待来自**静态资源的带宽与代理链路**：前端产物含约 742 KB + 375 KB 的 JS 与 733 KB 的 CSS，公司网络带宽受限或需走代理时首屏等待明显。建议站点域名绕过代理、开启 gzip 与静态资源缓存；骨架屏属于可选的前端体验优化，本批未做。

## 三十八、会员档案性能优化：上课记录分页加载与接口瘦身（2026-11-28）

起因：会员反馈「会员卡信息超长时打开会员档案很慢」。实测发现瓶颈**不在卡**（40 张卡只有 22 KB），而在上课记录。

### 1. 根因定位（.shot/profile_member2.py 采样会员 5238 韩露）

- 该会员有 **1461 条 bookings**，档案接口返回体积 **6.97 MB**：
  - `booking_dict` 内嵌 `member_dict(row.member)`（含 857 字备注）→ 每条重复一遍，合计 **3.65 MB**；
  - 内嵌 `session_dict(row.session)`（含课程简介 1.30 MB + 教练简介 0.56 MB）→ 合计 **2.47 MB**；
  - 40 张卡合计仅 22 KB。
- 服务端 **1572 条 SQL**（每条 booking 惰性加载 member / member_card / session / course / teacher / room），首次调用 378 ms。
- 结论：与用户直觉一致的方向是「分页 / 按需加载」，但根因是**载荷重复**，必须同时做服务端瘦身与前端分页。

### 2. 服务端改动

- `backend/app/serializers.py`：
  - 新增 `card_summary_dict()`：名单用的精简卡（不含 `benefits` / `shared_with` / `note` / `card_no`）。
  - 新增 `profile_booking_dict()`：档案用的精简上课记录（只保留 `session_date`、`start_time`、`course_name`、`course_type`、`teacher_name`、`card_name`、`status`、`booked_at` 等表格字段，不再内嵌会员与课程资料）。
  - `member_dict()` 增加 `cards_summary` 参数：名单走摘要、档案走完整卡。
- `backend/app/routers/admin_core.py`：
  - `GET /api/admin/members` 改用 `cards_summary=True`。
  - `GET /api/admin/members/{member_id}`：移除全量 `bookings` 查询，改为 `joinedload` 预取 `Member.cards → MemberCard.product / shares → MemberCardShare.member` 与 `MemberRecord.teacher`，并返回 `bookings_total`；`bookings` 恒为空数组（保持字段存在，兼容旧客户端）。
  - 新增 `GET /api/admin/members/{member_id}/bookings`：`page`（默认 1）、`page_size`（默认 20，上限 100）、`course_type`（逗号分隔多选）；`joinedload(Booking.session → course/teacher)` 与 `joinedload(Booking.member_card → product)` 消除 N+1；返回 `{ items, total, page, pages, page_size }`。
- 结果：档案接口 **1572 → 8 条 SQL、378 → 35 ms、6.97 MB → 117 KB**；名单接口 **324 → 5 条 SQL、114 → 41 ms、214 → 143 KB**；上课记录分页接口 2 条 SQL / 8 KB 每页。

### 3. 前端改动

- `src/types.ts`：新增 `ProfileBooking`；`MemberDetail.bookings` 改为可选并新增 `bookings_total`。
- `src/components/MemberProfileDrawer.tsx`：上课记录改为**标签页懒加载 + 分页**——
  - `bookingType` 由当前 `tab` 推导（`group` / `private,assessment,workshop`），`useEffect` 依赖 `[detail.id, bookingType, language]`（**不能用 `local`**，它在 `LanguageContext` 里每次渲染都是新函数，会造成无限请求循环）；
  - `loadMoreBookings()` 追加下一页，表格底部渲染 `.profile-records-footer`（计数 + 「加载更多」按钮）；
  - `bookingTable()` 改用精简字段渲染。
- `src/styles.css`：新增 `.profile-records-footer`。

### 4. 文档与验证

- `docs/API.md`：6.3 补充「上课记录不再随档案一次性返回」与 `bookings_total`，新增 `#### GET /api/admin/members/{member_id}/bookings`；6.1 说明名单里的 `cards` 为摘要。`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（18 章 / **157** 个接口）。
- `public/help.html`：会员章节新增「5. 上课记录分页加载」，原 5、6 节顺延为 6、7。
- `public/changelog-details.html` 追加 BATCH 26（2 张界面截图，图 105–106）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts`（`API_ENDPOINT_COUNT` 156 → 157）同步。
- 验证：`npm run build` 通过；HTTP 实测档案接口 72 ms / 117 KB、分页接口 46 ms / 7.8 KB（total 1403、pages 71，第 1、2 页无重叠）；截图确认「团课预约记录 20 / 1403 条」「私教预约记录 20 / 58 条」与「加载更多」按钮工作正常。

### 5. 会员端 `GET /api/public/me` 同步瘦身

会员端「我的预约」用的是同一个 `/api/public/me`，根因与后台档案一致（`booking_dict` 内嵌会员资料与课程简介 + N+1 惰性加载）。

- `backend/app/serializers.py`：新增 `member_booking_dict()` —— 会员端专用的**扁平**精简记录，只含 `id` / `session_id` / `status` / `card_name` / `booked_at` / `cancelled_at` / `checked_in_at` / `consumed`，以及摊平的 `session_date` / `start_time` / `end_time` / `course_type` / `course_name` / `teacher_name` / `room_name`（含 `_en`）。摊平是为了避免嵌套对象把 JSON 键名重复上千遍。
- `backend/app/routers/public.py`：`member_me()` 改用 `joinedload(Booking.session → course/teacher/room)`、`joinedload(Booking.member_card → product)`；会员卡改用 `own_cards` 显式查询 + `selectinload(MemberCard.shares)`，避免 `card_dict` 逐卡惰性加载。
- `src/types.ts`：新增 `MemberBooking`，`MemberMe.bookings` 改为 `MemberBooking[]`。
- `src/pages/PublicHome.tsx`：`bookingLimit` 状态（默认 30），「我的预约」标签页用 `me.bookings.slice(0, bookingLimit)` 渲染，底部 `.me-list-more` 提供「查看更多（还有 N 条）」按钮（每次 +30），`loadMe()` 后重置为 30。
- `src/styles.css`：新增 `.me-list-more`。
- 实测：同一会员 1461 条记录，接口体积 **6.53 MB → 704 KB**，SQL **1526 → 1 条**，HTTP 端到端 317 ms → 145 ms；页面首屏只渲染 30 条（原来 1461 条 DOM 节点）。
- `docs/API.md` 4.5 补充 `bookings` 为精简记录及字段清单；`public/api-docs.html` 重新生成（仍为 157 个接口）。

### 6. 会员档案抽屉加宽

- `src/styles.css`：`.modal-drawer` 的 `width` 由 `min(1440px, calc(100% - 48px))` 改为 `min(1720px, calc(100% - 48px))`，最大宽度 +280 px。
- `.modal-drawer` 目前只用于会员档案抽屉（`Modal drawer` 仅 `MemberProfileDrawer` 传入），因此不影响其它弹窗；`.modal` / `.modal-wide` 的宽度规则保持不变。
- 内部布局（`.member-profile-layout` 两栏、`.profile-facts`、`.profile-cards > article` 等）全部使用 `minmax()` / `1fr` 弹性列，无需改动即可自适应更宽的内容区。
- 移动端断点 `@media` 内 `.modal-drawer { width: 100% }` 不变。
- 实测 1920 像素视口：抽屉宽 1720 像素、内容区 1718 像素（此前 1440 / 1438）。

### 7. 会员档案左侧清单搜索框吸顶

- `src/components/MemberProfileDrawer.tsx`：搜索框包进新的 `.member-switcher-search-bar` 容器；姓名列表容器加 `.member-switcher-list` 类名。
- `src/styles.css`：
  - 新增 `.member-switcher-search-bar { position: sticky; top: 0; z-index: 3; padding: 17px 0 0; background: #f4f6f1; }`，与侧栏同色，列表内容从其下方滚过。
  - `.member-switcher` 的 `padding` 由 `17px 10px` 改为 `0 10px 17px`（顶部留白改由吸顶条承担，滚动后位置不跳动）。
  - 原 `.member-switcher > div`（列表容器）选择器改为 `.member-switcher > .member-switcher-list`，避免误伤新的搜索条外层；移动端隐藏列表的规则同步改名。
  - 输入框样式选择器由 `.member-switcher > .member-switcher-search` 改为 `.member-switcher-search-bar .member-switcher-search`。
  - 移动端（≤960px）侧栏本身不滚动，搜索条恢复 `position: static`，布局与以前一致。
- 实测：1600×900 视口下侧栏 `scrollHeight/clientHeight = 2033/835`，滚到底（`scrollTop = 1198`）后输入框 `getBoundingClientRect().top` 仍为 83（吸顶前同为 83），完全可见。

### 8. 客户档案整包导出（多 Sheet Excel）

- 新增 `backend/app/member_export_service.py`：`build_member_profile_workbook(db, member)` 生成 11 张 Sheet 的工作簿并返回 xlsx 字节流。
  - Sheet：基本信息 / 会员卡 / 团课预约记录 / 私教预约记录 / 其它预约记录 / 私教跟进记录 / 体测评估 / 消费记录 / 体验券 / 提醒 / 合同与资料。
  - 预约记录按 `ClassSession.course.course_type` 分桶：团课为 `group`，私教桶为 `private` / `assessment` / `workshop`，其余归入「其它预约记录」，保证一条不丢。
  - 会员卡含本人卡与通过 `member_card_shares` 共享进来的卡，标出「本人 / 共享卡（某某）」归属与共享给名单。
  - 「基本信息」页汇总持卡数、有效卡数、上课总数、已消课 / 取消 / 爽约次数、团课与私教次数、累计消费金额等。
- `backend/app/export_service.py`：拆出 `sheets_to_workbook(sheets)` 返回 `Workbook` 对象（`build_sheets_workbook` 改为在其之上保存成字节流），供导出后继续加工（如嵌入照片）。
- `backend/app/member_export_service.py::_embed_photo()`：把本地照片（`upload_path(member.photo_url, "members")`）嵌到「基本信息」页 D1，尺寸 96×96；远程 URL 或无照片时跳过，单张异常不中断整份导出。
- `backend/app/routers/admin_exports.py`：新增 `GET /api/admin/members/{member_id}/export.xlsx`，能力门 `require_members_view`（API Key 走 `read` 范围，无需改 `required_api_key_scope`），会员不存在或已软删除返回 404「会员不存在」。
  - 查询全部使用 `joinedload` / `selectinload` 预加载课程、教练、教室、卡产品与共享关系，避免导出时 N+1。
- `src/components/MemberProfileDrawer.tsx`：档案操作行新增「导出档案」按钮（`can("members.view")` 可见），调用 `downloadFile("/api/admin/members/{id}/export.xlsx", "{姓名}-客户档案.xlsx")`，导出期间按钮显示「导出中…」并禁用；失败时用 `Notice` 提示「导出失败，请稍后重试」。
- `docs/API.md` 新增 13.12「导出客户档案 Excel（一张 Excel、多张 Sheet）」，后续小节编号顺延；`public/api-docs.html` 重新生成（157 → 158 个接口）；`src/lib/changelog.ts` 的 `API_ENDPOINT_COUNT` 同步为 158。
- `public/help.html`「打开完整档案」补充导出说明（中文与英文各一处）。
- 实测：会员 5238（1461 条上课记录、40 张卡）导出 140,708 字节、11 张 Sheet，团课 1403 行、私教 58 行、私教跟进 103 行、消费 38 行；接口 HTTP 200，`Content-Disposition: attachment; filename="wellness-member-5238-2026-11-28.xlsx"`；无 token 返回 401、会员不存在返回 404。

### 9. 会员资料新增「邮件地址」字段

- 数据层：`backend/app/models.py` 的 `Member` 新增 `email: Mapped[str] = mapped_column(String(160), default="")`；`backend/app/database.py::ensure_schema()` 的 `additions["members"]` 同步补 `"email": "VARCHAR(160) DEFAULT ''"`，已有库启动时自动加列。
- 接口层：
  - `backend/app/routers/admin_core.py`：`MEMBER_FIELDS` 增加 `email`；新增 `EMAIL_PATTERN` 与 `_clean_email()`（去首尾空格 + 基本格式校验，不合法抛 400「邮件地址格式不正确」），新建与修改会员两处都调用。
  - `backend/app/serializers.py::member_dict()` 返回 `email` 字段。
  - `backend/app/routers/maintenance.py`：会员 CSV 导出列与导入白名单、导入模板均加入 `email`。
  - `backend/app/export_service.py`：会员名单 Excel 表头末尾增加「邮件地址」列；`backend/app/member_export_service.py`：客户档案导出「基本信息」页增加「邮件地址」项。
- 前端：
  - `src/types.ts` 的 `Member` 增加 `email: string`。
  - `src/pages/admin/MembersPage.tsx`：`MemberForm` 与 `emptyForm` 增加 `email`；编辑时回填 `detail.email`；表单里「微信号 / 紧急联系电话 / 邮件地址」包进 `<div className="form-grid three-columns span-two">`，正好落在备注上面一行；「来源说明」改为 `span-two` 独占一行，避免条件出现时右侧留空格。
  - `src/components/MemberProfileDrawer.tsx`：`.profile-facts` 末尾追加 `<span className="profile-email"><strong>{detail.email || "—"}</strong></span>`，不渲染标题。
  - `src/styles.css`：新增 `.profile-facts > span.profile-email { min-width: 0; }` 与 `.profile-facts > span.profile-email strong { min-width: 0; }`，保证长地址省略号截断。
- 实测：`PATCH /api/admin/members/5238` 传 `{"email":"hailu@example.com"}` 返回 200 且响应含该值；传 `{"email":"abc"}` 返回 400「邮件地址格式不正确」；浏览器实测编辑弹窗内三输入框与备注的纵向位置为 573–644 / 660，档案顶部末格显示邮件地址且无标题。

### 10. 会员档案操作按钮上移到顶栏

- `src/components/UI.tsx`：`Modal` 新增可选参数 `actions?: ReactNode`，渲染在 `.modal-header` 内、标题与关闭按钮之间（外层包一层 `.modal-header-actions`）；不传时不渲染，其余弹窗完全不受影响。
- `src/components/MemberProfileDrawer.tsx`：`.profile-actions` 从 `.member-profile` 的第一项改为组件内的 `actionRow` 变量，通过 `actions={actionRow}` 传给抽屉 `Modal`；按钮与权限判断原样保留。
- `src/styles.css`：
  - `.modal-header` 增加 `flex: 0 0 auto`（顶栏不再被 flex 压缩，按钮换行时正常长高）与 `gap: 14px`；`.modal-header h2` 增加 `flex: 0 0 auto` 与 `white-space: nowrap`（标题不被挤成两行；≤960px 断点恢复 `white-space: normal`）。
  - 新增 `.modal-header-actions { display: flex; flex: 1 1 auto; flex-wrap: wrap; align-items: center; justify-content: flex-end; gap: 8px; min-width: 0; margin-left: auto; }`。
  - `.profile-actions` 去掉内容区专用的 `margin / padding-bottom / border-bottom`；新增 `.modal-header .profile-actions { display: flex; flex-wrap: wrap; }` 与 `.modal-header .profile-actions button, .modal-header .profile-upload { flex: 0 0 auto; min-height: 34px; padding: 6px 11px; font-size: 12px; }`。
  - `.modal-drawer` 改为 `display: flex; flex-direction: column`；`.modal-drawer .modal-body` 由写死的 `height: calc(100dvh - 65px)` 改为 `flex: 1 1 auto; height: auto; min-height: 0`，顶栏长高时内容区自动让位。
  - ≤700px：`.modal-header` 允许换行，`.modal-header-actions` 占满整行（`order: 3; flex: 1 0 100%`），操作按钮改为横向滚动一行（`flex-wrap: nowrap; overflow-x: auto`），顶栏高度从 197 像素降到 109 像素。
- 实测（浏览器实测）：`.profile-actions` 的父节点为 `.modal-header-actions`，内容区内不再有该行；1600×950 下顶栏高 65 像素、内容区高 883 像素、内容第一行（会员资料）起始于 89 像素（改前约 170 像素）；760 像素宽时顶栏自动长到 97 像素，420 像素宽时顶栏 109 像素且页面无横向溢出。

### 11. 会员档案的会员卡默认只看「有效卡」

- `src/components/MemberProfileDrawer.tsx`：`cardFilter` 的初始值由 `"all"` 改为 `"active"`，打开档案时默认列出有效卡（含未激活）与待激活卡；三个筛选按钮本身不变，随时可切到「全部卡」「失效卡」。
- 同一文件补充空态提示：筛选后一张卡都没有、但该会员确实有卡时，显示「没有有效卡 / 没有失效卡」；一张卡都没有的会员仍显示「尚未购卡」。
- 「会员卡」标题旁的数字仍取 `detail.cards.length + detail.shared_cards.length`，是卡总数，不随筛选变化。
- 实测（会员 韩露，共 40 张卡）：默认「有效卡」显示 5 张（团课 1、私教 3、年卡/组合套餐 1），「全部卡」40 张，「失效卡」35 张，5 + 35 = 40 吻合。

### 12. 操作日志与短信发送日志分页

- `backend/app/routers/admin_settings.py::operation_logs()`：新增可选 Query 参数 `page_size`（`ge=10, le=200`，默认 50），分页 offset / limit 改用该值；响应里的 `page_size` 由写死的 50 改为实际值。`total` 仍是符合筛选条件的总条数。GET 接口走 `required_api_key_scope` 的 `read` 分支，无需改 scope 映射。
- `src/pages/admin/settings/LogsSettings.tsx`：
  - 新增 `page` / `pages` / `pageSize` 状态，`load(target, size)` 带上 `page` 与 `page_size` 参数，并按 `total / page_size` 算出总页数；响应回填 `page`、`page_size`。
  - 切换标签页（`useEffect`）与点「查询」都回到第 1 页；每页条数下拉切换后同样回到第 1 页。
  - 表格下方新增分页条（`.logs-pagination`）：总条数与每页条数、每页条数下拉（20 / 50 / 100）、首页 / 上一页 / 页码 / 下一页 / 末页；首页与末页按钮在首末页自动禁用。
  - 筛选汇总文案由「共 N 条，显示最近 50 条」改为「共 N 条」，条数说明移到分页条上。
- `src/styles.css`：`.member-pagination` 的六条规则同时作用于 `.logs-pagination`（分页条样式复用，未另起一套）。
- `docs/API.md` 11.5 补充 `page_size` 参数说明；`public/api-docs.html` 重新生成（接口数仍为 158）。
- 实测：操作审计共 22132 条，50 条一页共 443 页，第 1 页 50 行、第 2 页 50 行且为更早记录；短信日志共 21 条（1 页）。`page_size=500` 返回 422。

### 13. 全站数据列表行距收紧

- 只改 `src/styles.css`，未动任何 TSX 与后端代码；所有后台与弹窗里的 `.data-table` 一次性生效。
- 基础表格（`.data-table`）：
  - `th` 内边距 `13px 15px` → `10px 14px`，`td` 内边距 `14px 15px` → `7px 14px`。
  - 次要信息由独立一行改为**与主信息同行**：`.data-table td > small { display: inline-block; margin: 0 0 0 8px; white-space: nowrap; vertical-align: baseline; }`，并用 `.data-table td > small::before { content: "·"; margin-right: 6px; color: #b6c0b8; }` 做分隔；`.data-table td > small:empty { display: none; }` 避免空标签留下一个孤零零的「·」。
  - `.capacity-link` 的 `min-height` 由 40px 收到 32px；`.table-actions .text-button` 的 `min-height` 由 36px 收到 30px；`.table-actions` 的 `gap: 2px` 与 `min-width: 180px` 保持不变。
  - `.member-cell` 的 `gap` 9px → 7px、`min-width` 130px → 110px。
- 会员名单：
  - `.member-photo` 由 35×35 收到 24×24，并新增 `.member-cell .user-avatar { width: 24px; height: 24px; font-size: 12px; }`（`.user-avatar` 是全局类，不能直接改，只在表格内收小）。
  - `.members-table .member-name-button` 由 `display: block` 改为 `display: inline`，编号 `#0042` 跟在姓名后面同行显示；新增 `.members-table .member-cell-info small { display: inline-block; margin: 0 0 0 8px; }` 与对应的 `::before` 分隔符。
- 后台 / 弹窗字号与控件（`:is(.admin-content, .modal)` 作用域内）：
  - 表格字号 15px → 14px，`th` 12px → 11px，`small` 12px → 11px，`td::before` 12px → 11px。
  - `.table-actions .text-button` 字号 14px → 13px（`min-height: 30px`）；新增 `.data-table .table-actions .button { min-height: 30px; padding: 4px 10px; font-size: 13px; }` 让行内的小按钮不再撑高整行。
  - 新增 `.data-table .badge { min-height: 22px; padding: 2px 7px; font-size: 11px; }`。
  - `.amount-cell` / `.negative-amount` 增加 `white-space: nowrap`，避免金额被挤成两行。
- 窄屏（≤960px）：卡片间距 13px → 9px，`td` 内边距 11px 12px → 9px 12px，首格 13px 14px → 11px 14px；次要信息回到独立一行（`display: block; margin: 3px 0 0`，去掉「·」分隔符），会员姓名与编号也回到上下两行（规则放在文件末尾的 `@media (max-width: 960px)` 块里，确保覆盖后置的 `.members-table` 规则）。
- 实测（1600×950，浏览器实测行高）：会员名单 75 → 41 像素（50 行共 3731 → 2025 像素）、预约课表 81 → 63 像素、财务流水 100 → 63 像素（48 行共 4781 → 3006 像素）、卡课产品 71 → 45 像素（40 行共 2835 → 1800 像素）；会员档案抽屉内的记录表 9 行每行 35 像素。同一屏可见的会员行数由约 9 行增加到约 16 行。

## 三十九、小票版式重构与《1129-2》补充需求（2026-11-29）

两条线并行落地：账单小票由「一行行文字堆叠」重做成三套可切换、可自定义的专业模板；《1129-2》的 8 条补充修改逐条修完。

### 1. 小票模板：新增 `backend/app/receipt_service.py`

- `RECEIPT_TEMPLATES`：`classic`（经典明细）/ `modern`（现代分层）/ `minimal`（极简账目），每项带 `id` / `name` / `description`，供后台渲染与下拉使用；`TEMPLATE_IDS` 与 `DEFAULT_TEMPLATE = "classic"`。
- `DEFAULT_OPTIONS`：`header_title` / `header_subtitle` / `footer_note` 三个文本项 + `show_logo` / `show_receipt_no` / `show_member` / `show_tax` / `show_signature` / `show_footer` 六个开关。
- `normalize_options(raw)`：合并默认值、按 `BOOL_OPTIONS` 强制布尔、按 `TEXT_OPTIONS` 只保留字符串键；`normalize_template(value)` 对未知 id 一律回落 `classic`（不抛错，旧数据安全）。
- `receipt_settings(row)`：从 `AppSettings` 行读出 `{ template, options }`，兼容 `receipt_template` / `receipt_options` 为空的旧库。

### 2. 数据库字段（`models.py` + `database.py` 双改）

- `AppSettings` 新增 `receipt_template: Mapped[str] = mapped_column(String(24), default="classic")` 与 `receipt_options: Mapped[str] = mapped_column(Text, default="")`。
- `ensure_schema()` 的 `app_settings` additions 同步补 `"receipt_template": "VARCHAR(24) DEFAULT 'classic'"` 与 `"receipt_options": "TEXT DEFAULT ''"`，已有库启动即自动加列。

### 3. `backend/app/pdf_service.py` 的小票重写

- 固定宽度 75 mm，页高改为**自适应**：先 `_measure_height(story, width)` 量出内容高度，再 `page_height = max(55mm, content + 上下边距 + 3mm)`，用 `BaseDocTemplate` + `PageTemplate` + 零内边距 `Frame`（`leftPadding/rightPadding/topPadding/bottomPadding` 全为 0）排版 —— 顶部那片空白由此消失。
- 新增自定义 `Flowable`：`LabeledAmount(label, value)`，左侧标签、中间虚线引导、右侧金额右对齐，替代原来手写的字符串拼接行。
- 新增 `_receipt_section()` / `_receipt_kv()` / `_receipt_tax()` 三个表格构造器：分区小标题（浅绿底 + 金色下边线）、两列一行的键值表（`colWidths=[16mm,17.5mm,16mm,17.5mm]`）、两列的税额表（`colWidths=[45mm,22mm]`，金额右对齐）。
- 三个版式构造器 `_receipt_classic()` / `_receipt_modern()` / `_receipt_minimal()` 共享 `_receipt_context()`（抬头、项目、金额、税额、单号、时间、客户、结账方式、备注、经办人、场馆信息）与 `_receipt_footer()` / `_receipt_signature()`；`modern` 的合计行用深绿底反白字做高亮。
- `sample_receipt_transaction()`：构造一条**不落库**的样例流水（示例会员 / 团课十次卡 / ¥1280 / 微信 / 前台小王），专供预览接口使用。

### 4. 中文字体改为嵌入（新增 `backend/app/pdf_fonts.py`）

- 根因：reportlab 自带的 `UnicodeCIDFont("STSong-Light")` 是非嵌入 CID 字体，生成的 PDF 里没有 `/FontFile*`，没有 Adobe-GB1 替代字体的热敏打印机会漏字。
- `pdf_fonts.register_cjk_font()` 按优先级找可嵌入的中文 TTF 并 `TTFont(path, subfontIndex=N)` 注册：环境变量 `WELLNESS_PDF_FONT` → `backend/assets/fonts` 下的字体 → 系统字体清单（微软雅黑 / 黑体 / 宋体 / PingFang / Noto CJK / 文泉驿等）；全部失败才退回 `STSong-Light`。
- `member_guide_service.py` 同步改用该字体，会员操作指南 PDF 一并受益。

### 5. 后台接口

- `PUT /api/admin/settings`：新增 `receipt_template`（不在 `TEMPLATE_IDS` 内返回 `400`「不支持的小票模板」）与 `receipt_options`（非对象返回 `400`「小票排版选项格式不正确」，存储前经 `normalize_options` 整理成完整 JSON）。
- `GET /api/admin/settings`：返回 `receipt_template`、`receipt_options`（已解析成对象）与 `receipt_templates`（可选版式清单）。
- 新增 `GET /api/admin/settings/receipt-preview.pdf`（`require_settings_view`）：Query `template` / `options`，用 `SimpleNamespace` 造一份**脱离数据库的设置副本**渲染样例小票，绝不改动 `AppSettings` 那张 ORM 行；`Content-Disposition: inline`，`Cache-Control: no-store`。
- 接口总数 158 → 159；`docs/API.md` 第 10.1 / 10.2 / 17.3 节补充新字段与新接口，第 17 章计数由 3 改为 4；`public/api-docs.html` 由 `docs/build_api_docs.py` 重新生成（159 个接口）。

### 6. 《1129-2》补充需求逐条落地

- **数字 / 金额输入框默认留空**：新增 `src/components/NumberInput.tsx`——显示值把 `""` 与 `0` 都渲染成空串，`touched` 标志区分「用户自己输入的 0」与「默认值 0」，聚焦即 `select()` 全选；占位的 0 也不写（`placeholder` 不再默认给 "0"）。全站父组件改为受控字符串状态，保存时再 `Number()`。
- **会员档案购卡 / 停卡后刷新**：`MemberProfileDrawer` 在购卡、停卡、转卡、共享、销卡成功后统一触发档案重载，卡区当场更新。
- **请假 / 停卡状态**：`card_state.py` 的 `CARD_DISPLAY_LABELS[FROZEN]` 由「已冻结」改为「请假/停卡中」；新增 `is_frozen_now(card, on_date)` 判断「此刻是否处于停卡区间」（`frozen_until < 今天` 不算、`frozen_from > 今天` 不算），`card_display_status()` 在有效卡判断之前先查停卡区间，因此**停卡中的卡仍算有效卡**（不会从「有效卡」筛选里消失），只是状态标签标成黄色。前端 `src/lib/cardCopy.ts` 的 `CARD_STATUS_COPY` 同步改写，`frozen` 色调保持 `amber`（与「未激活」同色）。
- **年卡剩余次数放大改绿**：`src/styles.css` 新增 `.profile-cards article small.profile-card-benefits { color: var(--pine-700); font-size: 13px; font-weight: 600; }` 与 `.profile-card-freeze { color: #79512d; font-size: 13px; font-weight: 600; }`，把 11 像素的灰字提到 13 像素加粗并改成深绿 / 琥珀。
- **年度身心套餐团课改为不限次**：
  - `backend/app/utils.py::valid_benefits()` 识别 `unlimited` 开关并写入权益条目；
  - `backend/app/card_service.py::_product_benefits()` 对不限次项不再把 `remaining` 递减为 0；
  - `backend/app/booking_service.py` 新增常量 `UNLIMITED_QUANTITY = 10 ** 9`：`_card_quantity_for()` 遇到不限次直接返回占位值让可用性判断通过；`_consume()` 只占位不扣次数；`_restore()` 撤销签到时也不还次数；
  - 新增 `backend/app/data_fixes.py::apply_data_fixes()`：把 `category in ("package", "annual")` 的产品里那条 `quantity == 365` 的团课权益改为 `quantity = 999, unlimited = True`，**产品与已开出的会员卡一起改**；在 `main.py` 的 lifespan 里于 `run_seed()` 之后调用，异常只回滚不阻断启动（改完即幂等，不会重复执行）。
  - `backend/app/seed.py` 的演示产品同步改为不限次。
- **多权益年卡的「手动调整剩余次数」**：`MemberProfileDrawer` 的 `cardAction === "adjust"` 分支在卡含分项权益时**按 `benefit.course_type` 逐项渲染输入框**（不限次项只显示「有效期内不限次，不需要调整」），保存时提交逐项 `remaining`；后端 `PATCH /api/admin/cards/{id}` 按权益类别写回 `benefits_json`。原先只写 `remaining_sessions` 这个「死字段」，而 `product_categories(card.product)` 对 `package` 类目不匹配任何课种，所以改动无效。
- **小票顶部空白与中文字体**：见上文第 3、4 节。
- **会员端「引导者」教练详情**：`src/pages/PublicHome.tsx` 新增 `guideTeacher` 状态，`.teacher-card` 改为 `role="button" tabIndex={0}` 并绑定 `onClick` / `onKeyDown`（Enter、空格），点开渲染 `<Modal>` 展示照片、擅长方向、简介与英文名；卡片内新增「查看教练介绍 →」提示行，**必须排在简介 `<p>` 之前**（移动端 `.teacher-card > p:last-child { display: none; }` 依赖简介是最后一个 `<p>`）。样式见 `.teacher-card` / `.teacher-more` / `.guide-detail` 三组新规则。

### 7. 前端新增页面

- `src/pages/admin/settings/ReceiptSettings.tsx`：三套版式以 `.receipt-template` 卡片单选、自定义抬头与留言、六个显示开关（`TOGGLES` 数组）、「预览当前排版」按钮（`viewFile("/api/admin/settings/receipt-preview.pdf?…")` 新窗口打开）；`useCan("settings.write")` 控制编辑与保存按钮的可用性。
- `src/pages/admin/SettingsPage.tsx`：标签页数组在「场馆与预约」之后插入 `{ key: "receipt", label: "小票模板" }`，渲染链加 `{tab === "receipt" && <ReceiptSettings/>}`。
- `src/styles.css`：新增 `.receipt-templates`（三列网格，窄屏单列）、`.receipt-template`（选中态描边 + 外发光）、`.teacher-*` 与 `.guide-detail` 系列规则。

### 8. 验证

- `npm run build`（`tsc -b` + vite build）通过，无未使用变量。
- 小票：三套模板各自渲染为**单页** PDF（classic 350 pt / modern 302 pt / minimal 282 pt），PDF 内含 `/FontFile2`（中文字体已嵌入）；用 pymupdf 栅格化后逐张目视核对排版。
- 接口：`GET /api/admin/settings/receipt-preview.pdf` 返回 `200` 与 `application/pdf`；`PUT /api/admin/settings` 传非法模板返回 `400`「不支持的小票模板」，传非对象 `receipt_options` 返回 `400`「小票排版选项格式不正确」；保存后 `GET` 回读一致。
- 数据修正：产品 11（年度身心套餐）与 33（音昱听堂年卡会籍套餐）已转换，30 次 / 90 次的限时次卡未受影响。
- 分项调整：`PATCH /api/admin/cards/{id}` 传逐项 `remaining` 后，`benefits_json` 中对应类别的 `remaining` 正确写回。
- 引导者页面：83 个 `.teacher-more` 元素正常渲染，点击卡片成功弹出教练详情弹窗。

## 四十、小票交互与短信重试策略修正批次（2026-11-29）

这一批修正三处实际使用中暴露的问题：小票链接只下载不打开、样张要点按钮才看得到、长文本在小票上压字；以及后台任务对失败短信每 20 秒重发一次。

### 1. 小票改为浏览器内嵌打开（`backend/app/routers/admin_exports.py`）

- `GET /api/admin/transactions/{id}/receipt.pdf` 的响应头由 `Content-Disposition: attachment` 改为 **`inline; filename="wellness-receipt-{id}.pdf"`**，浏览器直接内嵌渲染 PDF，不再落盘。
- 前端 `src/lib/api.ts` 的 `viewFile(path, tokenKind, keepAlive = false)` 新增第三个参数：`keepAlive` 为真时改为在 `pagehide` 事件里 `URL.revokeObjectURL`，让小票页签可以长时间停留、随时打印而不被提前回收；默认行为仍是 60 秒后回收。
- `src/pages/admin/FinancePage.tsx` 的「账单小票」按钮改为 `viewFile(..., "staff", true)`；`src/pages/admin/settings/ReceiptSettings.tsx` 的「预览当前排版」同样走 `keepAlive`。
- 前端拿到的是 `blob:` URL，Chrome 内置 PDF 阅读器直接渲染，实测新标签页标题为「Wellness 账单 #4」且存在 PDF-viewer iframe 目标。

### 2. 小票页高不限并保证单页（`backend/app/pdf_service.py`）

- `receipt_pdf()` 重写：先用 `_measure_height(story, RECEIPT_CONTENT_WIDTH)` 实测内容高度，再 `page_height = max(30mm, content + 上下边距 + 6mm)`，**取消原先的固定页高上限**（卷轴热敏打印机的纸长不设限）。
- 排版后用 `doc.page` 判断是否溢出到第二页；溢出时按 `page_height * 1.3 + 10mm` 重排，最多 4 轮，**保证输出只有一页**，避免内容被挤到第二页造成「重叠」的观感。
- 实测：classic 389 pt、modern 385.8 pt、minimal 320.2 pt、真实流水 #459 359 pt，`pages = 1`。

### 3. 长文本不再压字（`pdf_service.py` 的 `LabeledAmount` 与 `_receipt_kv`）

- 新增 `_fit_text(text, font, size, max_width)`：按可用宽度二分截断并加省略号，长名字不会压到右侧金额上。
- 新增 `_wrap_text(text, font, size, max_width)` 与 `_TOKEN` 正则：中文逐字断行、英文单词尽量不拆开。
- `LabeledAmount` 改为在 `wrap()` 里先做版式决策 `_plan(avail_width)`：标签宽度 + 值宽度 + 6pt 间隙放不下时切到 **stacked 模式**（标签在上、折行后的值在下），放得下才用单行 + 虚线引导 + 右对齐金额；实测高度 `size * 1.5 + 行数 * value_size * 1.35`。
- `_receipt_kv()` 重写：值宽超过 30 mm（8.5 pt）时用 `TableStyle` 的 `SPAN` 让该值**独占一整行**（覆盖第 1–3 列），modern 版式的窄栏长备注不再挤在两列里。

### 4. 样张直接显示在设置页（新增 `src/components/ReceiptTemplatePreview.tsx`）

- 新组件按 75 mm 打印比例渲染 HTML 迷你小票（`class="receipt-paper"`），`template` ∈ `classic` / `modern` / `minimal` 三选一，props 为 `{ template, options, venue }`。
- 样张文案**硬编码中文**（入账明细 / 客户姓名 / 结账方式 / 备注 / 入账人 / 合计（已含税）/ 去税金额 / 增值税（6%）/ 收据 RECEIPT / 账单 BILL / 签字 Signature），与实际打印出来的小票完全一致，英文界面下也对得上。
- `src/pages/admin/settings/ReceiptSettings.tsx` 的三张版式卡片内嵌该组件，改选项即时对照；`Settings` 接口补上 `venue_name` / `venue_name_en` / `address` / `phone` / `logo_url`。
- `src/styles.css` 新增 `.receipt-paper` 系列规则（`width: 75mm`、8pt 字号、纸面阴影）；原 `.receipt-template p` 收窄为 `.receipt-template > p`、`.receipt-template strong` 移到 `.receipt-template-head strong`，避免样张自身的 `<p>` / `<strong>` 被设置页样式覆盖。
- `src/lib/adminTranslations.ts` 补齐 7 条后台文案翻译。

### 5. 短信失败重试策略（`backend/app/sms_service.py` + `backend/app/notice_service.py`）

- `sms_service.py` 新增 `REMINDER_RETRY_REASONS = {"exception"}`、`REMINDER_RETRY_DELAY = timedelta(minutes=10)`、`REMINDER_MAX_ATTEMPTS = 2`。
- `send_due_reminders()` 改为取该预约**全部** `class_reminder` 日志按 id 倒序：最新一条 `sent` / `blocked` 直接跳过；`failed` 时若 `reason` 不在可重试集合内、或日志条数已达上限、或距上次失败不足 10 分钟，一律跳过。
- 效果：内容命中网关黑词（`failed_data`）这类确定性失败**不再每 20 秒重发**；只有网络异常才补一次。
- `notice_service.py` 的 `send_due_notices()` 增加前置判断：通道未启用或未配置账号时直接返回 0，不去打扰网关也不写发送日志。

### 6. 文档

- `docs/API.md` 第 17.3 节改写（inline 响应头、页高不限、单页保证、换行规则）、第 17.4 节补充页内样张说明、第 11.6 节补充提醒重试策略与群发通知行为。
- `public/changelog-details.html` 追加 BATCH 28（图 124–126）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts`（新增 BATCH 28、`APP_RELEASE_DATE = 2026-11-29`）同步。
- `public/help.html` 更新「系统设置 → 小票模板」与财务小票说明。

### 7. 签字栏加宽（`pdf_service.py` + `ReceiptTemplatePreview.tsx`）

- 新增 `SignatureLine(Flowable)`：左侧画「签字 Signature：」，标签右侧起一条实线**一直画到版心右边缘**，线上方留 5 mm 手写空白（原来是 `Spacer(1, 2.5mm)` 加一串固定长度的下划线，线只有一小截）。
- `_receipt_signature()` 改为返回 `[SignatureLine()]`，三套版式共用。
- 前端 `src/components/ReceiptTemplatePreview.tsx` 的 `Signature` 改为 `display:flex` 的标签 + `flex:1` 的下边框，`src/styles.css` 的 `.receipt-signature` 上边距由 2.5mm 改为 5mm 并拆出 `.receipt-signature-label` / `.receipt-signature-line`，样张与 PDF 保持一致。

### 8. 摘要（备注）可选项

- `backend/app/receipt_service.py` 的 `DEFAULT_OPTIONS` 增加 `show_note`（默认 `True`）；`BOOL_OPTIONS` 由 `DEFAULT_OPTIONS` 派生，`normalize_options()` 自动把它纳入白名单，`PUT /api/admin/settings` 无需额外改动即可保存。
- `backend/app/pdf_service.py` 的 `_receipt_context()` 改为 `"note": (row.note or "") if options.get("show_note", True) else ""`——三套版式本来就都判断 `if context["note"]`，一处收口即可全部生效。
- `src/components/ReceiptTemplatePreview.tsx` 的 `ReceiptPreviewOptions` 增加 `show_note: boolean`，三套样张的「备注」行分别用 `options.show_note` 收口。
- `src/pages/admin/settings/ReceiptSettings.tsx` 的 `TOGGLES` 增加 `{ key: "show_note", zh: "显示摘要（备注）", en: "Show the note" }`；顺带把开关文案的取词从 `local()` 换成 `admin()`（与全站后台文案口径一致）。
- `src/lib/adminTranslations.ts` 补 `"显示摘要（备注）": "Show the note"`。

### 9. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 小票：三套模板与真实流水均为单页 PDF；长备注场景目视核对无压字（`.shot/receipt-long-classic.png`、`.shot/receipt-long2-modern.png`）。
- 浏览器行为：CDP 实测点「账单小票」后出现新标签页（`blob:` URL + PDF-viewer iframe），确认是内嵌打开而非下载。
- 样张：CDP 实测 `/admin/settings` 的小票模板页直接渲染出三张样张。
- 短信：手动插入一条 `failed` / `failed_data` 的提醒日志后轮询，`sent: 0` 且日志条数不变，确认不再重发（测试数据已删除）。
- 签字栏：三套版式与真实流水 #459 的签字线均延伸到版心右边缘（标签块 x 11.3–74.4 pt，版心右边缘 201.3 pt），单页输出。
- 摘要开关：把 `show_note` 存为 `false` 后，有备注的真实流水 #4 的小票不再含「备注」二字，恢复为 `True` 后重新出现；三套样张预览同步变化，均为单页。

## 四十一、Outlook 日历按教室导入（2026-11-30）

### 1. 后端：指定教室时全部日程归入该教室

- `backend/app/routers/admin_schedule.py` 的 `import_room_reservations_ics()`：新增 `room_id` 存在性校验，传入不存在的教室编号时返回 400「所选教室不存在，请重新选择」——此前会静默退回按 `LOCATION` 自动匹配，日程被导进别的教室。
- 指定 `room_id` 时，文件内全部日程无条件归入该教室，不再受日程 `LOCATION` 影响（一个教室一个 Outlook 日历的典型用法）；不指定时维持原有的地点匹配逻辑。
- `docs/API.md` 第 8.32 节同步 `room_id` 语义与 400 提示。

### 2. 前端：导入窗口改为「一行 = 一间教室 + 一个 .ics」

- `src/pages/admin/RoomsPage.tsx`：状态由 `importRoomId` / `importFile` 改为 `importRows: ImportRow[]`（`{ key, roomId, file }`），`importKey` 计数器保证行 key 稳定；新增 `openImport(roomId?)` 负责打开窗口并预填教室。
- 教室下拉的数据源由「当前日期 + 楼层筛选后的 `rooms`」改为 `meta.rooms`（全部教室，按楼层与排序编号排列），不再受筛选影响。
- 提交时逐行调用同一个 `POST /api/admin/room-reservations/import-ics`，把 `created` / `total` / `skipped` 汇总成一条提示；未选文件的行直接跳过。
- 教室标题栏（桌面端列头与手机端卡片）新增导入按钮，点击即 `openImport(room.id)`。
- 弹窗文案补充「一个教室一个 Outlook 日历」的用法说明。

### 3. 样式

- `src/styles.css` 新增 `.import-ics-list` / `.import-ics-row` / `.import-ics-file`；窄屏（≤700px）下 `.import-ics-row` 改为单列堆叠。

### 4. 文档

- `public/help.html` 第 8 步「导入 Outlook 会议室日历」改写，说明一行一教室的批量导入与教室标题栏的单独导入入口。
- `public/changelog-details.html` 追加 BATCH 29（图 130–132）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts`（新增 BATCH 29、`APP_RELEASE_DATE = 2026-11-30`）同步。

### 5. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 接口实测：指定 `room_id` 导入且日程 `LOCATION` 写的是另一间教室 → 日程仍落在指定教室；重复导入同一 `UID` → 跳过「已经导入过」；`room_id=9999` → 400「所选教室不存在，请重新选择」；不指定教室且地点无法匹配 → 跳过并提示「未指定教室」。
- 界面实测：教室标题栏第三个按钮打开的窗口已预选该教室；批量窗口可加行、逐行选教室与文件（`.shots/rooms-import-ics-batch.png`、`.shots/rooms-import-ics-room.png`）。
- 测试产生的两条占用已从开发库删除。

## 四十二、Outlook 日历大文件分段导入与导入提速（2026-11-30）

### 1. 后端：查重与冲突检测改为整批完成

- `backend/app/routers/admin_schedule.py` 的 `import_room_reservations_ics()`：查重由「每条日程各查一次 `external_uid`」改为按批 `external_uid IN (...)`（每批 400 个）；冲突检测由「每条日程各查一次课程与占用」改为按本段涉及的日期批量取回后在内存里判重叠。
- 重叠判断的时间值提前换算成分钟（新增模块级 `_clock()`），整段导入不再反复拆 "HH:MM" 字符串。
- 本次导入内部的重叠检查由扁平列表 `pending` 改为按 `(教室, 日期)` 分桶的字典，只跟同一天同教室的日程比较——原实现是全量两两比较，属 O(n²)，条数一多就成倍变慢（3000 条 6.7 秒 → 1.15 秒）。
- 查询条件刻意不带 `deleted_at IS NULL` / `status`：带上之后 SQLite 会改用 `deleted_at` 索引全表扫描，去掉则走 `external_uid` / `reservation_date` 索引精确命中，过滤改在内存里做。
- 冲突取数改为只查本段涉及的日期（每 500 天一批 `IN`），不再按整个日期区间拉全量行。
- 响应新增 `skipped_count`（跳过总数）；`skipped` 仍只回前 `ICS_MAX_SKIPPED_REASONS`（500）条，避免几万条原因撑爆响应。
- 单次请求上限 `ICS_MAX_EVENTS_PER_REQUEST = 4000` 条日程，超过返回 400「单次提交的日程有 N 条，超过 4000 条，请分段导入」。

### 2. 前端：按 VEVENT 边界切段，逐段提交

- 新增 `src/lib/ics.ts`：`chunkRanges()` 只算切段下标不复制文本，`countChunks()` 提前给出段数，`iterIcsChunks()` 以生成器逐段产出（一次只持有一段）。
- `src/pages/admin/RoomsPage.tsx` 的 `importIcs()`：改为逐文件读取、逐段提交，每段一次请求并累加 `created` / `total` / `skipped_count`；进度状态改为 `{ name, done, total }`，显示文件名与「第几段 / 共几段」。
- 弹窗补充大文件说明文案。

### 3. 文档

- `docs/API.md` 第 8.32 节补充分段导入约定、4000 条上限与 `skipped_count`；`public/api-docs.html` 已重新生成。
- `public/help.html` 第 8 步新增「大文件不用裁剪」一条。
- `public/changelog-details.html` 追加 BATCH 30（图 133）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 4. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 基准（同一台开发机、同一份文件）：3000 条日程 19.73 秒 → 1.15 秒；30000 条日程（16.8MB）一次性提交 419.28 秒 → 分段提交 21.6 秒；42.6MB / 30000 条分段提交约 24 秒。
- 界面实测（CDP 走真实文件上传）：5000 条日程切成 4 段，进度提示按段刷新，落库 4986 条（其余与既有排课冲突被跳过）；再次导入同一文件 created=0，UID 去重生效。
- 基准与测试产生的占用已从开发库删除（`room_reservations` 表清空）。

## 四十三、教室总览单教室模式（2026-11-30）

### 1. 后端：教室总览支持区间与单教室（`backend/app/routers/admin_schedule.py`）

- `GET /api/admin/rooms/overview` 新增查询参数 `date_from` / `date_to` / `room_id`；只传 `date` 时的行为与此前完全一致（多教室 × 单日），既有调用方不受影响。
- 查询范围上限 62 天：超出返回 400「查询范围不合法，单次最多 62 天」；结束日期早于开始日期返回 400「结束日期不能早于开始日期」。
- 响应新增 `days` 数组，按日期分组给出 `sessions` 与 `reservations`，周视图与月视图不必在前端自己拆日期；原有 `rooms[].sessions` / `rooms[].reservations` 保持不变。
- 该路由的查询参数 `date` 与 `datetime.date` 同名，模块导入改为 `from datetime import date as dt_date`，避免遮蔽导致 `fromisoformat` 报错。

### 2. 前端：单教室模式（`src/pages/admin/RoomsPage.tsx`）

- 顶部新增「单教室模式」按钮；打开后筛选区里原来选日期的位置换成教室下拉框，右边是「日 / 周 / 月」切换与左右箭头。
- 取数区间随视图变化：日视图 = 当天；周视图 = 本周一至周日；月视图 = 当月所在周起 42 天（补齐首尾）。
- 取数函数的依赖里不放 `local`（`useLanguage()` 每次渲染都会重建该函数，放进 `useCallback` 依赖会导致反复取数）。
- 周视图每列抬头带日期、星期与安排条数，点空档预约时把该列日期传下去（`openForm(..., dayOverride)`），预约日期由 `formDate` 决定。
- 月视图为七列 42 格日历，当天高亮，每格最多列 3 条、超出显示「+N」；「查看当天」跳回该日的日视图。
- 窄屏（≤700px）下改用按天列表 `.room-single-list`。

### 3. 样式（`src/styles.css`）

- 新增 `.room-single-toggle`、`.room-view-switch`、`.room-range-label`、`.room-month*`、`.room-single-list` 等规则，追加在文件末尾以覆盖既有规则。

### 4. 日期工具（`src/lib/date.ts`）

- 新增 `monthStart()` / `addMonths()`：按月翻页时落到目标月的同一天，月末不足时取该月最后一天。

### 5. 文档

- `docs/API.md` 第 8.10 节改写为「教室总览（单日 / 区间 / 单教室）」；`public/api-docs.html` 已重新生成。
- `public/help.html` 第 6 节补一段单教室模式说明。
- `public/changelog-details.html` 追加 BATCH 31（图 134–137）；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 6. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 接口实测：`date_from` / `date_to` / `room_id` 组合返回按天分组的 `days`；结束日期早于开始日期与超过 62 天分别返回两条中文提示。
- 界面实测（CDP）：日 / 周 / 月三种视图与左右箭头翻页正常；周视图点周三 10:00 空档，提交的 `reservation_date` 与该列标题日期一致；普通多教室视图回归无变化（仍为 18 列并排）。

## 四十四、教室总览筛选条压成一行（2026-11-30）

### 1. 前端：筛选区改为单行布局（`src/pages/admin/RoomsPage.tsx`）

- 筛选区的 `<section>` 增加 `rooms-filter` 类，作为本页面专属的紧凑样式挂载点；普通多教室视图与单教室模式共用。
- 图例四项一个不少（课程占用 / 内部使用 / 企业活动 / Outlook 会议），只跟着筛选条并到同一行；Outlook 日程的渲染（`usage_type === "outlook"`）未改动，仍出现在日历格与占用条上。

### 2. 样式（`src/styles.css`）

- `.rooms-filter`：`align-items: center`、内边距收为 `9px 14px`，标签与控件同一行。
- `.rooms-filter .field` 由 grid 改为 flex 行排（`display: flex; align-items: center`），标题 `span` 不换行。
- `.rooms-filter .field select, .rooms-filter .field input`：`min-height: 38px`、`padding: 6px 10px`；按钮同为 38 像素；日历切换按钮与左右箭头 32 像素。
- `.rooms-filter .room-legend`：`margin: 0 0 0 auto`，靠右贴齐且不再占用下方间距。
- 窄屏（≤700px）下每个 `.field` 独占一行，标签仍与控件同行。

### 3. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 界面实测（CDP）：筛选区高度由改动前约 96 像素降到 **58 像素**；单教室模式下五个控件的纵坐标一致（同一行），图例 4 项齐全。

## 四十五、会员端微信小程序（2026-11-30）

### 1. 新增 `miniprogram/`：原生小程序，无构建步骤、无 npm 依赖

- 直接用微信开发者工具打开 `miniprogram/` 目录即可运行，不需要打包器与 `node_modules`。
- `config.js` 是唯一的环境开关：`API_BASE` 指向后端；开发期用 `http://127.0.0.1:38734`，正式发布改成 https 域名且不带端口。
- `project.config.json` 预置 `setting.urlCheck = false`，导入后开发者工具默认不校验合法域名，调试期可直接连本机后端。
- 页面结构：
  - `pages/home` 场馆信息、今日团课、我的预约；
  - `pages/schedule` 日 / 周 / 月三视图 + 左右箭头 + 扫码签到；
  - `pages/me` 个人信息、我的预约、我的卡、购卡申请四个分页，含改姓名生日、上传照片、两步换手机号、取消预约与取消购卡申请；
  - `pages/login` 手机号 + 验证码登录（开发模式下验证码直接显示在页面上）；
  - `pages/code` 会员动态签到二维码（60 秒过期，页面 30 秒自动换码）；
  - `pages/cards` 选购会员卡，线上提交申请；
  - `pages/guides` 引导者与课程介绍。
- `utils/api.js` 统一封装 `wx.request` / `wx.uploadFile` / 二进制下载（`arraybuffer` 落到 `wx.env.USER_DATA_PATH` 再用 `<image>` 显示），令牌存 `wellness_member_token`，后端的中文 `detail` 原样抛出。

### 2. 后端：新增签到码 PNG 接口

- `backend/app/checkin_service.py`：
  - 新增 `read_member_code(token, member_id)`：校验签到码签名、有效期，并确认是这位会员本人的码，不是本人返回空字典；
  - 新增 `qr_png(text, color)`：用 reportlab 自带的 `qrencoder` 编码、Pillow 画图，返回 PNG 字节。两个库都已在依赖里，不引入新包。
- `backend/app/routers/checkin.py`：新增 `GET /api/public/me/check-in-code.png`。
  - 带 `X-Check-In-Token` 请求头时，把这枚 token 原样画成图，与 `GET /api/public/me/check-in-code` 返回的 token 完全一致；
  - 不带请求头时服务端另发一枚新码并画它；
  - token 不是本人的、签名不合法或已过期返回 `400`；响应 `Cache-Control: no-store`。
- 小程序端因此不必引入二维码库。

### 3. 文档

- `docs/API.md`：新增 4.20 节「会员动态签到码 PNG 图片」，会员端接口计数 19 → 20；4.10 补一句指向 4.20；14.2 签到流程补上 PNG 接口。重新生成 `public/api-docs.html`（18 章、160 个接口）。
- `public/help.html`：会员端章节补「微信小程序」入口说明与小程序签到步骤。
- `miniprogram/README.md`：本地起后端、导入开发者工具、关闭域名校验、发布前要改的两处（`config.js` 与服务器域名白名单）以及功能与接口对照表。

### 4. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 小程序 JS 全部通过 `node --check`；7 个 WXML 用 XML 解析器校验标签闭合（把 `{{}}` 表达式与布尔属性预处理掉）。
- 接口实测：PNG 接口带合法 token 返回 `200 image/png`（424×424）；不带请求头也返回 200；伪造 token 返回 `400`；拿另一位会员的合法 token 访问返回 `400`。
- 二维码内容校验：用 reportlab 重新编码同一 token 后逐模块比对 PNG 像素，2025 个模块 **0 处不一致**，确认图里就是接口返回的那枚 token。
- 小程序端到端流程验证：在 Node 里桩掉 `wx.*` 与 `Page()`，把 `miniprogram/pages` 下各页面的**真实 js** 跑起来，连本机后端逐页走一遍，30 项检查全部通过——登录取码、首页、课表三视图、我的页四个分页、签到码下载落盘（校验 PNG magic byte）、选卡、引导者，以及写操作：预约（选开课前 120 分钟截止线之外的团课、用持有有效团课卡的会员）→ 出现在我的预约 → 取消 → 状态变 `cancelled`，购卡申请 → 生成待核销订单与电子码 → 取消 → 状态变 `cancelled`。


## 四十六、后台短信登录按钮加倒计时（2026-11-30）

### 1. 前端

- `src/pages/LoginPage.tsx`：新增 `cooldown` 状态与每秒递减的 `useEffect`；`sendCode()` 成功后 `setCooldown(60)`。
- 短信验证模式的「获取验证码」按钮改为 `disabled={busy || cooldown > 0}`，文案在倒计时期间显示 `${cooldown}s`，归零后恢复「获取验证码」。
- 倒计时长度与后端 `sms_service.send_otp` 的 60 秒重发限制一致；会员端 `PublicHome.tsx` 与 `MemberProfilePanel.tsx` 本来就是这个写法，本次把后台补齐。

### 2. 文档

- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 34 章节与修复条目）、`src/lib/changelog.ts` 同步本次改动。
- 未涉及接口变更，`docs/API.md` 与 `public/api-docs.html` 无需改动。

### 3. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- Chrome DevTools Protocol 实测后台 `/login` 短信验证模式：点「获取验证码」后按钮文案变为 `59s` 且 `disabled=true`，3 秒后变为 `56s`，提示行显示本地演示验证码 `246810`。

## 四十七、后台页头统一压成一行（2026-11-30）

### 1. 前端

- `src/components/AdminUI.tsx`：`PageHeader` 去掉 `eyebrow` 与 `description` 两个属性，只保留 `title` 与 `actions`；结构简化为 `<header className="page-header"><div><h1>{title}</h1></div>…</header>`。
- `src/styles.css`：`.page-header` 由 `align-items: end` 改为 `align-items: center`、`margin-bottom` 由 27px 收到 14px、`.page-header h1` 由 31px 收到 26px 且 `margin-bottom: 0`；`.page-actions` 增加 `align-items: center`。960px 断点里的 `.page-header { align-items: flex-start; }` 同步改为 `center`。
- 12 个后台页面的 `<PageHeader>` 调用全部去掉 `eyebrow` / `description` 属性：`BookingsPage` / `CoursesPage` / `DashboardPage` / `FinancePage` / `MembersPage` / `NoticesPage` / `ProductsPage` / `ReportsPage` / `ResourceManagementPage` / `RoomsPage` / `SchedulePage` / `SettingsPage`。
- 页头区高度由约 100px 收到约 40px，每页多出约 60px 正文空间；手机窄屏仍为标题一行 + 按钮换行。

### 2. 文档

- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 35 章节与修复条目「后台页头占地方」）、`src/lib/changelog.ts` 同步本次改动。
- 未涉及接口变更，`docs/API.md` 与 `public/api-docs.html` 无需改动。

### 3. 验证

- `npm run build`（`tsc -b` + vite build）通过；`noUnusedLocals` 下无残留未使用变量。
- Chrome DevTools Protocol 实测 8 个页面（教室总览、会员管理、今天的安排、预约与签到、排课、报表中心、系统设置、教室总览手机窄屏），页头均呈现为「标题在左、按钮在右」的单行，无溢出、无换行错位。

## 四十八、单教室模式默认打开月视图（2026-11-30）

### 1. 前端

- `src/pages/admin/RoomsPage.tsx`：`toggleSingleMode()` 进入单教室模式时调用 `setViewMode("month")`，把视图从默认的「日」切到「月」。
- 影响：进入单教室模式后 `range` 由 `monthStart(date)` / `monthEnd(date)` 计算（`src/lib/date.ts`），接口按整月拉取该教室的排课与占用；月视图 42 格，每格列出当天课程与占用，「查看当天」仍可跳回日视图。
- 日 / 周视图与左右箭头翻页逻辑不变（`shiftView` 按当前视图的单位走）。

### 2. 文档

- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 36 章节）、`src/lib/changelog.ts` 同步本次改动。
- 未涉及接口变更，`docs/API.md` 与 `public/api-docs.html` 无需改动。

### 3. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- Chrome DevTools Protocol 实测：进入教室总览 → 点「单教室模式」，`.room-view-switch` 中激活项为「月」，`.room-month-cell` 渲染 42 格，范围标签显示「2026 年 11 月」，默认选中下拉框第一间教室。

## 四十九、全屏大屏固定只看当天（2026-11-30）

### 1. 前端

- `src/pages/admin/RoomsPage.tsx`：大屏的数据与页面数据解耦，新增 `boardRooms` / `boardDate` 两个状态与 `loadBoard(day)` 回调。
  - `loadBoard` 只按 `date`（可带 `floor`）请求 `/api/admin/rooms/overview`，**不带 `room_id` / `date_from` / `date_to`**，因此返回的永远是**所选日期当天的全部教室**占用。
  - `openBoard()` 改为 `setBoardDate(date)` + `setBoardOpen(true)` + `void loadBoard(date)` + `requestBoardFullscreen()`；大屏渲染改用 `rooms={boardRooms} date={boardDate}`。
  - 大屏的 ← → 由 `shiftBoard(delta)` 处理，只翻大屏自己的日期并重新取数，**不再联动页面的 `date`**。
- 问题根因：此前大屏直接复用页面的 `rooms`；单教室模式下该状态是「一间教室 + 一整段区间（周 7 天 / 月 42 天）」的合并结果，31 天以上的占用被压进同一条日时间轴，且只有一列时列宽铺满全屏，`.room-board-block > strong` 的 `20cqw` 字号被撑到数百像素。
- `src/styles.css`：`.room-board-block > span` 字号由 `max(10px, min(30cqh, 12cqw))` 改为 `max(10px, min(30cqh, 12cqw, 15px))`，`.room-board-block > strong` 由 `max(12px, min(42cqh, 20cqw))` 改为 `max(12px, min(42cqh, 20cqw, 24px))`，为色块文字加封顶，多列窄列时的观感不变，单列时不再爆字。

### 2. 文档

- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 37 章节与修复条目「大屏被单教室搅乱」）、`src/lib/changelog.ts` 同步本次改动。
- `public/help.html` 的「教室总览与内部占用」补充说明：全屏排课表固定显示当天全部教室，与单教室的周 / 月视图互不影响。
- 未涉及接口变更，`docs/API.md` 与 `public/api-docs.html` 无需改动。

### 3. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- Chrome DevTools Protocol 实测：教室总览 → 单教室模式 → 切到周视图 → 点「全屏排课表」：`.room-board-column` 渲染 18 列（当天全部教室）、色块 6 个、日期 `2026-11-30`，色块标题最大字号 13px，文字溢出色块的块数 0；按 → 后大屏日期变为 `2026-12-01`、仍为 18 列。

## 五十、小程序首页四个入口改成图标（2026-11-30）

### 1. 小程序前端

- `miniprogram/pages/home/home.wxml`：场馆卡片下的 `.btn-row.venue-actions` 按钮组换成 `.quick-grid` 图标网格，四个入口依次为 到店签到 / 购卡 / 引导者 / 登录（已登录时标签为「我的」），绑定的事件仍是 `openCode` / `openCards` / `openGuides` / `openMe`，逻辑未变。
- `miniprogram/pages/home/home.wxss`：新增 `.quick-grid`（一行四等分）、`.quick-item`、`.quick-icon`（80rpx 半透明白底圆角方块）、`.quick-label`，以及四组图标样式：
  - `.qi-qr` 扫码框（`.qi-qr-frame` 外框 + `.qi-qr-dot` 三个定位点）——到店签到；
  - `.qi-card` 会员卡（圆角矩形 + `linear-gradient` 画出的磁条）——购卡；
  - `.qi-compass` 指南针（圆环 + 菱形指针）——引导者；
  - `.qi-avatar` 人像（圆头 + 肩部弧线）——登录 / 我的。
  - 四个图标全部用纯 CSS 画，不引入任何图片资源；删除已无引用的 `.venue-actions` 三条规则。
- 小程序未参与 `npm run build` 的 `tsc -b` 检查，本次改动只涉及 WXML / WXSS。

### 2. 文档

- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 38 章节）、`src/lib/changelog.ts` 同步本次改动。
- `public/help.html` 未改动：入口仍是「首页 → 到店签到」等，操作步骤不变，只是外观由按钮变成图标。

### 3. 验证

- 本机没有微信开发者工具，改用 Chromium 按 375px 视口（`rpx → px` 按 ÷2 等比换算）渲染同一份 WXML 结构与 WXSS 做近似校验：四个入口同处一行，标签 x 区间为 45–91 / 136–159 / 210–245 / 296–319（内容宽 351px 内），四个图标几何正常、无溢出。
- `.shot/mp_harness.cjs` 的逻辑级校验不依赖标记结构，改动前后均通过。

## 五十一、小程序首页瘦身与后台预约页面提速（2026-11-30）

### 1. 后端：响应压缩与接口瘦身

- `backend/app/main.py`：新增 `starlette.middleware.gzip.GZipMiddleware`（`minimum_size=1024`、`compresslevel=6`）。
  - `exclude_content_types` 显式写全默认集合（图片、音视频、字体、zip / xlsx、gzip、grpc、text/event-stream）：Starlette 1.10 的该参数是**替换**默认集合而非合并，漏列会让图片与字体被白压一遍。
  - 中间件注册顺序：CORS 之后、api_key_usage 之前，最终 user_middleware 为 `[api_key_usage, GZip, CORS]`。
- `backend/app/routers/public.py`：新增 `GET /api/public/branding`，只返回 `venue.name / name_en / logo_url / favicon_url`。此前后台每个页面为了两个地址要拉整包 `/api/public/bootstrap`（含课程、教练、产品，约 290 KB）。
- `backend/app/routers/admin_core.py`：
  - `GET /api/admin/members/options` 新增 `ids` 参数：按编号精确取人（一次最多 200 个），此时忽略 `q` 与 `active_only`；编号非法返回 400「会员编号格式不正确」。原先前端只能 `limit=20000` 整包拉名单（452 KB）。
  - `GET /api/admin/no-shows` 新增 `brief` 参数：`brief=1` 走 `selectinload(Booking.member)` 与 `selectinload(Booking.session).selectinload(ClassSession.course)` 并只返回表格用得到的字段；不带 `brief` 的完整分支补齐了 `selectinload`（顾问、会员卡产品、课程、教练、教室），原先逐条懒加载导致 N+1。
- `backend/app/serializers.py`：新增 `no_show_dict(row)`，输出精简爽约结构（会员摘要 + 课程摘要）。

### 2. 前端：会员检索服务端化、预约页首屏解耦

- `src/lib/memberOptions.ts`（新增）：`memberLabel()` / `fetchMemberOptions()` / `useMemberOptions()`，统一会员检索的取数、250 ms 防抖与「姓名 + 英文名 · 手机号」标签格式。
- `src/components/MemberPicker.tsx`：改为自检索。移除 `members` 属性（原先依赖整包名单），新增 `activeOnly`；内部用 `known` Map 缓存见过的会员，外部改值时先查缓存、查不到再按 `ids` 反查一次；保留 `emitted` ref 防止外部值回写覆盖用户正在输入的文本。
- `src/components/MemberProfileDrawer.tsx`：移除 `members` 属性，侧边「切换会员」清单改为 `useMemberOptions({ q, limit: 40 })` 服务端检索。
- `src/pages/admin/BookingsPage.tsx`：`load()` 只等课程表返回就出表格；爽约记录改为独立的 `loadNoShows()`（`/api/admin/no-shows?brief=1`），不再卡首屏；`action()` 在 `no_show` 动作后补刷爽约列表；两处 `MemberPicker` 改用 `activeOnly`。
- `src/pages/admin/FinancePage.tsx`、`src/pages/admin/MembersPage.tsx`：去掉 `limit=20000` 的整包会员名单请求与相关 state。
- `src/context/BrandingContext.tsx`：改调 `/api/public/branding`（不再拉整包 bootstrap）。
- `src/types.ts`：新增 `NoShowRow`。

### 3. 前端：修复教室预约保存失败

- `src/pages/admin/RoomsPage.tsx`：多教室视图点时间格子后保存预约报「预约日期格式应为 YYYY-MM-DD」。
  - 根因：`openForm` 里 `dayOverride` 缺省值是**空字符串**，`??` 不会兜底，空串被当成日期发给后端；单教室模式显式传了 `day.date` 所以不受影响。
  - 修复：`setFormDate(reservation?.reservation_date || dayOverride || date)`，提交时统一用 `formDate`（原编辑态用 `editingReservation.reservation_date`，改后以表单为准）。
  - 同时「预约教室」弹窗补上「预约日期」输入框，多教室与单教室行为一致。

### 4. 小程序：首页瘦身、隐私授权与上线指南

- `miniprogram/pages/home/home.wxml` / `home.js`：删除顶部场馆卡片（场馆名 / Logo / 标语 / 地址 / 电话）与 `callVenue()`，首页不再请求 `/api/public/bootstrap`。
- `miniprogram/pages/me/me.js` / `me.wxml` / `me.wxss`：新增「场馆信息」卡片（场馆、地址、电话，点击即拨打），登录与否都能看到；`loadVenue()` 单独取 `/api/public/bootstrap`。
- `miniprogram/pages/me/me.js`：`choosePhoto()` 改为先 `wx.requirePrivacyAuthorize` 再调起相册，失败提示「请先同意隐私保护指引，再上传照片」；基础库 < 2.32.3 无该接口时直接选照片。
- `miniprogram/app.json`：加 `"__usePrivacyCheck__": true`；`miniprogram/app.js`：`globalData.venue` 移除。
- `miniprogram/README.md`：第四章由「发布前必须改的两处」扩写为「第 0 步 – 第 6 步」完整上线流程：后端环境变量表（`JWT_SECRET` / `SMS_DEV_MODE=false` / `SEED_DEMO_DATA=false` / `DATABASE_URL`）、公众平台备案与主体认证、隐私保护指引声明手机号与照片、服务器域名白名单（`request` 与 `uploadFile` 都要加）、改 `miniprogram/config.js` 的 `API_BASE`、开发者工具上传、提审与发布、发布后自检清单。

### 5. 文档

- `docs/API.md`：新增 `GET /api/public/branding`（§4，会员端接口计数 20 → 21）；`GET /api/admin/members/options` 补 `ids` 参数说明；`GET /api/admin/no-shows` 补 `brief` 参数与精简结构说明。
- `public/api-docs.html` 重新生成（18 章 161 个接口）。
- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 39 章节与两条修复条目）、`src/lib/changelog.ts` 同步本次改动。
- `public/help.html`：§6「教室总览与内部占用」补充说明——「预约教室」窗口里有「预约日期」字段，点哪个时间格子就默认是哪一天，也可以自己改。

### 6. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 响应体积：四个预约页面接口数据从 1.43–1.72 MB 降到约 100 KB；FCP 分别为 132 / 140 / 128 / 116 ms；JS + CSS 由约 1.2 MB（未压缩）降到 520.7 KB（gzip）。
- SQL 计数（爽约 250 条记录）：完整结构 562 次 → 8 次，精简结构 4 次。
- Chrome DevTools Protocol 功能校验：会员选择器检索「贾」返回 4 条候选，选中后输入框回填、提交按钮可用、`form.checkValidity()` 为 true；爽约角标 250、表格数据正确；会员档案侧边清单 40 人；财务页「编辑手工入账」按流水带出会员编号可反查回「Cici … 15010032299」；会员端页面标题正常、无报错。

## 五十二、入账类别词典与按类别计税（2026-11-30）

### 1. 背景与设计

业务反馈「不同产品可能有不同税率」。原先的「入账类别」是两份写死的常量：前端 `src/lib/financeCopy.ts` 的 `financeCategories`（7 项）与后端 `backend/app/routers/admin_finance.py` 的 `TRANSACTION_CATEGORIES`（9 项），两边本来就不一致；税率则写死在 `backend/app/pdf_service.py` 的 `amount / 1.06` 与三处字面量「增值税（6%）」。

本次把「入账类别」升级为**后台可维护的词典**，并让税率按类别维护、按类别计税。三个决定：词典**同时接管卡课产品类别**（否则「不同产品不同税率」不成立）；词典放在**系统设置**里、**仅管理员**（`settings.write`）可增删改；税率**入账时快照**进流水，改词典不影响历史小票。

### 2. 后端：数据层

- `backend/app/models.py`：新增 `TransactionCategory`（`code` 唯一索引、`name`、`name_en`、`tax_rate` Float 默认 6.0、`description`、`sort_order`、`active`，含 `TimestampMixin` 与 `SoftDeleteMixin`）；`Transaction` 新增 `tax_rate: Mapped[float]`。
- `backend/app/database.py`：`ensure_schema()` 的 `transactions` additions 增加 `"tax_rate": "REAL DEFAULT -1"`（`-1` 作哨兵，使回填幂等且真正的 0% 不会被重写）；`soft_delete_tables` 增加 `transaction_categories`。新表由 `Base.metadata.create_all` 自动创建。
- `backend/app/category_service.py`（新增）：仿 `permissions.py` 的进程内缓存模式。`ensure_seed()` 播种 7 条种子（税率均 6%），`load_cache()` / `refresh_cache()` 维护 `_entries`；`canonical()` 复用 `finance_service.normalized_category` 处理 `assessment` → `private`、`package` → `annual` 两个历史别名；`label()` / `name_en()` / `tax_rate()` / `sort_order()` 带静态兜底；`tax_split(amount, rate)` 按**价内税率**返回 `(net, tax)`；`tax_label(rate)` 返回「增值税（X%）」。缓存**包含软删除行**，历史产品与流水仍能显示原名。
- `backend/app/main.py`：lifespan 里依次 `load_category_cache(db)` → `backfill_tax_rates(db)`，把 `tax_rate < 0` 的历史流水按类别补上当时的税率（种子都是 6，等于保持现状）。
- `backend/app/serializers.py`：`transaction_dict` 增加 `category_name` / `category_name_en` / `tax_rate`（`tax_rate < 0` 时回退查词典）；`product_dict` 增加 `category_name` / `category_name_en`；新增 `transaction_category_dict`。

### 3. 后端：接口、权限与回收站

- `backend/app/deps.py`：新增 `require_capability_any(*caps)`（任一能力即可，并沿用 API Key 的 scope 校验）；`require_categories_view = require_capability_any("finance.view", "products.view", "settings.view", "members.view")`；`required_api_key_scope` 增加 `/api/admin/transaction-categories` → `settings:write`（否则 API Key 会被判为「不支持此接口」）。
- `backend/app/routers/admin_settings.py`：新增 4 个接口——`GET/POST /api/admin/transaction-categories`、`PATCH/DELETE /api/admin/transaction-categories/{category_id}`。请求体沿用仓库惯例 `payload: dict = Body(...)` + 白名单；`code` 校验 `^[a-z][a-z0-9_]{0,23}$` 且拒绝保留字 `assessment` / `package` / `all`；税率范围 0–100；每次写入后 `refresh_cache(db)`。
- `backend/app/recycle_service.py`：`RESOURCE_MODELS` / `RESOURCE_LABELS` / `_title` / `_subtitle` 四处登记 `transaction-categories`；`_validate_delete` 增加「已被产品或流水引用则不可删」的校验，提示「该类别已被 N 个产品 / M 条流水使用，无法删除；可以改为停用」。
- `backend/app/permissions.py` 与 `src/lib/permissions.ts`：`RESOURCE_CAPABILITIES` 增加 `"transaction-categories": "settings.write"`。
- `backend/app/routers/admin_finance.py`：`TRANSACTION_CATEGORIES` 换成 `LEGACY_CATEGORY_CODES` + `resolve_category(db, value, field)`（词典里没有但属于历史内置类别时仍然放行）；手工入账支持 `tax_rate` 覆盖，编辑时改类别会重置税率，退款复制原单税率；产品创建/修改校验类别。

### 4. 后端：税率快照写入点

`backend/app/card_service.py`（购卡）、`backend/app/routers/admin_membership.py`（升卡）、`backend/app/routers/public.py`（线上购卡）、`backend/app/routers/admin_finance.py`（手工入账、退款）、`backend/app/finance_service.py`（消课营收与冲销）、`backend/app/legacy_import.py`（历史流水导入）——每处写入时按类别取税率并存进 `transactions.tax_rate`。

`backend/app/pdf_service.py`：`_receipt_context` 改为 `rate = row.tax_rate if row.tax_rate >= 0 else category_tax_rate(row.category)`，税额按 `tax_split` 计算并输出 `tax_label`，三套版式里写死的「增值税（6%）」换成 `context["tax_label"]`。

### 5. 后端：类别标签统一走词典

`report_service.py`、`pdf_service.py`、`export_service.py`、`member_export_service.py`、`finance_service.py`（`CATEGORY_ORDER` → `category_sort_order`）里写死的类别标签映射全部改为「先查词典缓存、查不到回退静态表」，管理员改名后报表、导出、小票与报错提示一起变。

### 6. 前端

- `src/lib/financeCopy.ts`：新增 `CategoryEntry` 类型与模块级词典缓存 `setCategoryDictionary()` / `getCategoryDictionary()` / `activeCategories()` / `categoryTaxRate()`；`categoryLabel()` 优先用词典里的名字，静态表退化为兜底。
- `src/lib/categoryDictionary.ts`（新增）：`loadCategoryDictionary()` 拉取词典并写入缓存，失败时静默回退到静态列表（页面不会白屏）。
- `src/pages/admin/settings/CategoryDictionarySettings.tsx`（新增）：表格（入账类别 / 英文 / 税率 / 说明 / 排序 / 状态 / 操作）+ `<Modal>` 表单（code 创建后可改、`NumberInput` 税率与排序、启用开关）；写操作由 `useCan("settings.write")` 控制；删除走 `RecycleDeleteButton resource="transaction-categories"`。
- `src/pages/admin/SettingsPage.tsx`：新增「类别词典」页签。
- `src/pages/admin/FinancePage.tsx`：类别筛选与手动入账下拉改用词典；手动入账弹窗新增「税率 %」字段（`changeEntryCategory` 按类别自动带出）；流水列表类别格补「· 税率 X%」。
- `src/pages/admin/ProductsPage.tsx`：产品筛选与表单的类别下拉改用词典（产品类别从此也能选「企业课」「杂项」）。
- `src/components/ReceiptTemplatePreview.tsx`：样张的税额与税率标签由 `SAMPLE_TAX_RATE` 常量推导，不再写死 6%。
- `src/types.ts`：新增 `TransactionCategory`；`Transaction` 补 `category_name` / `category_name_en` / `tax_rate`；`Product` 补 `category_name` / `category_name_en`。
- `src/pages/admin/settings/RecycleBinSettings.tsx`：`resources` 与 `resourceNames` 增加「入账类别」。

### 7. 文档

- `docs/API.md`：新增第 19 节「入账类别词典与税率（4）」；§1.4 补「词典读取接口按任一能力开放」的说明；§1.5 的 `settings:write` scope 说明补「入账类别词典写入」；§2.4 `CardProduct` 与 §2.6 `Transaction` 补 `category_name` / `tax_rate` 字段；手工入账补 `tax_rate` 说明；接口总数 151 → 165。
- `public/api-docs.html` 重新生成（19 章 165 个接口）。
- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 40 章节与一条修复条目）、`src/lib/changelog.ts`（`API_ENDPOINT_COUNT` 161 → 165）同步。
- `public/help.html`：§6 补「类别词典」的用法与价内税率口径。

### 8. 验证

- `npm run build`（`tsc -b` + vite build）通过。
- 接口级（独立测试库）：4 个接口的 CRUD；保留字、重复代码、非法格式、税率越界均返回中文提示；被引用的类别删除返回「该类别已被 6 个产品 / 3 条流水使用，无法删除；可以改为停用」；回收站可见并可恢复；API Key 作用域映射 GET → `read`、写 → `settings:write`。
- 浏览器（Chrome DevTools Protocol）：系统设置出现「类别词典」页签，7 条种子正常显示；新建「体能训练 / strength / 3%」成功并出现在财务与产品的下拉里；手动入账选中它时**税率自动带出 3**，提交后流水 `tax_rate=3.0`、界面显示「手动 · 税率 3%」。
- 税率快照：把类别税率改成 6% 后，**旧流水仍是 3.0**；改回 3% 后新购卡流水为 3.0。
- 小票：`_receipt_context` 输出「增值税（3%）」、净额 ¥970.87、税额 ¥29.13，与 1000 ÷ 1.03 手算一致。

---

## 五十三、预约教室起止时间合并与结束时间校验（2026-12-01）

### 1. 背景

「预约教室」弹窗的表单是 `form-grid two-columns` 的两列栅格，开始时间与结束时间原先各占一个格子，一个格子放一件事，填的时候要上下对着看两个框。同时后端 `backend/app/routers/admin_schedule.py` 早已校验「结束时间必须晚于开始时间」，但前端没有对应校验，用户只能提交一次、收到 400 才发现自己填反了；且后台弹窗的报错提示渲染在页面级（遮罩后面），必须关掉弹窗才看得到。

### 2. 前端改动

- `src/components/AdminUI.tsx`：`Field` 增加 `multi` 属性。`multi` 为真时用 `<div>` 而不是 `<label>` 包裹——一个 `<label>` 只能关联一个控件，单元格里放两个输入框时用 `<label>` 属于非法嵌套。
- `src/pages/admin/RoomsPage.tsx`：把「开始时间」「结束时间」两个 `Field` 换成一个 `Field label="起止时间" multi`，内部用 `<div className="field-pair">` 并排放两个 `type="time"` 输入框，各自带 `aria-label`；`reserve()` 提交前用文件内既有的 `toMinutes()` 比较，`end <= start` 时设置 `formError` 为「结束时间必须晚于开始时间」并中止提交；新增 `formError` 状态，错误提示渲染在弹窗表单内部（`span-two` 的 `Notice`）；`openForm()` 打开弹窗时清空 `formError`。
- `src/styles.css`：新增 `.field-pair { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; min-width: 0; }`，两个输入框各占一半宽度。移动端断点只把 `.form-grid.two-columns` 收成单列，`.field-pair` 内部仍保持左右两半。
- `src/lib/adminTranslations.ts`：补「起止时间」「结束时间必须晚于开始时间」的英文。

### 3. 文档

- `public/help.html`：「预约教室」提示补「起止时间」合并与结束时间必须晚于开始时间的说明；检索关键词补「起止时间 / 开始时间 / 结束时间」。
- `public/changelog-details.html`：新增 BATCH 41 章节、概览块、目录条目、hero 段落与一条修复条目，批次计数 39 → 40、修复数 39 → 40。
- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts`（`APP_RELEASE_DATE` 改为 2026-12-01）同步。

### 4. 验证

- `npm run build`（`tsc -b`）通过。
- 浏览器（Chrome DevTools Protocol）：弹窗字段标题为「教室 / 用途名称 / 预约日期 / 起止时间 / 使用类别 / 每周重复 / 备注」；两个时间输入框宽度各占所在格子的 48%（即各一半）；把结束时间改成早于开始时间后提交，弹窗内出现中文提示「结束时间必须晚于开始时间」，弹窗不关闭、不发出请求；填回合法时间可正常保存。

---

## 五十四、小程序「我的」页横排图标入口与新增「设置」页（2026-12-01）

### 1. 背景

小程序「我的」页把「上传照片 / 更换手机号 / 到店签到」做成竖排按钮，底部另有一个「退出登录」按钮，入口不成排；场馆信息也塞在同一页下半截。底部导航只有三个 Tab，没有承载场馆信息与版本信息的地方。微信的 `wx.openLocation` 必须有经纬度，而后台原来没有存放场馆坐标的字段。

### 2. 后端改动

- `backend/app/models.py`：`AppSettings` 新增 `venue_latitude` / `venue_longitude`（Float，默认 0）。
- `backend/app/database.py`：`ensure_schema()` 的 `app_settings` additions 同步补 `venue_latitude REAL DEFAULT 0` / `venue_longitude REAL DEFAULT 0`（新增列必须模型与 `additions` 同时改）。
- `backend/app/routers/admin_settings.py`：`_settings_dict` 输出两个坐标；`put_app_settings` 的白名单加入这两项，落库前用 `as_float` 归一，纬度不在 -90–90 或经度不在 -180–180 时抛 `HTTPException(400, "场馆坐标超出允许范围")`。
- `backend/app/routers/public.py`：`/api/public/bootstrap` 的 venue 增加两个坐标；`/api/public/branding` 扩展为返回 `name`、`name_en`、`address`、`address_en`、`phone`、`venue_latitude`、`venue_longitude`、`logo_url`、`favicon_url`——小程序「设置」页用这个轻量接口取场馆资料，不必拉整包 bootstrap。

### 3. 前端（后台）改动

- `src/pages/admin/settings/GeneralSettings.tsx`：`Settings` 接口补 `venue_latitude` / `venue_longitude`，「场馆资料」栅格新增两栏 `NumberInput`（`step=0.000001`），附「小程序「设置」里点地址可跳转导航」与「与纬度成对填写」两条提示。
- `src/lib/adminTranslations.ts`：补「场馆纬度」「场馆经度」及两条提示的英文。

### 4. 小程序改动

- `miniprogram/pages/me/me.wxml`：个人信息卡改为「头像 + 昵称/手机号/提示」三段式，头像外包 `.avatar-wrap` 并挂 `bindtap="choosePhoto"`，右下角 `.avatar-badge` 画小相机角标；新增 `.me-actions` 横排入口（更换手机号 / 到店签到 / 退出登录），删除底部「退出登录」按钮与整块 `venue-card`。
- `miniprogram/pages/me/me.js`：移除 `venue` 状态、`loadVenue()` 与 `callVenue()`，`onShow` 只判断登录态并加载会员资料。
- `miniprogram/pages/me/me.wxss`：新增 `.avatar-wrap` / `.avatar-badge` / `.mi-camera` / `.avatar-tip` / `.me-actions` / `.me-action` / `.me-action-icon`（78rpx，sage-100 底，22rpx 圆角）/ `.me-action-label` 与三组图标（`.mi-mobile` 手机、`.mi-scan` 扫码框、`.mi-exit` 箭头出门）；图标全部用 CSS 现画，不引入图片资源。
- `miniprogram/pages/settings/settings.{js,wxml,wxss,json}`：新增「设置」页。`openMap()` 在有坐标时调 `wx.openLocation`，无坐标时用 `wx.setClipboardData` 复制地址并提示；`callVenue()` 调 `wx.makePhoneCall`；`loadVersion()` 用 `wx.getAccountInfoSync()` 取版本号与 `envVersion`；底部是退出登录按钮（`clearToken` + 提示）。
- `miniprogram/app.json`：`pages` 增加 `pages/settings/settings`，`tabBar` 由三个增加到四个（首页 / 课表 / 我的 / 设置）。

### 5. 文档

- `docs/API.md`：`/api/public/bootstrap`、`/api/public/branding`、`GET /api/admin/settings`、`PUT /api/admin/settings` 补场馆坐标字段与范围说明；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`。
- `public/help.html`：场馆资料补「场馆纬度 / 场馆经度」说明与检索关键词，手机端底部导航补小程序「设置」页说明。
- `miniprogram/README.md`：底栏四个 Tab、目录结构补 `pages/settings/`、功能对照补 `GET /api/public/branding`、发布后自检补导航与拨号验证。
- `public/changelog-details.html`：新增 BATCH 42 章节、概览块、目录条目、hero 段落与一条修复条目，批次计数 40 → 41、修复数 40 → 41；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 6. 验证

- `npm run build`（`tsc -b`）通过。
- 后端重启后 `app_settings` 表自动补齐两列；`GET /api/public/branding` 返回 `venue_latitude` / `venue_longitude`。
- `PUT /api/admin/settings` 传 `{"venue_latitude": 31.2105, "venue_longitude": 121.4523}` 后原样回读；传 `{"venue_latitude": 99}` 返回 `{"detail": "场馆坐标超出允许范围"}`。
- 本机没有微信开发者工具，改用 CDP 把 `me.wxml` / `settings.wxml` 的真实标记与 `app.wxss`、`me.wxss`、`settings.wxss` 按 1rpx = 0.5px 渲染成 375px 宽预览截图，确认三组图标形状与排版正确；`node --check` 通过、`app.json` 可解析、WXML 标签配对检查通过。

---

## 五十五、教室总览表头去掉重复的 Outlook 导入图标并收紧行距（2026-12-01）

### 1. 背景

教室总览每一列的表头高度固定（78px），内容是「教室中文名 + 英文名 + 楼层容量」三行字加一排图标按钮。原来排了三个按钮（排课 / 预约教室 / 导入 Outlook 日历），文字块合计约 98px，超出表头高度约 20px；因为 `justify-content: center`，超出部分从上下两端对称溢出，**中文名的上半截被裁在表头上边缘之外**，看上去像少了一笔。第三个按钮（导入 Outlook 日历）与页面右上角的「导入 Outlook 日历」按钮功能完全重复。

### 2. 前端改动

- `src/pages/admin/RoomsPage.tsx`：
  - 多教室视图 `.room-header-actions` 里的第三个 `icon-button`（导入 Outlook 日历）删除，只留「排课」「预约教室」两个。
  - 教室卡片列表（compact 单教室模式）表头里同一枚导入按钮一并删除。
  - `openImport()` 去掉 `roomId` 形参（不再需要按教室预填），预填行固定为「归入教室」留空。
  - 导入弹窗的说明文字改写：删去「也可以只点教室标题栏里的导入按钮」的说法，改为说明每行左侧「归入教室」下拉的用法。
- `src/styles.css`：
  - `.room-column > header strong` 加 `line-height: 1.2`，`span` 加 `line-height: 1.25`，`.room-name-en` 加 `line-height: 1.35` 且 `margin-top` 由 2px 改为 0，`span` 的 `margin-top` 由 4px 改为 1px。
  - `.room-column > header`（列布局）`gap` 由 4px 改为 2px、`padding` 由 `5px 3px` 改为 `2px 3px`。
  - `.room-header-actions .icon-button` 由 28×28 改为 26×26，为文字让出空间。
  - 表头高度仍为 78px（与 `.time-axis` 保持一致），纵向占用不变。

### 3. 验证

- CDP 实测（1600px 视口）：表头 `scrollHeight` 77px ≤ `clientHeight` 78px，`strong` 元素顶边 211.83px 落在表头顶边 209.80px 之内，**不再溢出、不再裁切**；放大截图确认「修售室 1 / 练功房 / 静修斋 / 创艺轩 / 私教室 / 晒台 / 快活坊」等中文名与英文名（含带下伸部的 “Inspiration Room”）均完整可见。
- `npm run build`（`tsc -b`）通过。

---

## 五十六、小程序「课表」页去掉月视图与扫码签到，支持滑动翻页（2026-12-01）

### 1. 背景

小程序「课表」页在手机上不好用：整月日历挤在一屏里要一天一天点；工具条右侧的「扫码签到」与首页、「我的」页重复；日期左右的箭头太小难点；已经上过的课点了预约才弹「课程已开始，无法预约」。

### 2. 小程序改动

- `miniprogram/pages/schedule/schedule.js`：
  - 移除月视图相关分支：`range()` / `label()` / `shift()` 里的 month 处理、`buildMonth()`、`openDay()`、`monthCells` 与 `weekdayHeads` 数据字段一并删除。
  - 移除 `scanCheckIn()`（扫前台大屏课程码自助签到）与 `data.view` 的第三个取值。
  - 新增 `shiftBy(step)`：日视图翻一天、周视图翻一周，供按钮与滑动共用。
  - 新增 `onTouchStart` / `onTouchEnd`：横向位移 ≥ 60px 且明显大于纵向位移（比值 ≥ 1.4）时翻页，竖滑不触发；阈值常量 `SWIPE_DISTANCE` / `SWIPE_RATIO`。
  - `load()` 拉到的课程统一打上 `past` 标记（复用 `utils/format.js` 的 `isPast`，与网页端 `PublicHome.isPast` 同一判据：开始时间已过即不可预约）。
- `miniprogram/pages/schedule/schedule.wxml`：
  - 「日 / 周」切换去掉「月」；工具条去掉「扫码签到」。
  - 左右箭头由 `<text>` 改为可点区域更大的 `<view class="range-arrow">`。
  - 根节点 `<view class="wrap">` 挂 `bindtouchstart` / `bindtouchend`；工具条下方加一行提示「左右滑动可切换上一天 / 下一天」。
  - 预约按钮状态改为四态：过时的课 `past` → 「已结束」且 `disabled`；`booked` → 「已预约」；`available <= 0` → 「已满员」；其余「预约」。日视图与周视图同步。
- `miniprogram/pages/schedule/schedule.wxss`：
  - `.range-arrow` 由文字箭头改为 72rpx × 72rpx 的圆形按钮（浅绿底、描边、42rpx 箭头字）。
  - `.toolbar` 去掉 `flex-wrap`，`.view-option` 字号与内边距略调，`.toolbar-side` 去掉扫码按钮占位；新增 `.swipe-tip` 提示样式。
  - 删除已无用的 `.month-*` 样式。
- `miniprogram/README.md`：目录结构里 `schedule/` 的说明由「日 / 周 / 月视图，扫码签到」改为「日 / 周视图，左右滑动翻页」。

### 3. 文档

- `public/help.html`：「小程序端签到」一条删去「也可以在课表页点扫码签到」的说明；新增小程序「课表」页一条（日 / 周视图、滑动翻页、过时课程显示「已结束」）；「教室总览与内部占用」补表头说明；「在教室总览导入」删去教室标题栏导入按钮的说法。
- `public/changelog-details.html`：新增 BATCH 44 章节与概览块、hero 段落、修复条目，批次计数 42 → 43、修复数 42 → 43；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 4. 验证

- `node --check miniprogram/pages/schedule/schedule.js` 通过；WXML 标签配对检查通过。
- 本机没有微信开发者工具，用 CDP 把改后的 WXML / WXSS 按 1rpx = 0.5px 渲染成 375px 宽预览截图，确认日视图与周视图的圆形箭头按钮、「已结束 / 已满员 / 已预约」置灰按钮与工具条排版正常。

---

## 五十七、教室总览去掉顶部色块条，纵向空间让给日程表（2026-12-01）

### 1. 背景

多教室视图里筛选条下面还有一排：左边的 ← → 方向键、中间一串按当天安排着色的教室色块、右边一句「色块：绿=有排课 橙=仅占用 灰=空闲」。这一排占了约 42 像素高度（32px 按钮 + 10px 间距），能做的事却不多——颜色说明在筛选条右侧的正式图例里已有一份。

### 2. 前端改动

- `src/pages/admin/RoomsPage.tsx`：
  - 删除 `{!singleMode && !loading && rooms.length > 0 && <div className="room-scroll-strip">…</div>}` 整块（含 ← / → 按钮、教室色块 track 与色块说明）。
  - 随之删除不再使用的支撑代码：`scrollRef` / `stripRef` 两个 ref、`scroll` 状态与监听滚动的 `useEffect`、`columnWidth`、`firstVisible` / `lastVisible`、`canScrollLeft` / `canScrollRight`、`leftHasCourse` / `rightHasCourse`、`scrollRooms()` 与 `jumpToRoom()`，以及 `.room-timeline-scroll` 上的 `ref={scrollRef}`。
  - `visibleRooms`（分页切片）与 `roomSwipe`（左右滑动翻页）保留不动。
- `src/styles.css`：
  - 删除 `.room-scroll-strip` / `.room-scroll-arrow`（含 `:hover` / `:disabled` / `.has-course`）/ `.room-scroll-track` / `.room-chip`（含 `.course` / `.reserved` / `.free` / `.active`）/ `.room-scroll-hint` 规则，以及 `@media (max-width: 700px)` 块里对应的三行。
  - 表头高度（78px）与 `.time-axis` 高度（978px）维持不变，时间轴与列头仍然对齐。

### 3. 验证

- CDP 实测：`document.querySelector('.room-scroll-strip')` 返回 `null`，时间轴框顶边由原先的 208px 上移到 166px。
- `npm run build`（`tsc -b`）通过。

---

## 五十八、小程序按钮统一收窄，课表与首页信息不再被挤断（2026-12-01）

### 1. 背景

小程序里几乎所有按钮都撑得过宽：微信 `button` 是块级元素，宽度默认填满父容器，于是课表页与首页里每节课右侧那颗「预约 / 已预约 / 已满员 / 已结束」按钮把左边的课程名、时间、讲师、教室与余位挤成两三行；引导者的「详情」、购卡的「申请购买」、「我的」页的「复制 / 取消」同样如此。

### 2. 小程序改动

- `miniprogram/app.wxss`：
  - `.btn` 由 `display: flex` 改为 `display: inline-flex` 并补 `vertical-align: middle`——行内级弹性盒按内容宽度收缩，不再撑满父容器。
  - `.btn-block` 改为 `display: flex; width: 100%`——需要撑满整行的主操作按钮（登录 / 退出登录 / 保存资料 / 查看完整课表）行为不变。
- `miniprogram/pages/schedule/schedule.wxss`、`miniprogram/pages/home/home.wxss`：
  - `.list-item-side` 改为 `display: flex; flex-direction: column; align-items: stretch; flex: 0 0 124rpx`，`.list-item-side .btn` 改为 `display: flex; width: 100%; padding: 0`——右侧按钮列固定为「三个字」左右的宽度，各行对齐。
  - `.list-item-title` / `.list-item-meta` 补 `display: block`——课程名与时间、讲师、教室、余位各占一行，不再黏在一起。
- `miniprogram/pages/me/me.wxss`：
  - `.side-btn` 改为 `display: flex; flex-direction: column; align-items: flex-start`，`.side-btn .btn` 去掉 `margin-left`、相邻按钮改 `margin-top: 10rpx`——「复制 / 取消」保持上下排列且按文字宽度收缩。

### 3. 文档

- `public/help.html`：「教室总览」段落删去色块条与左右按键的说法，改为「筛选条之下直接是排课时间轴」；手机端说明删去「顶部是全部教室的色块条」；小程序签到一条的内文同步删去「也可以在课表页点扫码签到」。
- `public/changelog-details.html`：新增 BATCH 45 / 46 章节与概览块、hero 段落、修复条目，批次计数 43 → 45、修复数 43 → 45；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 4. 验证

- 本机没有微信开发者工具，用 CDP 把改后的 WXML / WXSS 按 1rpx = 0.5px 渲染成 375px 宽预览截图：课表页与首页的按钮均为「三个字」左右宽度，左侧课程信息各占一行；`.btn-block` 的「查看完整课表」仍满行。

---

## 五十九、全屏排课表只显示当天有排课的教室，列宽平均占满全宽（2026-12-01）

### 1. 背景

`RoomScheduleBoard`（投到公共区域的全屏排课表）把当天所有教室都渲染成一列，空教室就是一条空柱子：有课的教室被挤窄，课程块里的文字相应变小；而教室数量不足以铺满屏幕时，右侧又会空出一大片。

### 2. 前端改动

- `src/components/RoomScheduleBoard.tsx`：
  - 新增 `visibleRooms`：`rooms.filter((room) => room.sessions.length > 0 || room.reservations.length > 0)`——只保留当天有团课排期或内部占用的教室。
  - 布局计算（`roomWidth`）、移动端画布宽度（`AXIS_WIDTH + visibleRooms.length * roomWidth`）、网格渲染与 `--board-room-count` 全部改用 `visibleRooms`。
  - 桌面端的网格改为内联 `gridAutoColumns: "minmax(0, 1fr)"`：几间教室把整屏宽度平均分掉，正好占满（原先是 `grid-auto-columns: var(--board-room-width)` 的固定宽度 + `Math.floor` 取整，宽度会有零头剩余）。移动端保持固定列宽 + 缩放拖动，不受影响。
  - `visibleRooms` 为空时渲染 `.room-board-empty`「当天没有排课」，替代空网格。
- `src/styles.css`：新增 `.room-board-empty` 样式（居中、muted 色、18px）。

### 3. 文档

- `public/help.html`：「全屏排课表」说明改为「只显示当天有排课（课程或内部占用）的教室，列宽按这几间教室平均分配、占满整屏」，英文同步。
- `public/changelog-details.html`：新增 BATCH 47 章节与概览块、hero 段落、修复条目，批次计数 45 → 46、修复数 45 → 46；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 4. 验证

- CDP 实测（1600×900，2026-12-01）：大屏只渲染 **4 间**当天有安排的教室（修售室 1 / 练功房 / 静修斋 / 私教室），每列宽度均为 **383.3px**，四列合计 1533.2px = 网格宽度 1533px，正好占满全宽。
- `npm run build`（`tsc -b`）通过。

---

## 六十、全屏排课表字号全面放大，排课块文字自动换行（2026-12-01）

### 1. 背景

全屏排课表投在公共区域大屏上，字号却按后台页面的尺度来做：标题 15px、时间刻度 11px、教室名 12px，块内课程名还固定 `white-space: nowrap` + `text-overflow: ellipsis`——长名字被一行文字截断。而一天 16 个整点摊在屏幕上，每个格子只有 40 多像素高，单纯调大 CSS 字号会让文字撑出格子。

### 2. 前端改动

- `src/components/RoomScheduleBoard.tsx`：
  - `AXIS_WIDTH` 52 → 76，`COLUMN_HEADER` 30 → 46 → 52（与 CSS 里的时间轴宽度、标题栏高度保持一致，桌面端 `hourHeight` 由 `body.clientHeight - COLUMN_HEADER` 推算）。
  - 新增 `fitBlockTexts()`：用 canvas `measureText` 量出课程名的自然宽度，按块的实际宽高**二分查找一个尽量大的字号**（11–26px），并同步决定时间那一行放不放得下；结果写进内联 `font-size` 与 `-webkit-line-clamp`。
  - 字号按块的高度分档：块高 ≥96px 允许 3 行，矮块 2 行，最矮的块先隐藏时间行、课程名单行显示。
  - `useLayoutEffect` 在 `layout / visibleRooms / date / compact` 变化后重新计算（切换日期、窗口缩放都会重算）。
- `src/styles.css`：
  - 标题 15 → 26px、日期 22 → 30px、时钟 32 → 40px、时间刻度 11 → 18px、教室名 12 → 22px（`display:-webkit-box` + `line-clamp: 2`，长名字折两行）、楼层 11 → 16px；标题栏高度 30 → 52px。
  - 块内文字：`.room-board-block > strong` 由 `nowrap` 改为 `display:-webkit-box` + `overflow-wrap: anywhere` + `-webkit-line-clamp`，**自动换行**；`> span`（时间）保持单行并缩为次要层级。
  - 移动端（≤700px）单独收窄字号：教室名 17px、时间刻度 14px。

### 3. 文档

- `public/help.html`：「全屏排课表」说明补上「字号放大、块内文字自动换行」，英文同步。
- `public/changelog-details.html`：新增 BATCH 48 章节、概览块、hero 段落与修复条目，批次计数 46 → 47、修复数 46 → 47；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 4. 验证

- CDP 实测（1600×900）：标题 26px、教室名 22px、时间刻度 18px、时钟 40px；块内短课程名 20px、时间行 13px，文字全部落在格子内。
- 长文本注入测试：24 字课程名自动折行、14px 完整显示；30 字日程标题折成两行、11px 完整显示，均无溢出、无截断。
- 移动端（390×844）：教室名 17px、块内 20px，文字不出格。
- `npm run build`（`tsc -b`）通过。

---

## 六十一、会员名单导出真正内嵌照片，会员端登录提示精简（2026-12-01）

### 1. 背景

`GET /api/admin/export/members.xlsx` 的菜单名一直叫「导出会员名单（Excel，含照片）」，但导出的「照片」列始终是空的。原因是 `export_service.build_member_workbook` 用 `upload_path()` 取图，而该函数只认 `/uploads/members/xxx` 这种本地上传地址；历史数据里 5234 名会员的照片是外链 URL（仅 23 个不同地址），因此没有任何一张能被读进工作簿。同时会员端手机号登录弹窗里挂着「演示会员可使用 13900001001」，属于内部演示信息。

### 2. 后端改动

- `backend/app/upload_service.py`：
  - 新增 `photo_file(url, folder, max_side)`：本地上传直接读文件；外链地址用 `urllib.request` 下载（10 秒超时、8 MiB 上限），再统一转成 JPEG 缩略图。
  - 缩略图按 `sha1(url|size)` 缓存到 `backend/data/photo-cache/<key>.jpg`，**命中缓存直接返回**（5234 个会员共用 23 个地址，只下载 23 次）；下载或解码失败的地址写 `<key>.bad` 标记，后续导出不再重试。
  - 统一转 JPEG 的原因：openpyxl 只接受 PNG / JPEG，WebP 会写出打不开的图片；带 alpha 的图先铺白底再存 JPEG。
- `backend/app/export_service.py`：`build_member_workbook()` 增加 `with_photos=True` 开关，逐个会员把 96 像素缩略图以 `openpyxl.drawing.image.Image` 锚定在「照片」列（`B{row}`），并统计嵌入数与缺图数，在「卡种统计」页写出「照片：已嵌入 N 张，M 张未能取得」。
- `backend/app/member_export_service.py`：客户档案导出改用 `photo_file(..., 240)`，在「基本信息」页右上角嵌入 240 像素照片。
- `backend/app/routers/admin_exports.py`：`export_members_xlsx` 增加 `with_photos: bool = Query(True)` 查询参数。
- `backend/app/member_guide_service.py`：《会员手机端操作指南》第二步的示意图由「手机号 13900001001」改为「手机号 / 首次登录自动注册」。

### 3. 前端改动

- `src/pages/admin/MembersPage.tsx`：导出弹窗新增 `exportPhotos` 状态与「附带会员照片」勾选项（默认勾上），请求带上 `with_photos=1/0`，成功提示语按是否带照片追加「，与照片」。
- `src/pages/PublicHome.tsx`：会员端登录弹窗提示改为「首次登录会自动建立会员档案，验证码已自动发送。」，删除演示会员号码（中英文同步）。

### 4. 文档

- `docs/API.md`：13.11 补 `with_photos` 参数、外链照片下载与缓存说明；13.12 档案页照片说明改为「外链照片同样会自动下载并缓存」；重新生成 `public/api-docs.html`。
- `public/help.html`：「7. 导出会员名单」补照片内嵌与「附带会员照片」勾选项说明。
- `public/changelog-details.html`：新增 BATCH 49 章节、概览块、hero 段落与两条修复条目，批次计数 47 → 48、修复数 47 → 48；`docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`src/lib/changelog.ts` 同步。

### 5. 验证

- 真实数据导出：5241 名会员 → 9.28 MB 工作簿，内嵌 5234 张 JPEG，5234 个 `oneCellAnchor` 落在 B 列 5234 个不同行，「卡种统计」页显示「照片：已嵌入 5234 张」，全程 11.6 秒（缓存预热后重复导出同样 11 秒左右）。
- 客户档案导出：`xl/media/image1.jpeg` 存在，照片正常嵌入。
- CDP 实测：导出弹窗显示两个勾选项（仅导出已购卡客户 / 附带会员照片）；会员端登录弹窗文案为「首次登录会自动建立会员档案，验证码已自动发送。」。
- `npm run build`（`tsc -b`）通过。



## 六十二、小程序中英双语与设置页语言切换（2026-12-01）



### 1. 背景



会员端微信小程序从上线起，所有界面文案都写死成中文：首页四个入口、课表的「日 / 周」切换、「我的」页的四个标签、签到说明、购卡说明、登录页与设置页，一个字都没法改。后台的数据本身是双语的（课程 / 教练 / 教室 / 场馆都维护了 `_en` 字段），但客户端没有一处用到，界面层完全没做国际化。



### 2. 新增 `miniprogram/utils/i18n.js`



- 统一的词条表：`ZH` 与 `EN` **各 218 条**，键名一致。

- `LANG_KEY = "wellness_lang"`：`wx.setStorageSync` 持久化用户选择。

- `getLang()`：优先读本地存储；没有则 `detectLang()` —— `wx.getSystemInfoSync().language` 以 `en` 开头判为英文，否则中文，并把判断结果写回存储。

- `t(key, lang)`：按当前语言查表，缺词回退中文表，再缺返回键名本身。

- `dict(lang)`：返回 `Object.assign({}, ZH, DICT[lang])` 的扁平字典，页面通过 `this.setData({ t: i18n.dict() })` 绑定到 WXML。

- `pick(zh, en, lang)`：取后台双字段名，英文缺失时回退中文。

- `applyChrome(navKey)`：运行期改写**底部四个标签栏**（`wx.setTabBarItem`）与**顶部导航标题**（`wx.setNavigationBarTitle`）；标签栏改写只在 tabBar 页面上执行，避免在非 tabBar 页报错。

- `TAB_BAR` 常量把 index / 文案键 / pagePath 绑在一起，保证标签栏改写顺序稳定。



### 3. 各页改动



- `miniprogram/app.js`：`onLaunch` 读一次当前语言写进 `globalData.lang`。

- `miniprogram/utils/format.js`：整体重写为双语 —— 星期与月份表按语言取；`dateLabel()` 中文「11月30日 周一」/ 英文「Nov 30 Mon」；`money()` 按 `en-US` / `zh-CN` 格式化；新增 `sessionStatus()` / `bookingStatusLabel()` / `orderStatusLabel()` / `cardStatusLabel()` / `courseTypeLabel()`，把后端返回的**原始状态键**映射为双语文案。

- `miniprogram/utils/api.js`：本地兜底提示（请先登录 / 请求失败 / 网络异常 / 上传失败 / 二维码获取失败等）改用 `i18n.t()`。

- 八个页面（home / schedule / me / cards / code / guides / login / settings）的 `.js` 与 `.wxml`：所有写死的中文改为 `{{t.xxx}}`；`onShow` 里刷新 `t` 并调用 `applyChrome()`，因此切换语言后任何页面再次显示都会跟着变。

- 课程 / 教练 / 教室 / 场馆 / 地址在英文语言下取 `name_en` / `teacher_name_en` / `room_name_en` / `venue.name_en` / `venue.address_en`，缺失回退中文。

- `miniprogram/pages/settings/settings.js` + `settings.wxml`：新增「语言」一栏与 `changeLang()` —— 切换即刷新本页字典、改写标签栏与导航标题、弹出「中文」/「English」提示；`settings.wxss` 增加 `.lang-row` / `.lang-option` / `.lang-option.active` 样式，并给 `.setting-text` 加 `word-break: break-word`（英文地址较长时不撑破卡片）。



### 4. 顺带修掉的缺陷



- 「我的」页的会员卡状态以前直接渲染后端的 `display_status` **原始键**（`active` / `expired` / `frozen`），现在按语言显示「正常」「已过期」「请假停卡中」或 Active / Expired / On hold。后端 `card_state.card_display_status()` 返回的是键，翻译责任在客户端，与 Web 端 `src/lib/cardCopy.ts` 的做法一致。

- 登录页的演示验证码提示改为拼接 `t.loginDevCode` + 验证码 + `t.loginDevCodeEnd`，不再写死中文括号。



### 5. 文档



- `public/changelog-details.html`：新增 BATCH 50 章节、概览块、hero 段落与一条修复条目，批次计数 48 → 49、修复数 48 → 49。

- `docs/CHANGELOG_CLIENT.md`：新增置顶条目「小程序中英双语，设置页可切换语言」，界面截图张数 156 → 159。

- `public/help.html`：《会员手机端操作指南》补「设置 → 语言」的切换说明。



### 6. 验证



- 词条覆盖脚本：ZH 218 条 / EN 218 条，WXML 与 JS 引用的词条全部存在，两张表键名完全一致。

- Node 冒烟测试（桩 `wx`）：首次启动按系统语言判定、切换后持久化、缺词回退、`pick()` 英文优先、双语日期 / 状态 / 金额格式，全部符合预期。

- 全部小程序 JS 文件 `node --check` 通过。

- 本机无微信开发者工具，界面以 CDP 渲染真实 WXSS 的 HTML 预览截图核对（中英文设置页、英文首页）。



## 六十三、大屏默认深色、打印当前画面与后台主题色（2026-12-02）



### 1. 背景



三条并行的诉求：



1. 公共区域大屏的右上角那行操作提示只有 12 像素，坐在三米外看不清；而且大屏默认是浅色，夜里亮着刺眼。

2. 在全屏排课表里按 Ctrl+P，打印出来的是**普通的教室总览页面**而不是大屏。

3. 后台侧边栏底部的三个图标都带方框，占地方；语言切换用地球图标也不直观；整套后台配色写死为松墨绿，不能换。



### 2. 大屏：默认深色 + 提示放大



- `src/components/RoomScheduleBoard.tsx` 的 `useBoardTheme()`：存储键由 `wellness_board_theme` 改为 `wellness_board_mode`（换键是为了让此前被默认写入的 `light` 值失效），默认值由 `light` 改为 `dark`；显式选过浅色的仍然保留浅色。

- `src/styles.css` 的 `.room-board-hint` 字号由 12px 改为 24px。



### 3. 打印：只打当前这一屏



**根因**：Chrome 的打印预览是**另一个 WebContents**，它会重新加载当前 URL，React 里的 `boardOpen` 状态随之丢失，于是打印预览渲染出来的是普通的教室总览页面。此前的 `@media print` 规则只对「同进程渲染」（CDP `Page.printToPDF`）有效，真实 Ctrl+P 根本不生效。



**做法**：



- 在大屏里拦截 Ctrl/Cmd+P（`document` 的 keydown 监听，`event.ctrlKey || event.metaKey` 且 `event.key.toLowerCase() === "p"`），`event.preventDefault()` 掉浏览器自带的打印。

- 拦截后**同步**调用 `window.open()` 打开一个打印窗口（必须同步，否则会被弹窗拦截器拦下），再把当前大屏 `cloneNode` 一份、`className` 改成 `room-board light` 写进该窗口。

- 样式来源用 `collectAppCss()` 收集：开发环境是 Vite 注入的内联 `<style>`，生产环境是外链 `<link rel="stylesheet">`（`fetch` 回来内联，避免打印窗口的样式表加载时序问题）。

- 打印窗口内额外注入 `PRINT_CSS`：`@page { size: A3 landscape; margin: 8mm; }`、强制浅色、`background: transparent !important`（不打印背景填充）、`print-color-adjust: economy`。

- 打印完由 `afterprint` 事件回收打印窗口。

- 同时把 `@media print` 块**从深色模式规则之前挪到之后**：媒体查询不增加优先级，原来深色规则写在后面会把打印用的浅色覆盖掉。打印块内改为用 `!important` 强制浅色与透明背景，作为「浏览器菜单 → 打印」的兜底路径。



### 4. 侧边栏：四个无边框标记



- `src/layouts/AdminLayout.tsx`：语言切换改成文字标记（中文界面 `EN`、英文界面 `中`），帮助改成 `?`，主页仍是小房子，新增主题色块按钮。

- `src/styles.css`：`.sidebar-quick-btn` 去掉 `border` 与 `background`，改为仅 hover 时有淡淡的底色；新增 `.sidebar-quick-theme > span`（色块圆点）、`.theme-picker`（弹出浮层）样式。



### 5. 主题色：跟随登录账号



- 后端：`backend/app/models.py` 的 `User` 新增 `theme` 列（`String(24)`，默认 `pine`）；`backend/app/database.py` 的 `ensure_schema()` `additions` 里补 `"users": {"theme": "VARCHAR(24) DEFAULT 'pine'"}`（**模型与 ensure_schema 必须同时改**，否则老库不会自动加列）。

- `backend/app/themes.py`（新增）：5 套色板与 `normalize_theme()` 校验。

- `backend/app/serializers.py` 的 `user_dict()` 增加 `theme` 字段；`backend/app/routers/auth.py` 的 `PROFILE_FIELDS` 增加 `theme`，非法的键返回 `400 主题色不合法，请重新选择`。

- 前端：`src/lib/theme.ts`（新增）持有 5 套色板、`applyTheme()`（写 `document.documentElement.dataset.theme` 并缓存到 localStorage）、`storedTheme()`；`src/styles.css` 顶部新增 `:root[data-theme="…"]` 四组变量覆盖（pine 为默认，另四套为 mist / clay / dusk / slate）。

- `src/context/AuthContext.tsx`：`/api/auth/me` 返回后按账号的 `theme` 上色；退出登录时清掉 `data-theme` 回到默认配色。

- `src/layouts/AdminLayout.tsx` 的 `pickTheme()`：先本地生效，再 `PATCH /api/auth/me { theme }` 存回账号，失败时回滚。

- 5 套配色：pine 松墨绿（原有）、mist 雾霭蓝、clay 暖陶棕、dusk 暮山紫、slate 墨岩灰。



### 6. 文档



- `docs/API.md` §3.7 / §3.8：`GET /api/auth/me` 与 `PATCH /api/auth/me` 补 `theme` 字段说明与取值。

- `public/changelog-details.html`：新增 BATCH 51 章节、概览块、hero 段落与一条修复条目，批次计数 49 → 50、修复数 49 → 50。

- `docs/CHANGELOG_CLIENT.md`：新增置顶条目，界面截图张数 159 → 163。

- `public/help.html`：《后台操作指南》补侧边栏四个标记、主题色与大屏打印的说明。

- `src/lib/changelog.ts`：新增 BATCH 51 条目。



### 7. 验证



- `npm run build`（`tsc -b`）通过。

- `curl` 验证 `GET /api/auth/me` 返回 `theme`，`PATCH /api/auth/me {"theme":"dusk"}` 生效并落库，非法值返回 400。

- CDP 实测：侧边栏 4 个标记的 `border-width` 均为 `0px`、背景 `rgba(0,0,0,0)`；语言标记为 `EN`、帮助为 `?`；主题色块背景等于当前主题主色；点开有 5 个选项，点选后 `data-theme` 与侧边栏底色同步改变。

- CDP 实测大屏：默认 `class="room-board dark"`，提示文字 `font-size: 24px`；按 Ctrl+P 后新开一个窗口，窗口内 `class="room-board light"`、背景 `rgb(255,255,255)`、课程块背景 `rgba(0,0,0,0)`。

- CDP 实测打印媒体兜底：`Emulation.setEmulatedMedia({media:"print"})` 下 `#root` 为 `display:none`、大屏背景为白色、课程块背景透明。

---

## 六十四、打印空白页修复与两套明亮主题色（2026-12-02）

### 1. 打印：不再多出第二张空白纸

**现象**：在大屏里按 Ctrl+P，Chrome 打印预览写着「共 2 张」，第二张整张空白。

**根因（两个，都与纸张尺寸无关）**：

- **高度**：后台页面的 `body` 带 `min-height: 100vh`。打印时视口高度恰好等于一整页纸的高度，内容只要多出一点点（哪怕 1 像素）就会溢到第二页；溢出的部分在白纸上什么也画不出来，于是表现为一张全白的纸。
- **宽度**：纸面宽度没有按 A3 横向锁住。两个坑：① `html` 上的 `width` 无效——根元素的宽度由视口决定，写上去不生效，必须写在 `body` 上；② 应用样式里的 `@media (max-width: 960px) { html, body, #root { max-width: 100% } }` 会把 `body` 宽度压回视口宽度，需要 `max-width: none !important` 覆盖。

**做法**：

- `src/components/RoomScheduleBoard.tsx` 的 `PRINT_CSS`：`body { width: 403mm }`（A3 横向 420 mm 减去两侧 8 mm 页边距）；`html, body` 统一 `min-height: 0 !important; height: auto !important; max-width: none !important; overflow: visible !important;`。
- 新增 `fitPrintPage(win)`：按纸面高度（281 mm 减去余量）算出缩放比，用 CSS `zoom` 把大屏压进一页——**必须用 `zoom` 而不是 `transform: scale()`**，后者只改变渲染、不改变布局高度，分页照样会多一页；同时把 `body` 宽度按同样的倍数放大，缩放后正好铺满纸面宽度。
- 浏览器菜单直接打印的兜底路径（`styles.css` 的 `@media print` 块）同样放开最小高度与高度，并监听 `beforeprint` 按纸面高度设置 `--board-print-zoom`、`afterprint` 复原。

**效果**：打印预览由 2 张回到 1 张；两条打印路径（专用打印窗口、浏览器菜单）口径一致。

### 2. 主题色：7 套配色，新增两套明亮浅色

- **新增色板**：`backend/app/themes.py` 增加 `sunrise`（晨曦橙）与 `sakura`（樱花粉），`src/lib/theme.ts` 同步为 7 套，`docs/API.md` §3.8 的取值列表同步补齐。
- **侧边栏颜色变量化**：`src/styles.css` 的 `:root` 补齐 `--sidebar-bg / --sidebar-fg / --sidebar-text / --sidebar-text-dim / --sidebar-line / --sidebar-hover-bg / --sidebar-hover-fg / --sidebar-active-bg / --sidebar-active-fg / --sidebar-brand-fg / --sidebar-brand-sub / --sidebar-mark-bg / --sidebar-mark-fg / --sidebar-avatar-bg / --sidebar-avatar-fg`，侧边栏、品牌块、头像、折叠按钮等一律改用变量，明亮主题才有落脚点。
- **修掉一个既有缺陷**：`:root` 里原本写的是 `--sidebar-text: var(--sidebar-text);`（自引用，值无效），这次一并改成真实色值。
- **修掉品牌字选择器**：实际 DOM 是 `<Link className="brand admin-brand">`，原先的 `.admin-brand .brand strong` / `.admin-brand .brand small` 匹配不到；而后面的 `.brand.admin-brand strong { color: #fff }` 又把品牌字写死成白色——明亮主题下白字压在浅底上几乎看不见。改为 `.brand.admin-brand strong { color: var(--sidebar-brand-fg) }`、`.brand.admin-brand small { color: var(--sidebar-brand-sub) }`，登录页品牌（`.brand.login-brand`）仍保持白字。

### 3. 文档

- `docs/API.md` §3.8：`theme` 取值补 `sunrise` / `sakura`。
- `public/changelog-details.html`：新增 BATCH 52 章节、概览块与 hero 段落，批次计数 50 → 52、修复数 50 → 52，新增 4 张截图（164–167）。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目，界面截图张数 163 → 167。
- `public/help.html`：补「打印预览只有一张纸，不会再多出空白页」与「7 套配色（含晨曦橙、樱花粉两套明亮配色）」。
- `src/lib/changelog.ts`：新增 BATCH 52 条目。

### 4. 验证

- `npm run build`（`tsc -b`）通过。
- CDP 实测打印：打印窗口内容尺寸 1523×993（A3 横向可打印区域 1527×1062），`Page.printToPDF` 页数 = **1**；`@media print` 兜底路径在视口高 1000 px 与 1400 px 两种情况下页数均为 **1**。
- CDP 实测主题：`sunrise` / `sakura` 下 `data-theme` 正确，侧边栏底色 `rgb(255,248,240)` / `rgb(255,249,251)`，导航文字 `rgb(138,63,16)` / `rgb(142,47,82)`，品牌字 `rgb(107,52,16)` / `rgb(124,37,71)`，主题浮层 7 个选项；`npm run build` 后重新截图确认明亮主题观感。

## 六十五、明亮主题侧边栏可读性与主题按钮图标（2026-12-02）

### 1. 明亮主题下侧边栏的文字看不清

**现象**：切到 `sunrise` / `sakura` 两套明亮配色后，左侧导航的分组标题（「排课中心」「资源与商品」等）几乎看不见，鼠标移上去展开的子菜单浮层里文字发白，普通导航文字与品牌副标题也偏淡。

**根因**：这几处颜色是按深色侧边栏写死的，不随主题切换：

- `.admin-nav-heading { color: #d3dfd7 }` —— 分组标题固定浅灰白。
- `.admin-nav-group:hover > .admin-nav-heading { color: #fff }` —— 悬停固定白字。
- `.admin-nav-children { background: var(--pine-950) }` —— 浮层背景固定深绿；浮层里的链接沿用 `.admin-nav a` 的 `--sidebar-text`（浅色），落到浅底主题上文字与背景一个调子。

**做法**：新增两组侧边栏变量并逐主题赋值。

- 分组标题：`--sidebar-heading` / `--sidebar-heading-hover-bg` / `--sidebar-heading-hover-fg`；浮层：`--sidebar-pop-bg` / `--sidebar-pop-border` / `--sidebar-pop-fg` / `--sidebar-pop-hover-bg` / `--sidebar-pop-hover-fg`。
- `sunrise` / `sakura` 两套明亮主题下，浮层改成近白浅底 + 深色文字 + 同色系边框，分组标题换成与主色同系的深棕 / 玫红；同时把 `--sidebar-text`（普通导航文字）、`--sidebar-text-dim`、`--sidebar-brand-sub` 一并加深，保证对比度 ≥ 4.5:1。
- 浮层内的链接另起选择器 `.admin-nav .admin-nav-children a`（含 `:hover`），不再被外层 `.admin-nav a` 的浅色文字覆盖。

### 2. 主题切换按钮：色块 → 调色盘图标

**现象**：导航底部第 4 个标记是一个实心圆点，填的是当前主题色（`--theme-swatch`）。松墨绿主题下就是一颗深绿圆点压在深绿侧边栏上，基本看不见。

**做法**：

- `src/components/UI.tsx` 的图标表新增 `palette`（feather 风格调色盘 + 三个色点），`IconName` 联合类型同步补 `palette`。
- `src/layouts/AdminLayout.tsx` 的主题按钮由 `<span/>` 改为 `<Icon name="palette" size={17}/>`，去掉 `style={{ "--theme-swatch": ... }}` 行内样式与 `type CSSProperties` 导入（`noUnusedLocals` 闸门会因未使用的导入报错）。
- `src/styles.css`：`.sidebar-quick-theme` 改为 `color: var(--sidebar-fg)`（跟随侧边栏文字色，不随主题色走），删掉只服务于圆点的 `.sidebar-quick-theme > span` 与 `--sidebar-swatch-ring` 变量。
- 主题选择浮层不变：仍是 7 套配色，浮层里用色块表示各套主题色，当前的一套标「当前」。

### 3. 文档

- `public/help.html`：FAQ「左侧导航底部的四个标记和主题色怎么用」中「主题色块」改为「调色盘图标」。
- `public/changelog-details.html`：新增 BATCH 53 章节、概览块与 hero 段落，批次计数 52 → 53、修复数 52 → 53，新增 3 张截图（168–170）。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目，界面截图张数 167 → 170。
- `src/lib/changelog.ts`：新增 BATCH 53 条目。

### 4. 验证

- `npm run build`（`tsc -b`）通过。
- CDP 实测：三套主题下按钮均渲染为 `<svg>` 调色盘图标，pine 描边 `rgb(255,255,255)` / 侧边栏 `rgb(16,46,39)`，sunrise 描边 `rgb(74,44,25)` / 侧边栏 `rgb(255,248,240)`，sakura 描边 `rgb(74,37,48)` / 侧边栏 `rgb(255,249,251)`，按钮尺寸 40×40。
- CDP 实测可读性：sakura 分组标题 `rgb(147,52,90)`、sunrise 分组标题 `rgb(138,74,22)`；浮层底色 `rgb(255,253,253)` / `rgb(255,253,251)`，浮层文字 `rgb(74,37,48)` / `rgb(74,44,25)`；导航选中底色 `rgb(247,221,231)` / `rgb(247,227,205)`。

## 六十六、两套配色换成流行红蓝（2026-12-02）

### 1. 色板调整

- **暖陶棕（clay）→ 醇酒红（wine）**：深酒红侧边栏 + 酒红主色。`--pine-950 #2c1119` / `--pine-900 #5a1f2d` / `--pine-800 #7c3040` / `--pine-700 #a04456`，中性色 `--sage-*` 换成偏粉的灰阶，纸张 `--paper #fbf5f6`。
- **墨岩灰（slate）→ 克莱因蓝（klein）**：高饱和宝蓝。`--pine-950 #0b1c4e` / `--pine-900 #1e3f9e` / `--pine-800 #2f56c4` / `--pine-700 #4a72d8`，中性色偏冷蓝，`--paper #f5f6fb`。
- 两套仍是深色侧边栏（未覆盖 `--sidebar-bg` 等浅色主题变量），沿用 `:root` 里那套深色侧边栏规则。

### 2. 键名变更与兼容

- 键名由 `clay` / `slate` 改为 `wine` / `klein`（`backend/app/themes.py`、`src/lib/theme.ts` 两份镜像同步）。
- **老兼容**：`backend/app/themes.py` 新增 `LEGACY_THEME_ALIASES = {"clay": "wine", "slate": "klein"}`；`normalize_theme()` 校验时把旧键名换成新键名（`PATCH /api/auth/me` 保存时即落成新键名），另加 `resolve_theme()` 用于**读取**路径——`backend/app/serializers.py` 的 `user_dict()` 改用 `resolve_theme(getattr(row, "theme", None))`，老账号读到的是新键名，不会退回默认色。
- 前端 `src/lib/theme.ts` 同样加 `LEGACY_THEME_IDS` 映射，`themeById()` / `applyTheme()` 都先过 `normalizeId()`，本地缓存里残留的旧键名也能正确上色。

### 3. 文档

- `docs/API.md` §3.8：`theme` 取值 `clay` / `slate` 改为 `wine` / `klein`，并重新生成 `public/api-docs.html`。
- `public/help.html`：FAQ 里的 7 套配色名称同步。
- `public/changelog-details.html`：新增 BATCH 54 章节、概览块与 hero 段落，批次计数 53 → 54、修复数 53 → 54，新增 3 张截图（171–173）。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目，界面截图张数 170 → 173。
- `src/lib/changelog.ts`：新增 BATCH 54 条目。

### 4. 验证

- `npm run build`（`tsc -b`）通过；后端 `python -c "from app.themes import ..."` 校验通过，键名表为 `pine / mist / wine / dusk / klein / sunrise / sakura`。
- CDP 实测：`wine` 侧边栏底色 `rgb(44,17,25)`、主按钮 `rgb(90,31,45)`；`klein` 侧边栏底色 `rgb(11,28,78)`、主按钮 `rgb(30,63,158)`；主题浮层 7 项依次为 松墨绿 / 雾霭蓝 / 醇酒红 / 暮山紫 / 克莱因蓝 / 晨曦橙 / 樱花粉。
- 兼容实测：`PATCH /api/auth/me {"theme":"clay"}` 后再读回为 `wine`，`slate` → `klein`；测试结束后账号主题已恢复 `pine`。

## 六十七、小程序微信一键登录与绑定微信手机号（2026-12-02）

### 1. 后端：微信服务与两个公开接口

- **新增 `backend/app/wechat_service.py`**：基于标准库 `urllib` 的微信接口客户端（不引第三方依赖）。
  - `code_to_session(code)`：`GET /sns/jscode2session`，`wx.login` 的 code 换 `openid` / `unionid` / `session_key`。
  - `access_token()`：`GET /cgi-bin/token` 客户端凭证，进程内缓存，提前 60 秒过期。
  - `phone_by_code(code)`：`POST /wxa/business/getuserphonenumber`，手机号授权 code 换手机号。
  - `_ERROR_MESSAGES` 把 40013 / 40029 / 40003 / 40226 / 45011 / 50107 等微信错误码翻成中文提示；网络异常、超时、非 JSON 响应统一兜底成中文，不把异常栈或英文错误码透给会员。
  - `wechat_enabled()`：两个环境变量 `WX_APPID` / `WX_SECRET` 都配了才算开通。
- **新增 `backend/app/config.py` 的 `WX_APPID` / `WX_SECRET` / `WX_API_BASE`**：`WX_API_BASE` 默认 `https://api.weixin.qq.com`，联调时可指向本地 mock（仅测试用）。
- **新增两个公开接口**（`backend/app/routers/public.py`）：
  - `POST /api/public/auth/wechat/login`：code 换 openid。已绑过手机号的会员直接返回 `{ access_token, member, need_phone: false }`；没绑的返回 `{ need_phone: true, ticket }`，`ticket` 是 15 分钟有效的一次性凭证。
  - `POST /api/public/auth/wechat/bind-phone`：用 ticket + 手机号授权 code 换手机号，按手机号找到会员档案（找不到就新建，来源记「微信小程序」）并写入 openid，返回会员令牌。
- **`GET /api/public/app-config` 新增 `wechat_login` 布尔**：小程序据此决定是否显示微信入口，没配置时为 `false`，小程序自动只保留手机号验证码登录。
- **票据**：`backend/app/security.py` 新增 `create_wechat_ticket()` / `read_wechat_ticket()`，沿用既有 JWT 工具但 `sub` 前缀用 `wx:`，与 `staff:` / `member:` 区分开。

### 2. 数据层

- `backend/app/models.py`：`Member` 新增 `wx_openid`（String 64，索引）与 `wx_unionid`（String 64，索引）。
- `backend/app/database.py`：`ensure_schema()` 的 `additions` 同步补上两列（旧库启动即自动补齐）；`ensure_constraints()` 增加部分唯一索引 `ux_members_wx_openid ON members(wx_openid) WHERE wx_openid IS NOT NULL AND wx_openid != '' AND deleted_at IS NULL`，保证一个微信号在未删除会员里只绑一次。
- `backend/app/serializers.py`：`member_dict()` 增加 `wx_bound`（是否已绑微信）。

### 3. 小程序端

- `miniprogram/pages/login/login.js` 重写登录流程：
  - `wxLoginCode()` 封装 `wx.login` 取一次性 code；
  - `loadAppConfig()` 拉 `/api/public/app-config`，按 `wechat_login` 决定是否显示微信入口；
  - `wechatLogin()` 调 `/auth/wechat/login`，有令牌直接 `finish()`，否则落到 `wechatStep = "bind"` 并保存 ticket；
  - `onGetPhoneNumber(event)` 处理 `open-type="getPhoneNumber"` 回调：拒绝授权（`errMsg` 不含 ok）给中文提示并退回普通登录；拿到 code 后调 `/auth/wechat/bind-phone` 完成绑定与登录。
- `login.wxml` / `login.wxss`：新增微信绿按钮（`.btn-wechat #07c160`）、授权区（`.wechat-bind`）与「其他登录方式」分隔线；原有手机号 + 验证码表单保留。
- `miniprogram/utils/i18n.js`：新增 9 条词条（中英各一份）——微信登录按钮、说明、授权提示、拒绝提示、已绑定标记、其他登录方式等。
- `miniprogram/pages/me/me.wxml` / `me.wxss`：手机号下方按 `member.wx_bound` 显示绿色「已绑定微信账号」标记。

### 4. 文档

- `docs/API.md`：新增 4.21 / 4.22 两个接口说明，`app-config` 响应补 `wechat_login`，接口总数 165 → 167；重新生成 `public/api-docs.html`（19 章 167 个接口）。
- `public/help.html`：会员端「手机号登录」一节补微信登录的三条说明（怎么用、需要什么配置、绑定冲突怎么办）。
- `public/changelog-details.html`：新增 BATCH 55 章节、概览块与 hero 段落，批次计数 54 → 55、接口数 165 → 167，新增 3 张截图（174–176）。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目，界面截图张数 173 → 176。
- `src/lib/changelog.ts`：新增 BATCH 55 条目，`API_ENDPOINT_COUNT` 165 → 167。

### 5. 验证

- 后端重启后 `GET /api/public/app-config` 返回 `"wechat_login": false`（本机未配置 AppID）；`POST /api/public/auth/wechat/login` 返回中文提示「微信登录尚未开通，请使用手机号验证码登录」；`POST /api/public/auth/wechat/bind-phone` 用无效 ticket 返回「微信登录凭证无效或已过期，请重新发起微信登录」。
- 本地 mock 微信接口（`.shot/wx_mock.py`）+ 独立测试库（`DATABASE_URL` 指向临时文件，不碰本机正式库）跑通全流程：首次登录返回 `need_phone: true` 与 ticket → 绑定手机号后拿到会员令牌且 `wx_bound = true` → 再次微信登录直接发令牌；同一手机号换微信绑定返回 `409`「该手机号已绑定其他微信，请改用手机号验证码登录」；改用短信验证码登录同一手机号落到同一份会员档案。
- 小程序逻辑在 Node 桩环境（`.shot/mp_wx_harness.cjs`）跑真实页面 js：微信入口显示、进入授权步骤、拒绝授权的中文提示、授权后登录并保存令牌与手机号、会员资料 `wx_bound = true`，共 10 项断言全部通过。

## 六十八、小程序发布准备（2026-12-03）

### 1. 环境切换与 AppID

- **`miniprogram/config.js` 改为按环境取地址**：新增 `PROD_API_BASE = "https://wb.tsaopc.cn"` 与 `DEV_API_BASE = "http://127.0.0.1:38734"`，`resolveApiBase()` 用 `wx.getAccountInfoSync().miniProgram.envVersion` 判定——`develop`（开发者工具里的开发版）走本机，其余（`trial` / `release`，即预览版、体验版、正式版）走线上域名；`wx` 不可用或基础库过旧时按正式环境处理。导出 `API_BASE` / `PROD_API_BASE` / `DEV_API_BASE` 三个常量。
  - 原先 `API_BASE` 写死本机地址，直接发布会导致真机请求全部失败（手机上没有 `127.0.0.1`）。
- **`miniprogram/project.config.json` 的 `appid`** 更新为本场馆小程序 AppID（与 `miniprogram.txt` 中的 AppSecret 配对；该文件里的旧 AppID 是此前导入工具时写入的另一个值）。
- **`.gitignore` 增加 `/miniprogram.txt`**：AppID / AppSecret 只留在本机，不入库、不外发。

### 2. 发布指南

- **新增 `docs/MINIPROGRAM_RELEASE.md`**：一次性准备（公众平台 request 合法域名、手机号快速验证组件、隐私保护指引、类目资质、开发者成员）→ 服务器配置 `WX_APPID` / `WX_SECRET` 与自检 → 仓库侧改动说明 → 上传代码（工具点上传 / `cli.bat upload` 命令行）→ 提交审核与发布 → 发版后检查清单 → 常见卡点对照表。

### 3. 操作指南与更新日志

- `public/help.html`：常见问题里新增「小程序改了功能，怎么发布上线」与「小程序登录页没有『微信一键登录』按钮」两条。
- `public/changelog-details.html`：新增 BATCH 56 章节、概览块与 hero 段落，批次计数 55 → 56；接口总数仍为 167。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目。
- `src/lib/changelog.ts`：新增 BATCH 56 条目。

### 4. 验证

- `node` 验证 `config.js` 四种取值：`develop` → `http://127.0.0.1:38734`，`trial` / `release` / 无 `wx` → `https://wb.tsaopc.cn`。
- `curl https://wb.tsaopc.cn/api/public/app-config` 返回 `{"demo_login":false,"captcha":true,"wechat_login":false}` —— 线上服务器尚未配置 `WX_APPID` / `WX_SECRET`，配好后该值变 `true`，小程序微信入口随之出现。
- 本机微信开发者工具 CLI 可用（`cli.bat upload --project … -v … -d …`），但需在「工具 → 设置 → 安全设置」里手动打开服务端口；CLI 报「工具的服务端口已关闭」即为此项未开。

## 六十九、小程序引导者页：详情改为底部弹层，移除底部课程清单（2026-12-03）

### 1. 「详情」点不开

- **原因**：`miniprogram/pages/guides/guides.wxml` 里详情是名单**下方**的一张卡片（`<view class="card" wx:if="{{current}}">`）。引导者有几十位时，那张卡片被压在整份名单底下，点了屏幕上什么也没发生，表现为「详情点不开」；`close()` 当时也没有绑定任何按钮，弹出来就关不掉。
- **改法**：详情改成**从屏幕底部弹出的面板**——遮罩 `.guide-mask` + 面板 `.guide-sheet`（`position: fixed` + `align-items: flex-end`），内容为照片、擅长方向标签、简介与「拨打电话」。
  - 事件从 `bindtap` 改成 `catchtap`：遮罩与「关闭」按钮是 `catchtap="close"`，面板本身是 `catchtap="noop"`，`noop()` 吃掉面板内部的点击，避免冒泡把面板误关。
  - `pick()` 的取数逻辑不变（`Number(event.currentTarget.dataset.id)` → `teachers.find`），`current` 仍由它写入。
- **`miniprogram/pages/guides/guides.wxss`**：新增 `.guide-mask` / `.guide-sheet` / `.guide-sheet-head` / `.guide-sheet-name` / `.guide-sheet-close` / `.guide-sheet-photo`。

### 2. 移除底部课程清单

- **`guides.wxml`**：删掉底部「课程」卡片。
- **`guides.js`**：删掉 `courses` 状态与 `load()` 里 `boot.courses` 中 `course_type === "group"` 的映射，顺带删掉只为它引入的 `require("../../utils/format")`；`teachers` 的映射里也不再保留面板用不到的 `specialtiesLabel`。
- **`miniprogram/utils/i18n.js`**：删掉 `guidesCourses` / `guidesNoCourses`，新增 `guidesClose`（关闭 / Close）。

### 3. 验证

- 新增 `.shot/mp_guides_harness.cjs`（只读，不写数据库）：10 项断言全通过 —— 引导者加载、无报错、`courses` 已不存在、擅长方向拆成数组、点「详情」写入 `current` 且是点中的那位、带电话号码、`close()` 存在、面板内点击不误关、点「关闭」收起。
- `.shot/preview_mini_guides.py` 渲染预览截图（名单 + 详情面板），确认弹层版式与遮罩正常。
- 顺带给 `.shot/mp_harness.cjs` / `mp_wx_harness.cjs` / `mp_sms_harness.cjs` 补上 `wx.getAccountInfoSync` 桩（`envVersion: "develop"`），避免 `config.js` 按环境切换后 harness 打到线上服务器。

### 4. 文档

- `public/help.html`：小程序说明里补一条「引导者页怎么用」。
- `public/changelog-details.html`：新增 BATCH 57 章节、概览块与 hero 段落；批次计数 56 → 57；接口总数仍为 167。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目。
- `src/lib/changelog.ts`：新增 BATCH 57 条目。


## 七十、小程序微信一键登录打通与头像上传提示（2026-12-03）

### 1. 微信入口首屏可见（配置预热）

- **原因**：`miniprogram/pages/login/login.js` 的 `loadAppConfig()` 在 `onLoad` 里现取 `/api/public/app-config`，`data.wechatAvailable` 初值为 `false`。首屏渲染时配置还没回来，页面上只有手机号验证码登录，等 `setData` 补出按钮时会员已经点过一轮，表现为「只能手机号登录」。
- **改法**：
  - `miniprogram/utils/api.js` 增加带缓存的 `getAppConfig()`：`appConfigCache` 命中直接返回，未命中时复用同一个 `appConfigPromise`，失败时把 promise 置空以便下次重试。
  - `miniprogram/app.js` 的 `onLaunch` 里调用一次 `getAppConfig()`（`.catch(() => {})`）预热缓存。
  - `miniprogram/pages/login/login.js` 的 `loadAppConfig()` 改用 `getAppConfig()`，逻辑不变。

### 2. 授权失败原因分类 + 上报后台

- **`miniprogram/pages/login/login.js`**：
  - `onGetPhoneNumber` 重写：**先看有没有 `detail.code`**——有授权码就往下走（个别基础库只回 code 不回 errMsg）；没有授权码才按 `detail.errMsg` 分类：`errMsg` 含 `ok` 之外的内容按 `classifyPhoneError()` 给出中文提示（`no permission` / `deny` / `system error` / 兜底），并调 `reportPhoneIssue()` 上报。
  - 新增 `classifyPhoneError()` 与 `reportPhoneIssue(stage, message)`；`stage` 取 `client_denied` / `client_no_code` / `bind_failed`。
  - `bind-phone` 请求体增加 `client_msg`（微信原始提示），便于服务端留档。
- **`miniprogram/utils/i18n.js`**：新增 `loginWechatBindFallback` / `loginWechatDenied` / `loginWechatNoCode` / `loginWechatNoPermission` / `loginWechatSystemError`（中英双语）。
- **`miniprogram/pages/login/login.wxml` / `.wxss`**：授权手机号按钮下新增兜底说明 `.wechat-bind-fallback`。
- **`backend/app/routers/public.py`**：
  - 新增 `_wechat_log(db, action, detail)`：`audit(db, None, "wechat", action, "member", "", detail)` 后单独 `db.commit()`；写日志失败只回滚不抛出，不影响登录流程。
  - `wechat_login` / `wechat_bind_phone` 的成功与各条失败分支都补写日志（`login` / `login_failed` / `need_phone` / `bind` / `bind_failed`），日志只留手机号后四位与 openid 后六位。
  - 新增 `POST /api/public/auth/wechat/report`：`stage` 截断 40 字符、`message` 截断 200 字符，`message` 为空时不写日志，固定返回 `{"ok": true}`。

### 3. 头像上传失败不再无声

- **原因**：`miniprogram/pages/me/me.js` 的 `choosePhoto()` 调 `wx.chooseMedia` 时只写了 `success`，**没有 `fail` 回调**。微信把相册拦下来（未同意隐私保护指引、未授予相册权限）时小程序收不到任何回应，屏幕上什么也不发生——这就是「点头像没反应」。
- **改法**：补 `fail` 回调，按 `errMsg` 分类：
  - 含 `cancel` → 静默返回（会员自己取消不做多余提示）。
  - 含 `privacy` → 提示 `errorPrivacy`（请先同意隐私保护指引，再上传照片）。
  - 其余（如 `auth deny`、`authorize no permission`）→ 提示 `errorPhoto`（无法打开相册，请检查相册权限后重试）。
  - 新版基础库先走 `wx.requirePrivacyAuthorize`（`success` 选照片；`fail` 先提示再照样试一次）；基础库 < 2.32.3 没有该接口时直接选照片。
- **`miniprogram/utils/i18n.js`**：新增 `errorPrivacy` / `errorPhoto`（中英双语）。
- **`miniprogram/app.wxss`**：`.notice` 补 `display: block`——`<text>` 默认是行内元素，本批新增的长中文提示换行后底色会断成两截，按块级显示后背景与圆角才完整。

### 4. 验证

- 本地后端 `curl` 验证：`POST /api/public/auth/wechat/report` 返回 `{"ok": true}`；操作日志出现两条 `wechat` 分类记录（`client_denied` 与 `login_failed`）。
- `POST /api/public/auth/wechat/login` 用假 code 返回中文提示「微信登录尚未开通，请使用手机号验证码登录」，并写 `login_failed` 日志。
- `.shot/mp_wx_harness.cjs`（对着 mock 微信后端 38736 + mock 微信接口 38999）：12 项断言全通过 —— 首屏显示微信入口、未绑手机号进入授权步骤、拿到票据、拒绝授权给出中文提示、拒绝后停在授权步骤、拒绝后上报后台、授权后登录成功并保存令牌、记住手机号、不再停留在绑定步骤、无遗留错误提示、会员资料标记微信已绑定。
- `.shot/mp_me_photo_harness.cjs`（新增）：5 项断言全通过 —— 隐私被拦下提示同意隐私保护指引、相册权限被拒提示检查相册权限、其它失败也给中文提示、会员自己取消不做多余提示、隐私授权没通过时仍尝试选照片。
- `.shot/preview_mini_login58.py` 渲染三张预览图（登录首屏、授权失败提示、头像上传提示），确认新增中文文案与兜底样式排版正常。
- mock 后端日志与操作日志核对：`need_phone` → `client_denied`（含客户端原始提示）→ `need_phone` → `bind` 四条 `wechat` 分类记录齐全。

### 5. 文档

- `docs/API.md`：新增 4.23「上报微信授权失败」一节，`/auth/wechat/bind-phone` 补 `client_msg` 说明；会员端接口数 23 → 24，接口总数 167 → 168。
- `public/api-docs.html`：重新生成（`python docs/build_api_docs.py`，168 个接口）。
- `public/changelog-details.html`：新增 BATCH 58 章节、概览块与 hero 段落；批次计数 57 → 58；接口总数 167 → 168。
- `public/help.html`：补「微信授权失败去哪查」与「头像上传被拦下怎么办」两条，并修掉上一批遗留的一处 `li` 标签错位。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目，截图数 178 → 181。
- `src/lib/changelog.ts`：新增 BATCH 58 条目，`API_ENDPOINT_COUNT` 167 → 168。

## 七十一、小程序授权手机号失败诊断与老式加密包兼容（2026-12-03）

### 1. 现象与定位

- 会员反馈点「授权手机号并登录」报两种错：「你取消了手机号授权」与「没有拿到手机号授权，请升级微信后重试」。比对第 58 批前的 `onGetPhoneNumber` 逻辑确认：出现「你取消了…」时旧代码把 `wechatStep` 置空，**整个授权面板会被收起来**——该现象只在旧版小程序出现，说明手机上的体验版仍是 1.0.0。
- 用 AppID / AppSecret 探测微信接口：`GET /cgi-bin/token` 正常；`POST /wxa/business/getuserphonenumber` 用假 code 返回 **40029 invalid code**（而非 48001 api unauthorized），说明**手机号接口本身已对本小程序开放**，问题在客户端取码与提示这一侧。
- `GET /cgi-bin/account/getaccountbasicinfo` 显示 `qualification_verify: true`、`principal_type: 1`（企业主体），主体资质认证已完成。

### 2. 客户端：把原始提示露出来（`miniprogram/pages/login/login.js`）

- `onGetPhoneNumber` 重写：
  - 取 `detail.code` / `detail.encryptedData` / `detail.iv` / `detail.errMsg` / `detail.errCode`；`errMsg` 与 `errno:` 拼成 `raw` 字符串。
  - 既没有 `code` 也没有 `encryptedData` 时才走失败分支：`classifyPhoneError()` 返回 `{ text, hint }`，按关键词分类（`no permission` → 未开通组件；`quota|limit|上限|次数` → 次数用尽；`privacy|agreement|scope` → 隐私没同意；`deny|cancel` → 会员拒绝；`system error` → 微信异常；兜底 → 没拿到授权码）。
  - `wechatRaw`（微信原始提示）与 `wechatHint`（下一步提示）两个新字段直接显示在页面上，场馆看截图即可定位。
  - 隐私相关的报错额外调 `wx.requirePrivacyAuthorize`，同意后提示「已同意隐私保护指引，请再点一次」。
- `wechatLogin()` 与成功分支清空 `wechatRaw` / `wechatHint`，避免上一次的原因留在屏幕上。
- `miniprogram/utils/i18n.js` 新增 `loginWechatDeniedHint` / `loginWechatPrivacy` / `loginWechatPrivacyOk` / `loginWechatQuota` / `loginWechatRawPrefix`（中英双语）。
- `miniprogram/pages/login/login.wxml` / `.wxss`：授权面板内新增 `.wechat-bind-hint`（下一步提示）与 `.wechat-raw`（微信原始提示）两行。

### 3. 服务端：老式加密包也能解（`backend/app/wechat_service.py`）

- `code_to_session()` 拿到 `session_key` 后调 `remember_session(openid, session_key)` 写进**进程内缓存** `_session_cache`（30 分钟过期）。`session_key` **不进票据、不下发客户端、不入库**——票据是发给客户端的 JWT，放进去等于泄露。
- 新增 `decrypt_session_data(encrypted_data, iv, session_key)`：AES-128-CBC 解密（`cryptography` 库，`python-jose[cryptography]` 已间接依赖，另在 `requirements.txt` 显式列出）。明文结构为「16 字节随机数 + 4 字节消息长度（网络序）+ 消息体 + AppID」。
  - 微信的 `encryptedData` 有两种拼法：**纯密文**（`iv` 单独给）与**密文前带 iv**。两种都试，取能解出 `<xml>` 的那种，避免不同基础库差异导致解不开。
- 新增 `phone_by_encrypted_data(openid, encrypted_data, iv)`：从会话缓存取 `session_key` 解出 `<purePhoneNumber>`；缓存过期时提示「微信登录已超时，请重新点一次『微信一键登录』」。
- 错误码表拆分：新增 `_PHONE_ERROR_MESSAGES`（换手机号这一步专用），`40029` → 「微信手机号授权码已失效，请再点一次『授权手机号并登录』」，`48001` → 「小程序没有开通『手机号快速验证』接口，请联系场馆管理员」；`_request_json()` 增加可选 `table` 参数。

### 4. 绑定接口支持两种给法（`backend/app/routers/public.py`）

- `POST /api/public/auth/wechat/bind-phone` 的 Body 增加 `encrypted_data` 与 `iv`：有 `code` 走微信换号接口，没有则走服务端解密；两者都没有才报「缺少微信授权信息」。
- `docs/API.md` 4.22 节同步说明，接口总数仍为 168（未新增端点），`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`。

### 5. 验证

- `.shot/mp_wx_harness.cjs` 扩充到 21 项断言，全部通过（mock 微信接口 38999 + 隔离后端 38736，全新空库）：新增「拒绝后显示微信原始提示」「拒绝后给出下一步提示」「隐私协议问题给出隐私提示」「隐私协议问题调起隐私授权」「没有权限时提示联系场馆」「老式授权解密后登录成功」等。
- `.shot/mp_sms_harness.cjs` 6 项断言全部通过（后端不带 `WX_APPID` 时微信入口不出现，短信登录不受影响）。
- `.shot/test_legacy.py`：本地构造微信格式的加密包，两种拼法都能解出手机号；`session_key` 缺失时给出中文提示。
- `.shot/wx_probe.py` / `wx_probe2.py`：用本机 `miniprogram.txt` 里的 AppID / AppSecret 探测微信接口，确认手机号接口已开放、主体资质认证已完成。
- `.shot/preview_mini_login59.py` 渲染两张预览图（授权被拦下、隐私没同意），确认新增提示排版正常。

---

## 七十二、小程序界面统一与隐私授权入口（2026-12-03）

### 1. 现象与定位

- 会员反馈：**头像上传时提示「请先同意隐私保护指引」，却找不到同意的地方**。定位 `miniprogram/pages/me/me.js` 的 `choosePhoto()`：失败分支只 `setData({ error })` 写一句中文提示，页面上没有任何可点的入口，会员只能干等。
- 会员同时反馈小程序整体观感一般，拆成四条：底部标签栏只有四个字**没有图标**；各页**按钮样式不统一**（各写各的圆角与高度）；**「引导者」页布局乱**；登录按钮写着「手机号登录」**太长**。

### 2. 隐私授权有了能点的地方（`miniprogram/utils/privacy.js` 新增）

- 新增 `utils/privacy.js`，三个方法，都做了老基础库兜底（接口不存在时直接放行，不把会员卡住）：
  - `getPrivacySetting()` —— 调 `wx.getPrivacySetting()`，返回 `{ needAuthorization, privacyContractId }`；接口缺失时返回「不需要授权」。
  - `authorize(onOk, onFail)` —— 调 `wx.requirePrivacyAuthorize()` 调起微信的授权弹窗。
  - `openContract(onFail)` —— 优先 `wx.openPrivacyContract({ contractId })` 打开平台协议页；没有协议编号或打开失败时回退到 `authorize()`。
- `pages/me/me.js`：
  - `choosePhoto()` 改成先查 `needAuthorization`，需要授权时先 `authorize()`，通过后再 `chooseMedia()`；`chooseMedia` 的失败回调里若报错含 `privacy|agreement|scope`，置 `privacyNeed = true`。
  - 新增 `agreePrivacy()`（再弹一次授权，通过后接着选照片）与 `openPrivacy()`（打开协议页），新增 `privacyNeed` 状态字段。
- `pages/me/me.wxml`：新增 `.privacy-box` 提示块（锁形图标 + 标题 + 说明 + 「同意并继续」/「查看隐私保护指引」两个按钮），在个人档案末尾再加一张常驻的「隐私保护指引」卡片。
- `pages/settings/settings.wxml`：新增「隐私保护指引」卡片，说明上传头像才会用到相册与相机，点一行即可打开协议。
- `pages/login/login.wxml`：底部加「隐私保护指引」链接，`login.js` 补 `openPrivacy()`。

### 3. 按钮与图标统一（`miniprogram/app.wxss`）

- 全局 `.btn` 重写：胶囊形（`border-radius: 999rpx`）、`min-height: 88rpx`、`font-size: 28rpx`、统一左右留白与 `gap`；配套 `.btn-sm`（60rpx / 24rpx）、`.btn-block`、`.btn-round`（圆形图标按钮）、`.btn-ico`（按钮里的图标容器）。各页原有的私有按钮样式删除，一律改用这一套。
- 新增全局**线条图标体系** `.ico`：`width/height: 1em`，用 `font-size` 控制大小、颜色走 `currentColor`，子元素 `.ico > view` 绝对定位定位。已实现的图标族：`ico-user` / `ico-scan` / `ico-phone` / `ico-lock` / `ico-camera` / `ico-card` / `ico-arrow` / `ico-check` / `ico-calendar` / `ico-gear` / `ico-home` / `ico-compass` / `ico-exit` / `ico-wechat` / `ico-pin`。
- 主要按钮补图标：微信登录（气泡）、登录（人像）、保存资料（对勾）、退出登录（出门箭头）、拨打电话（手机）、设置行（定位 / 电话 / 场馆）。

### 4. 底部标签栏加图标

- `miniprogram/app.json` 的 `tabBar.list` 四项补 `iconPath` / `selectedIconPath`（微信只认图片文件，不接受 CSS 或 SVG 画的图标）。
- 新增 `miniprogram/images/tab-{home,schedule,me,settings}-{normal,active}.png` 共 8 张 81×81 的 png 线性图标：房子、日历、人像、齿轮；未选中 `#8a958f`、选中 `#173f35`，与松绿配色一致。生成脚本放在 `.shot/gen_tabbar_icons.py`（该目录已 gitignore，不入库）。

### 5. 「引导者」页重排（`miniprogram/pages/guides/`）

- 列表行改成：左边 104rpx 圆形照片、中间名字 + 擅长标签 + 一行简介、右边一个 `btn-round` 圆形箭头按钮；整行可点。
- 详情弹层改成：顶部拖拽指示条、140rpx 照片与名字/擅长标签并排、简介整段、带电话图标的「拨打电话」、「关闭」幽灵按钮。

### 6. 登录按钮文案

- `miniprogram/utils/i18n.js` 的 `signInPhone` 由「手机号登录」改为「登录」（英文由 "Sign in with mobile" 改为 "Sign in"），「我的」页与「设置」页共用。

### 7. 验证

- `.shot/mp_me_photo_harness.cjs` 重写为 14 项断言全通过：未同意时先调起授权、同意后接着选照片、同意被拒时亮出「同意并继续」、点「同意并继续」会再弹授权并收起提示、已同意过的会员直接选照片、选照片被隐私拦下时同样亮出入口、相册权限被拒 / 其它失败 / 会员自己取消各有各的中文提示、老基础库没有隐私接口时不卡住、「查看隐私保护指引」会打开协议页。
- `.shot/mp_wx_harness.cjs` 21 项断言全部通过。
- `.shot/preview_mini_ui60.py` 用 375px 容器渲染 5 张预览图（登录页、引导者列表、引导者详情弹层、我的页隐私提示、设置页），确认排版与图标正常。

### 8. 文档

- `public/changelog-details.html`：新增 BATCH 60 章节、概览块与 hero 段落；批次计数 59 → 60；接口总数仍为 168。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目；截图数量 183 → 188。
- `src/lib/changelog.ts`：新增 BATCH 60 条目。
- `public/help.html`：补「头像上传提示要同意隐私保护指引怎么办」等条目。

## 七十三、小程序按钮与底部导航统一（2026-12-03）

这一批只动会员端的界面，不涉及后端接口（接口总数仍为 168）。

### 1. 底部导航改成自绘（`miniprogram/custom-tab-bar/`）

- `app.json` 的 `tabBar` 加 `"custom": true`，四项去掉 `iconPath` / `selectedIconPath`；`miniprogram/images/tab-*.png` 共 8 张位图一并删除（原生标签栏不再使用）。
- 新增组件 `miniprogram/custom-tab-bar/index.{js,json,wxml,wxss}`：
  - 四个图标（房子、日历、人像、调节钮）用 `.ico` 同一套画法在组件里重写一份（组件样式隔离下也能生效），不再用位图。
  - 导航条 `padding-bottom: calc(10rpx + env(safe-area-inset-bottom))`：**标签文字与屏幕边缘之间留出缝隙**，有手势条的机型自动避开系统横条。
  - `switchTab` 点击时按 `data-index` 取路径调用 `wx.switchTab`。
- 四个标签页（首页 / 课表 / 我的 / 设置）的 `onShow` 里调 `this.getTabBar().setData({ selected: N, t: i18n.dict() })`，把选中态与中英文标签同步过去；`settings.js` 的 `changeLang` 也会刷新导航文字。
- `miniprogram/utils/i18n.js` 的 `TAB_BAR` 补 `icon` 字段并导出，导航条与 `applyChrome` 共用同一份顺序，避免两处对不上；`applyChrome` 里的 `wx.setTabBarItem` 保留（自绘导航下无效但无害）。
- `app.wxss` 新增 `.wrap-tab`（`padding-bottom: 210rpx`），四个标签页根节点由 `.wrap` 改为 `.wrap wrap-tab`，内容不再被固定导航压住。

### 2. 引导者「详情」按钮统一（`miniprogram/pages/guides/`）

- `guides.wxml` 列表行右侧的 `btn-round` 圆形箭头按钮改成 `btn btn-outline btn-sm teacher-detail`（箭头图标 + 「详情」文字），与预约、取消等按钮同一套样式。
- 这里用的是 `view` 而不是微信原生 `button`：**原生 button 在这种行布局里会被撑成整行宽**（实测 184px，把中间的姓名与简介挤成 81px 的窄柱），改用容器承载点击后按钮宽度才按内容走（实测 66px）。
- `guides.wxss`：`.teacher-tags` 改成不换行（`flex-wrap: nowrap; overflow: hidden`）并让标签本身不压缩，多出来的从右侧截断；详情弹层里的标签仍可换行。
- `app.wxss`：`.btn` 补 `width: auto; max-width: 100%; flex: 0 0 auto`，让 `.btn` 用在 `view` 上时按内容收缩（`.btn-block` 仍撑满）；`.btn-round` 随旧圆形按钮一起移除。

### 3. 验证

- 微信开发者工具自动化（`miniprogram-automator`，9421 端口）实机截图核对：四个标签页的图标、选中态与底部缝隙；引导者列表的「详情」按钮宽度 66px、中间列 198px。
- `.shot/mp_guides_harness.cjs` 10 项断言全部通过（详情能弹出、面板能关闭、面板内点击不会误关）。
- `.shot/mp_harness.cjs`：登录、首页、课表、我的、签到码、选卡、引导者、预约/取消/购卡、退出登录各段通过；仅余 2 项与第 60 批前的旧断言不符（「场馆信息已加载」——场馆信息已挪到设置页；「上传照片前先取得隐私授权」——第 60 批改成先查 `needAuthorization` 再调授权），回退到第 60 批的提交同样复现，非本批引入。
- `.shot/smoke_miniprogram_i18n.cjs` 中英文取词全部正常。

### 4. 文档

- `public/changelog-details.html`：新增 BATCH 61 章节与概览块；批次计数 60 → 61，修复项 60 → 61，接口总数仍为 168；新增图 189（引导者列表）、图 190（底部导航缝隙）。
- `docs/CHANGELOG_CLIENT.md`：新增置顶条目；截图数量 188 → 190。
- `src/lib/changelog.ts`：新增 BATCH 61 条目。
- `public/help.html`：补底部导航与引导者「详情」按钮的说明。

## 七十四、登录与接口安全收紧、生产启动自检（2026-12-04，第 62 批）

对应提交 `dc0395b`（后端安全收紧）与 `8c7e3b1`（会员端文案与入口），小程序 1.0.6 已上传；接口总数仍为 168（无新增接口）。

### 1. 令牌与密钥

- 令牌签发从手写实现换成 **PyJWT**（`backend/requirements.txt` 锁定 `PyJWT==2.15.1`），后端依赖全部锁定版本，避免重装时装到不一样的版本。
- `JWT_SECRET` **不再有兜底默认值**：未设置时生成随机密钥存 `backend/data/.jwt_secret`（重启不掉线，换机器必须显式设置），并提示所有员工与会员需要重新登录一次。
- `backend/app/security.py` 只保留签发与校验，密钥读取集中到 `backend/app/config.py`。

### 2. 生产启动自检（`backend/app/production_guard.py`）

- `WELLNESS_ENV=production` 时，启动阶段跑 `assert_production_ready()`：未显式设置 `JWT_SECRET`、`SMS_DEV_MODE=true`、`LOGIN_DEMO_CREDENTIALS` 不为 `0`、`SEED_DEMO_DATA=true`、仍有账号停在种子口令上——任何一条不合规**拒绝启动**并给出中文原因。
- 生产模式下 `seed.py` 给初始账号的是随机口令（只在日志里打印一次）；新增 `backend/scripts/reset_admin_password.py` 重置。
- `dev-start.sh` 显式设置 `SMS_DEV_MODE=true`、`LOGIN_DEMO_CREDENTIALS=1`、`SEED_DEMO_DATA=true`，本地开发不受自检影响。

### 3. 验证码不再回显（`backend/app/sms_service.py`）

- 短信通道未启用时：开了 `SMS_DEV_MODE` 就用固定码并把验证码追加到 `backend/data/dev-sms.log`，**响应里只带 `dev_mode: true`**；没开直接返回 503「短信通道未启用」。
- 前端（`src/pages/LoginPage.tsx`）与小程序的 `devCodeText` 不再显示验证码，只提示「已写入后端本地日志」。

### 4. 高风险操作与接口密钥

- 恢复数据库（`from-backup` 与 `upload`）必须原样输入确认口令「恢复数据库」（`RESTORE_CONFIRM_TEXT`），前端 `DataSettings.tsx` 用 `window.prompt` 收集并作为 `confirm` 参数传入；一键清除仍需短信清除码加「清除全部数据」。
- `backend/app/deps.py` 的 `require_interactive_admin`：API Key 不能改密码、查自身信息、恢复数据库与清除数据。
- `required_api_key_scope` 的 `SENSITIVE_GET_SCOPES`：备份、会员附件、整包导出、系统设置、员工账号、操作日志、API Key 列表这类只读接口要求对应的**写**范围。
- `backend/app/routers/admin_documents.py` 增加附件上传与下载的校验（类型、大小、路径）。

### 5. 安全响应头与会员端文案

- `main.py` 的 `security_headers_middleware` 统一加 CSP、`X-Frame-Options`、`X-Content-Type-Options`、`Referrer-Policy`、`Permissions-Policy`，HTTPS 下加 HSTS；`CSP_POLICY` 环境变量可覆盖，`CSP_REPORT_ONLY=1` 可先观察不拦截。
- 会员卡相关文案统一为「预约会员卡」（网页端与小程序端同步改）。
- 小程序登录页 / 我的页 / 设置页里真机打不开的隐私指引入口撤下（`miniprogram/utils/privacy.js` 相应精简）。

### 6. 文档

- `docs/API.md` 与 `public/api-docs.html` 同步（第 1.4 节能力矩阵与新增的 `require_interactive_admin` 约束），接口总数仍为 168。
- `docs/ANALYSIS.md` / `docs/ANALYSIS_TODO.md`：全项目分析与按优先级排序的待办清单。

---

## 七十五、小程序品牌 Logo 与预约确认框（2026-12-04，第 63 批）

对应提交 `aa818c5`（登录页品牌 Logo）与 `d168350`（预约确认框），小程序 1.0.7 已上传。

### 1. 登录页品牌 Logo（`miniprogram/pages/login/`）

- 新增 `loadBranding()`：请求 `GET /api/public/branding` 取 `venue.logo_url`，用 `absolute()` 转成绝对地址；**优先用后台上传的品牌图标**。
- `onLogoError()`：远程图加载失败（域名没登记等）先退回包内那张 `/images/logo.png`；包内那张也失败才整体隐藏（`logoBroken`），不会出现破图。
- `miniprogram/images/logo.png` 入库作兜底；页面结构由「写『音』的方块 + 标题 + 副标题」改成「Logo 图 + 标题」一行、副标题单独一行。

### 2. 预约前确认框（`miniprogram/pages/home/home.js`、`miniprogram/pages/schedule/schedule.js`）

- `book()` 在 `requireLogin` 之后先 `wx.showModal` 弹确认框：**回显课程名、日期与时间段**，并附 `bookingTips`（开课前 30 分钟起可签到、可在「我的预约」查看、开课前可随时取消）。
- 课表页新增 `findSession(id)`：日视图与周视图一起找（周视图的课在 `days[].sessions` 里）。
- 新增 i18n 词条 `modalConfirmBooking` 与 `bookingTips`（中英文各一份）。
- 确认框沿用系统默认按钮样式（自定义按钮文字有长度上限会被截断）。

### 3. 验证

- 微信开发者工具自动化实测：登录页品牌 Logo、首页「预约卡」新文案、课表、引导者、设置五屏截图；登录后点课程「预约」弹出确认框，回显「芳香音疗 12月4日 周五 08:30–09:30」与签到取消规则。
- `docs/CHANGELOG_CLIENT.md`、`public/changelog-details.html`（BATCH 62 / 63）、`src/lib/changelog.ts`、`public/help.html` 同步。

## 七十四、后台三处收拾：会员档案按键、教室总览换轴、轮播图管理（2026-12-04，第 64 批）

对应需求单 `1204.pdf` 的第 1、2、4 条（后台部分）。新增 4 个接口，接口总数 168 → 172。

### 1. 会员档案的操作按键（`src/components/MemberProfileDrawer.tsx`）

- `actionRow` 从 `Modal` 的 `actions` 属性里取出来，改为渲染在抽屉正文顶部（会员信息之上），单独成行。
- `src/styles.css` 新增 `.profile-actions-row`：按钮 `min-height: 56px`、`padding: 11px 17px`、字号 `15.6px`（原顶栏版本是 34px / 12px），图标 22px——整体放大约 30%。
- 顶栏里那套 `.modal-header .profile-actions` 紧凑样式保留（别处仍在用），档案页不再走它。

### 2. 教室总览的坐标轴互换（`src/pages/admin/RoomsPage.tsx`）

- 新增 `swapped` 状态：`true` 时渲染「教室名竖排在左、时间横排在顶」的交换视图，`false` 是原来的看法。
- 交换视图的 DOM：左侧 `.room-axis`（教室名 + 楼层人数 + 排课/预约两个按钮），右侧 `.room-timeline-scroll` 里 `.room-rows`，每间教室一行 `.room-row`，顶行 `.room-time-head` 是小时刻度。
- 块定位从 `blockStyle()`（`top`/`height`）换成 `blockStyleX()`（`left`/`width`），改成**百分比**：`left = (开始分钟 - 420) / 960 × 100%`，`width = 时长 / 960 × 100%`，时间刻度同理居中在各自格子上。
- **横向铺满容器**：`.room-rows` 用 `width: 100%; min-width: 960px`（容器太窄时才横向滚动），16 小时格子宽度自动平均分，右侧不再留空白。
- **行高压紧**：教室行高从 78px 收到 **48px**，左侧教室名压成两行（中文名 + 「英文名 · 楼层 · 人数」），行距参考客户清单页面的疏密；实测一行 48px、一个小时的格子 67px、块宽正好一格。
- **表格自己滚动、页面不整体滚动**：交换视图的 DOM 改成 `.room-timeline-scroll > .room-swatch`（一个滚动容器里放左侧教室列、顶部刻度行与课节行），`.room-swatch` 用 grid 排 `196px + minmax(960px, 1fr)`；`.room-axis` `position: sticky; left: 0`（横向滚动时教室名留在原位），`.room-time-head` 与 `.room-axis > header` `position: sticky; top: 0`（纵向滚动时刻度与左上角切换按钮留在原位）。页面在交换视图时用 `.rooms-page-swapped` 弹性列占满 `calc(100dvh - 89px)`，表格区 `flex: 1`，实测页面滚动量为 0、表格区自带纵向滚动。
- 左上角（两种视图各在角落）放一个切换按钮 `toggleAxes()`：切换后 `PATCH /api/auth/me` 带 `board_axes`，**跟随登录账号保存**。
- 后端：`users` 表加一列 `board_axes`（`VARCHAR(16) DEFAULT 'rooms'`），`ensure_schema()` 的 `additions` 一并补上（CLAUDE.md 硬性要求）；`serializers.user_dict()` 带上该字段；`PATCH /api/auth/me` 的 `PROFILE_FIELDS` 加 `board_axes`，取值只能是 `rooms` / `swapped`。
- PDF 导出与全屏大屏（`RoomScheduleBoard`）保持原样，不跟着换。

### 3. 小程序轮播图（后台维护 + 公开读取）

- 新增 `backend/app/carousel_service.py`：上传原图在**服务器端居中裁切成 1080×576 的 JPEG**（质量 82），几百 KB 的原图压到 70–130 KB；清单存在 `app_settings.carousel_json`（JSON 数组，每项 `{"id", "url", "caption"}`）。
- 新增接口 4 个：
  - `POST /api/admin/settings/carousel`（multipart：`file` + 可选 `caption`，最多 8 张，原图最大 12 MiB）
  - `PUT /api/admin/settings/carousel`（Body `{ items: [{ id, caption }] }`，数组顺序即显示顺序；清单里没带的旧图会删掉文件）
  - `DELETE /api/admin/settings/carousel/{id}`
  - `GET /api/public/carousel`（公开，小程序取用）
- `app_settings` 加一列 `carousel_json`（`TEXT`），`ensure_schema()` 同步补列；`uploads/carousel` 加入 `PUBLIC_UPLOAD_FOLDERS`，图片由后端直接伺服。
- 前端：新增 `src/pages/admin/settings/CarouselSettings.tsx`（缩略图 + 说明 + 上移/下移/删除 + 多选上传），在「系统设置」里加一栏「小程序轮播图」；新文案补进 `src/lib/adminTranslations.ts`。
- `GET /api/admin/settings` 的响应里带上 `carousel` 清单。

### 4. 验证

- 微信开发者工具自动化实测：四个标签页、引导者页、登录页与课表页截图正常。
- 后台浏览器实测（CDP 截图）：教室总览两种视图都能渲染，交换视图里教室名不随横向滚动跑掉；轮播图页能列出 4 张缩略图并调序；会员档案的 8 个按键在会员信息上方独占一行。
- 上传实测：4 张 300–700 KB 的原图，服务端压成 1080×576 的 76–124 KB JPEG。
- `npm run build` 通过；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（172 个接口）。

---

## 七十五、小程序约课与首页轮播（2026-12-04，第 65 批）

对应需求单 `1204.pdf` 的第 3、4 条（小程序部分）。纯小程序改动，不动后端接口。

### 1. 已预约的团课可直接取消

- `/api/public/sessions` 只回 `booked: true/false`，没有预约 ID；`/api/public/me` 的 `member_booking_dict` 带 `id` + `session_id`，因此**用 /api/public/me 建一张 `session_id → booking_id` 映射**即可，不必改后端。
- 首页与课表页的课程行：已过期 → 「已结束」；已预约（映射里有）→ **「取消」**（`btn-danger`，走现成的 `cancelBooking` + 确认框）；满员 → 「已满」；否则「预约」。

### 2. 课程名点开看介绍

- `session_dict` 已经带完整 `course` 对象（`description` / `description_en` / `duration_minutes` / `price` / `image_url`），小程序直接用，**后端零改动**。
- 新增底部弹层（沿用引导者页那套 `.guide-mask` / `.guide-sheet` 版式）：课程图、名称、教练与教室、时间与时长、简介；没简介时显示一句提示。
- 弹层底部留 170rpx，避免「关闭」按钮被自定义底部导航压住。

### 3. 顶部日期条（勤鸟那套）

- 去掉「日 / 周」分段与周视图，`view` 相关状态、`days` 分组、`findSession()` 的跨视图查找一并删除。
- 上排快捷标签：今天 / 明天 / 后天 + 本周七天（`format.weekStart` 起算）；下排 14 天日期条（`scroll-view` + `scroll-into-view` 自动滚到选中那天）；右端 `<picker mode="date">` 可选任意年月日。
- 左右滑动翻页保留（`onTouchStart` / `onTouchEnd`）。

### 4. 首页不再显示过时的预约

- `home.js` 的过滤条件从 `status === "booked"` 改成 `status === "booked" && !format.isPast(item)`，并按上课时间正序取前 3 条。
- 「我的」页原本就按 `canCancel`（含 `isPast`）分成「即将开始 / 历史」，过期预约落在历史里没有取消按钮，这一半无需改动。

### 5. 首页第二个快捷入口改成「预约」

- `home.wxml` 第 2 项由 `homeBuyCard`（预约卡）改为 `homeReserve`（预约），`bindtap` 指向 `openSchedule`（跳课表页）；`home.js` 里已无用的 `openCards()` 删掉。选卡页仍可从「我的 → 预约会员卡」进入。

### 6. 首页轮播图

- `home.wxml` 顶部加 `<swiper>`（`indicator-dots` `circular` `autoplay` `interval="4500"`），整幅通栏；图片地址用 `absolute()` 拼成绝对地址。
- `home.js` 新增 `loadCarousel()` 调 `GET /api/public/carousel`，取不到就当没有轮播。
- 新增 i18n 词条：`homeReserve`、`schTomorrow`、`schDayAfter`、`schPickDate`、`courseNoIntro`、`minutesUnit`（中英各一份）。

### 7. 验证

- 微信开发者工具自动化实测：首页轮播 4 张图正常显示；课表页日期条（今天/明天/后天 + 周几 + 14 天日期 + 日历选择器）正常；已预约的课右侧出现「取消」；点课程名弹出介绍弹层（芳香音疗，简介与 60 分钟时长都在）。
- 测试数据（临时课节与预约）验证后已从本机库里清除。

## 七十六、会员端教练区一行六位、卡片不再铺介绍（2026-12-04，第 66 批）

对应需求单里「首页教练图片太大、每行放 6 个、教练介绍不要放出来」这条。纯前端改动。

### 1. 教练网格

- `src/pages/PublicHome.tsx`：`teacher-card` 里那段 `<p>{local(teacher.bio, teacher.bio_en)}</p>` 去掉，卡片只留姓名、擅长课程与「查看教练介绍」；完整介绍仍在点开后的 `guide-detail` 弹层里。
- `src/styles.css`：`.teacher-grid` 由 `repeat(4, 1fr)` 改成 `repeat(6, 1fr)`，间距收成 `clamp(14px, 1.6vw, 24px)`；断点同步调整——≤960px 四列、≤700px 两列、≤420px 两列。
- 窄屏原有的 `.teacher-card > p:last-child { display: none; }` 规则随之失效（那段介绍已经不在卡片里了），留着无害。

### 2. 验证

- 浏览器实测：1600px 宽的窗口里一行六位，照片宽度从约 380px 降到约 230px，卡片高度整齐；简介段落在页面上不再出现。
- 图 203（`public/changelog-images/203-public-teachers.jpg`）为会员端教练区的实拍。

## 七十七、小程序引导者列表不再铺教练介绍（2026-12-04，第 67 批）

跟网页版（第 66 批）同步的一处精简，纯小程序改动。

- `miniprogram/pages/guides/guides.wxml`：列表行里那段 `<text wx:if="{{item.bioLabel}}" class="teacher-bio">` 去掉，每行只留照片、姓名与擅长课程；详情弹层（`guide-sheet`）里的简介照旧显示。
- `miniprogram/pages/guides/guides.wxss`：随之失效的 `.teacher-bio` 样式删除。
- 验证：微信开发者工具自动化截图确认列表没有介绍文字；点「详情」后弹层简介仍在（例：「用声音与静默建立可持续的放松练习。」）。
- 小程序已上传 1.0.9（143.2 KB）。

## 七十八、课程取消规则与小程序日期条改版（2026-12-07，第 68 批）

对应需求单 `1207.pdf` 的两条。接口总数仍为 172（未新增接口，`app-config` 加了一个字段）。

### 1. 课程取消规则（后台可配）

- `app_settings` 新增一列 `booking_cancel_cutoff_minutes`（`INTEGER DEFAULT 120`），`models.py` 与 `ensure_schema()` 同步补列；`GET/PUT /api/admin/settings` 带上该字段并校验 0–10080。
- `DELETE /api/public/bookings/{id}`：课节开始时间距今不足该分钟数时返回 `400 开课前 {n} 分钟内不能取消，如需取消请联系前台`；**员工后台的取消走的是预约名单那条链路，不受影响**。
- `GET /api/public/app-config` 增加 `cancel_cutoff_minutes`，客户端据此提前把按钮置灰并提示。
- 前端：`GeneralSettings.tsx` 在「预约与提醒规则」下面新增「课程取消规则」面板（`NumberInput`，0–10080，默认 120）；`PublicHome.tsx` 取一次 `app-config`，进入取消时限的预约显示「不可取消」。

### 2. 小程序日期条合成五个按钮

- `miniprogram/pages/schedule/schedule.wxml` / `.wxss`：上排快捷标签与下排日期号两行合成一行，每格里上面是「今天 / 明天 / 后天 / 周几」、下面是日期号（对齐勤鸟的做法）。
- `schedule.js`：`buildDateBar()` 生成 **5 项——以选中的日期为中心左右各两天**（不早于今天），标签按「今天 / 明天 / 后天」与周几来写；选日期（点条上、点日历里、左右滑动）后都会重建这一排，于是选中项始终居中。
- **日期条不再横向滚动**：改成普通 `view`（五个格子平分宽度），左右滑动交给页面自己的翻页手势，`scroll-into-view` 与 `data-strip` 的手势屏蔽一并去掉。
- **往后没有上限**：日期条与日历都不设上限，只有往回被今天卡住。
- **换掉原生日期选择器**：`<picker mode="date">` 不好用（iOS 上是三列滚轮，表头「取消 / 标题 / 确定」由系统绘制、无法加自定义按钮），改为**自建月历弹层**：`openCalendar()` / `buildCalendar()` / `calPrevMonth()` / `calNextMonth()` / `pickCalendarDate()`，日历格 `date < today` 一律置灰且不可点，上个月的箭头在本月时置灰。
- 「今日」快捷键按反馈撤掉了（`goToday()` 与 `.date-today` 样式一并删除）。
- **手指在日期条上拖动不会误翻页**：`onTouchStart` 记录触点是否落在日期条（`data-strip="1"`），落在上面就不触发翻页手势。
- **只能选今天及以后**：自建日历里过去的日期置灰不可点；`shiftBy()` 翻页时以今天为左边界，滑不到昨天。
- `format.js` 新增 `minutesUntil(session)`，首页与课表页据此算每节课能不能取消（`canCancel`）。
- i18n 新增 `schCancelNotAllowed`、`cancelCutoffNote`（中英各一份）。

### 3. 验证

- 后端：临时排一节 55 分钟后开的课，预约后取消返回 `400 开课前 120 分钟内不能取消，如需取消请联系前台`；明天的课照常可取消。测试数据已从本机库清除。
- 小程序：开发者工具自动化实测，日期条为「今天 7 / 明天 8 / 后天 9 / 周四 10 / 周五 11」五个固定按钮，选中后按钮不位移；`app-config` 返回 `cancel_cutoff_minutes: 120`。
- 后台：浏览器实测「课程取消规则」面板显示在「预约与提醒规则」正下方。

## 七十九、教室总览拖动改约、结账方式词典与挂账、会员导出细化、教室安排长图（2026-12-09，第 69 批）

对应需求单 `1209.docx` 的四条。接口总数 172 → 180（新增 8 个）。

### 1. 教室总览拖动改约（纯前端，复用既有 PATCH）

- 新增 `src/lib/useRoomDrag.ts`：指针按下后监听 window 级 `pointermove` / `pointerup` / `pointercancel`，移动不足 6 像素算点击；用 `document.elementsFromPoint` + `closest("[data-room-slots]")` 找指针下的教室格子，两种视图（纵向教室列 / 交换后的教室行）靠 `data-axis` 区分，时间按 **15 分钟吸附**并夹在 07:00–23:00 之间。
- 拖动中渲染 `.room-drag-ghost` 浮动标签（教室 · 新时间 · 名称）；松手回调 `onMove`，`RoomsPage.tsx` 发 `PATCH /api/admin/sessions/{id}` 或 `PATCH /api/admin/room-reservations/{id}`，只带 `room_id` / `start_time` / `end_time`——**预约名单原样跟着走，不是删了重排**；冲突由后端 `_validate_session` 拦下并返回中文 `409`。
- 拖完松手会紧跟一次 `click`：`wasDragged()` 在 300 毫秒内吃掉这次点击，不会误开编辑弹窗。
- 纵向视图的色块加了 `onTouchStart` 的 `stopPropagation`，避免和 `useSwipeNavigation` 的左右滑动翻日期打架。

### 2. 结账方式（支付方式）词典 + 挂账

- 新表 `payment_methods`（`models.py`，由 `create_all` 建）：`code`（稳定键）/ `name` / `name_en` / `description` / `sort_order` / `active` + 软删除；新服务 `backend/app/payment_service.py` 照 `category_service` 的做法做进程内缓存（`ensure_seed` / `load_cache` / `refresh_cache` / `dropdown_options` / `resolve`），缓存查不到时回退静态表，老数据不会显示成裸 code。
- 启动时 `main.py` 调 `load_payment_cache(db)`：空表写入 14 条种子（改造前写死的 13 种 + 新增的 `on_account` 挂账）。
- 保留字 `on_account` / `fitness_member` / `all` 不允许新建；`is_known()` 额外放行「历史流水里已经在用的写法」，财务改勤鸟导入的老流水不会被拒。
- **挂账口径**：新建与改单两条路径都强制 `cash_basis=False`（`admin_finance.py` 的 `manual_transaction` 与 `update_manual_transaction`），前端 `EntryOptionsFields` 收到 `onAccount` 后把「入流水」置灰并给出说明。
- 四个接口 `GET/POST/PATCH/DELETE /api/admin/payment-methods` 放在 `admin_settings.py`；读取用 `require_payment_methods_view = require_capability_any("finance.view", "products.view", "settings.view", "members.view", "bookings.view", "reports.view")`，写入 `settings.write`；`deps.py` 的 scope 映射补 `settings:write`；回收站登记 `payment-methods`（`RESOURCE_MODELS` / `RESOURCE_LABELS` / `_title` / `_subtitle` + `RESOURCE_CAPABILITIES` + 前端镜像 + `RecycleBinSettings`）。
- 报表、导出、小票、PDF 与会员导出里的结账方式名字统一改为先查词典（`resolve_label` / `label` / `name_en`）。
- 前端：新增 `src/lib/paymentDictionary.ts`（`loadPaymentDictionary` / `usePaymentMethods`）、`src/pages/admin/settings/PaymentMethodSettings.tsx` 与「系统设置 → 支付方式」页签；`financeCopy.ts` 增加词典缓存与 `isOnAccount`；`BookingsPage` / `ReportsPage` / `FinancePage` / `MemberProfileDrawer` 的下拉与筛选全部改用词典。

### 3. 会员导出按卡课产品细化 + Excel 表头筛选

- 新接口 `GET /api/admin/export/members/options`（`require_members_view`，API Key 需 `members:write`）：`export_service.member_product_options()` 给出每个卡课产品的 `valid_members` / `all_members`。
- `GET /api/admin/export/members.xlsx` 新增 `products`（产品 id 多选，与 `categories` 取交集）与 `active_only`（默认 `true`）。
- **「有效卡」统一到 `card_state.card_display_status()`**：只有「正常」与「未激活」算有效，已过期 / 已用完 / 已销卡 / 已升卡 / 请假停卡中一律剔除；产品清单用同一口径（`SimpleNamespace` 装列查询结果后复用同一个判断）。
- 卡种统计按**会员 + 产品**去重（`seen_products`），修掉「卡张数比人多」；统计页附「统计口径 / 失效卡 / 照片」三行说明。
- 「会员列表」与「卡种统计」两张表都设 `auto_filter.ref`（配合冻结首行）；通用 `sheets_to_workbook` 也一并开启表头筛选。
- 前端 `MembersPage.tsx`：导出对话框改为按卡种分组的产品多选（全选 / 清空），默认勾选除「单次 / 单节 / 体验」外的全部产品，并新增「只算有效卡」开关。

### 4. 教室安排导出：PDF 一页纸 + 长图 + Excel

- 新增 `backend/app/room_overview_service.py`：`collect()` 把排课与教室占用统一成 blocks，`table_rows()` / `subtitle()` 供 PDF 与 Excel 共用；`room_overview_image()` 用 Pillow 画**不分页长图**（教室一行、07:00–23:00 横排、圆角色块带时间与名称、底部图例），中文字体复用 `pdf_fonts._candidates()`。
- `pdf_service.branded_table_pdf()` 增加 `compact` 与自动缩放循环：依次用 (7.5, 4) → (5.5, 2) 的字号 / 行距重建文档，直到 `onLaterPages` 不再被调用（= 只有一页）；教室安排 PDF 改为 `compact=True` 且不印抬头合计色带。
- 新接口 `GET /api/admin/rooms/overview.png` / `.jpg` / `.xlsx`（`require_catalog_view`，API Key 需 `schedule:write`）；前端「导出安排」由单个按钮改成四选一下拉。

### 5. 验证

- `npm run build`（`tsc -b`）通过。
- 后端冒烟（临时库 `.shot/smoke.db`，38998 端口）：词典 14 条含 `on_account`；保留字与非法 code 返回中文 `400`；挂账在**新建**与**改单**两条路径上 `cash_basis` 均为 `false`；未知结账方式返回「请先在「系统设置 → 支付方式」中新增该方式」；导出产品清单与 `members.xlsx`（两张表均有 `auto_filter`）；`overview.pdf` 1 页、PNG / JPG / XLSX 均 200；`PATCH /api/admin/sessions/{id}` 改教室与时间成功，撞车返回 `409 教室时间冲突：健康评估 14:00-15:00`；`required_api_key_scope` 核对无误。测试数据全部在临时库，本机生产级库未写入。
- 浏览器（CDP，`.shot/shot_batch69.py`，前后端跑在临时库上）：支付方式页签、挂账锁住「入流水」、导出对话框的产品多选、导出菜单、拖动中的浮动标签、长图成图均已截图（图 207–212），松手位置在表格外，未产生改约请求。

### 6. 文档

- `docs/API.md`：新增 13.12（会员导出产品清单）、第 20 章（结账方式词典，4 个接口）、第 21 章（教室安排长图与 Excel，3 个接口）；13.11 补 `products` / `active_only` / 表头筛选 / 有效卡口径；17.1 补「固定一页」；1.4 / 1.5 补词典读取能力与敏感只读 scope；接口总数 172 → 180。`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（21 章 / 180 个接口）。
- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`、`public/changelog-details.html`（新增 BATCH 69 章节与概览块，图 207–212）、`src/lib/changelog.ts`（`API_ENDPOINT_COUNT` 172 → 180、`APP_RELEASE_DATE` → 2026-12-09）同步。
- `public/help.html`：补「系统设置 → 支付方式」、教室总览拖动改约、导出安排菜单与会员导出按产品勾选的操作说明。


## 八十、短信发送状态判定修正、历史回填与日志手机号脱敏（2026-12-12，第 70 批）

对应线上反馈：生产环境的短信日志把「网关已受理并下发」的短信记成 failed，且日志里带明文手机号。接口总数不变（180）。

### 1. 发送成功判定（`backend/app/sms_service.py`）

- `provider_error(result)` 改为只看三件事：缺 `code` → `missing_code`；`code != 0` → `code_not_zero`；缺 `msg_id` → `missing_msg_id`；否则返回 `None`（= 已发送）。**回包里的 `failed_data` 不再参与判定**——欣欣云会把它当作拦截码备注附在成功回包里，现场核对过这类短信会员都收到了。
- 新增 `gateway_note(provider_json)`：从回包里取出 `failed_data` 的拦截码（去重后用「、」连接）供日志展示；解析不了或没有就返回空串。
- `deliver()` 用新判定写 `status` / `reason`；`POST /api/admin/sms-settings/test` 同步改用 `provider_error`（原来按 `failed_data` 判失败）。

### 2. 历史记录回填（`backend/app/data_fixes.py`）

- 新增 `_fix_sms_logs(db)`，在 `apply_data_fixes()` 里紧跟 `_fix_validity_dates` 之后调用：筛出 `status="failed"` 且 `reason in ("failed_data", "provider_error")` 的行，回包能解析成 dict 且 `provider_error(data) is None` 的改回 `sent` / `ok`；`code≠0` 与 `reason="exception"` 的行不动。幂等，解析失败直接跳过，**不会阻塞启动**。
- **线上需要重启后端**才会执行这次回填。

### 3. 日志手机号脱敏（`backend/app/utils.py` + `routers/admin_settings.py`）

- `mask_phone()`：保留前 3 位与后 4 位，中间 4 位换成 `*`（`180****9098`）；`mask_phones_in_text()` 用 `(?<!\d)1\d{10}(?!\d)` 只认 11 位、以 1 开头的号码，避免误伤 `msg_id` 之类的长数字。
- `GET /api/admin/logs?kind=sms` 的 `phone` / `content` / `provider_json` 一律过脱敏，并新增 `provider_note` 字段；**搜索 `q` 仍按明文手机号匹配**，输入完整号码照样查得到。

### 4. 前端与文档

- `src/pages/admin/settings/LogsSettings.tsx`：「原因」单元格下面补一行「网关回执备注：WL.BSC」；短信日志的筛选条加一句「手机号已脱敏显示，查询时仍可输入完整号码」。
- `docs/API.md`：11.5 补 `provider_note` 与脱敏说明，11.6 补「发送成功的判定」；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（21 章 / 180 个接口）。
- `public/help.html`：短信通知一节新增「短信日志：怎么算成功、手机号为什么打码」说明块，并把 `data-search` 关键词补上「发送日志 / 状态 / failed_data / 备注 / 脱敏 / 打码 / 手机号」。

### 5. 验证

- 临时库 `.shot/sms.db`（38997 端口，未碰本机生产级库）：`provider_error` 五种回包判定正确；日志接口返回 `phone=180****9098`、`provider_json` 里的号码同样打码、`provider_note='WL.BSC'`；`apply_data_fixes()` 之后「code=0 + failed_data」那条变成 `sent/ok`，`code=10208` 与 `exception` 两条保持 `failed`；按完整号码查询 `total=1`。
- `npm run build`（`tsc -b`）通过。


## 八十一、私教与评估显示预约者姓名、取消预约连同删除排课、会员卡专属权益（2026-12-13，第 71 批）

对应 1213 需求单的四条：私教预约界面看不到预约者姓名、从教室总览进「编辑排课」看不出是谁订的、取消 1 对 1 预约后排课与教室仍被占用、会员年卡想加「量子时光波咨询（30分钟）」这门课的权益（赠课 / 课程包内含多少节）。评估预约同理。接口总数 180 → 183。

### 1. 预约者姓名（`routers/admin_schedule.py` + 前端两处）

- 新增 `GET /api/admin/sessions/{session_id}/bookers`（`bookings.view`，API Key 走 `read`）：返回这节课未取消、未进回收站的预约者 `{ booking_id, member_id, name, name_en, phone, status }`，按 `booked_at` 升序；排课不存在或已回收返回 `404`「排课不存在」。必须声明在 `POST /sessions` 之前的位置无关紧要，但 `POST /bookings/{booking_id}/cancel-with-session` 必须声明在通用的 `POST /bookings/{booking_id}/{action}` **之前**。
- `src/pages/admin/BookingsPage.tsx`：`private` / `assessment` 列表把「可约人数」列换成**普通 `<th>预约者姓名</th>`**（1 对 1 排序无意义，不再用 `SortableTh`），单元格显示 `bookerNames(session).join("、") || "—"`，仍然可点开名单；搜索框的过滤条件加上 `bookerNames(session).join(" ")`。
- `src/components/SessionEditor.tsx`：新增只读 `Field`「预约者姓名」（`span-two`，在备注之后），打开排课时拉一次 `/bookers`，没有排课时清空；已取消的预约不显示。

### 2. 取消 1 对 1 预约并删除排课

- 新增 `POST /api/admin/bookings/{booking_id}/cancel-with-session`（`bookings.write`，API Key 走 `bookings:write`）：`transition_booking(..., "cancel")` → 校验这节课没有其它有效预约 → `move_to_recycle(db, "sessions", ...)`。**教室占用是由 `status="scheduled" AND deleted_at IS NULL` 的排课推导出来的**，所以排课进回收站后教室自动释放。`SCHEDULE_WRITE_LOCK` 是 `RLock`，嵌套安全。
- 校验：非 `private` / `assessment` 返回 `400`「只有 1 对 1 的私教 / 评估排课可以连同排课一起取消」；已消课或已爽约返回 `400`「该预约已消课或已爽约，不能删除排课；请先取消签到」；还有其它有效预约返回 `400`「这节课还有其它有效预约，不能删除排课」；预约已 `cancelled` 时仍可调用（只删排课）。
- 前端：名单里的「取消」按 `canCancelWithSession()` 决定是否带出连删选项（1 对 1、该预约是唯一有效预约、状态为 `booked`）；确认框改成三个纵向按钮（`logout-confirmation-actions stacked`）：**「取消预约并删除排课」**（危险、默认）/「只取消预约，保留排课」/「返回」。成功后提示「…的预约已取消，排课已移入回收站并释放教室（需要时可在回收站恢复）」。

### 3. 会员卡专属权益（指定某一个卡课产品）

- `utils.valid_benefits`：分项权益允许带 `product_id` / `product_name`；`course_type` 退化为展示用类别。空值 / `0` / `"0"` / `False` 视为未指定并清掉这两个字段。
- `card_service.resolve_benefits(db, value)`：校验后按**卡课产品**回填 `product_name` 与 `course_type`（不信前端传来的名字），产品不存在或已删除返回 `400`「权益指定的卡课产品 #N 不存在，请重新选择」。`create_product` / `update_product` / 卡 `adjust` 三处改用它。
- `card_service.sync_benefit_product_names(db, product)`：卡课产品改名时，用 `LIKE '%"product_id": <id>%'` 预筛 `card_products` 与 `member_cards`，把引用它的权益快照一起改掉；`routers/admin_finance.update_product` 在 `name` 变更时调用。
- 新增 `GET /api/admin/products/options`（任一能力 `products.view` / `catalog.view`，API Key 走 `read`）：返回未删除的卡课产品 `{ id, name, name_en, category, total_sessions, validity_days, active }`，按类别、排序编号、编号排序；「添加权益 → 指定产品」与课程编辑的「关联卡课产品」共用。
- `courses` 新增 `product_id`（`models.py` + `database.ensure_schema` 的 `additions` 两处都改）：课程关联的卡课产品；`serializers.course_dict` 带出 `product_id`；`admin_schedule` 的新建 / 修改课程接受 `product_id`，产品不存在返回 `400`「关联的卡课产品不存在，请重新选择」。
- `booking_service` 新增 `normalize_name`（去空白、全角括号转半角、小写、中文数字转阿拉伯数字）、`_benefit_key`（`product:<id>` 或 `course_type`）、`_product_benefit_rank`（课程关联的产品对得上 `-2` / 课程没关联产品时按名称归一化对得上 `-1` / 不匹配 `None`；课程一旦关联了产品就只认产品，同名的课不误扣）、`_benefit_match`。`find_available_card` / `has_available_entitlement` / `_card_quantity_for` / `_card_usable` / `_category_rank` / `_card_reject_reason` / `_no_entitlement_hint` / `consume_booking` / `restore_consumption` 全部新增 `course: Course | None = None` 并透传 `session.course`。
- 语义：**专属权益优先级最高**，扣减后 `consumed_type = "benefit:product:<id>"`，撤销签到按 `_benefit_key` 原路返还；**不会被其它课程核销**；**次数用完（`quantity <= 0`）自动让位**给卡上其它适用权益或会员的其它卡。类别权益的既有语义（自有产品类别优先、再看分项类别）保持不变。
- `_card_reject_reason` 补充拒卡原因：专属权益用完返回「专属权益「X」剩余次数不足」；课程对不上时返回「专属权益「X」只适用于指定的课程」（卡上还有类别权益时把类别原因一并带上）。
- `member_export_service._card_benefits` 的标签优先取 `product_name`。

### 4. 前端权益选择

- `src/types.ts`：`Benefit` 改为 `product_id?` / `product_name?`；`Course` 增加 `product_id?`。
- `src/lib/financeCopy.ts`：`benefitKey(benefit)`（`product:<id>` 或 `course_type`）与 `benefitLabel(benefit, local)`（专属权益显示产品名，兜底「指定产品」；普通权益改用 `categoryLabel`，与卡课产品的分类同一套名称）。
- `src/pages/admin/ProductsPage.tsx`：新增 `productOptions` 状态，启动时拉 `/api/admin/products/options`；权益行改成**「先类别 → 联动产品」**——左边原生 `<select>` 选类别（取自类别词典，去掉年卡 / 组合套餐），右边 `<input list>` + `<datalist>` 只列该类别下的卡课产品（**不占弹窗空间**，建议列表由浏览器自带层弹出，产品再多也不用翻长下拉）。类别比较走 `canonicalCategory`（历史 `assessment` / `package` 归并）。`changeBenefitType` 换类别时清掉已选产品；`changeBenefitProduct` 在输入正好等于某个产品的中 / 英文名时记下 `product_id` + `product_name`，否则只把文字留在框里并加 `.benefit-product-typing` 描边；`settleBenefitProduct`（失焦）若只模糊命中一个产品就自动选中，否则清空输入＝该类别下全部课程。保存时 `product_id` 为空则不带 `product_name`（与后端「未指定产品」一致）。
- `src/pages/admin/CoursesPage.tsx`：课程表单新增「关联卡课产品」下拉（按产品类别分 `optgroup`，停用产品带标注），列表与卡片显示关联的产品名；保存时 `product_id` 为空传 `0`。
- `src/styles.css`：`.benefit-editor > div` 基础规则与 700px / 960px 媒体查询同步改成 5 列（类别 / 课程 / 次数 / 不限次 / 删除），新增 `.benefit-editor input.benefit-product-typing` 描边。
- `src/components/MemberProfileDrawer.tsx`：剩余次数的 key 与提交 payload 改用 `benefitKey`，摘要用 `benefitLabel`。
- `src/pages/PublicHome.tsx`：会员端卡权益标签显示 `product_name`（key `product-<id>`）。
- `src/lib/adminTranslations.ts`：「指定产品」的英文。

### 5. 文档

- `docs/API.md`：新增 8.34（排课预约者名单）、8.35（取消预约并删除排课）、9.17（卡课产品选项），第 8 章 33 → 35、第 9 章 16 → 17；2.3 补 `Course.product_id`；2.4 补「专属权益（指定卡课产品）」说明；8.9 补专属权益匹配与拒卡提示；8.14 / 8.15 补课程关联产品；9.2 / 9.3 / 6.6 补 `product_id` 回填；1.5 的 `bookings:write` 补「取消预约并删除排课」；接口总数 180 → 183。`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（21 章 / 183 个接口）。
- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`（本章）、`public/changelog-details.html`（BATCH 71 章节、概览块与目录项；ENDPOINTS 183、批次 71）、`src/lib/changelog.ts`（`API_ENDPOINT_COUNT` 180 → 183、`APP_RELEASE_DATE` → 2026-12-13）同步。
- `public/help.html`：私教预约列表、编辑排课、取消确认框、「添加权益 → 先选类别、产品框输入卡课产品名检索（留空＝全部此类课程）」与「课程编辑 → 关联卡课产品」的操作说明。

### 6. 验证

- 临时库 `.shot/b73.db`（38997 端口，脚本 `.shot/smoke73.py`，未碰本机生产级库）：
  - 产品选项：`GET /api/admin/products/options` 返回 3 个卡课产品；课程列表带出 `product_id`；课程关联不存在的产品返回 `400`「关联的卡课产品不存在，请重新选择」。
  - 专属权益：关联到产品「量子时光波咨询（三十分钟）」的课程签到 → `consumed_type=benefit:product:1`、卡权益 `remaining` 2 → 1；撤销签到原路返还；关联到别的产品的「1:1私教」签到被拒，提示「专属权益「量子时光波咨询（三十分钟）」只适用于指定的课程」。
  - 只认产品：课程名与产品名相同但关联了别的产品时同样被拒（不按名称兜底）；没关联产品且同名的课程按名称兜底扣专属权益。
  - 类别权益照常：团课签到 `consumed_type=benefit:group`，次数 5 → 4。
  - 让位与优先级：专属权益 1 次用完后，同一门课再签到落到 `benefit:private`（3 → 2），另一门私教课同样扣 `benefit:private`。
  - 产品改名后，产品与会员卡里的 `product_name` 快照同步；权益指定不存在的产品返回 `400`「权益指定的卡课产品 #999999 不存在，请重新选择」。
  - 回归：预约者名单返回 1 条；`cancel-with-session` 返回「预约已取消，排课已移入回收站并释放教室」。
- CDP 实测界面（`.shot/shot_b73.py`，截图 `.shot/b73-*.png`）：
  - 权益行：类别下拉与卡课产品同一套分类（团课 / 私教/评估 / 工作坊 / 培训课 / 企业课 / 杂项，无年卡）；切到「私教/评估」后 datalist 只剩该类别的产品；真实点击输入「量子」带 `.benefit-product-typing` 描边，Tab 失焦后自动选中唯一命中的产品；保存得到 `{"course_type": "private", "product_id": 1, "product_name": "…", "quantity": 1}`；重新打开编辑时产品框回显产品名。
  - 课程库：编辑课程弹窗出现「关联卡课产品」下拉（按产品类别分组），选中保存后列表与卡片显示「关联 量子时光波咨询（三十分钟）」，接口返回 `product_id=1`。
- `npm run build`（`tsc -b`）通过。

---

## 八十二、手机网站会员端对齐微信小程序（2026-12-15，第 72 批）

会员端原本有两套前端：微信小程序（`miniprogram/`，4 个底部 tab、8 个页面）与手机浏览器打开的 H5（`src/pages/PublicHome.tsx`，单文件整页 + 5 项底部导航，首页是营销 hero）。这一批在**手机视口（≤700px）**把 H5 的页面结构、导航、卡片样式、文案与按钮位置整体换成小程序的界面；电脑视口仍渲染原来的 `DesktopHome`，桌面逻辑零改动。**后端无改动，接口总数仍为 183。**

### 1. 架构：按视口分流 + 内存页面栈

- 新增 `src/lib/useCompact.ts`：`useState(() => window.matchMedia("(max-width: 700px)").matches)` + `change` 监听，导出 `COMPACT_QUERY`，注释注明必须与 `mobile.css` 的断点一致。
- `src/pages/PublicHome.tsx` 只改三处：原 `export function PublicHome()` 改名 `DesktopHome`（逻辑一行未动，`mePanel()` 弹窗照旧服务桌面）；文件末尾新增 `export function PublicHome() { return useCompact() ? <MobileSite/> : <DesktopHome/>; }`；删掉已不可达的手机专用分支（`MobilePage` 类型、`mobilePage` state、`goPage`、`data-mobile-page`、底部 `.mobile-bottom-nav` JSX、`.me-signin` 块）。`seatStatus` / `shiftMonth` 移到 `src/pages/public/mobile/shared.ts` 由两边 import（`monthStart` / `monthEnd` 仍留在本文件）。
- 不用真实路由：`MobileSite` 用 `tab`（`home` / `schedule` / `me` / `settings`）+ `stack: SubPage[]`（`login` / `code` / `cards` / `guides`）管理页面；栈顶存在时渲染二级页、显示返回箭头并隐藏 tabBar。登录续办（待预约的课 / 待提交的卡申请 / 回到受保护页 / 回到某个 tab）靠 `resume` 跨页传递，浏览器后退不会把会员带出站点。
- `requireLogin(resume)` / `completeLogin(resume)`：未登录点预约或下单先推登录页，登录成功后 `pop()` 再执行 `resume`。
- 数据刷新：`bootstrap` / `branding` / `carousel` / `app-config` 首次挂载拉一次；`/api/public/me` 在 tab 切换、push / pop、`visibilitychange` 回到前台，以及预约 / 取消 / 下单 / 签到成功后重拉（`refreshMe`）；sessions 由首页 / 课表按日期自己拉。
- 登录态失效：监听 `wellness:unauthorized` 且 `detail === "member"` → 清 `me`、toast「登录已过期，请重新登录」、推登录页（不靠中文正则判定）。`src/lib/api.ts` 的 `downloadFile` / `viewFile` 在 401 且带 token 时也调 `handleUnauthorized(tokenKind)`。

### 2. 新增文件（`src/pages/public/mobile/`，共 2164 行）

- `shared.ts`：类型（`MobileTab` / `SubPage` / `Resume`）与纯函数——`seatStatus` / `shiftMonth`、`bookingButtonState()`（6 态：已结束 / 已签到 / 取消 / 不可取消 / 已满员 / 预约）、`canCancelBooking`、`cardStatusLabel` / `cardRemainingText` / `cardValidityText`、`benefitLines`、`splitSpecialties`、`maskPhone`、`mapHref`、`bookingCopyText`、`dateBarCells` / `monthCells`、`upcomingBookings` / `historyBookings`、`courseTypeLabel` / `bookingStatusLabel` / `orderStatusLabel`。
- `api.ts`：会员端请求封装，全部显式 `tokenKind: "member"`。
- `MobileContext.tsx`：`MobileCtx` + `useMobile()`（`lang` / `mt` / `mpick` / `bootstrap` / `branding` / `carousel` / `me` / `cutoff` / `signedIn` / `refreshMe` / `goTab` / `push` / `pop` / `requireLogin` / `toast`）。
- `MobileSite.tsx`（根组件、页面栈、toast、401 监听、首次访问按 `navigator.language` 自动切英文——仅当 localStorage 没有 `wellness_language`）、`MobileNavBar.tsx`、`MobileTabBar.tsx`。
- 四个 tab 页：`MobileHome.tsx`（轮播 + 深绿四宫格 + 今日安排 + 我的预约）、`MobileSchedule.tsx`（五格日期条 + 日历弹层 + 每节课一张卡 + 整页左右滑）、`MobileMe.tsx`（个人信息 / 我的预约 / 我的卡 / 卡预约四段）、`MobileSettings.tsx`（场馆导航与拨号、语言、软件版本、登录 / 退出、员工后台）。
- 四个二级页：`MobileLogin.tsx`（手机号 + 短信验证码，无微信授权）、`MobileCode.tsx`（签到码 + 次要位置「扫课程码签到」）、`MobileCards.tsx`（卡预约）、`MobileGuides.tsx`（引导者列表 + 详情弹层）。
- `MobileSessionRow.tsx`（首页 / 课表共用的课程行）、`MobileSheets.tsx`（`ConfirmSheet` / `CourseIntroSheet` / `GuideDetailSheet` / `MonthPickerSheet`，都复用 `Modal`）、`mobile.css`。
- `src/lib/mobileI18n.ts`：小程序 `utils/i18n.js` 的中英词条整表移植（ZH / EN 各 240 键，`EN: Record<MKey, string>` 让 tsc 强制不缺键）、`mt(key, lang, vars?)`（`{n}` 插值）、`mpick(zh, en, lang)`、`MOBILE_TAB_BAR`、`WEEK_LABELS`；删掉只在微信 API 里有意义的键。

### 3. 修改文件

- `src/types.ts`：`MemberMe` 补 `vouchers: ExperienceVoucher[]`（后端 `/api/public/me` 早已返回）；`Venue` 补 `venue_latitude?` / `venue_longitude?`。
- `src/lib/api.ts`：`downloadFile` / `viewFile` 的 401 处理（见上）。
- `src/lib/date.ts`：纯新增 `addMonths` / `monthLabel` / `dateLabel` / `dateTime` / `minutesUntil` / `isPast`，不改已有导出。
- `src/lib/useSwipeNavigation.ts`：加可选第三参 `{ distance?, ratio? }`，默认仍是 55 / 1.35（桌面不变），手机传 `{ distance: 60, ratio: 1.4 }`。
- `src/components/UI.tsx`：`IconName` 增加 `sliders` / `pin` / `copy`（只加 SVG 路径）。
- `index.html`：viewport 加 `viewport-fit=cover`，`env(safe-area-inset-*)` 生效。
- `src/lib/changelog.ts`：`APP_VERSION` → `1.2.0`、`APP_RELEASE_DATE` → `2026-12-15`、新增 2026-12-15 发布记录（设置页显示的版本号要与文档一致）。

### 4. 样式

- `mobile.css` 全部规则写在 `@media (max-width: 700px)` 内、`.m-` 前缀；覆盖复用组件时写成 `.m-app .modal …` 这类后代选择器，桌面不受影响。已核对括号平衡、无顶层规则泄漏、无 `content-visibility`。
- 尺寸按 390px 视口换算（1rpx ≈ 0.52px：22 → 11.4 … 400 → 208、460 → 239），1rpx 边框统一 `1px`；不做 `100vw/750` 等比放大（700px 宽设备上字号会失真）。
- 令牌只在 `.m-app` 上覆盖 `--pine-700: #2c5f4f`、`--sage-300: #b9cbbd`，`:root` 与主题变量不动。
- 组件照 `miniprogram/app.wxss`：`.m-wrap` / `.m-wrap-tab` / `.m-card` / `.m-card-title` / `.m-list-item` / `.m-btn`（primary / outline / ghost / danger / sm / block）/ `.m-input` / `.m-tag` / `.m-empty` / `.m-notice` / `.m-navbar` / `.m-tabbar` / `.m-sheet` / `.m-segmented` / `.m-datebar` / `.m-month-sheet` / `.m-quick-card` / `.m-carousel`（208px）/ `.m-qr-box`（239px）。
- 安全区：`.m-navbar` 顶部、`.m-tabbar` 与 `.m-wrap-tab` 底部都加 `env(safe-area-inset-*)`；toast 复用 `.public-notice`，手机端覆盖 `bottom: calc(64px + env(safe-area-inset-bottom))`。

### 5. 行为：不照抄小程序的缺陷

- 不限次卡（`total_sessions === null`）显示「不限次」，不出现 `剩余 null / null 次`。
- `start_pending` 的卡显示「开卡日期待定 · 有效期至 X」。
- 「待上课程」只列 `booked` 且未开课的预约，**已签到的归入历史记录**。
- 进入取消时限的预约显示「不可取消」并禁用（小程序「我的预约」没做这个判断）。
- 登录态失效按 401 事件判定，不靠中文正则。
- 网页版独有功能保留在次要位置：签到码页底部的「扫课程码签到」、预约行的「加入日历」、头像裁剪与删除照片、课表日期条下方的日 / 周 / 月分段（默认日）。

### 6. 文档

- `public/help.html` 会员章节（中英 `data-zh` / `data-en` 同步）：底部导航改 4 个 tab、引导者 / 卡预约改二级页、新增设置页、预约确认与体验券与卡状态说明；登录、找课、取消、签到、购卡各步骤都写成「电脑版 / 手机端」两套说法；`#member` 的 `data-search` 补「设置 体验券 引导者 签到码 底部导航 … settings voucher」。已校验标签平衡（li 220/220、span 154/154、ul 18/18、ol 30/30、div 87/87、section 3/3、article 45/45、details 32/32）。
- `public/changelog-details.html`：目录项 `#batch-1215`、BATCH 72 概览块、详情章节（`#batch-1215`，A1–A6）、ENDPOINTS 说明改为「第 72 批未新增接口」、FIXES 71 → 72、hero-note 改「72 个交付批次」。
- `docs/CHANGELOG_CLIENT.md`（更新周期到 2026-12-15、更新范围追加一项、顶部新增 2026-12-15 一节）、`docs/CHANGELOG_DEVELOPER.md`（本章）。

### 7. 验证

- `npm run build`（`tsc -b` strict + `noUnusedLocals` + `noUnusedParameters`）通过。
- 临时库 `.shot/m72.db`（`DATABASE_URL=sqlite:///D:/AI/WellnessBooking/.shot/m72.db`，38734 端口，`SMS_DEV_MODE=true` / `LOGIN_DEMO_CREDENTIALS=1` / `SEED_DEMO_DATA=true`；**未碰 `backend/data/wellness.db`**），CDP 390×844 `mobile: true` 断言全部通过：
  - 首页：`.m-navbar` 底色 `rgb(23, 63, 53)`；`.m-tabbar` 恰好 4 项 `['首页','课表','我的','设置']`；无 `.public-header`；轮播高 208px；四宫格 4 格。
  - 课表：日期条 5 格且无早于今天的日期；月历可开、过去日期置灰；每节课一张卡。
  - 我的：4 段分段；待上课程不含已签到；年卡显示「不限次」；待定卡显示「开卡日期待定」；共享卡带标记；体验券卡渲染。
  - 设置：`tel:` href 正确；切英文后 tabBar 文案跟着变。
  - 二级页：引导者详情可开可关；登录页无微信按钮；签到码框 [239, 239] 且倒计时递减；卡页权益行非空。
  - 401：无效 token → 提示并跳登录页；未登录点预约 → 登录后自动续办成功。
- 桌面回归（1440×900，`.shot/m72_desktop.py post`）：`.public-header` 存在、`.mobile-bottom-nav` 为 `display: none`、「我的」仍是 5 个 tab 的弹窗、周视图 `week cells: 7`、hero 图正常；`tall-home.png`（1440×4200 视口截图）与基线一致。
  - **截图工具注意**：CDP `Page.captureScreenshot` 带 `captureBeyondViewport: true` 时，Chrome 会把视口瞬间压成 1×1 再恢复，触发 `matchMedia("(max-width: 700px)")` 翻转 → `MobileSite` 挂载、`DesktopHome` 卸载 → 恢复后 `DesktopHome` 全新重挂载，截到的就是刚挂载的空态。这是截图工具的假象（真实浏览器不会把视口变成 1×1），要截全页请用高视口 + 普通视口截图。

---

## 八十三、电脑版页头二维码与语言短名称（2026-12-15，第 73 批）

电脑版页头右上角原来只有语言切换与「会员 / 登录」两个元素，没有任何把电脑上的会员引到手机上的入口。这一批在语言切换旁边加了一个常驻二维码（内容是站点根地址，手机扫码后按视口自动进 `MobileSite`），点击弹出大码面板，可复制链接或保存二维码图片；语言切换按钮改用短名称腾出位置。**后端无改动，接口总数仍为 183。**

### 1. `src/components/QrCode.tsx`（小重构，对外行为不变）

- 抽出导出函数 `qrDataUrl(value)`：`import("qrcode")` 动态加载 + `toDataURL(value, { width: 560, margin: 2, errorCorrectionLevel: "M", color: { dark: "#102e27", light: "#ffffff" } })`，返回 PNG data URL。`QrCode` 改用它，props / DOM / className 全部不变（`CheckInPanels`、`MobileCode`、`BookingsPage` 三处调用点不受影响）。`qrcode@^1.5.4` 与 `@types/qrcode` 早已在依赖里，本批没有新增任何依赖。

### 2. 新增 `src/components/SiteShare.tsx`

- `url` = `useMemo(() => `${window.location.origin}/`, [])`：只取站点根地址，不带 hash 与查询参数。全仓此前没有任何站点 URL 配置（`vite.config.ts` 无 `base`，后端把 `dist/` 挂在 `/`），因此直接用 origin。
- 挂载后调一次 `qrDataUrl(url)`，页头小码与弹层大码共用同一张 560px 的图；生成失败时静默，按钮退回 `Icon name="qr"`，复制链接照常可用。
- 页头按钮 `.header-qr`（`aria-label` / `title`「手机扫码打开网站」/ "Scan to open on your phone"，里面 `<img alt="">`），点击打开 `Modal`。
- **弹层用 `createPortal(..., document.body)` 挂到 body**：`.public-header` 有 `backdrop-filter: blur(18px)`，会给 `position: fixed` 的后代当包含块，弹层留在页头里会被裁掉一半（实测 backdrop 只有 79px 高、弹层顶部在视口外）。`Modal` 本身不 portal，所以这里必须自己挂出去。
- 面板内容：`.site-share-qr`（260px 大码，未就绪时 `Spinner`）→ 说明 → `.site-share-url` → 两个按钮：**复制链接**（复用 `src/pages/public/mobile/shared.ts` 的 `copyText`，成功 / 失败各一条提示）与**保存二维码图片**（`<a download="yinyu-wellness-qr.png" href={dataUrl}>`，只在图就绪后渲染）。
- props `{ onNotice: (message, isError?) => void }`，由 `DesktopHome` 接到 `setMessage` / `setError`（走现成的 `.public-notice` 浮层，5 秒自动消失）。

### 3. `src/pages/PublicHome.tsx`（只改页头那一行）

- `.header-actions` 内、语言按钮之后、账号按钮之前插入 `<SiteShare onNotice={(text, isError) => (isError ? setError(text) : setMessage(text))}/>`。
- 语言按钮文案 `{t("language")}` 换成 `{language === "zh" ? "En" : "中文"}`，并补 `aria-label`（与 `src/layouts/AdminLayout.tsx` 的既有做法一致）。**没有改 `LanguageContext` 的字典**——`t("language")` 还被员工登录页 `src/pages/LoginPage.tsx` 用着，改字典会连带改掉登录页。

### 4. `src/styles.css`（新增桌面规则，不进任何媒体查询）

- `.header-qr`（64×64、1px 边框、8px 圆角、白底，hover 描边变 `--sage-500`）、`.site-share` / `.site-share-qr` / `.site-share-url` / `.site-share-actions`（`grid-auto-flow: column` 等分，图片没就绪只渲染一个按钮时也占满整行）。
- 页头固定 80px 高，64px 的按钮上下各留 8px；`DesktopHome` 只在 >700px 渲染，手机版天然不受影响。

### 5. 文档

- `public/help.html` 会员章节新增一条（中英 `data-zh` / `data-en` 同步），`#member` 的 `data-search` 补「二维码 扫码 分享 复制链接 … qr share」；已校验标签平衡。
- `public/changelog-details.html`：目录项 `#batch-1215b`、BATCH 73 概览块、详情章节（A1–A4）、hero-note 改「73 个交付批次」、FIXES 72 → 73、ENDPOINTS 说明改为「第 72、73 批均未新增接口」。
- `docs/CHANGELOG_CLIENT.md`（更新范围追加一项、顶部新增 2026-12-15 一节）、`docs/CHANGELOG_DEVELOPER.md`（本章）、`src/lib/changelog.ts`（新增一条 2026-12-15 发布记录，`APP_VERSION` 1.2.0 → 1.2.1，第 72 批那条的 `version` 固定成 `"1.2.0"` 以免跟着版本号一起变）。

### 6. 验证

- `npm run build`（`tsc -b` strict + `noUnusedLocals` + `noUnusedParameters`）通过。
- CDP（`.shot/m73_share.py`，1440×900，真实鼠标点击）：
  - `.header-qr` 64×64，图片 `naturalWidth` 560，`aria-label`「手机扫码打开网站」；`.header-actions` 子元素顺序 `text-button → header-qr → account-button`。
  - 语言按钮文案 `En`（宽 26px，原 `English` 为 55px）；点击后变 `中文`（36px）、`aria-label`「切换为中文」、二维码 `aria-label` 同步变英文；再点回 `En`。
  - 弹层：标题「手机扫码打开网站」、大码 260×260、网址文本等于 `location.origin + "/"`、`download="yinyu-wellness-qr.png"` 且 `href` 是 `data:image/png;base64,…`（约 12.8 KB）。
  - 点「复制链接」→ `.public-notice` 出现「操作成功 · 链接已复制，可直接粘贴到微信发送」，`navigator.clipboard.readText()` 读到的就是站点根地址；ESC 关闭弹层。
  - 回归：1440×4200 高视口截图仍是桌面整页；390×844 手机视口没有 `.header-qr`，底部仍是四个 tab。
  - 另用 `.shot/m73_probe.py` 量过弹层几何：修 portal 之前 backdrop 只有 79px 高、弹层顶部在视口外；修完后 backdrop 铺满 900px 视口、弹层居中（186–714）。
- 真机扫码无法在本机验证：二维码内容取自 `window.location.origin`，线上域名下扫码即打开手机版。

---

## 八十五、零售商品板块与 5D 课程入账类别（2026-12-20，第 74 批）

对应「系统调整第 12 批」需求单：教室总览对只读账号看不清字且点不开、主菜单「资源与商品」要给零售腾名字、新增「零售商品」板块（商品列表 / 出入库记录 / 消费记录 + 结算入账 + 自有寄售之分 + 5D 标记）、财务入账加「5D课程」类别、小票要显示卖掉的零售商品。接口总数 183 → 200。

### 1. 数据模型（`backend/app/models.py` + `database.py`）

四张新表，商品与销售单继承 `SoftDeleteMixin`：

- `RetailProduct`（`retail_products`）：`code`（商品编号，≥3 位、未删除范围内唯一）、`name` / `name_en`、`ownership`（`own` / `consign`）、`unit`、`image_url`、`price`、`cost_price`（成本/结算价，非必填）、`supplier`（非必填）、`initial_stock`、`stock`、`active`、`sort_order`。
- `RetailStockMove`（`retail_stock_moves`）：`product_id`、`kind`（`inbound` / `outbound` / `loss` / `gift` / `initial`）、`quantity`、`total_cost`（可手改）、`note`、`created_by`、`occurred_at`。
- `RetailSale`（`retail_sales`）：`code`（`RS` + 日期 + 4 位）、`member_id`、`payment_method`、`gross_amount`、`discount_amount`、`amount`、`tax_rate`、`note`、`status`、`created_by`、`occurred_at`、`cancelled_at` / `cancelled_by`、`transaction_ids_json`。
- `RetailSaleItem`（`retail_sale_items`）：`sale_id`、`product_id`、`product_name` / `product_code` / `ownership`（**结算当时的快照**）、`is_5d`、`unit_price`、`quantity`、`amount`、`tax_rate`。
- `Transaction` 新增三列：`source`（零售流水填 `retail`）、`is_5d`、`retail_sale_id`（小票按它找回明细）。三列都进了 `ensure_schema()` 的 `additions`。
- `ensure_constraints()` 补三个索引：`ux_retail_products_code`（`WHERE deleted_at IS NULL`，建失败只告警不阻断启动）、`ix_retail_stock_moves_product`、`ix_retail_sale_items_sale`。新表名加进 `soft_delete_tables`。

### 2. 入账类别（`backend/app/category_service.py`）

- `FALLBACK_CATEGORIES` 增加 `"5d": ("5D课程", "5D course", 6.0)` 与 `"retail": ("零售商品", "Retail goods", 13.0)`，`sort_order` 兜底表里 `5d` 排在 `enterprise` 之后、`retail` 之后是 `misc`。
- **`ensure_seed()` 改成「按 code 补齐缺失项」**：原来只在词典表为空时播种，已有库永远拿不到新类别。现在表为空时写全部（并先把回收站里的同 code 行恢复），表非空时只补缺的 code，**已存在的类别（哪怕管理员改过名字或税率）一律不动**。这是本批唯一一处会改动既有数据的地方。
- code 用 `5d` 而不是 `five_d`：`_category_code` 要求「以字母开头」，但 `5d` 只在新类别的创建接口里受限，词典播种走的是 `ensure_seed`，不受该正则约束；`categoryCopy` 与 `financeCategories` 两处都用 `5d`。

### 3. 服务与路由

- 新增 `backend/app/retail_service.py`：`RETAIL_UNITS`（九种单位）、`STOCK_MOVE_KINDS` / `STOCK_DECREASE_KINDS`、`normalize_code`（≥3 位）、`code_exists`、`take_stock` / `add_stock`、`sale_code()`、`checkout()`、`cancel_sale()`、`move_total_cost()`。
  - **`checkout()` 一次结算按「是否 5D」分成两笔流水**：非 5D 入 `category="retail"`，5D 入 `category="5d"`；两笔都带 `source="retail"`、`retail_sale_id`、`tax_rate`（默认 13%）、`cash_basis=True`、`revenue_mode="immediate"`。折扣按金额比例摊到两笔上，保证加起来正好等于实收。整单一个事务。
  - **扣库存走条件 UPDATE**（`WHERE id = :id AND stock >= :n`），影响行数不为 1 就 400，并发下不会超卖。
- 新增 `backend/app/routers/admin_retail.py`（17 个端点，`/api/admin/retail/*`）：商品列表 / 新建 / 修改 / 上下架、出入库、单个商品明细、出入库记录、消费记录 / 详情、结算、撤销结算、图片上传、删除、三个 xlsx 导出、零售税率。
  - 删除走 `move_to_recycle(db, "retail-products", ...)`，**`stock != 0` 时返回 400**。
  - `PATCH` 的白名单 `PRODUCT_FIELDS` **不含 `code` 与 `stock`**：编号是财务对账键，库存只能由出入库单据驱动。
  - 消费记录按 `ownership` / `five_d` 筛选时**会滤掉不属于该口径的明细行并重算 `amount`**，一单全滤掉就整单不返回（第一版只滤了 `ownership`，`five_d` 只用于「这单里有没有 5D」，界面上会看到混着非 5D 的行——已在自测中发现并修掉）。
- `backend/app/serializers.py`：新增 `retail_product_dict` / `retail_stock_move_dict` / `retail_sale_item_dict` / `retail_sale_dict`。
- `backend/app/recycle_service.py`：`retail-products` 登记进 `RESOURCE_MODELS` / `RESOURCE_LABELS` / `_title` / `_subtitle`，`_validate_restore` 增加「编号已被别的在售商品占用时不许恢复」。
- `backend/app/deps.py`：新增 `require_retail_view` / `require_retail_write`；`required_api_key_scope` 把 `/api/admin/retail` 的写操作映射到 `finance:write`，三个 xlsx 导出登记进 `SENSITIVE_GET_SCOPES`。
- `backend/app/config.py`：`PUBLIC_UPLOAD_FOLDERS` 加 `"retail"`（`/uploads/retail` 随之挂载）。
- `backend/app/main.py`：注册 `admin_retail.router`（放在 `admin_finance` 之后）。

### 4. 权限矩阵

- `backend/app/permissions.py`：`CAPABILITY_GROUPS` 增加 `retail.view`（零售查看）与 `retail.write`（零售维护），共 21 项；`ROLE_CAPABILITIES` 里 admin 全有、finance 与 frontdesk 两项都有、**viewer 只有 `retail.view`**、teacher 不加；`RESOURCE_CAPABILITIES` 加 `"retail-products": "retail.write"`。
- `src/lib/permissions.ts`：`Capability` union、`CAPABILITIES`、`ROLE_CAPABILITIES`、`RESOURCE_CAPABILITIES` 四处镜像同步。
- `docs/API.md`：1.4 能力矩阵补两行、1.5 的 `finance:write` 说明补零售、新增第 22 章（19 小节，含零售相关的两个入账类别说明），接口总数 183 → 200；`python docs/build_api_docs.py` 重新生成 `public/api-docs.html`（22 章 / 200 个接口）。

### 5. 小票（`backend/app/pdf_service.py`）

- `receipt_pdf(row, settings, db=None)` 多收一个可选的 `db`：零售流水（`row.retail_sale_id` 非空）按销售单找回明细，**只列属于自己这一笔的商品**（`is_5d` 要对得上），并把折扣按金额比例摊到本笔上。`admin_exports.export_receipt` 改为传入 `db`；小票预览仍不传 `db`（样例流水没有明细）。
- 新增 `_receipt_retail_lines(items, context, ...)`：有明细时逐行渲染「商品名称（编号）」+「单价 × 数量」+ 小计，无明细时退回原来的一行合计。**三套模板（`_receipt_classic` / `_modern` / `_minimal`）都改用了它**，漏一套就会出现「有的模板不显示商品明细」。
- **不显示「自有商品 / 寄售商品」字样**（需求明确要求，客人看了会奇怪）；`_receipt_context` 增加 `items` 与 `discount_amount` 两个键，默认空。

### 6. 前端

- 新增 `src/pages/admin/retail/`：`RetailProductsPage.tsx`（商品列表 + 勾选 + 底部汇总条 + 添加/编辑弹窗 + 出入库弹窗 + 明细弹窗，另导出 `RetailStockMoveModal`）、`RetailStockPage.tsx`、`RetailSalesPage.tsx`、`RetailCheckoutModal.tsx`。
  - 商品列表就是购物车：每行一个购买数量（不超过库存），底部 sticky 汇总条「已选购 N 种商品 · 共计 M 件 ¥X」+「去结算」。自有与寄售在同一张表里用 Badge 区分、可同表勾选。
  - 结算弹窗：已选商品逐行（可改数量、**逐行标 5D**）、关联会员（`MemberPicker`）、只读的 13% 税率、商品合计、折扣/调整金额、实收（默认「合计 − 折扣」自动算，可手改抹零）、结账方式（`usePaymentMethods()`）、备注、`EntryOptionsFields`。
  - 操作菜单八项：编辑 / 下架（上架）/ 入库 / 出库 / 报损 / 赠送 / 明细 / 删除（`stock !== 0` 时禁用）。
- 新增 `src/lib/retail.ts`：类型、`RETAIL_UNITS`、`OWNERSHIP_LABELS`、`STOCK_KIND_LABELS`、`retailMoney()`（**零售要精确到分，不能用会员端那个取整的 `money()`**）与三个标签函数。
- `src/components/UI.tsx`：`IconName` 增加 `bag` / `box` / `receipt`。
- `src/layouts/AdminLayout.tsx`：「资源与商品」→**「资源与产品」**；新增「零售商品」分组（商品列表 / 出入库记录 / 消费记录，都用 `retail.view`）。侧边栏子目录的 hover 浮层是纯 CSS（`styles.css` 的 `.admin-nav-group:hover`），**不用写 JS**。
- `src/App.tsx`：三条 `retail/*` 路由，都包 `<Protected capability="retail.view">`。
- `src/lib/financeCopy.ts`：`financeCategories` 与 `categoryCopy` 增加 `5d`（5D课程）与 `retail`（零售商品）。财务页与手动入账的下拉都读 `activeCategories()`（词典优先），**加了类别后两处自动出现**；报表中心的类别维度也自动可用，`report_service` 一行没改。
- `src/styles.css`：新增零售板块样式（`.retail-cart-bar` / `.retail-checkout-*` / `.retail-qty` / `.retail-unit-picker` / `.retail-total-bar` / `.retail-done` / `.room-readonly-detail`）。

### 7. 教室总览只读可读可点

- `src/pages/admin/RoomsPage.tsx`：色块不再 `disabled={!canWrite}`。新增 `openBlock(session)` / `openBlockReservation(room, reservation)`——有 `bookings.write` 的人照旧打开编辑弹窗，**只读的人打开只读详情弹窗**（`readonlyView` state + `.room-readonly-detail` 字段表，没有任何编辑控件，底部一句「当前账号只有查看权限」）。日视图、交换视图、单教室周/日视图、月视图、紧凑列表**五处形态全部覆盖**；空白时段按钮 `room-slot-button` 保持 `disabled={!canWrite}`。
- 拖动改约的 `onPointerDown` 只在 `canWrite` 时挂，只读时不挂。
- `src/styles.css`：`.room-block` 底色从 `color-mix(… 17%, white)` 提到 **32%**，`strong` 10px → 12px 且显式用 `--ink`，`span` 用 `#3d4c44`，`small` 8px → 10px；`.internal-block` 三种底色同步加深。只读时（`.rooms-readonly`）光标用 `pointer` 而不是 `grab`，免得误导。

### 8. 文档

- `docs/API.md`：1.4 能力矩阵、1.5 scope 说明、新增第 22 章（19 小节）、接口总数 200；`public/api-docs.html` 重新生成。
- `public/help.html`：新增「零售商品与出入库」章节（6 个小节，中英 `data-zh` / `data-en` 同步），跳转菜单加一项，「资源与商品」的两处旧称改掉；已校验标签平衡。
- `public/changelog-details.html`：目录项 `#batch-1220`、BATCH 74 概览块、详情章节（A1–A6）、hero-note 改「74 个交付批次」、FIXES 73 → 74、ENDPOINTS 183 → 200。
- `docs/CHANGELOG_CLIENT.md`、`docs/CHANGELOG_DEVELOPER.md`（本章）、`src/lib/changelog.ts`（新增 2026-12-20 一条、`APP_VERSION` → 1.2.2）。

### 9. 验证

- `npm run build`（`tsc -b` strict + `noUnusedLocals` + `noUnusedParameters`）通过。
- 后端冒烟（`.shot/smoke74.py`，临时库 `.shot/b74.db`，**未碰 `backend/data/wellness.db`**）**59 项全过**：验证码链路仍在拦人；启动后词典里有 `retail`（13%）与 `5d`（6%）且排序正确；编号 <3 位 / 为空 / 重复被拦；成本留空能建；期初库存写入；自有/寄售与编号筛选；入库加、出库减、总成本可手改、超库存被拦、报损与赠送减库存、`initial` 不能走单据接口；出入库记录带商品名与编号；结算单号 `RS` 前缀、合计与税率正确、5D 只标在对应行、结算扣库存；消费记录按 5D / 自有 / 寄售筛选；**5D 与非 5D 各一笔流水且金额分摊正确**；有库存时删除被拦、清零后可删并进回收站；撤销结算退库存且流水转 `cancelled`；三个 xlsx 导出都是合法 zip；零售小票与 5D 小票都能生成；viewer 能看不能写（403）。
- 浏览器全流程（`.shot/b74_flow.py`，CDP 真实点击）**20 项全过**：添加商品（字段顺序、编号 ≥3 位）→ 列表出现 → 操作菜单八项 → 入库 → 库存变 10 → 建一件寄售商品 → 两件都填数量 → 底部汇总条 → 结算弹窗两行（自有 + 寄售）+ 逐行 5D + 折扣 20 → 实收自动算成 676 → 结算完成 → 消费记录两行带 5D 标记 → 只看 5D 时剩下的都带标记 → 财务入账按「5D课程」筛出流水 → 小票按钮在。
- 界面断言（`.shot/b74_ui.py`）：侧边栏分组是「预约与签到 / 排课中心 / 资源与产品 / 零售商品」且页面上已无「资源与商品」字样；三个子页表头正确；手动入账与类别筛选的下拉都有「5D课程」「零售商品」；报表中心认得 5D课程；只读账号的色块 `disabled=false`、底色加深、`strong` 用墨色 15.2px、光标 `pointer`，点开后详情弹窗里可编辑控件数为 0；只读账号看不到「添加商品」与操作菜单。
- 小票文字用 `pymupdf` 抽出来核对：零售那张只有「脉轮精油（1001）¥300.00 / ¥150.00 × 2」且合计 ¥300.00；5D 那张只有「瑜伽垫（2001）¥1,000.00」；两张都**没有「自有 / 寄售」字样**。

---

## 八十六、零售结算、消费记录与操作菜单缺陷修复（2026-12-21，第 75 批）

### 1. 结算与金额口径

- `retail_service.checkout()` 接入 `resolve_entry_options()` / `resolve_revenue_details()`，`record_cash`、`revenue_mode`、`revenue_start_on`、`revenue_days` 均真实落库；挂账强制不计现金实收。
- 所有零售商品明细与流水统一使用 `tax_rate`，缺省读取「零售商品」类别词典（默认 13%）；5D 只决定流水类别，不再切换到 5D 类别税率。
- 新增 `received_amounts()`：`RetailSaleItem.amount` 继续表示折前小计，API 新增 `received_amount` 表示整单实收的分摊值。列表筛选、合计、商品明细、Excel 与小票统一口径，最后一个流水分组承接分账尾差。
- 销售单号由日期加 4 位随机后缀改为日期加 12 位随机后缀；价格、成本、折扣和实收均使用有限非负数校验。

### 2. 销售查询、撤销与回收站

- `GET /retail/sales` 对明细条件显式 `JOIN` 并 `DISTINCT`，修复商品搜索混入无关订单；`total_amount` 按实际返回的已入账订单和筛选口径计算。
- 零售流水禁止走通用财务退款，前端同步隐藏退款按钮；必须撤销整张销售单。撤销使用条件更新抢占状态，避免并发重复回库存。
- 新增 `DELETE /api/admin/retail/sales/{sale_id}`，仅已撤销订单可移入回收站；注册 `retail-sales` 资源，恢复保持撤销状态，不重复变更库存或流水。
- `Transaction` 响应补充 `source`、`is_5d`、`retail_sale_id`，便于前端区分零售流水。

### 3. 商品与后台交互

- 通用 `Dropdown` 新增可选 `portal` 模式，菜单挂到 `document.body`，随视口滚动/缩放重新定位并支持向上展开；商品操作菜单启用该模式，避免被表格滚动容器裁切。
- 商品编辑表单接入既有图片上传接口并提供预览；有写权限时点击商品名称直接进入编辑，下架商品不可选择数量或进入结算。
- 消费记录的商品名称改为原生按钮，点击后通过 `GET /api/admin/retail/sales/{sale_id}` 加载并展示完整销售单，避免归属 / 5D 筛选时只看到部分明细；弹层包含订单、金额、税额、撤销信息与全部商品行。
- 结算弹窗只读取并显示零售商品税率，提交完整均摊参数，手输数量同样受库存上限约束。
- 结算汇总条固定于内容区底部，适配侧栏展开/折叠、手机后台及底部安全区。
- 回收站筛选补齐 `retail-products` 与 `retail-sales`。

### 4. 验证

- 使用独立 SQLite 数据库启动真实 Uvicorn，51 项接口与数据库断言通过：分类税率、均摊与现金标记、分账尾差、搜索、归属合计、Excel 实收、非法金额拦截、零售退款拦截、图片上传与读取、并发撤销、删除及恢复。
- 浏览器真实点击覆盖桌面与 390px 手机视口：8 项商品菜单完整可见，编辑与图片上传打开，动态税率与均摊字段显示，下架商品禁止选购；消费记录完成撤销整单、显示删除、移入回收站。
- 两张零售小票真实生成且均为单页，金额与尾差调整可核对。
- `npm run build`、69 个后端 Python 文件 AST 解析、OpenAPI 201 个操作计数、Impeccable 布局扫描及 `git diff --check` 均通过。


---

## 八十七、三端预约确认提示统一配置（2026-12-22，第 76 批）

### 1. 设置与公开接口

- 新增 `backend/app/booking_notice.py`，集中管理中英文默认提示、500 字上限与旧数据回退；`AppSettings` 新增 `booking_notice_zh` / `booking_notice_en`，`ensure_schema()` 同步补列。
- `GET /api/admin/settings` 返回两项提示；`PUT /api/admin/settings` 支持编辑，去除首尾空白后校验中英文均非空且各不超过 500 字。
- `GET /api/public/app-config` 新增同名字段，复用现有接口向电脑网页、手机网页与小程序下发；接口总数保持 201。

### 2. 后台与三端接入

- `GeneralSettings` 在「场馆与预约」新增「预约确认提示」，中英文 textarea 均为必填、最多 500 字并保留换行，沿用原保存按钮与反馈。
- 电脑网页 `PublicHome` 新增预约确认弹窗，显示课程、日期、时间、后台提示与行内失败原因；已登录及登录后续办都先确认再占座，成功反馈保持不变。
- 手机网页通过 `MobileContext.bookingNotice` 共用配置，按当前语言选择中文或英文，接口失败时回退原 `mobileI18n` 文案。
- 小程序首页与课表页读取 `getAppConfig(true)`，进入页面强制拉取最新设置；配置缓存增加版本号，避免较早的慢响应覆盖新设置。`wx.showModal` 课程内容与英文回退逻辑保持不变。

### 3. 验证

- 独立 SQLite + 真实 Uvicorn：默认回退、中英文保存、公开下发、空文案与 501 字拦截均通过。
- Edge 真实页面：后台两个文本框编辑并保存成功；电脑与 390px 手机网页均显示新提示并分别完成真实预约，手机无横向溢出。
- Node 以 CommonJS 加载器模拟 `Page` / `wx.showModal`，实际执行小程序首页和课表页脚本：中文、英文、强制刷新与两处弹窗内容断言通过；未进行微信真机 UI 测试。
- `npm run build`、后端模块加载、小程序 `node --check`、`git diff --check` 通过。



---

## 八十八、只读教室总览保持正常对比度（2026-12-22，第 77 批）

### 1. 原因与修复

- 旧实现给只读账户的课程与占用按钮设置 `disabled={!canWrite}`，全局 `button:disabled { opacity: .5; }` 因而将色块、背景与文字一起淡化。
- 现有组件已移除课程按钮的禁用属性并接入只读详情；本次在 `.rooms-readonly` 下显式固定 `opacity: 1`、墨色标题与时间、`pointer` 光标，同时覆盖遗留禁用样式，避免旧规则或缓存样式继续造成低对比度。
- 时间轴、交换视图、月视图及手机紧凑列表统一处理；编辑权限与后端接口均未改变，接口总数保持 201。

### 2. 验证

- Edge 使用真实 viewer 账号和真实 API 渲染教室总览：所有色块均为非禁用、`opacity: 1`、深色文字，点击可打开无编辑控件的只读详情。
- 交换视图与 390px 手机紧凑列表通过相同对比度及详情检查，手机页面无横向溢出。
- 额外模拟遗留 `disabled` 属性，确认只读保护规则仍保持正常不透明度与点击光标。
- `npm run build` 与 `git diff --check` 通过。


---

## 八十九、引导者详情移除拨号入口（2026-12-22，第 78 批）

### 1. 手机网页与小程序

- `GuideDetailSheet` 移除基于 `teacher.phone` 的 `tel:` 链接及不再使用的 `Icon` 引用，保留头像、姓名、擅长、简介与关闭按钮。
- 小程序 `guides.wxml` 移除拨号按钮，`guides.js` 删除 `callTeacher` 及 `wx.makePhoneCall` 调用；两端同步清理 `guidesCall` 中英文词条。
- 设置页的场馆电话与其他拨号功能不变；后端、权限与接口均未修改，接口总数保持 201。

### 2. 验证

- 检查手机网页真实引导者详情，确认无拨号链接且资料与关闭按钮正常；小程序脚本通过语法及页面结构检查。
- `npm run build`、小程序 `node --check` 与 `git diff --check` 通过。


---

## 九十、只读排课与会员端英文、登录布局修正（2026-12-22，第 79 批）

### 1. 排课中心只读可读性

- `SchedulePage` 的 `.schedule-class` 仍在 `!canWrite` 时保持原生 `disabled`，但新增 `.schedule-class:disabled:not(.cancelled) { opacity: 1; }`，避免全局禁用按钮的 50% 透明度作用于信息卡片。
- `.schedule-class.cancelled` 继续保留 45% 透明度与灰度；悬停描边改为仅非禁用卡片生效，编辑权限、接口与数据均未改变。

### 2. 英文品牌与未登录布局

- `mobileI18n.ts` 与小程序 `i18n.js` 的英文 `nav_home` 统一由 `Yinyu Wellness` 改为 `Octave Wellness`，中文 `nav_home` 保持「音昱 Wellness」。
- 手机网页未登录 `MobileMe` 使用 `m-me-guest`，在顶部与底部导航之间的可用区域内垂直居中提示卡片，并计算安全区高度。
- 小程序 `me.wxml` 仅在未登录时附加 `me-guest`，使用 flex 垂直居中并保留 `wrap-tab` 的自定义底部导航间距；登录后布局不变。
- 两端「我的卡」统一按 `display_status` 过滤，仅保留 `active` / `pending` / `frozen`，隐藏 `expired` / `used_up` / `void` / `upgraded`；手机网页数量角标与列表共用 `visibleCards`，小程序在写入页面数据前过滤。

### 3. 验证

- 真实 viewer + 真实 API：电脑与 390px 手机排课各有 20 张卡片，均为禁用、非取消课程 `opacity: 1`，无新建、选择或添加入口，点击不会打开编辑器，页面无横向溢出。
- 手机网页英文首页实际显示 `Octave Wellness`；小程序执行 `applyChrome('nav_home')` 验证英文导航标题，中文词条不变。
- 390×844 未登录 Me 页提示卡片中心与可用区域中心误差小于 1px，Sign in 点击后进入登录页；小程序未进行微信真机 UI 测试。
- 真实会员接口返回 40 张卡时页面仅显示 5 张 `active` / `pending`；通过临时响应补充 `frozen` / `void` 样本，确认停卡保留、销卡隐藏且未修改数据库。小程序 `load()` 以七种状态模拟数据验证只保留 `active` / `pending` / `frozen`。
- `npm run build`、正式构建页面回归、小程序 `node --check` 与 `git diff --check` 通过。


---

## 九十一、手机扫码使用说明与会员指南同步（2026-12-22，第 80 批）

### 1. 手机网页说明页

- 新增 `MobileUsageGuide` 二级页，`SubPageKey` 增加 `usage`，复用现有内存页面栈、顶部返回栏与中英文 `mobileI18n`。
- 「设置」顶部新增整行入口；说明包含手机号登录、预约、查看或取消、到店签到、会员卡五项核心操作。
- 微信部分写明右上角「··· → 浮窗 / 收藏」及两种再次打开路径，注明不同版本浮窗手势可能不同；通过 User-Agent 区分微信与普通手机浏览器，非微信环境显示扫码提示。
- 新样式限定在 `.m-app` 与手机断点内，沿用深绿、鼠尾草绿和现有卡片体系；入口触控高度 76px，页面无新增动画或外部资源。

### 2. 现有指南与 PDF

- `public/help.html` 新增扫码网页专属章节，同步设置入口、五个二级页及已移除的引导者拨号说明。
- `backend/app/member_guide_service.py` 的七节 PDF 改为当前四标签导航和真实预约签到语义：预约只占席位、取消不返卡、签到才扣权益；补充微信浮窗、收藏及再次打开方法。
- 每节改用 `KeepTogether`，避免章节标题单独落在页尾；重新生成 `public/member-guide.pdf`，动态 PDF 接口与静态文件内容一致。

### 3. 验证

- `npm run build` 通过，接口总数保持 201。
- Edge 以后端伺服正式构建，真实点击验证设置入口、说明页、顶部与底部返回、键盘 Enter、中文与英文、微信与普通手机 UA；375×667、390×844、667×375 与 700×1000 均无横向溢出。
- 后台网页指南新章节可见；`GET /api/public/member-guide.pdf` 返回新版 PDF。PyMuPDF 渲染四页逐页检查，无孤立章节标题、文字溢出或重叠。


---

## 九十二、手机网页通过微信小程序验证登录（2026-12-22，第 81 批）

### 1. 后端一次性验证票据

- 新增 `wechat_web_service.py`：使用 256 位随机的 10 分钟票据，状态为待确认 / 已确认 / 已兑换；确认与兑换由线程锁保护，兑换成功立即作废，不能重复签发网页会员令牌。
- 新增 `POST /api/public/auth/wechat/web/start`、`POST /api/public/auth/wechat/web/confirm`、`GET /api/public/auth/wechat/web/{ticket}`，接口总数 201 → 204。
- `wechat_service.mini_program_url_link()` 调用微信 `generate_urllink`，目标为正式小程序 `pages/web-login/web-login`；复用现有 AppID / AppSecret 与 access token 缓存，不新增密钥配置。
- 发起与兑换响应均为 `Cache-Control: no-store`；每个客户端 IP 每分钟最多发起 5 次，全局最多保留 500 个待验证票据。小程序确认响应只回姓名与手机号后四位，不回网页令牌。

### 2. 手机网页与小程序

- 手机网页登录页新增微信入口、等待状态、重新打开小程序与取消操作；`sessionStorage` 保存票据及预约 / 购卡续办意图。
- `MobileSite` 初始化时检测未完成验证并恢复登录页，修复从小程序返回发生整页重载后回到首页、轮询中断的问题。
- 小程序新增 `pages/web-login/web-login`：未登录先进入现有登录页，已登录需主动确认，成功后提示返回网页；中英文文案与导航标题齐全。
- 手机扫码说明、后台操作指南、会员 PDF 与发布指南同步补充新流程；正式使用前必须发布包含确认页的小程序新版本。

### 3. 文档与验证

- `docs/API.md` 新增 4.24–4.26，会员端接口计数 25 → 28，总数 201 → 204；`public/api-docs.html` 由 `docs/build_api_docs.py` 重新生成（22 章 / 204 接口）。
- `npm run build` 通过；后端 `compileall`、小程序 `node --check`、`git diff --check` 通过。
- 隔离 SQLite + 模拟微信接口 + Chromium 真实页面验证：中文微信确认后自动登录、英文等待 / 返回 / 取消、登录前续办恢复、未授权 401、pending 状态、no-store、一次性及并发兑换（仅一个 200）、发起频率限制均通过；375×667 与 390×844 无横向溢出。
- 小程序页面 JS 桩测试覆盖确认请求、未登录跳转、缺票据拦截与关闭；会员 PDF 为 4 页并逐页渲染检查。未使用真实微信账号或线上会员数据测试，正式 URL Link 仍需在小程序新版本发布后真机复核。


---

## 九十三、会员身份审计强化与手机网页微信认证移除（2026-12-23，第 82 批）

### 1. 会员日志

- `log_util.audit()` 的 actor 支持 `Member`：员工日志保持原结构；会员日志使用会员姓名作为 `actor_username`、`member` 作为 `actor_role`，会员编号写入 `entity_id`，详情自动附带 `member_id` 与 `phone_tail`，不新增数据库字段。
- 微信直接登录、绑定成功、资料、照片、换号与自助购卡 / 取消订单均传入已识别会员；微信首次建档与短信首次建档增加 `member / register`。
- 短信登录增加 `member / login` 与 `member / login_failed`，覆盖验证码错误、过期及账号停用；认证日志独立提交且写日志失败不阻断登录。
- 后台操作日志查询扩展到操作人、对象编号与详情；会员角色在界面显示为「会员」。历史日志保持原样，不批量改写。

### 2. 移除手机网页微信认证

- 手机网页移除微信按钮、等待 / 取消状态、票据轮询、`sessionStorage` 恢复及相关样式与中英文词条，保留短信登录和登录后的预约 / 购卡续办。
- 删除 `wechat_web_service.py` 及 `/api/public/auth/wechat/web/start`、`/confirm`、`/{ticket}` 三个接口，移除 `mini_program_url_link()`；接口总数 204 → 201。
- 小程序 JS / WXML / WXSS / JSON 均未改变，小程序现有微信一键登录与手机号授权继续使用原接口。
- 手机扫码说明、后台帮助、会员 PDF、发布说明、README 与 API 文档同步移除网页微信验证流程。

### 3. 验证

- 隔离 SQLite + 模拟微信服务跑真实 API：短信注册、登录成功、验证码失败、资料修改，以及微信注册、绑定、再次登录均通过；日志包含会员姓名、编号、角色和手机号后四位，按会员编号与姓名检索通过。
- OpenAPI 确认为 201 个接口，三个网页微信验证路径均不存在；`npm run build`、后端 `compileall`、`git diff --check` 通过。
- Edge 真实页面完成手机短信登录，无微信入口、网页验证请求或横向溢出；后台日志页实际显示会员姓名、「会员」角色与 `member #ID`，已识别会员不再显示 `systemsystem`。
- 会员 PDF 重新生成并保持 4 页，登录页渲染检查通过；`public` 与 `dist` 的 PDF、API 文档、帮助页一致。临时数据库、模拟服务、脚本和截图均已清理。
