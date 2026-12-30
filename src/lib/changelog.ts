// 系统版本与更新日志：后台“系统设置 → 更新日志”展示，按日期为分界列出主要内容。
export const APP_VERSION = "1.4.0";
export const APP_RELEASE_DATE = "2026-12-30";
export const API_VERSION = "v1.0.0";
export const API_ENDPOINT_COUNT = 230;

export interface ChangelogText { zh: string; en: string }
export interface ChangelogGroup { title: ChangelogText; points: ChangelogText[] }
export interface ChangelogRelease { date: string; version: string; title: ChangelogText; summary: ChangelogText; groups: ChangelogGroup[] }

export const changelogReleases: ChangelogRelease[] = [
  {
    date: "2026-12-30",
    version: APP_VERSION,
    title: { zh: "小程序审核合规与首页接口修复", en: "Mini program review compliance and home API fixes" },
    summary: { zh: "登录协议改为默认不勾选、会员主动同意，服务条款与隐私政策均可完整阅读；所有小程序环境默认请求线上接口，避免审核包误连本机地址；移动课表仅保留团课与 5D 筛选。", en: "Sign-in agreements now require active consent and both documents open in full. All mini program builds use the live API by default, preventing review builds from reaching a local address. Mobile schedules retain Group and 5D filters only." },
    groups: [
      { title: { zh: "登录协议与隐私", en: "Sign-in terms and privacy" }, points: [
        { zh: "默认不勾选，未主动同意不会发起登录、验证码或手机号授权", en: "Consent is unchecked by default; no sign-in, SMS code or phone authorisation starts before acceptance" },
        { zh: "《用户服务协议》和《隐私政策》提供中英文完整滚动文本", en: "Full Chinese and English Terms of Service and Privacy Policy open in a scrollable sheet" },
      ] },
      { title: { zh: "接口与课表", en: "API and schedules" }, points: [
        { zh: "开发、预览、体验、审核及正式包默认全部使用线上域名，本机调试改为显式开关", en: "Development, preview, trial, review and production builds all use the live domain by default; local debugging is an explicit switch" },
        { zh: "网络失败显示友好提示；小程序与手机网页课表默认团课，仅保留团课 / 5D 两个页签", en: "Network failures show a friendly message; mini program and mobile web schedules default to Group with Group / 5D tabs only" },
      ] },
    ],
  },
  {
    date: "2026-12-28",
    version: APP_VERSION,
    title: { zh: "会员无可用卡项禁止自助预约", en: "Self-service booking now requires an eligible entitlement" },
    summary: { zh: "会员通过小程序或手机网页预约时，必须持有适用于课程的自有卡、共享卡或体验券；无可用卡项会提示联系音昱听堂。仅调整后端校验，无需重新提审或发布小程序。", en: "Members booking through the mini program or mobile web must have an eligible own card, shared card or voucher. Missing entitlements show a contact message. This backend-only change requires no mini program review or release." },
    groups: [
      { title: { zh: "预约权益校验", en: "Booking entitlement validation" }, points: [
        { zh: "无卡、卡种不符、过期、冻结或次数不足均无法自助预约", en: "Missing, mismatched, expired, frozen or exhausted entitlements block self-service booking" },
        { zh: "有效团课卡、单次余额及体验券正常预约，签到时才扣次", en: "Valid group cards, single-use balances and vouchers still book normally, with deductions only at check-in" },
      ] },
    ],
  },
  {
    date: "2026-12-27",
    version: APP_VERSION,
    title: { zh: "当场结清双计入账与私教营收状态", en: "Immediate cash and revenue posting with PT revenue status" },
    summary: { zh: "一次性消费手动入账可同时计入现金流水与确认营收，预售与私教消课口径不变；电脑后台私教预约会区分待入账与已入营收金额，取消签到冲销后恢复待入账。", en: "One-off manual entries can now record both cash and revenue while presale and PT consumption rules remain unchanged. Admin PT rosters distinguish pending and posted revenue, and undoing check-in restores the pending state." },
    groups: [
      { title: { zh: "财务入账与消课状态", en: "Finance entries and consumption status" }, points: [
        { zh: "普通当场结清默认同时入流水与营收，退款按原单冲减两项", en: "Immediate settlement defaults to both cash and revenue, with refunds reversing both" },
        { zh: "私教已入账显示金额而非按钮，重复入账继续由后端拦截", en: "Posted PT revenue shows its amount instead of the entry button; duplicate posting remains blocked" },
        { zh: "财务与报表中心增加会员卡明细，财务类别支持多选筛选", en: "Added membership-card reports to Finance and Reports, plus multi-category filtering" },
      ] },
    ],
  },
  {
    date: "2026-12-26",
    version: APP_VERSION,
    title: { zh: "第 13 批：财务月报与组合支付、5D 课程全链路", en: "Batch 13: finance reports, split payments and full 5D courses" },
    summary: { zh: "按财务与管理层第 13 批需求完成十项调整：全站金额统一两位小数；新增会员卡月度 Excel 明细；手工入账改为互斥流水/营收并支持挂账特例和一笔多渠道支付；员工可课后补约补签；新增可维护的 5D 课程类别、排课、预约及年卡权益；客户端增加全部/团课/5D 筛选与教练照片，并关闭卡预约和产品预约入口。接口总数 225 → 229。", en: "All ten batch-13 requests are implemented: two-decimal amounts, a monthly membership-card Excel report, mutually exclusive cash/revenue options with on-account exceptions and split payments, retroactive staff booking and check-in, configurable 5D course categories with scheduling and annual-card benefits, client filters and coach photos, and hidden card-reservation entries. Endpoints 225 → 229." },
    groups: [
      { title: { zh: "财务报表与金额", en: "Finance reports and amounts" }, points: [
        { zh: "后台、手机网页、小程序及员工零售金额统一保留两位小数", en: "Admin, mobile web, mini program and staff retail amounts now consistently show two decimals" },
        { zh: "会员管理新增按财务模板导出的会员卡月报，支持期间与截止日，包含使用、剩余、历史消费、月消费和余额", en: "Added a template-based monthly card report with period and cutoff dates, usage, remaining allowance, historical/monthly consumption and balance" },
      ] },
      { title: { zh: "手工入账与组合支付", en: "Manual entries and split payments" }, points: [
        { zh: "仅入流水、全额入营收、每日均摊入营收改为互斥单选；私教默认仅入流水，特殊情况可改选", en: "Cash-only, full revenue and daily amortization are now mutually exclusive; PT defaults to cash-only with manual override" },
        { zh: "挂账允许入流水；高级选项可逐行添加结账方式与金额，未结余额实时校验", en: "On-account entries can use the cash ledger; advanced split payments validate channel amounts and remaining balance" },
        { zh: "小票逐渠道展示金额，筛选、报表及退款均按支付明细分摊", en: "Receipts show each channel amount; filters, reports and refunds allocate by payment detail" },
      ] },
      { title: { zh: "5D 课程与课后补录", en: "5D courses and retroactive booking" }, points: [
        { zh: "课程类别词典新增 5D，后台预约和排课菜单位于工作坊下；课程库可维护全部类别", en: "Added 5D to the course-type dictionary and admin menus below workshops; all types are configurable" },
        { zh: "年卡可配置 5D 权益，其他会员按课程价格与既有预约规则处理", en: "Annual cards can include 5D benefits while other members follow existing price and booking rules" },
        { zh: "员工可为已结束团课补建预约并签到消课，会员自助时间限制不变", en: "Staff can add and check in retroactive group-class bookings; member self-service limits remain unchanged" },
      ] },
      { title: { zh: "客户端展示", en: "Client presentation" }, points: [
        { zh: "小程序与手机网页课表提供全部、团课、5D 三个页签，课程名与详情展示教练照片", en: "Mini program and mobile web schedules offer All, Group and 5D tabs with coach photos in titles and details" },
        { zh: "关闭卡预约页签及“看看还有哪些卡可以预约”，避免特批和促销产品公开展示", en: "Removed card-order tabs and product-browsing buttons so special and promotional products stay private" },
      ] },
    ],
  },
  {
    date: "2026-12-23",
    version: APP_VERSION,
    title: { zh: "小程序员工工作台：签到、前台、教练与零售一体化", en: "Mini program staff workbench for check-in, front desk, coaches and retail" },
    summary: { zh: "会员小程序新增独立员工工作台，覆盖员工短信登录、双向扫码签到、课程名单、代客预约、卡预约核销、私教营收、教练本人课程与课后记录、零售移动结算及微信订阅消息。会员首页改用摘要，预约与交易历史分页加载。接口总数 201 → 225，本地验收后再部署。", en: "The member mini program now includes a separate staff workbench with SMS sign-in, two-way QR check-in, rosters, assisted bookings, card redemption, PT revenue, coach-only classes and records, mobile retail and WeChat subscriptions. Member home uses a summary with paginated history. Endpoints 201 → 225; deploy after local acceptance." },
    groups: [
      { title: { zh: "员工移动签到与前台受理", en: "Mobile check-in and front desk" }, points: [
        { zh: "设置页底部增加员工入口，会员与员工令牌、登录和退出互不影响", en: "Added a staff entry at the bottom of Settings; member and staff tokens and sessions remain independent" },
        { zh: "员工扫会员码、会员扫课程码；支持多课选择、重复扫码防重、手动签到与撤销返权益", en: "Staff scan member codes and members scan class codes, with multi-class selection, duplicate protection, manual check-in and benefit-restoring undo" },
        { zh: "支持会员搜索建档、代约、爽约、卡预约二维码预览核销及私教消课营收防重", en: "Added member search and creation, assisted bookings, no-shows, QR card-order preview and redemption, and duplicate-safe PT revenue" },
      ] },
      { title: { zh: "教练工作台", en: "Coach workbench" }, points: [
        { zh: "新增独立移动签到能力，教练只能查看和签到本人团课，不获得排课、取消签到或财务权限", en: "Added a dedicated mobile check-in capability; coaches only view and check in their own group classes without scheduling, undo or finance access" },
        { zh: "本人课程相关会员使用脱敏精简档案，可填写私教训练与跟进记录且只能修改本人记录", en: "Coach-related member profiles are minimized and masked; coaches add PT and follow-up records and edit only their own" },
      ] },
      { title: { zh: "零售、通知与性能", en: "Retail, notifications and performance" }, points: [
        { zh: "移动购物车支持数量、5D、折扣、会员与支付；销售撤销回库，另可登记入库、出库和报损", en: "Mobile cart supports quantities, 5D, discounts, members and payments; sale cancellation restores stock, with inbound, outbound and loss movements" },
        { zh: "后台可配置四类微信订阅模板，会员逐项授权，发送成功与失败均留痕且不影响短信和业务", en: "Admins configure four WeChat subscription templates; members consent per type, delivery is audited, and SMS and business flows remain unaffected" },
        { zh: "会员首页使用摘要接口，预约与交易每页 20 条；统一处理 401、上传超时和二维码临时文件", en: "Member home uses a summary API with 20-row booking and transaction pages; unified 401 handling, upload timeouts and QR temp-file cleanup" },
      ] },
      { title: { zh: "指南与验收", en: "Guides and acceptance" }, points: [
        { zh: "后台帮助、会员 PDF、小程序 README、发布指南和 API 文档同步更新，附本地员工验收步骤", en: "Updated the staff guide, member PDF, mini program README, release guide and API docs with local staff acceptance steps" },
        { zh: "隔离数据库已验证签到扣卡与撤销、教练越权、私教营收、卡核销和零售库存；微信开发者工具编译预览通过", en: "Isolated-database checks covered deductions and undo, coach authorization, PT revenue, redemption and retail stock; WeChat DevTools preview compilation passed" },
      ] },
    ],
  },
  {
    date: "2026-12-23",
    version: APP_VERSION,
    title: { zh: "会员审计更清楚，手机网页恢复短信登录", en: "Clearer member audit logs and SMS-only mobile web sign-in" },
    summary: { zh: "会员注册、微信与短信登录、资料维护及自助订单日志现在直接记录会员身份，不再一律显示 system。手机浏览器移除报错的微信验证链路，保留稳定的手机号验证码登录；小程序微信一键登录不变。接口总数 204 → 201。", en: "Member registration, WeChat and SMS sign-in, profile maintenance and self-service orders now identify the member instead of showing system throughout. The failing WeChat verification flow has been removed from mobile web, leaving phone and SMS sign-in; mini program WeChat sign-in is unchanged. Endpoints 204 → 201." },
    groups: [
      { title: { zh: "会员操作审计", en: "Member audit trail" }, points: [
        { zh: "微信绑定与登录、资料、照片、换号和自助购卡记录显示会员姓名、角色与会员编号", en: "WeChat binding and sign-in, profile, photo, phone changes and self-service orders show the member name, role and ID" },
        { zh: "补充首次注册、短信登录成功与失败日志；详情仅保留手机号后四位", en: "Added first-time registration, SMS sign-in success and failure events; details retain only the phone's last four digits" },
        { zh: "后台日志可按会员姓名、会员编号或详情检索", en: "Admin logs can be searched by member name, member ID or detail content" },
      ] },
      { title: { zh: "移除网页微信认证", en: "Mobile web WeChat verification removed" }, points: [
        { zh: "移除网页入口、轮询续办、专用票据接口及微信 URL Link 生成，短信登录与登录后续办保持原样", en: "Removed the web entry, polling resume, dedicated ticket endpoints and WeChat URL Link generation; SMS sign-in and post-login actions remain intact" },
        { zh: "小程序代码与微信一键登录流程不变；扫码说明、后台指南、会员 PDF 和接口文档同步更新", en: "Mini program code and WeChat one-tap sign-in are unchanged; the mobile guide, staff guide, member PDF and API documentation are synchronized" },
      ] },
    ],
  },
  {
    date: "2026-12-22",
    version: "1.2.5",
    title: { zh: "手机网页新增微信验证登录", en: "WeChat verification comes to mobile web sign-in" },
    summary: { zh: "手机会员网页现在可以通过正式微信小程序验证身份：网页唤起小程序，会员确认后返回网页自动登录。首次使用仍可在小程序授权手机号，短信登录继续保留。验证票据 10 分钟有效且只能兑换一次，会员资料与预约数据继续共用同一份档案。接口总数 201 → 204。", en: "The mobile member website can now verify identity through the release WeChat mini program: open the mini program, confirm, then return to finish web sign-in automatically. First-time phone authorisation remains in the mini program and SMS sign-in is still available. Verification tickets last 10 minutes and can be exchanged once, with both clients sharing the same member profile. Endpoints 201 → 204." },
    groups: [
      { title: { zh: "跨端微信验证", en: "Cross-client WeChat verification" }, points: [
        { zh: "手机网页新增微信入口与等待状态，切出再返回会恢复验证并自动完成登录", en: "Mobile web gains a WeChat entry and waiting state that resumes after switching apps and finishes sign-in automatically" },
        { zh: "小程序新增独立确认页，未登录时先引导登录，成功后明确提示返回网页", en: "A dedicated mini program confirmation page guides signed-out members through login and clearly asks them to return to the website" },
        { zh: "短期随机票据一次性兑换，网页令牌不会经过小程序确认响应", en: "Short-lived random tickets are single-use and web tokens are never returned through the mini program confirmation response" },
      ] },
      { title: { zh: "指南与接口", en: "Guides and API" }, points: [
        { zh: "手机扫码说明、后台操作指南与会员 PDF 同步补充微信验证和短信备用路径", en: "The mobile guide, staff guide and member PDF now cover WeChat verification and the SMS fallback" },
        { zh: "新增发起、确认、兑换三个接口；网页轮询与微信链接响应均禁止缓存", en: "Added start, confirm and claim endpoints; polling and WeChat-link responses disable caching" },
      ] },
    ],
  },
  {
    date: "2026-12-22",
    version: APP_VERSION,
    title: { zh: "新增扫码使用说明，会员指南同步更新", en: "New mobile web guide with synchronized member documentation" },
    summary: { zh: "手机网页「设置」顶部新增「扫码使用说明」，集中说明手机号登录、课程预约与取消、到店签到、会员卡，以及微信浮窗、收藏和再次打开的方法。说明只针对扫码打开的会员网页，并明确区分小程序；中英文界面均可查看。后台网页指南与会员手机端 PDF 同步更新，PDF 同时修正旧导航和取消预约权益说明。接口总数保持 201。", en: "Mobile web Settings now opens a dedicated guide for scanned pages, covering phone sign-in, class booking and cancellation, venue check-in, membership cards, and WeChat floating windows, favorites and reopening. It explicitly distinguishes the mobile website from the mini program and supports Chinese and English. The staff web guide and member PDF are synchronized, with outdated navigation and cancellation-benefit wording corrected. Endpoint count stays at 201." },
    groups: [
      { title: { zh: "手机扫码使用说明", en: "Mobile web guide" }, points: [
        { zh: "设置页顶部新增入口，二级页带返回箭头与「返回设置」按钮", en: "A prominent Settings entry opens a sub-page with both navbar and bottom back actions" },
        { zh: "五项核心操作与微信浮窗、收藏、再次打开路径集中展示；非微信环境会提示先用微信扫码", en: "Five core tasks plus WeChat floating-window, favorite and reopening paths; non-WeChat visitors are prompted to scan with WeChat" },
      ] },
      { title: { zh: "两份旧指南同步", en: "Existing guides synchronized" }, points: [
        { zh: "后台操作指南新增微信扫码、浮窗与收藏章节，设置页和二级页说明同步更新", en: "The staff guide gains WeChat scanning, floating-window and favorites instructions with updated Settings and sub-page details" },
        { zh: "会员 PDF 改为当前四标签导航与真实预约签到规则，移除取消预约返还次数等过时说法，章节标题不再孤行落页尾", en: "The member PDF now uses current navigation and booking/check-in rules, removes outdated cancellation-refund wording, and keeps section headings with their content" },
      ] },
    ],
  },
  {
    date: "2026-12-22",
    version: APP_VERSION,
    title: { zh: "只读排课清晰显示，会员端英文与登录布局修正", en: "Readable view-only schedules and mobile client refinements" },
    summary: { zh: "排课中心不再因只读权限把课程卡片整体淡化，课程时间、名称、教练、教室与人数正常清晰，编辑限制保持不变。手机网页与小程序英文首页品牌名改为 Octave Wellness；未登录的「我的」页登录提示与按钮改为在可用页面中垂直居中；「我的卡」只保留正常、未激活与请假/停卡中的卡，过期、用完、销卡和升卡记录不再展示。接口总数保持 201。", en: "View-only schedule cards no longer inherit disabled-button fading, so class details remain readable while editing stays restricted. Mobile web and mini program English home titles now use Octave Wellness, and the signed-out Me screen vertically centers its sign-in prompt and action. My Cards now shows only active, pending and frozen cards, hiding expired, used-up, void and upgraded records. Endpoint count stays at 201." },
    groups: [
      { title: { zh: "排课只读可读性", en: "View-only schedule readability" }, points: [
        { zh: "非取消课程在只读账户下保持 100% 不透明度；已取消课程保留原有淡化", en: "Active classes stay fully opaque for view-only accounts while cancelled classes retain their existing faded style" },
        { zh: "卡片仍不可编辑，新建、批量选择和添加排课入口仍不对只读账户开放", en: "Cards remain non-editable and create, bulk-select and add actions remain unavailable" },
      ] },
      { title: { zh: "手机网页与小程序", en: "Mobile web and mini program" }, points: [
        { zh: "英文首页顶部标题由 Yinyu Wellness 改为 Octave Wellness，中文标题不变", en: "Changed the English home title from Yinyu Wellness to Octave Wellness; Chinese is unchanged" },
        { zh: "未登录的「我的」页将提示与 Sign in 按钮整体垂直居中，保留底部导航安全间距", en: "The signed-out Me screen vertically centers its prompt and Sign in action while preserving tab-bar clearance" },
        { zh: "「我的卡」只显示正常、未激活与请假/停卡中的卡，数量角标同步按过滤后的结果显示", en: "My Cards shows only active, pending and frozen cards, with the count badge reflecting the filtered result" },
      ] },
    ],
  },
  {
    date: "2026-12-22",
    version: APP_VERSION,
    title: { zh: "引导者详情移除拨号入口", en: "Call action removed from guide profiles" },
    summary: { zh: "手机网页与微信小程序的引导者详情不再显示「拨打电话」按钮，头像、姓名、擅长、简介与关闭操作保持不变。设置页的场馆联系电话不受影响；本次仅精简前端展示，接口总数保持 201。", en: "Guide profiles on mobile web and in the WeChat mini program no longer show a Call button. Photos, names, specialties, biographies and close actions are unchanged, as is the venue phone number in Settings. This frontend-only cleanup keeps the endpoint count at 201." },
    groups: [
      { title: { zh: "两端同步精简", en: "Consistent on both clients" }, points: [
        { zh: "移除手机网页的拨号链接，以及小程序的拨号按钮和 wx.makePhoneCall 调用", en: "Removed the mobile web telephone link and the mini program call button with its wx.makePhoneCall handler" },
        { zh: "引导者资料与详情弹层其余布局不变，场馆联系电话仍可正常使用", en: "The rest of the guide profile layout is unchanged and venue phone calls still work" },
      ] },
    ],
  },
  {
    date: "2026-12-22",
    version: APP_VERSION,
    title: { zh: "只读账户的教室安排不再淡化", en: "Room schedules stay readable for view-only accounts" },
    summary: { zh: "修复只读账户查看教室总览时，课程与占用色块被禁用按钮样式整体淡化、文字难以辨认的问题。只读不等于禁用：时间轴、交换视图、月视图与手机紧凑列表均保持正常不透明度和深色文字，点击仍打开只读详情。接口总数保持 201。", en: "Fixed view-only room schedules being faded by disabled-button styling, making text hard to read. Read-only does not mean disabled: timelines, swapped and month views and compact mobile lists retain full opacity and dark text, and items still open read-only details. Endpoint count stays at 201." },
    groups: [
      { title: { zh: "可读性修复", en: "Readability fix" }, points: [
        { zh: "只读色块明确保持 100% 不透明度，标题与时间使用深色文字，不再继承禁用按钮的淡化效果", en: "Read-only blocks stay fully opaque with dark titles and times instead of inheriting disabled-button fading" },
        { zh: "电脑时间轴、交换视图、月视图及手机紧凑列表统一生效", en: "Applies consistently to desktop timelines, swapped and month views and compact mobile lists" },
      ] },
      { title: { zh: "权限不变", en: "Permissions unchanged" }, points: [
        { zh: "色块仍可点击查看详情，只读账户没有编辑控件或修改权限", en: "Items still open details; view-only accounts receive no editing controls or write access" },
      ] },
    ],
  },
  {
    date: "2026-12-22",
    version: APP_VERSION,
    title: { zh: "预约确认提示可在后台统一编辑", en: "Booking confirmation notices are now editable" },
    summary: { zh: "后台「场馆与预约」新增中英文预约确认提示，电脑网页、手机网页与小程序共用同一配置。电脑端补齐预约确认弹窗；保存后刷新生效，旧数据保留默认文案。复用现有设置与公开配置接口，接口总数保持 201。", en: "Venue & booking settings now include Chinese and English booking notices shared by desktop, mobile web and the mini program. Desktop gains the same confirmation dialog; changes apply after reload and existing installs keep their defaults. Existing APIs are reused, so the endpoint count stays at 201." },
    groups: [
      { title: { zh: "后台配置", en: "Settings" }, points: [
        { zh: "中英文分别编辑，每种最多 500 字，保留换行；空文案和超长内容会被拦截", en: "Edit Chinese and English separately up to 500 characters with line breaks; blank and oversized notices are rejected" },
        { zh: "复用 GET/PUT /api/admin/settings 与 GET /api/public/app-config", en: "Reuses GET/PUT /api/admin/settings and GET /api/public/app-config" },
      ] },
      { title: { zh: "三端一致", en: "Consistent clients" }, points: [
        { zh: "电脑网页新增确认弹窗，手机网页与小程序替换写死提示", en: "Desktop gains a confirmation dialog while mobile web and the mini program replace hard-coded notices" },
        { zh: "网页刷新生效，小程序重新进入首页或课表页时强制拉取最新配置", en: "Web changes apply on refresh; mini program home and schedule fetch the latest configuration on entry" },
      ] },
    ],
  },
  {
    date: "2026-12-21",
    version: APP_VERSION,
    title: { zh: "零售结算、消费记录撤销与操作菜单修复", en: "Retail checkout, sales cancellation and action menu fixes" },
    summary: { zh: "商品操作菜单改为浮层，结算条固定置底；入流水、营收方式与均摊日期真实生效，所有零售商品统一使用默认 13% 税率，5D 只影响营收归类。消费记录、筛选、Excel 与小票统一使用分摊实收，撤销整单同步回库存并取消流水，已撤销订单可移入回收站。编辑商品支持上传图片，接口总数 200 → 201。", en: "Product actions now open in a portal and checkout stays at the bottom. Cash, revenue and amortization options take effect, with one retail tax rate for all goods; 5D only changes revenue categorization. Sales, filters, Excel and receipts share allocated net amounts; cancelling an order restores stock and cancels its entries, while cancelled orders can be recycled. Product editing supports image upload. Endpoints 200 → 201." },
    groups: [
      { title: { zh: "结算与财务", en: "Checkout and finance" }, points: [
        { zh: "入流水、立即营收、每日均摊与均摊日期均真实写入；所有零售商品统一使用默认 13% 税率，5D 不影响税率", en: "Cash, immediate revenue, amortization and dates are persisted; all retail goods use the 13% default rate regardless of 5D" },
        { zh: "分摊实收与折前小计分开，分账尾差由最后一笔承接；零售流水不能再单独退款", en: "Allocated net and gross amounts are distinct, rounding goes to the last entry, and retail entries cannot be refunded separately" },
        { zh: "商品搜索只返回相关订单，销售单号改用 12 位随机后缀", en: "Product search returns only related orders and order codes use a 12-character random suffix" },
      ] },
      { title: { zh: "消费记录与商品操作", en: "Sales and product actions" }, points: [
        { zh: "每张销售单可撤销整单；已撤销记录可移入回收站，恢复不会重复回库存或入账", en: "Cancel an entire order once; cancelled records can be recycled without duplicating stock or entries on restore" },
        { zh: "商品操作菜单不再被滚动容器裁切；点击商品名称可编辑，消费记录点名称可看整单详情", en: "Product menus escape table clipping; product names open editing, and names in sales open full order details" },
        { zh: "编辑表单支持图片上传，下架商品不能结算", en: "Product editing supports images, and off-shelf goods cannot be sold" },
        { zh: "结算条固定置底并适配侧栏折叠与手机后台", en: "The checkout bar stays at the bottom with collapsed sidebars and mobile layouts" },
      ] },
    ],
  },
  {
    date: "2026-12-20",
    version: APP_VERSION,
    title: { zh: "零售商品板块上线；教室总览只读账号也看得清、点得开", en: "A retail goods section, plus a room board read-only accounts can actually read and open" },
    summary: { zh: "新增**「零售商品」**板块（主菜单「资源与商品」改名「资源与产品」给腾位置）：商品分**自有**与**寄售**，字段按财务要求排成「商品名称 → 商品编号（≥3 位）→ 单位 → 图片 → 单价 → 成本/结算价（非必填）→ 供应商名称」，每行有编辑 / 下架 / 入库 / 出库 / 报损 / 赠送 / 明细 / 删除八种操作。**卖货结算就在商品列表里**——填购买数量，底部「已选购 N 种商品 共计 ¥X」点「去结算」，弹窗里可逐行标 5D、调折扣与实收，所有零售商品统一使用默认 13% 税率，是否 5D 不影响税率。财务入账新增**「5D课程」**类别，报表能单独查出 5D 课程卖掉的零售；零售小票逐行列出商品名称与编号，但**不显示自有 / 寄售字样**。另外教室总览的色块底色加深、文字改墨色，只读账号**点得开只读详情**（仍改不了内容）。接口总数 183 → 200。", en: "A new **Retail goods** section (the “Resources & products” menu was renamed to make room): goods are split into **own** and **consigned**, the form follows finance’s order — name → product code (3+ digits) → unit → image → unit price → cost / settlement price (optional) → supplier — and every row has edit, shelf, stock in, stock out, damage, gift, details and delete. **Checkout happens right on the product list**: set quantities, hit the “N products · ¥X” bar and “Checkout”, then mark lines 5D and adjust the discount or the amount received; all retail goods use the same tax rate (13% by default), regardless of their 5D flag. Finance gains a **“5D course”** entry category so reports can isolate retail sold inside 5D courses, and retail receipts list each item and code — but never say “own” or “consigned”. The room board also got darker blocks and ink-coloured text, and read-only accounts can now **open a read-only detail view** (still no editing). Endpoints 183 → 200." },
    groups: [
      { title: { zh: "零售商品：商品、库存与结算", en: "Retail goods: products, stock and checkout" }, points: [
        { zh: "商品分自有与寄售，列表可切换查看，结算时可以混在一单里一起结", en: "Goods are own or consigned; filter the list by either, but check them out together" },
        { zh: "商品编号至少 3 位、创建后不能改；成本/结算价与供应商名称都是非必填", en: "Product codes need 3+ digits and cannot change later; cost and supplier are optional" },
        { zh: "每行八种操作：编辑、下架/上架、入库、出库、报损、赠送、明细、删除", en: "Eight row actions: edit, shelf, stock in, stock out, damage, gift, details, delete" },
        { zh: "出入库与报损赠送都是「数量 + 备注」，总成本自动算、可手改；库存不够会被拦下", en: "Stock moves take a quantity and a note, with the total cost pre-filled and overridable; short stock is rejected" },
        { zh: "删除必须先把库存清零，删除是移入回收站、可恢复", en: "Stock must be zero before deleting, and delete moves the product to the recycle bin" },
        { zh: "商品列表就是购物车：填数量 → 底部汇总条 →「去结算」，弹窗里可逐行标 5D、调折扣与实收", en: "The list is the cart: set quantities, use the summary bar, then check out — marking lines 5D and adjusting discount or amount" },
      ] },
      { title: { zh: "5D 课程与报表", en: "5D courses and reports" }, points: [
        { zh: "财务入账的类别新增「5D课程」，排在企业课之后；筛选器与手动入账下拉里都有", en: "Finance gains a “5D course” category after Corporate, in both the filter and the manual entry" },
        { zh: "零售结算按「是否 5D」自动分成两笔账，报表能单独查出 5D 课程卖掉的零售", en: "Checkout posts two entries by 5D flag, so reports can isolate retail sold inside 5D courses" },
        { zh: "消费记录可按自有 / 寄售与是否 5D 筛选，导出 Excel 同样能选", en: "Sales records filter by ownership and 5D, and the Excel export honours the same filters" },
        { zh: "零售小票逐行列出商品名称与编号，但不显示自有 / 寄售字样", en: "Retail receipts list each item and code, without the own/consigned wording" },
      ] },
      { title: { zh: "教室总览", en: "Room board" }, points: [
        { zh: "色块底色加深、文字改墨色、字号放大，只读账号也看得清", en: "Darker blocks, ink-coloured text and larger type so read-only accounts can read them" },
        { zh: "只读账号点色块会弹出只读详情（课程、教室、引导者、时间、容量、已约/剩余、状态、备注）", en: "Read-only accounts can open a detail view with course, room, instructor, time, capacity, bookings, status and notes" },
        { zh: "详情里没有任何编辑控件，仍然改不了内容；日 / 周 / 月视图与紧凑列表全部覆盖", en: "The dialog has no editing controls, and day, week, month and compact views are all covered" },
      ] },
    ],
  },
  {
    date: "2026-12-15",
    version: "1.2.1",
    title: { zh: "电脑版右上角加二维码，手机扫码打开手机版网站", en: "A QR code in the desktop header opens the mobile site on a phone" },
    summary: { zh: "电脑版网页右上角、语言切换旁边多了一个**常驻二维码**：用手机相机或微信扫一扫，就打开手机版网站（两边是同一个网址，手机上自动显示手机版界面）。点一下二维码会弹出大码面板，可以**复制链接**（直接粘贴到微信发送）或**保存二维码图片**（发到微信群、印在物料上）。语言切换按钮改成短名称——中文界面显示「En」、英文界面显示「中文」，把位置腾给二维码。手机版与员工后台不受影响；后端无改动，接口总数仍为 183 个。", en: "A **permanent QR code** now sits in the top-right corner of the desktop site, next to the language switch: scanning it with a phone camera or WeChat opens the mobile site (both share the same address, and a phone shows the mobile interface automatically). Clicking the code opens a panel with a large code, where you can **copy the link** (paste it straight into WeChat) or **save the QR image** (for a group chat or printed material). The language switch now uses short labels — “En” on the Chinese interface and “中文” on the English one — freeing up room for the code. The mobile site and the staff console are untouched; no backend changes, still 183 endpoints." },
    groups: [
      { title: { zh: "电脑版页头：二维码与语言短名称", en: "Desktop header: QR code and short language label" }, points: [
        { zh: "二维码常驻在右上角、语言切换旁边，手机扫码直接打开手机版网站", en: "The code sits next to the language switch in the top-right corner; scanning it opens the mobile site" },
        { zh: "点击二维码弹出大码面板：复制链接、保存二维码图片（yinyu-wellness-qr.png）", en: "Clicking it opens a panel with a large code: copy the link or save the image (yinyu-wellness-qr.png)" },
        { zh: "二维码内容就是网站首页地址，不带任何参数，扫码回到首页", en: "The code holds the site's home address with no parameters, so a scan lands on the home page" },
        { zh: "语言切换改短名称：中文界面显示「En」，英文界面显示「中文」，比原来窄一半", en: "The language switch uses short labels — “En” on the Chinese interface, “中文” on the English one — about half as wide as before" },
        { zh: "手机版（四个 tab）与员工后台不变", en: "The mobile site (four tabs) and the staff console are unchanged" },
      ] },
    ],
  },
  {
    date: "2026-12-15",
    version: "1.2.0",
    title: { zh: "手机浏览器打开网站，界面与微信小程序完全一致", en: "On a phone, the website now looks and works exactly like the WeChat mini program" },
    summary: { zh: "会员端在手机视口下换成了一套全新的界面，**页面结构、导航、卡片样式、文案与按钮位置都照微信小程序来**：顶部深绿标题栏、底部四个 tab（首页 / 课表 / 我的 / 设置），二级页带返回箭头且不再显示底部导航。**首页**是轮播图 + 深绿四宫格（到店签到 / 预约 / 引导者 / 我的）+「今日安排」+「我的预约」。**课表**是五格日期条 + 日历按钮 + 每节课一张卡。**我的**分个人信息 / 我的预约 / 我的卡 / 卡预约四段，头像卡带三个入口，新增体验券。**设置**页有场馆导航与拨号、语言切换、软件版本。电脑浏览器打开仍是原来的宽屏整页，两边互不影响。登录仍是手机号 + 短信验证码。接口总数仍为 183 个。", en: "The member site gets a brand-new interface on phone viewports, with **page structure, navigation, card styling, wording and button placement matching the WeChat mini program**: a deep-green title bar on top, four tabs at the bottom (Home / Schedule / Me / Settings), and sub-pages with a back arrow and no tab bar. **Home** shows a carousel, a deep-green quick grid (check-in / book / coaches / me), “Today” and “My bookings”. **Schedule** has a five-cell date bar, a calendar button and one card per class. **Me** is split into Profile / My bookings / My cards / Card requests, with an avatar card, three shortcuts and experience vouchers. **Settings** holds venue navigation and dialling, language and the app version. Desktop browsers keep the original wide layout, untouched. Sign-in is still mobile number + SMS code. Still 183 endpoints." },
    groups: [
      { title: { zh: "首页：轮播图、四宫格、今日安排、我的预约", en: "Home: carousel, quick grid, today's classes, my bookings" }, points: [
        { zh: "顶部轮播图（后台「系统设置 → 小程序轮播图」维护），自动播放、可左右滑动", en: "A carousel managed in Settings → Mini program carousel, auto-playing and swipeable" },
        { zh: "深绿四宫格：到店签到 / 预约 / 引导者 / 我的（未登录时显示「登录」）", en: "Quick grid: check in / book / coaches / me (“Sign in” when logged out)" },
        { zh: "「今日安排」每行显示时间、引导者、教室、余位与预约按钮", en: "Today's classes show time, coach, room, seats left and the booking button" },
        { zh: "「我的预约」最多三条，可直接取消；另保留「加入日历」", en: "My bookings shows up to three entries with cancel; “Add to calendar” is kept" },
        { zh: "点课程名从底部弹出课程介绍", en: "Tapping a class name opens its introduction in a bottom sheet" },
      ] },
      { title: { zh: "课表：日期条 + 日历弹层", en: "Schedule: date bar and calendar sheet" }, points: [
        { zh: "五格日期条以选中日为中心，不早于今天；右侧日历按钮打开自建月历", en: "A five-cell date bar centred on the selected day, never before today; the calendar button opens a month picker" },
        { zh: "月历里过去的日期置灰不可选，上个月在当月禁用", en: "Past dates are greyed out and the previous month is disabled in the current month" },
        { zh: "每节课一张卡；整页左右滑动切换上 / 下一天", en: "One card per class; swipe the page left or right to change the day" },
        { zh: "H5 原有的日 / 周 / 月视图保留在日期条下方，默认仍是日视图", en: "The day / week / month switch is kept under the date bar, defaulting to day view" },
      ] },
      { title: { zh: "我的：四段内容与会员卡状态", en: "Me: four sections and card status" }, points: [
        { zh: "个人信息：头像可上传 / 裁剪 / 删除，换手机号、到店签到、退出登录三个入口", en: "Profile: upload, crop or remove the avatar, plus shortcuts for changing the number, check-in and sign-out" },
        { zh: "新增体验券卡片，显示剩余次数与有效期", en: "A new experience voucher card shows remaining sessions and expiry" },
        { zh: "我的预约：待上课程与历史记录分开，已签到的课归入历史", en: "My bookings separates upcoming classes from history; checked-in classes go to history" },
        { zh: "我的卡：不限次卡显示「不限次」，开卡日期待定的卡显示「开卡日期待定」，共享卡带标记", en: "My cards: unlimited cards show “Unlimited”, cards awaiting activation show “Starts on first check-in”, shared cards are marked" },
        { zh: "卡预约：电子码、状态与「取消预约」", en: "Card requests: redemption code, status and “Cancel request”" },
      ] },
      { title: { zh: "设置页与四个二级页", en: "Settings and the four sub-pages" }, points: [
        { zh: "设置：场馆地址（导航 / 复制地址）、电话（直接拨号）、场馆名、语言切换、软件版本与运行环境", en: "Settings: venue address (navigate / copy), phone (tap to dial), venue name, language, app version and runtime" },
        { zh: "登录页、签到码页、卡预约页、引导者页都带返回箭头，底部导航自动隐藏", en: "Sign-in, check-in code, card request and coach pages all have a back arrow and hide the tab bar" },
        { zh: "签到码页保留 H5 独有的「扫课程码签到」，放在次要位置", en: "The check-in page keeps the web-only “Scan the class code” in a secondary position" },
        { zh: "未登录点预约或下单会先跳登录页，登录完自动把刚才的操作续上", en: "Booking or ordering while logged out goes to sign-in and resumes the action afterwards" },
        { zh: "登录态失效会提示并回到登录页", en: "An expired session shows a notice and returns to sign-in" },
      ] },
      { title: { zh: "桌面端保持不变", en: "Desktop is unchanged" }, points: [
        { zh: "电脑浏览器仍是原来的宽屏整页：导航、头图、课表、引导者、卡课与页脚", en: "Desktop browsers keep the original wide page: navigation, hero, schedule, coaches, membership and footer" },
        { zh: "窗口在 700px 上下拖动时两套界面自动切换", en: "Dragging the window across 700px switches between the two interfaces" },
        { zh: "接口总数仍为 183 个，本批未新增接口", en: "Still 183 endpoints — none added in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-13",
    version: APP_VERSION,
    title: { zh: "私教与评估一眼看到预约者，取消即可释放教室；会员卡可加专属权益", en: "See who booked a 1:1 session, cancel it in one step, and add course-specific benefits to cards" },
    summary: { zh: "按 1213 需求单的四条。**私教 / 评估预约列表直接显示预约者姓名**：原来那一列是「可约人数」，1 对 1 的课只有一个人，这列没有意义，前台签到或取消时得一个个点进去看是谁；现在这一列换成**预约者姓名**，搜索框也能按姓名找。**从教室总览点进「编辑排课」也能看到预约者姓名**，不用再翻预约名单。**取消 1 对 1 预约时可以直接连排课一起删掉**：点「取消」会弹出确认框，默认**「取消预约并删除排课」**——预约取消、排课移入回收站（需要时可在回收站恢复）、教室随之释放；也可以选「只取消预约，保留排课」。**会员卡的权益可以指定某一个卡课产品**：例如会员年卡加一项「量子时光波咨询（三十分钟）」2 节，课程库里给对应的课选上「关联卡课产品」后，预约这门课时优先扣这项专属权益，别的课不会误扣，次数用完自动让位给卡上其它权益。接口总数增至 183 个。", en: "Four items from the 1213 request. **The private / assessment booking list now shows the booker's name**: the column used to be “seats available”, which is meaningless for a one-on-one class, so the front desk had to open every row to see who booked; it now shows the **booker's name**, and search matches names too. **The “Edit class” dialog opened from the room overview also shows who booked it.** **Cancelling a 1:1 booking can delete the class as well**: a confirmation dialog offers **“Cancel the booking and delete the class”** by default — the booking is cancelled, the class goes to the recycle bin (restorable) and the room is released — or “Cancel the booking only”. **Card benefits can now point at one specific card product**: for example an annual card can carry “Quantum Wave Consult (30 min)” × 2; once the class is linked to that product in the course library, the benefit is consumed first when that class is booked, never by other classes, and falls through to the card's other benefits when used up. 183 endpoints in total." },
    groups: [
      { title: { zh: "私教 / 评估预约：直接看到预约者", en: "Private / assessment bookings: see the booker" }, points: [
        { zh: "「可约人数」列换成「预约者姓名」（1 对 1 只有一人，这列本来没用）", en: "The “seats available” column becomes “Booked by”" },
        { zh: "搜索框可以直接输入预约者姓名", en: "Search matches the booker's name" },
        { zh: "教室总览点进「编辑排课」新增「预约者姓名」一栏", en: "The “Edit class” dialog gains a “Booked by” field" },
        { zh: "评估预约的显示与操作同理", en: "Assessment bookings behave the same way" },
      ] },
      { title: { zh: "取消 1 对 1 预约：连排课一起删，教室自动释放", en: "Cancelling a 1:1 booking: delete the class and free the room" }, points: [
        { zh: "点「取消」弹确认框，默认「取消预约并删除排课」", en: "A confirmation dialog defaults to “Cancel the booking and delete the class”" },
        { zh: "排课移入回收站，需要时可以在回收站恢复", en: "The class goes to the recycle bin and can be restored" },
        { zh: "教室随之释放，教室总览不再占用", en: "The room is released and no longer shows as occupied" },
        { zh: "也可以选「只取消预约，保留排课」", en: "“Cancel the booking only” is still available" },
      ] },
      { title: { zh: "会员卡权益：可以指定某一个卡课产品", en: "Card benefits: point at a specific product" }, points: [
        { zh: "「添加权益」一行分两格：先选类别（与卡课产品同一套分类），再在产品框里输入卡课产品名检索该类别下的产品，例如量子时光波咨询（三十分钟）", en: "A benefit row has two cells: pick the category (the same categories as products), then type a product name in the product box to search the products of that category" },
        { zh: "产品框留空 = 该类别下全部课程；选中某个产品再填次数即可：赠课，或套餐里含这个产品多少节", en: "Leave the box empty for all classes of that category, or pick a product and a count: a free class, or N sessions of it inside a package" },
        { zh: "课程库里给对应的课选上「关联卡课产品」，签到时就按产品对上号优先扣这项专属权益，别的课不会误扣", en: "Link the class to the product in the course library; consumption then matches the product and other classes never consume it" },
        { zh: "次数用完自动让位给卡上其它权益或会员的其它卡", en: "It falls through to the card's other benefits when used up" },
        { zh: "卡课产品改名后，产品与会员卡里的权益名称跟着变", en: "Renaming a product updates the benefit name everywhere" },
        { zh: "专属权益不适用时，拒卡原因会写明是哪一项", en: "Rejection messages name the benefit that does not apply" },
        { zh: "接口总数增至 183 个，本批新增 3 个", en: "183 endpoints in total — 3 new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-12",
    version: APP_VERSION,
    title: { zh: "短信日志不再误报失败，手机号一律打码", en: "SMS logs stop reporting false failures, and phone numbers are masked" },
    summary: { zh: "两处改动。**短信发送成功的判定改对了**：以前网关回包里只要带 failed_data 就记成 failed，而现场核对过这类短信会员其实都收到了；现在**网关回包 code=0 且带 msg_id 就记为已发送**，回包里的 failed_data（如 WL.BSC）只作为「网关回执备注」显示在「原因」下面，只有 code 不是 0、缺 code 或缺 msg_id 才记 failed。**历史记录自动改回已发送**——服务启动时会把「网关已受理却因 failed_data 记成失败」的旧记录改回已发送，真正被拦截或调用异常的保持不变（线上需重启一次后端）。**短信日志里的手机号一律打码**（180****9098），网关回包 JSON 里的号码同样打码，截图或转发日志不会带出明文；**查询仍然可以输入完整手机号**。接口总数仍为 180 个。", en: "Two changes. **The sent/failed rule is corrected**: a gateway reply containing failed_data used to be logged as failed, yet those messages were in fact delivered; now **a reply with code=0 and a msg_id counts as sent**, failed_data (for example WL.BSC) is only shown under the reason as a “Gateway note”, and only a non-zero code, a missing code or a missing msg_id is recorded as failed. **Older rows are corrected automatically** when the service starts — rows the gateway accepted but that were logged as failed because of failed_data become sent, while genuinely blocked or errored rows stay failed (restart the backend once to apply this). **Phone numbers in the SMS log are always masked** (180****9098), including the numbers inside the raw gateway reply, so screenshots and forwarded logs never carry plain numbers; **searching with the full number still works**. Still 180 endpoints." },
    groups: [
      { title: { zh: "短信发送状态：不再误报失败", en: "SMS status: no more false failures" }, points: [
        { zh: "网关回包 code=0 且带 msg_id 即记为已发送", en: "A reply with code=0 and a msg_id counts as sent" },
        { zh: "failed_data 只作「网关回执备注」展示，不再判失败", en: "failed_data is shown only as a gateway note" },
        { zh: "只有 code 非 0、缺 code 或缺 msg_id 才记 failed", en: "Only a non-zero code, a missing code or a missing msg_id is failed" },
        { zh: "历史误报记录启动时自动改回已发送（线上需重启后端）", en: "Older mis-logged rows are corrected at startup (restart the backend)" },
      ] },
      { title: { zh: "短信日志：手机号脱敏", en: "SMS log: masked phone numbers" }, points: [
        { zh: "手机号显示为 180****9098，中间 4 位打码", en: "Numbers show as 180****9098 — the middle four digits are masked" },
        { zh: "网关回包 JSON 里的号码同样打码", en: "Numbers inside the raw gateway reply are masked too" },
        { zh: "查询时仍可输入完整手机号", en: "You can still search with the full number" },
        { zh: "接口总数仍为 180 个，本批未新增接口", en: "Still 180 endpoints — none added in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-09",
    version: APP_VERSION,
    title: { zh: "教室总览可拖动改约，结账方式进词典，会员导出按卡种细化", en: "Drag to reschedule, a payment-method dictionary, and product-level member exports" },
    summary: { zh: "四条改动。**教室总览支持拖动改约**：按住一节课或一块教室占用，拖到别的时间、别的教室松手即可改期，只换教室与时间，预约名单原样跟着走；冲突会被拦下并给出中文提示。**「导出安排」多了三种格式**：PDF 固定一页可直接打印，另有不分页的长图 PNG / JPG（发微信群）和表头带筛选的 Excel。**结账方式统一到「系统设置 → 支付方式」**：原来写死的 13 种渠道改为后台维护，并新增「挂账」——钱还没收到，这笔流水自动不计入现金实收。**会员导出按具体卡课产品勾选**：每个产品后面标着「几位会员持有效卡」，单次体验默认不勾，导出的 Excel 两张表都开了表头筛选，卡种统计按人计、失效卡不再计入。", en: "Four changes. **Drag to reschedule in the room overview**: grab a class or a room block and drop it on another time or room — only the room and time change, the booking list follows, and conflicts are blocked with a clear message. **Three more export formats**: the PDF now always fits one page, plus a non-paginated long image (PNG / JPG) and an Excel file with header filters. **Payment methods move into Settings**: the thirteen hard-coded channels are now maintained in the admin console, and “On account” is new — money not yet received, so the entry is automatically excluded from cash received. **Member export by concrete card product**: every product shows how many members hold an active card, single-use trial cards are unchecked by default, both sheets come with header filters, and the card-type statistics count people and skip invalid cards." },
    groups: [
      { title: { zh: "教室总览：拖动改约", en: "Room overview: drag to reschedule" }, points: [
        { zh: "按住色块拖到别的时间或教室，松手即改期", en: "Drag a block to another time or room and drop it" },
        { zh: "只换教室与时间，预约名单原样跟着走", en: "Only the room and time change; the booking list follows" },
        { zh: "拖动时显示「教室 · 新时间」，按 15 分钟吸附", en: "A floating label shows the new room and time; snapping to 15 minutes" },
        { zh: "冲突时段会被拦下并提示，不会覆盖别的课", en: "Conflicting slots are blocked with a message" },
        { zh: "只是点一下（没拖动）照旧打开编辑弹窗", en: "A plain click still opens the edit dialog" },
      ] },
      { title: { zh: "导出安排：PDF / 长图 / Excel", en: "Export: PDF, long image, Excel" }, points: [
        { zh: "PDF 固定一页，不印合计色带，字号自动缩小", en: "The PDF always fits one page, with no summary band" },
        { zh: "长图 PNG / JPG 不分页，可直接发微信群", en: "A non-paginated long image, ready to share in chat" },
        { zh: "Excel 表头带筛选", en: "Excel with header filters" },
      ] },
      { title: { zh: "结账方式词典与挂账", en: "Payment-method dictionary and “On account”" }, points: [
        { zh: "「系统设置 → 支付方式」统一维护，可新增、改名、调序、停用", en: "Maintained under Settings: add, rename, reorder, disable" },
        { zh: "购卡、消课入账、手动入账与筛选全部取自词典", en: "Card purchase, redemption, manual entry and filters all read from it" },
        { zh: "新增「挂账」：钱未收到，这笔不计入现金实收", en: "New “On account”: not counted as cash received" },
      ] },
      { title: { zh: "会员导出按卡课产品细化", en: "Member export by card product" }, points: [
        { zh: "列出每一张具体的卡，可多选、全选、清空", en: "Every concrete card product, multi-selectable" },
        { zh: "每个产品标出「几位会员持有效卡」，单次体验默认不勾", en: "Each product shows its active-card holders; trial cards unchecked by default" },
        { zh: "默认只算有效卡，失效卡不计入", en: "Active cards only by default" },
        { zh: "两张表都开表头筛选；卡种统计按人计", en: "Header filters on both sheets; statistics count people" },
        { zh: "接口总数增至 180 个，本批新增 8 个", en: "180 endpoints in total — 8 new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-07",
    version: APP_VERSION,
    title: { zh: "课程取消规则可设置，小程序日期条合成五个按钮", en: "A configurable cancellation cutoff, and five date buttons in the mini program" },
    summary: { zh: "两处改动。第一，**「系统设置 → 场馆与预约」里新增「课程取消规则」**：填一个数字，就是会员端在开课前多少分钟内不能自己取消预约（默认 120 分钟，即课前两小时，填 0 表示不限制），随时可以改；**员工后台不受这个限制**，前台在预约名单里随时能取消。会员端这边，进入取消时限的预约会显示成「不可取消」，真去取消时也会说明「开课前 120 分钟内不能取消，如需取消请联系前台」。第二，**小程序课表顶部的日期选择合成一排按钮**——原来上面一排「今天 / 明天 / 后天 / 周几」、下面一排日期号，两块分开容易看晕，选到后面的日期时上面的「周四」还会滑出屏幕；现在上下合一，「今天 7、明天 8、后天 9、周四 10、周五 11」，像勤鸟那样。**五个按钮固定不变**，点哪一个只是切换到那一天；**只能选今天及以后**，日历选择器不选过去的日期，左右滑动翻页时今天也是最左边。", en: "Two changes. First, **“Settings → Venue & booking” gains a “Class cancellation rule”**: a single number says how long before the class members can no longer cancel a booking themselves — 120 minutes by default (two hours before the class, 0 for no limit) — and it can be changed at any time. **Staff in the admin console are not affected** and can cancel from the booking list whenever they need to. On the member side, bookings inside the cutoff show as “Cannot cancel”, and a cancellation attempt explains that it cannot be done within 120 minutes of the class and to ask the front desk. Second, **the mini program’s date strip is now one row of buttons**: the old layout had a row of labels above a row of dates, which was hard to take in, and the weekday label scrolled out of view once you picked a later date. Now the label and the date sit together — Today 7, Tomorrow 8, the day after 9, Thursday 10, Friday 11 — the way the reference app does it. **The five buttons never move**, tapping one just switches to that day, and **only today and later can be picked**: the calendar cannot go into the past and swiping stops at today." },
    groups: [
      { title: { zh: "课程取消规则：可配置", en: "A configurable cancellation cutoff" }, points: [
        { zh: "「系统设置 → 场馆与预约」新增「课程取消规则」", en: "A new “Class cancellation rule” panel in Settings" },
        { zh: "默认课前 120 分钟不能自己取消，填 0 表示不限制", en: "120 minutes by default; 0 means no limit" },
        { zh: "员工后台不受限制，随时可以取消", en: "Staff can still cancel from the admin console at any time" },
        { zh: "会员端显示「不可取消」，并说明请联系前台", en: "Members see “Cannot cancel” and a note to ask the front desk" },
      ] },
      { title: { zh: "小程序日期条合成五个固定按钮", en: "Five fixed date buttons in the mini program" }, points: [
        { zh: "「今天 7、明天 8、后天 9、周四 10、周五 11」上下合一", en: "Label and date together: Today 7, Tomorrow 8, …" },
        { zh: "日期条始终以选中的那一天为中心，左右各两天", en: "The strip always centres on the selected day, two days either side" },
        { zh: "往后没有上限；只能选今天及以后，往回滑不到昨天", en: "No limit going forward; only today and later can be picked" },
        { zh: "换掉原生日期选择器：日历图标弹出自建月历，今天以前置灰点不动", en: "A custom month calendar replaces the native picker; past dates are disabled" },
        { zh: "手指在日期条上拖动不会误翻页", en: "Dragging the strip never flips the day by accident" },
        { zh: "接口总数仍为 172 个，本批未新增接口", en: "Still 172 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-04",
    version: APP_VERSION,
    title: { zh: "小程序引导者列表也不再铺介绍，只留姓名与擅长", en: "The mini program’s guides list drops the biography too" },
    summary: { zh: "跟网页版同步的一处精简：小程序「引导者」列表里那一行教练介绍也去掉，每行只留照片、姓名与擅长课程，八十多位教练排下来不再那么长，也更好扫读；完整介绍仍在点「详情」后的弹层里——照片、擅长、简介与「拨打电话」一个字没少。", en: "The same tidy-up as the member site: the mini program’s guides list no longer prints each instructor’s biography under the row. Every row now shows just the photo, the name and the specialities, so a list of eighty-odd coaches is far shorter and easier to scan; the full profile is still in the detail sheet, with the photo, specialities, biography and call button unchanged." },
    groups: [
      { title: { zh: "列表里只留姓名与擅长", en: "Name and speciality only in the list" }, points: [
        { zh: "每行不再铺教练介绍", en: "No biography printed under each row" },
        { zh: "照片、姓名、擅长课程与「详情」按钮", en: "Photo, name, specialities and the “Details” button" },
        { zh: "完整介绍仍在详情弹层里", en: "The full profile is still in the detail sheet" },
        { zh: "接口总数仍为 172 个，本批未新增接口", en: "Still 172 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-04",
    version: APP_VERSION,
    title: { zh: "会员端教练区：一行六位，只留姓名与擅长", en: "The member site’s teacher grid: six per row, name and specialty only" },
    summary: { zh: "会员端首页的「身心引导者」这一区，教练照片太大、一行只有四位，页面被拉得很长；卡片下面还直接铺着教练的长介绍，几张卡片长短不一，网格看着也乱。这一批收干净：**一行放六位教练**，照片跟着格子一起变小（平板 4 位、手机 2 位）；**卡片上不再铺教练介绍**，只留姓名与擅长课程——点卡片或「查看教练介绍」仍能看完整介绍。", en: "The “Guides” section of the member home page had oversized photos, only four teachers per row and a very long page; each card also carried the instructor’s full biography inline, so cards of different lengths left the grid ragged. This batch tidies it up: **six teachers per row**, with the photos shrinking to match (four on tablets, two on phones), and **no biography on the card** — only the name and the specialities — while the full profile is still one tap away via the card or “View profile”." },
    groups: [
      { title: { zh: "一行六位教练", en: "Six teachers per row" }, points: [
        { zh: "每行从 4 位改成 6 位，照片跟着变小", en: "Four per row becomes six, and the photos shrink to match" },
        { zh: "平板 4 位、手机 2 位，宽窄屏都有合适的密度", en: "Four on tablets, two on phones" },
      ] },
      { title: { zh: "卡片上不再铺教练介绍", en: "No biography on the card" }, points: [
        { zh: "只留姓名与擅长课程", en: "Just the name and the specialities" },
        { zh: "点卡片或「查看教练介绍」仍能看完整介绍", en: "The full profile is still one tap away" },
        { zh: "接口总数仍为 172 个，本批未新增接口", en: "Still 172 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-04",
    version: APP_VERSION,
    title: { zh: "小程序约课更顺手：已预约可取消、课程名可点开、日期条换新", en: "Easier booking in the mini program: cancel in place, tap a class for details, new date strip" },
    summary: { zh: "按 1204 需求单把会员端小程序收拾了一遍。已预约的团课**当场就能取消**——以前只显示一个点不动的「已预约」，想取消还得去「我的」里翻，现在按钮直接变成「取消」，确认后席位立刻释放；已经上完的课仍然是「已结束」，不会出现取消按钮。**课程名点开就是课程介绍**：课程图、名称、教练与教室、时间与时长、简介，从屏幕底部弹出。**顶部日期条换成大家习惯的那一套**：上排「今天 / 明天 / 后天」加本周周几，下排一排日期能左右滑动，最右边一个日历图标直接挑任意年月日；原来的「周」视图整个去掉，这一页专心看团课。**首页不再挂着过时的预约**，只显示还没上的课并按上课时间排序，过期的连取消按钮都没有——要看全部记录去「我的」里查。第二个快捷入口从「预约卡」改成**「预约」**，点它直接进团课预约；会员卡仍从「我的 → 预约会员卡」进。**首页顶部加了一排轮播图**，纯展示不跳转，图在后台随时换、不用重新发布小程序。", en: "The member mini program was tidied up to match the 1204 request. A booked group class can now be **cancelled right where it is** — it used to show a disabled “Booked”, and cancelling meant hunting through “Me”; the button now reads “Cancel”, and the seat is released as soon as the member confirms. Classes that have already started still read “Finished” and never show a cancel button. **Tapping a class name opens its details**: photo, name, instructor and room, time and duration, and the description, sliding up from the bottom. **The date strip is now the familiar one**: a row of Today / Tomorrow / Day after plus the weekdays of this week, a scrollable row of dates underneath, and a calendar icon at the end for picking any date at all; the week view is gone, so the page is about group classes only. **The home page no longer lists past bookings** — only classes that are still to come, ordered by start time, with no cancel button on anything expired; the full history stays under “Me”. The second shortcut is now **“Reserve”** instead of the membership card, taking members straight to group-class booking; cards are still under “Me · Cards”. **A row of carousel images** now sits at the top of the home page — display only, no links — and the venue can swap the pictures from the admin console without republishing the mini program." },
    groups: [
      { title: { zh: "已预约的团课当场就能取消", en: "Cancel a booked class right there" }, points: [
        { zh: "已预约的课程按钮直接变成「取消」，确认后席位立刻释放", en: "The button reads “Cancel” and the seat is released on confirmation" },
        { zh: "已经上完的课仍是「已结束」，不会出现取消按钮", en: "Classes already run still read “Finished” — no cancel button" },
        { zh: "首页与课表页行为一致", en: "Home and Schedule behave the same" },
      ] },
      { title: { zh: "课程名点开看课程介绍", en: "Tap a class name for its details" }, points: [
        { zh: "底部弹出：课程图、名称、教练与教室、时间与时长、简介", en: "A sheet with photo, name, instructor and room, time, duration and description" },
        { zh: "没写简介的课程也有提示，不会开天窗", en: "Classes without a description still get a friendly note" },
      ] },
      { title: { zh: "日期条换成熟悉的那一套", en: "A more familiar date strip" }, points: [
        { zh: "上排：今天 / 明天 / 后天 + 本周周几", en: "Top row: today, tomorrow, day after, plus this week's weekdays" },
        { zh: "下排一排日期，左右滑动能看后面半个月", en: "A scrollable row of dates underneath" },
        { zh: "右端日历图标可挑任意年月日", en: "A calendar icon at the end picks any date" },
        { zh: "周视图去掉，这一页专心看团课", en: "The week view is gone — this page is about group classes" },
      ] },
      { title: { zh: "首页不再显示过时的预约", en: "No more past bookings on the home page" }, points: [
        { zh: "只显示还没上的课，按上课时间从近到远排", en: "Only upcoming classes, ordered by start time" },
        { zh: "全部记录去「我的」里查", en: "The full history stays under “Me”" },
        { zh: "第二个快捷入口改成「预约」，直接进团课预约", en: "The second shortcut is now “Reserve”, straight to group-class booking" },
        { zh: "接口总数仍为 172 个，本批未新增接口", en: "Still 172 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-04",
    version: APP_VERSION,
    title: { zh: "后台三处收拾：会员档案按键放大、教室总览换轴、轮播图可维护", en: "Three admin fixes: bigger member actions, swappable room-board axes, manageable carousel" },
    summary: { zh: "员工后台按 1204 需求单改了三处。**会员档案的操作按键从抽屉顶栏挪到会员信息上方单独成一行，字号与按钮整体放大 30%**，八个操作顺序不变。**教室总览多了一种看法**：教室名竖着排在左边、时间横着排在顶行，左右滚动时教室名一直在眼前，不用再左右拖着找教室；表格左上角一个图标点一下就互换，**这个偏好跟随登录账号保存**（和主题色一个做法），换电脑登录还是自己习惯的那一种；单教室模式、全屏大屏与 PDF 导出不受影响。**「系统设置」新增「小程序轮播图」一页**：上传（可多选）、调顺序、写一句图片说明、删掉不用的图，最多 8 张；**上传后服务器自动裁切并压缩**，居中裁成 1080×576 的 JPEG，几百 KB 的原图压到几十到一百多 KB，会员手机加载更快，换图也不用重新发布小程序。新增 4 个接口，接口总数增至 172 个。", en: "The staff console was changed in three places to match the 1204 request. **The action buttons in a member profile moved out of the drawer header into a row of their own above the member details, 30% larger**, with the same eight actions in the same order. **The room overview board gained a second reading**: room names run down the left, time runs across the top, so the room you are looking for stays on screen instead of scrolling away; an icon in the top-left corner swaps the two, and **the preference is saved to the account** (like the theme colour), so the same view follows you to another machine; single-room mode, the full-screen board and the PDF export are untouched. **“Settings” gained a “Mini program carousel” page**: upload (several at once), reorder, add a one-line caption, remove images you no longer want, up to eight of them; **uploads are cropped and compressed on the server**, centred to 1080×576 JPEG, turning a few hundred KB original into tens to ~150 KB so member phones load them quickly, and swapping pictures needs no mini program release. Four endpoints were added, bringing the total to 172." },
    groups: [
      { title: { zh: "会员档案的操作按键放大并独占一行", en: "Member actions enlarged onto their own row" }, points: [
        { zh: "从抽屉顶栏挪到会员信息上方，字号与按钮放大 30%", en: "Moved out of the header and enlarged by 30%" },
        { zh: "编辑、上传照片、购卡、提醒、赠券、导出、删除顺序不变", en: "The same eight actions, same order" },
      ] },
      { title: { zh: "教室总览可以把坐标轴对调", en: "Swap the room-board axes" }, points: [
        { zh: "教室名竖排在左、时间横排在顶，左右滚动时教室名不动", en: "Rooms down the left, time across the top — names stay put while scrolling" },
        { zh: "左上角一个图标点一下就互换", en: "An icon in the top-left corner swaps them" },
        { zh: "偏好跟随登录账号保存，换电脑也一样", en: "The choice is saved to the account and follows you" },
      ] },
      { title: { zh: "小程序轮播图在后台可维护", en: "The carousel is managed in the admin console" }, points: [
        { zh: "上传、调顺序、写说明、删除，最多 8 张", en: "Upload, reorder, caption and remove, up to eight images" },
        { zh: "服务器自动裁成 1080×576 的 JPEG，体积大幅下降", en: "Cropped to 1080×576 JPEG on the server — far smaller files" },
        { zh: "新增 4 个接口，接口总数增至 172 个", en: "Four new endpoints — 172 in total" },
      ] },
    ],
  },
  {
    date: "2026-12-04",
    version: APP_VERSION,
    title: { zh: "小程序登录页认品牌 Logo，预约前先弹确认框", en: "The mini program shows the venue logo, and asks before booking" },
    summary: { zh: "两处小改动，都是为了「别点错、别认错」。登录页以前只有一个写「音」的方块，会员看不出是哪家场馆；现在左上角显示品牌 Logo——优先用后台上传的「品牌图标」，取不到或加载失败时自动退回小程序包内那张，不会开天窗，换场馆也不用重新做小程序。点「预约」以前一下就订上了，手滑点错没法反悔；现在先弹一个确认框，回显课程名、日期与时间段，并写明开课前 30 分钟起可签到、可在「我的预约」里查看、开课前可随时取消，认准了点「确定」才占席位，点「取消」什么也不会发生。首页与课表页走的是同一套。", en: "Two small changes, both about avoiding mistakes. The login page used to show a square with the character 音 on it, which told members nothing about which venue they were at; it now shows the venue logo — the one uploaded under “Brand icon”, falling back automatically to the copy bundled inside the mini program if it cannot be fetched or fails to load, so the venue can be changed without rebuilding the mini program. Tapping “Reserve” used to book straight away, with no way to undo a mis-tap; it now opens a confirmation box that repeats the class name, the date and the time slot, and explains that check-in opens 30 minutes before the class, that the booking is listed under “Me · Bookings”, and that it can be cancelled any time before the class starts. Only “Confirm” takes the seat, and “Cancel” changes nothing. Home and Schedule share the same flow." },
    groups: [
      { title: { zh: "登录页显示品牌 Logo", en: "The login page shows the venue logo" }, points: [
        { zh: "优先显示后台上传的品牌图标，换场馆不用重新做小程序", en: "The uploaded brand icon comes first — no rebuild needed when the venue changes" },
        { zh: "取不到或加载失败时退回包内那张，不会开天窗", en: "If it cannot be fetched or fails to load, the bundled copy is used" },
        { zh: "手机号登录与微信一键登录照旧", en: "Phone sign-in and WeChat sign-in are unchanged" },
      ] },
      { title: { zh: "预约前先弹确认框", en: "A confirmation box before booking" }, points: [
        { zh: "回显课程名、日期与时间段", en: "The class, date and time slot are repeated" },
        { zh: "写明签到与取消规则，认准了再点「确定」", en: "The check-in and cancellation rules are spelled out before confirming" },
        { zh: "点「取消」什么也不会发生，席位还在", en: "“Cancel” changes nothing — the seat stays free" },
        { zh: "首页与课表页行为一致", en: "Home and Schedule behave the same" },
        { zh: "接口总数仍为 168 个，本批未新增接口", en: "Still 168 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-04",
    version: APP_VERSION,
    title: { zh: "安全收紧：验证码不再回显，生产环境启动先自检", en: "Hardened: verification codes no longer come back, production refuses to start unconfigured" },
    summary: { zh: "这一批是给系统上锁，不改任何业务口径。验证码不再出现在任何接口响应里：演示模式的固定码只写进服务器本地日志，页面与接口都拿不到；没开演示模式就直接回「短信通道未启用」，等于把这条登录通道关掉。生产环境启动先自检：没有显式设置密钥、开着短信演示模式、开着演示账号、开着演示数据、还有账号停在初始口令——任何一条不合规，后端拒绝启动并说明是哪一条；密钥不再有兜底默认值，没配时生成随机密钥存在服务器上（重启不掉线，换机器必须显式设置），首次上线后所有员工与会员需要重新登录一次；生产模式下初始账号是随机口令，只在日志里打印一次，忘了用专用脚本重置。高风险操作多一道人工确认：恢复数据库必须原样输入「恢复数据库」，一键清除仍要短信清除码加确认口令。接口密钥的权限也收紧了：备份、附件、整包导出、系统设置、员工账号、操作日志这类一次吐大量敏感数据的只读接口，密钥必须带对应的写范围；密钥不能改密码、不能查自己、不能恢复数据库、不能清数据。安全响应头（内容安全策略、禁止嵌套、禁止嗅探、来源与权限策略）由统一中间件加上。会员端同步把会员卡相关文案统一叫「预约会员卡」，并撤下了真机上打不开的隐私指引入口。", en: "This batch locks the system down without changing any business behaviour. Verification codes no longer come back in any API response: in demo mode the fixed code is written only to a server-side log, so neither the page nor the API can read it, and with demo mode off the API answers “SMS channel not enabled”, which closes that sign-in route altogether. Production now self-checks before it starts: no explicit secret, SMS demo mode still on, demo accounts still on, demo data still on, or an account still on its seeded password — any one of these and the backend refuses to start, saying which. Secrets have no fallback default any more: without one, a random secret is generated and stored on the server (survives restarts, but a new machine must set it explicitly), which means staff and members sign in once more after the first production start. In production the seeded accounts get random passwords printed once in the log, resettable with a dedicated script. Risky operations gained a human check: restoring a database now requires typing “恢复数据库” exactly, and wiping all data still needs the SMS code plus the confirmation phrase. API-key scopes were tightened as well: read-only endpoints that hand out large amounts of sensitive data in one go — backups, member attachments, full exports, system settings, staff accounts, the audit log — now require the matching write scope, and a key cannot change passwords, look itself up, restore the database or wipe data. Security response headers (content security policy, anti-framing, no sniffing, referrer and permissions policies) are applied by one middleware. On the member side, card-related wording is now consistently “reserve a membership card”, and the privacy-guide entries that would not open on a real phone were removed." },
    groups: [
      { title: { zh: "验证码不再回显", en: "Verification codes no longer come back" }, points: [
        { zh: "演示模式的固定码只写进服务器本地日志", en: "In demo mode the fixed code goes only to a server-side log" },
        { zh: "没开演示模式就回「短信通道未启用」，等于关掉这条通道", en: "Without demo mode the API says the SMS channel is off — the route is closed" },
        { zh: "网页端与小程序端页面上不再显示验证码", en: "Neither the web page nor the mini program shows the code" },
      ] },
      { title: { zh: "生产环境启动先自检", en: "Production checks itself before starting" }, points: [
        { zh: "不合规就拒绝启动，并说明是哪一条", en: "It refuses to start and says which rule was broken" },
        { zh: "密钥不再有兜底默认值，没配时生成随机密钥存在服务器上", en: "No fallback secret — a random one is generated and kept on the server" },
        { zh: "首次上线后所有员工与会员需要重新登录一次", en: "After the first production start, staff and members sign in once more" },
        { zh: "生产模式初始口令是随机串，只在日志里打印一次", en: "Production passwords are random and printed once in the log" },
        { zh: "后端依赖全部锁定版本，令牌签发换用 PyJWT", en: "All backend dependencies are pinned; tokens are signed with PyJWT" },
      ] },
      { title: { zh: "高风险操作与接口密钥加锁", en: "Risky actions and API keys are locked down" }, points: [
        { zh: "恢复数据库必须原样输入「恢复数据库」", en: "Restoring a database requires typing “恢复数据库” exactly" },
        { zh: "一键清除仍要短信清除码加确认口令", en: "Wiping all data still needs the SMS code plus the phrase" },
        { zh: "敏感只读接口要求密钥带对应的写范围", en: "Sensitive read-only endpoints now need the matching write scope" },
        { zh: "密钥不能改密码、查自己、恢复数据库与清数据", en: "Keys cannot change passwords, look themselves up, restore or wipe" },
        { zh: "安全响应头由统一中间件加上", en: "One middleware adds the security response headers" },
        { zh: "会员端文案统一叫「预约会员卡」，撤下真机打不开的隐私指引入口", en: "Card wording is unified, and privacy entries that would not open were removed" },
        { zh: "接口总数仍为 168 个，本批未新增接口", en: "Still 168 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-03",
    version: APP_VERSION,
    title: { zh: "引导者「详情」按钮统一，底部导航不再贴着屏幕边缘", en: "The Guides “Details” button matches the rest, and the tab bar no longer hugs the screen edge" },
    summary: { zh: "会员又挑了两处细节：一是引导者页右侧那个看详情的按钮，和全站其它按钮不像一家；二是底部四个导航的文字直接贴到了屏幕最下边，换成没有手势条的机型几乎粘在屏幕上。这一批只动界面，不改业务逻辑。引导者列表右侧的圆形箭头改成和其它页面一样的胶囊小按钮——箭头图标加「详情」两个字，白底浅边、深绿字；擅长标签收成一行，中间被挤扁的姓名与简介重新有了位置；点按钮和点整行都还是弹出同一个详情面板。底部导航改成自己绘制，四个图标沿用全站同一套线条画法，文字与屏幕边缘之间留出一小段缝隙，有手势条的手机自动避开系统横条；首页、课表、我的、设置四页的内容底部预留了导航高度，最后一条信息不会被压住；切换语言时导航文字也跟着一起换。", en: "Members picked out two more details: the “view details” button on the Guides page did not look like the rest of the buttons, and the four tab labels sat flush against the very bottom of the screen — on a phone without a gesture bar they looked almost glued on. This batch changes the interface only, with no behaviour change. The round arrow on the guides list is now the same small capsule button used elsewhere — an arrow icon plus the word “Details”, white with a light border and deep green text; the speciality tags stay on one line, so the squeezed name and biography get their space back; tapping the button or the whole row still opens the same detail sheet. The tab bar is now drawn by the app itself, its four icons use the same line-art style as everywhere else, and the labels sit a little way above the screen edge, automatically clearing the system gesture bar where there is one. Home, Schedule, Me and Settings all leave room at the bottom so the last line of content is not covered, and the tab labels switch language along with the rest of the app." },
    groups: [
      { title: { zh: "「详情」按钮和全站按钮是同一套", en: "The “Details” button now matches every other button" }, points: [
        { zh: "圆形箭头按钮改成带「详情」文字的胶囊小按钮", en: "The round arrow becomes a small capsule button labelled “Details”" },
        { zh: "擅长标签收成一行，中间那列不再被挤成窄柱", en: "Speciality tags stay on one line and the middle column is no longer squeezed" },
        { zh: "微信原生 button 在行里会被撑成整行宽，改用容器承载点击", en: "A native button is forced to the full row width, so a plain container carries the tap" },
        { zh: "整行仍然可点，弹出的详情面板与从前一致", en: "The whole row is still tappable and opens the same detail sheet" },
      ] },
      { title: { zh: "底部导航不再贴着屏幕边缘", en: "The tab bar no longer hugs the bottom edge" }, points: [
        { zh: "导航改成自己绘制，标签文字下方留出一小段缝隙", en: "The bar is drawn by the app, leaving a small gap below the labels" },
        { zh: "四个图标用全站同一套线条画法，不再是位图", en: "The four icons use the app’s line-art style instead of bitmaps" },
        { zh: "有手势条的机型自动避开系统横条", en: "Phones with a gesture bar are cleared automatically" },
        { zh: "四个页面底部预留导航高度，切换语言时导航文字跟着换", en: "The four pages leave room at the bottom, and the labels switch language" },
        { zh: "接口总数仍为 168 个，本批未新增接口", en: "Still 168 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-03",
    version: APP_VERSION,
    title: { zh: "小程序界面重做：按钮统一带图标，隐私保护指引终于找得到", en: "Mini program reworked: unified buttons, and a place to agree to the privacy notice" },
    summary: { zh: "会员提了两件事。一是头像上传：微信说还没同意隐私保护指引时，屏幕上只有一句提示，会员根本找不到在哪里同意——因为失败分支只写了一句错误文案，页面上没有任何能点的东西。现在页面会直接给出「同意并继续」按钮，点一下调起微信的授权弹窗，同意后接着选照片上传；旁边还有「查看隐私保护指引」可以直接读协议，「设置」页与登录页底部各留了一个常驻入口。二是整体观感：底部标签栏只有四个字没有图标、各页按钮各画各的、「引导者」页排版乱、登录按钮写着「手机号登录」太长。这一批把这些逐条改掉：底部四个标签（首页、课表、我的、设置）配上了房子、日历、人像、齿轮四个线性图标，未选中灰、选中深绿；全站按钮统一成胶囊形，高度、字号、圆角一致，并新建了一套随文字变色的线条图标，主要按钮都带上图标；引导者列表改成左照片、中名字与擅长、右圆形箭头按钮，详情弹层加了拖拽指示条与带电话图标的「拨打电话」；登录按钮改成「登录」两个字。", en: "Members raised two things. First, avatar upload: when WeChat said the privacy notice had not been agreed to, the screen showed one line of text and nothing to tap — the failure branch only wrote an error message. The page now offers an “Agree and continue” button that raises WeChat’s authorisation sheet and then carries on with the photo picker, plus a “View privacy notice” button that opens the platform’s policy page, with standing entries on the Settings page and at the bottom of the login page. Second, the overall look: the bottom tab bar had text but no icons, every page drew its own buttons, the “Guides” page was a mess, and the sign-in button read “Sign in with mobile”, which is too long. All of that is fixed here: the four tabs (Home, Schedule, Me, Settings) now carry line icons — a house, a calendar, a person and a gear — grey when idle and deep green when selected; every button is now the same capsule shape with the same height, type size and radius, backed by a new set of line icons that take the colour of the text around them, with icons on the primary buttons; the guides list is now a photo on the left, name and specialities in the middle and a round arrow button on the right, and the detail sheet has a drag handle and a “Call” button with a phone icon; the sign-in button is now just “Sign in”." },
    groups: [
      { title: { zh: "隐私保护指引终于找得到", en: "The privacy notice is now reachable" }, points: [
        { zh: "头像上传被拦下时，页面直接给出「同意并继续」按钮", en: "When the avatar upload is blocked, the page offers an “Agree and continue” button" },
        { zh: "同意后接着选照片上传，不用退出重进", en: "Once agreed, the photo picker continues without leaving the page" },
        { zh: "同一块提示里还有「查看隐私保护指引」，可打开平台协议页", en: "The same panel offers “View privacy notice”, which opens the platform policy" },
        { zh: "「设置」页与登录页底部各有常驻入口", en: "Standing entries on the Settings page and at the bottom of the login page" },
        { zh: "已经同意过的会员不会被多弹一次框，老基础库也不会被卡住", en: "Members who already agreed are not prompted again, and older base libraries are not blocked" },
      ] },
      { title: { zh: "按钮全站统一，主要按钮都带图标", en: "One button style across the app, with icons on primary actions" }, points: [
        { zh: "按钮统一成胶囊形，高度、字号、圆角一致", en: "All buttons are capsules with one height, type size and radius" },
        { zh: "新建一套线条图标，颜色跟着文字走", en: "A new set of line icons that take the colour of their text" },
        { zh: "微信登录、登录、保存资料、退出登录、拨打电话都带上了图标", en: "WeChat sign-in, sign-in, save, sign out and call now carry icons" },
      ] },
      { title: { zh: "底部标签栏补上图标", en: "The tab bar gets its icons" }, points: [
        { zh: "首页、课表、我的、设置各配一个线性图标", en: "Home, Schedule, Me and Settings each get a line icon" },
        { zh: "未选中是灰色、选中是深绿，与整套松绿配色一致", en: "Grey when idle, deep green when selected, matching the palette" },
      ] },
      { title: { zh: "引导者页重新排版，登录按钮变短", en: "Guides page re-laid out, sign-in button shortened" }, points: [
        { zh: "列表左照片、中名字与擅长、右圆形箭头按钮", en: "Photo left, name and specialities centre, round arrow button right" },
        { zh: "详情弹层加了拖拽指示条与带电话图标的「拨打电话」", en: "The detail sheet gains a drag handle and a “Call” button with a phone icon" },
        { zh: "「手机号登录」改成「登录」两个字", en: "“Sign in with mobile” becomes “Sign in”" },
        { zh: "接口总数仍为 168 个，本批未新增接口", en: "Still 168 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-03",
    version: APP_VERSION,
    title: { zh: "授权手机号失败看得见原因，还多一条能走通的老路", en: "Phone-number authorisation failures now say why, with a fallback that still works" },
    summary: { zh: "会员手机上点「授权手机号并登录」还是报错，而且两种说法都名不副实：「你取消了手机号授权」（会员根本没取消）、「没有拿到手机号授权，请升级微信后重试」（微信版本也不旧）。真实原因被笼统的提示盖住了，场馆只能靠会员口述复现。这一批把它挖出来并做实：微信返回的原始提示现在原样显示在屏幕上，按「未开通手机号快速验证组件」「隐私保护指引没同意」「会员自己拒绝」「验证次数用尽」「微信服务异常」五类分别给出中文说法与下一步——会员自己拒绝时还会告诉他可以在微信「我 → 设置 → 小程序 → 权限管理」里重置手机号授权。隐私保护指引没同意时，小程序会自动调起微信的隐私授权弹窗，同意后再点一次按钮就能登录。另外补上一条兜底：有些基础库不返回手机号授权码，只给加密包（encryptedData + iv），以前小程序会当成「没拿到授权」直接报错，现在由后端用该次登录的 session_key 在服务端解密出手机号，照样绑定并登录——session_key 只留在服务端进程内，不下发到小程序、不进票据、不入库。旧版本小程序里那句笼统提示还会把整个授权面板收起来，看着像「点了没反应」，新版本面板一直留着，可以直接重试。", en: "Tapping “Authorise number and sign in” on a member’s phone still failed, and both messages were misleading: “Authorisation cancelled” — the member had not cancelled anything — and “No mobile number authorisation received — please update WeChat” — WeChat was not out of date. A vague message was hiding the real reason, leaving the venue to reconstruct it from members’ descriptions. This batch digs it out and makes it actionable: WeChat’s raw error now appears on screen as-is, and is sorted into five cases — phone-number verification not enabled, privacy consent missing, member declined, verification quota used up, WeChat unavailable — each with its own Chinese wording and next step. When a member declined, they are told how to reset the permission in WeChat (Me → Settings → Mini Programs → Permissions). When the privacy declaration is the blocker, the mini program now raises WeChat’s privacy authorisation sheet automatically, and one more tap signs them in. A fallback was added as well: some base libraries return no phone-number code, only an encrypted blob (encryptedData + iv). The mini program used to treat that as “no authorisation” and give up; now the backend decrypts the phone number with that login’s session_key and completes the binding — the session_key stays inside the server process and is never sent to the mini program, put in the ticket, or stored in the database. The old vague message also collapsed the whole authorisation panel, which looked like the button did nothing; the panel now stays put so the member can simply try again." },
    groups: [
      { title: { zh: "失败原因看得见", en: "Failures now show their cause" }, points: [
        { zh: "微信的原始提示原样显示在屏幕上，截图给场馆就能定位", en: "WeChat’s raw error is shown on screen as-is — a screenshot is enough to pinpoint it" },
        { zh: "按未开通组件、隐私没同意、会员拒绝、次数用尽、微信异常五类分别说明", en: "Five cases are told apart: not enabled, privacy not agreed, declined, quota used up, WeChat error" },
        { zh: "会员自己拒绝时，提示可在微信里重置手机号授权后再点一次", en: "A declined authorisation explains how to reset the permission and tap again" },
        { zh: "旧版本会把授权面板整个收起来，现在面板一直留着可直接重试", en: "The old build collapsed the authorisation panel; it now stays open for a retry" },
      ] },
      { title: { zh: "隐私保护指引没同意时自动调起授权", en: "Privacy consent is requested automatically" }, points: [
        { zh: "遇到隐私相关的报错时自动调起微信的隐私授权弹窗", en: "WeChat’s privacy sheet is raised automatically on privacy-related errors" },
        { zh: "同意后再点一次「授权手机号并登录」即可登录", en: "One more tap on the button signs the member in" },
        { zh: "同时覆盖 errno 112 与隐私未同意两种报法", en: "Covers both errno 112 and “privacy not authorised”" },
      ] },
      { title: { zh: "老式加密包也能走通", en: "The older encrypted payload now works too" }, points: [
        { zh: "小程序把 encryptedData 与 iv 一并上报，后端用 session_key 解出手机号", en: "The mini program sends encryptedData and iv; the backend decrypts the number with session_key" },
        { zh: "session_key 只留在服务端进程内，不下发到小程序、不入库", en: "The session_key never leaves the server process and is never stored" },
        { zh: "两种加密包拼法都能解，解不出时给中文提示", en: "Both payload layouts are handled, with a plain message when decryption fails" },
      ] },
      { title: { zh: "后端的说法更准", en: "The backend now says the right thing" }, points: [
        { zh: "授权码失效：提示再点一次授权按钮即可，不用换登录方式", en: "An expired code now asks for one more tap instead of switching sign-in method" },
        { zh: "接口未授权：提示联系场馆管理员去公众平台开通组件", en: "An unauthorised interface points staff to the platform component" },
        { zh: "接口总数仍为 168 个，本批未新增接口", en: "Still 168 endpoints — no new ones in this batch" },
      ] },
    ],
  },
  {
    date: "2026-12-03",
    version: APP_VERSION,
    title: { zh: "小程序微信一键登录打通，头像上传不再没反应", en: "Mini program WeChat sign-in completed, avatar upload now responds" },
    summary: { zh: "会员反馈了两件事：一是登录页点「微信登录」之后弹了个框，最后还是只能手机号登录；二是个人中心点头像说要上传或更换照片，但点了完全没反应。这一批把两件事都查清并改掉了。微信登录走不通的原因是多层的：登录页要等后台接口返回才知道要不要显示微信入口，以前这一步没做预热，首屏常常先只有手机号登录，等按钮补出来时会员已经点过一轮；现在小程序一启动就把这份开关取回来缓存好，登录页一打开就能看到「微信一键登录」。真正授权手机号那一步，失败原因以前只有一句笼统的提示，现在按微信返回的原始信息分成「用户拒绝」「未开通手机号快速验证」「系统异常」几种说法讲清楚，并且把原始报错自动报给后台记进操作日志，场馆在后台就能看到会员手机上到底卡在哪一步，不用靠猜。头像那件事的原因是选照片的回调只写了成功没写失败：微信把相册拦下来的时候（没同意隐私保护指引、没给相册权限），小程序收不到任何回应，屏幕上就什么也不会发生——这就是「点了没反应」。现在补上了失败提示，并加了隐私授权的兜底，被拦下时也会明确告诉会员该怎么做。", en: "Members reported two things: tapping “Sign in with WeChat” on the login page showed a dialog and then fell back to phone-code sign-in as the only option; and tapping the avatar in the profile page, which is labelled “upload or change your photo”, did nothing at all. Both are diagnosed and fixed here. WeChat sign-in was failing for layered reasons: the login page has to ask the backend whether to show the WeChat entry at all, and that request was not warmed up, so the first screen usually showed phone-code sign-in only and the button appeared a beat later, after the member had already tapped through it. The mini program now fetches and caches that switch as soon as it starts, so “Sign in with WeChat” is there the moment the login page opens. At the actual phone-number authorisation step, a failure used to produce one vague message; it now sorts WeChat’s raw error into “user declined”, “phone-number verification not enabled” and “system error” and says which one it is, and it reports the raw error to the backend so the venue can see exactly where a member got stuck instead of guessing. The avatar behaved the same way for the same kind of reason: the photo picker had a success callback but no failure callback, so when WeChat blocked the album — privacy declaration not accepted, album permission not granted — the mini program heard nothing back and the screen showed no response at all. There is now a failure message, plus a privacy-authorisation fallback, so a blocked pick tells the member what to do." },
    groups: [
      { title: { zh: "微信一键登录能真的走通", en: "WeChat sign-in now completes" }, points: [
        { zh: "小程序启动就把后台开关取回来缓存好，登录页一打开就有微信入口", en: "The backend switch is fetched and cached at launch, so the WeChat entry is there on the first screen" },
        { zh: "首次进入不再只有手机号登录可选", en: "Phone-code sign-in is no longer the only visible option on arrival" },
        { zh: "取不到开关时仍照常回落手机号验证码登录", en: "If the switch cannot be fetched, phone-code sign-in still works" },
      ] },
      { title: { zh: "授权失败会说明原因", en: "Failures now explain themselves" }, points: [
        { zh: "按微信的原始提示区分「用户拒绝」「未开通手机号快速验证」「系统异常」", en: "Raw WeChat errors are sorted into declined, not-enabled and system-error" },
        { zh: "失败时自动把原始报错报给后台，记进操作日志", en: "The raw error is reported to the backend and written to the operation log" },
        { zh: "新增接口 POST /api/public/auth/wechat/report，只写日志、不返回会员信息", en: "New POST /api/public/auth/wechat/report: logging only, no member data returned" },
        { zh: "场馆在后台「操作日志」里按 wechat 分类即可查到", en: "Staff can find them under the wechat category in the operation log" },
      ] },
      { title: { zh: "点头像能换照片", en: "Tapping the avatar changes your photo" }, points: [
        { zh: "补上选照片的失败提示，微信拦下相册时不再毫无反应", en: "The photo picker now reports failures instead of staying silent" },
        { zh: "没同意隐私保护指引或没给相册权限时，提示该怎么做", en: "Missing privacy consent or album permission is explained" },
        { zh: "加了隐私授权兜底，旧基础库也能正常选照片", en: "A privacy-authorisation fallback keeps old base libraries working" },
        { zh: "选照片被取消时不做多余提示", en: "Cancelling the picker stays silent" },
      ] },
    ],
  },
  {
    date: "2026-12-03",
    version: APP_VERSION,
    title: { zh: "小程序引导者页：详情能点开了，底部课程清单已移除", en: "Mini program guides page: details open, course list removed" },
    summary: { zh: "会员反馈小程序「引导者」页有两个问题，这一批都改掉了。第一个是「详情」点不开：以前点一下只是把内容写到名单下面的一张卡片里，而引导者常常有几十位，那张卡片被压在整份名单底下，屏幕上什么也没发生，看着就像按钮失灵；现在改成从屏幕底部弹出一块面板，照片、擅长方向、简介与「拨打电话」一眼就能看到，点右上角「关闭」或点半透明遮罩收起，面板内部点击不会误关。第二个是底部那份课程清单：它与首页、课表页重复，这一页现在只负责列引导者，课程到「首页 / 课表」看即可，顺带也去掉了「一次性把全部课程下发下来」的开销，页面更轻、打开更快。", en: "Members reported two problems with the mini program’s Guides page, and both are fixed here. First, “Details” did nothing: tapping it only wrote the profile into a card below the list, and with dozens of coaches on screen that card sat far below the fold — nothing appeared to happen. It now slides up as a panel from the bottom of the screen, showing the photo, specialties, short bio and a call button; tap “Close” or the dimmed background to dismiss it, and taps inside the panel no longer close it by accident. Second, the course list at the bottom is gone: it repeated what the Home and Schedule pages already show, so this page now lists coaches only, and the page no longer pulls down the full course catalogue — lighter and quicker to open." },
    groups: [
      { title: { zh: "「详情」点得开了", en: "Details now open" }, points: [
        { zh: "点「详情」从屏幕底部弹出面板，不再压在名单底下", en: "Tapping Details slides a panel up from the bottom" },
        { zh: "面板里有照片、擅长方向、简介与拨打电话", en: "Photo, specialties, bio and a call button inside" },
        { zh: "点「关闭」或遮罩收起，面板内部点击不会误关", en: "Close button or tap outside to dismiss; taps inside do not close it" },
        { zh: "中英文文案同步", en: "Chinese and English wording both updated" },
      ] },
      { title: { zh: "底部课程清单已移除", en: "The course list at the bottom is gone" }, points: [
        { zh: "引导者页底部的「课程」卡片整个去掉", en: "The course card at the bottom is removed" },
        { zh: "课程到「首页 / 课表」看，不再重复一遍", en: "Classes live on Home and Schedule" },
        { zh: "不再一次性下发全部课程，页面更轻、打开更快", en: "No more downloading the whole course catalogue" },
      ] },
    ],
  },
  {
    date: "2026-12-03",
    version: APP_VERSION,
    title: { zh: "小程序发布准备，微信一键登录即将上线", en: "Mini program release prep, WeChat sign-in going live" },
    summary: { zh: "微信登录的功能做完了，接下来是让它真正能被会员用上。这一批把小程序推到可以上传、可以审核、可以发布的状态。第一，接口地址按环境自动切换：小程序原来把地址写死成本机地址，直接发布的话会员手机上一打开就是「网络异常」——手机上根本没有那台电脑；现在开发者工具里的开发版照旧连本机后端，继续联调不受影响，预览版、体验版与正式版一律走线上 https 域名。第二，AppID 按本场馆小程序填好，存放 AppID 与 AppSecret 的本地文件已加入忽略规则，密钥不会被提交进仓库。第三，新增《会员端小程序发布指南》：公众平台登记 request 合法域名、开通「手机号快速验证」组件、隐私保护指引与类目资质，到服务器配置 WX_APPID 与 WX_SECRET、上传代码、提交审核、发布，再到发版后的逐项检查清单与常见卡点对照表，一步一步写清。服务器配好后，/api/public/app-config 返回的 wechat_login 会变成 true，小程序登录页的「微信一键登录」按钮随之出现在会员手机上；没配则照常使用手机号验证码登录。", en: "The WeChat sign-in is built; now it has to reach members. This release takes the mini program to the point where it can be uploaded, reviewed and published. First, the API address now switches by environment: it used to be hard-coded to a loopback address, which would have left every phone on “network error” the moment the build was published — there is no such computer on a phone. The DevTools build still talks to the local backend so day-to-day work is unaffected, while preview, trial and production builds all use the live https domain. Second, the AppID is set to this venue’s mini program and the local file holding the AppID and AppSecret is ignored by git, so the secret never enters the repository. Third, a new release guide walks through the whole procedure: registering the request domain on the WeChat console, enabling the phone-number verification component, the privacy declaration and the service category, configuring WX_APPID and WX_SECRET on the server, uploading the code, submitting it for review, publishing, and finally a per-item post-release checklist with a table of common snags. Once the server is configured, /api/public/app-config reports wechat_login as true and the “Sign in with WeChat” button appears on members’ phones; without it, the verification code still works exactly as before." },
    groups: [
      { title: { zh: "接口地址按环境自动切换", en: "The API address follows the environment" }, points: [
        { zh: "开发者工具里的开发版连本机后端，继续联调不受影响", en: "The DevTools build keeps talking to the local backend" },
        { zh: "预览版、体验版、正式版一律走线上 https 域名", en: "Preview, trial and production builds use the live https domain" },
        { zh: "按微信的环境标识判定，基础库过旧时按正式环境处理", en: "Switching keys off WeChat’s environment flag, with a safe fallback" },
      ] },
      { title: { zh: "AppID 与密钥", en: "AppID and the secret" }, points: [
        { zh: "AppID 已按本场馆小程序填好", en: "The AppID is set to this venue’s mini program" },
        { zh: "存放 AppID 与 AppSecret 的本地文件已加入忽略规则，不入库", en: "The local credential file is ignored by git" },
      ] },
      { title: { zh: "《会员端小程序发布指南》", en: "A release guide for the mini program" }, points: [
        { zh: "一次性准备：登记合法域名、开通手机号验证组件、隐私指引、类目资质", en: "One-off setup: domain, phone verification, privacy, category" },
        { zh: "服务器配置 WX_APPID 与 WX_SECRET，并用接口自检是否生效", en: "Configure the credentials on the server and verify via the API" },
        { zh: "上传代码、提交审核、发布，再按清单逐项检查", en: "Upload, submit for review, publish, then work through the checklist" },
        { zh: "附常见卡点对照表：真机报错、按钮不出现、审核被拒等", en: "A table of common snags: device errors, missing button, rejections" },
      ] },
      { title: { zh: "操作指南补两条常见问题", en: "Two new FAQ entries" }, points: [
        { zh: "小程序改了功能，怎么发布上线", en: "How to publish an updated mini program" },
        { zh: "登录页没有「微信一键登录」按钮怎么办", en: "Why the WeChat button is missing" },
      ] },
    ],
  },
  {
    date: "2026-12-02",
    version: APP_VERSION,
    title: { zh: "小程序微信一键登录，绑定微信里的手机号", en: "One-tap WeChat sign-in with phone binding" },
    summary: { zh: "小程序登录以前只有「手机号 + 短信验证码」一种方式，会员第一次用要先等验证码。现在登录页多了一颗微信绿的「微信一键登录」按钮：点一下即用微信身份登录。第一次用微信登录、后台还没有对应手机号时，页面会展开一块浅色的授权区，引导会员授权微信里绑定的手机号；允许后就用这个手机号建档，或者绑定到馆里已有的那份会员档案（预约、会员卡、购卡记录全部对得上），随后自动登录。授权过一次以后再点就直接进，不用再输验证码。会员点了拒绝也不会卡住——页面给出中文提示，手机号加验证码登录照旧可用。绑好之后「我的」页手机号下方会出现一枚绿色的「已绑定微信账号」标记；同一个手机号不允许绑第二个微信，冲突时提示改用手机号验证码登录。按钮是否显示由后台开关决定：只有服务器上配置了小程序的 AppID 与 AppSecret（WX_APPID / WX_SECRET）时才出现，没配置时小程序照常用手机号验证码登录，不影响使用。网页会员端的登录方式没有改动。", en: "The mini program used to offer only a mobile number plus an SMS code, so a first-time member had to wait for a text. The sign-in page now carries a WeChat-green “Sign in with WeChat” button: one tap signs you in with your WeChat identity. The first time, when the backend has no phone number for that WeChat account yet, the page opens a light panel asking the member to authorise the mobile number linked to their WeChat; once allowed, that number either creates a profile or attaches to the member profile the venue already has — bookings, membership cards and card orders all line up — and you are signed in automatically. After that a single tap goes straight in, no verification code. Declining the authorisation does not block anything: the page explains in Chinese and the phone-and-code route stays available. Once linked, a green “WeChat account linked” mark appears under the phone number on the “Me” page. One mobile number cannot be linked to two WeChat accounts; if it is already linked elsewhere, you are asked to sign in with the verification code instead. Whether the button appears is decided by a backend switch: it shows only once the mini program’s AppID and AppSecret (WX_APPID / WX_SECRET) are configured on the server — without them the mini program keeps using the verification code exactly as before. The web member site is unchanged." },
    groups: [
      { title: { zh: "微信一键登录", en: "One-tap WeChat sign-in" }, points: [
        { zh: "登录页新增微信绿按钮，点一下即用微信身份登录", en: "A WeChat-green button signs you in with one tap" },
        { zh: "已绑过手机号的会员直接进，不用再点任何东西", en: "Members already linked go straight in" },
        { zh: "原来的手机号 + 验证码表单完整保留", en: "The phone-and-code form stays exactly as it was" },
      ] },
      { title: { zh: "首次引导授权手机号", en: "Authorising the phone number" }, points: [
        { zh: "页面说明要授权什么，再给出「授权手机号并登录」按钮", en: "The page says what is being authorised, then offers the button" },
        { zh: "有档案就绑定过去，没有就按这个手机号新建", en: "Existing profiles are linked; new ones are created from the number" },
        { zh: "点了拒绝也能继续用手机号验证码登录", en: "Declining still leaves the verification-code sign-in available" },
        { zh: "授权凭证一次性、15 分钟有效，过期会提示重新发起", en: "The ticket is single-use and valid for 15 minutes" },
      ] },
      { title: { zh: "绑定状态看得见", en: "The binding is visible" }, points: [
        { zh: "「我的」页手机号下方显示绿色「已绑定微信账号」标记", en: "A green “WeChat account linked” mark appears on the Me page" },
        { zh: "一个手机号不能绑两个微信，冲突时给出中文提示", en: "One number cannot hold two WeChat accounts" },
        { zh: "后台会员档案也记下这个微信，接口里以 wx_bound 标明", en: "The backend records the binding and reports it as wx_bound" },
      ] },
      { title: { zh: "开关与配置", en: "Switch and configuration" }, points: [
        { zh: "后台开关 wechat_login 决定小程序是否显示微信入口", en: "The wechat_login switch controls the button" },
        { zh: "没配小程序 AppID 与 AppSecret 时按钮不出现，功能不受影响", en: "Without the credentials the button stays hidden and nothing breaks" },
        { zh: "微信侧的报错都翻成中文提示，不给会员看英文错误码", en: "WeChat error codes are translated into Chinese" },
      ] },
    ],
  },
  {
    date: "2026-12-02",
    version: APP_VERSION,
    title: { zh: "暖陶棕换成醇酒红，墨岩灰换成克莱因蓝", en: "Clay becomes wine red, slate becomes Klein blue" },
    summary: { zh: "7 套配色里原来的暖陶棕与墨岩灰偏素、辨识度也弱，这一批把它们分别换成当下更流行的红色系与蓝色系。暖陶棕改成醇酒红：深酒红侧边栏 + 酒红主色，比原来的浅棕更有存在感，侧边栏文字的对比度也更稳；墨岩灰改成克莱因蓝：高饱和的宝蓝侧边栏与主色，是当下最常见的「流行蓝」，与已有的雾霭蓝（低饱和雾蓝）区分得很清楚，两套看着不会像。仍是 7 套配色——松墨绿、雾霭蓝、醇酒红、暮山紫、克莱因蓝、晨曦橙、樱花粉，前五套深色侧边栏、后两套明亮浅色。色板键名由 clay / slate 改成 wine / klein，读取与保存两条路径都做了兼容：老账号里存的旧键名会自动认成新配色，不会莫名其妙退回默认的松墨绿。主题依旧跟随当前登录账号保存，换设备登录仍是同一套配色。", en: "The clay and slate palettes looked a little flat and were hard to tell apart at a glance, so this release replaces them with two much more current colour families. Clay becomes Wine red: a deep wine sidebar with a wine-toned primary colour — far more present than the old pale brown, and steadier for the sidebar text. Slate becomes Klein blue: a high-saturation royal blue sidebar and primary colour, the “trendy blue” most products reach for; it is clearly distinct from the mist blue already in the set, so the two never look alike. Still seven palettes — pine, mist blue, wine red, dusk violet, klein blue, sunrise orange and sakura pink: five with dark sidebars and two bright ones. The palette keys change from clay / slate to wine / klein, and both the read and the save path handle the old keys: an account still holding an old key is mapped onto the new palette instead of silently falling back to the default pine. The theme is still saved against the signed-in account and follows you to another machine." },
    groups: [
      { title: { zh: "暖陶棕 → 醇酒红", en: "Clay becomes wine red" }, points: [
        { zh: "深酒红侧边栏 + 酒红主色，导航、标题与主按钮整体走酒红系", en: "A deep wine sidebar and wine-toned primary buttons throughout" },
        { zh: "比原来的浅棕更有存在感，侧边栏文字对比度也更稳", en: "More present than the old pale brown, with steadier text contrast" },
      ] },
      { title: { zh: "墨岩灰 → 克莱因蓝", en: "Slate becomes Klein blue" }, points: [
        { zh: "高饱和宝蓝侧边栏与主色，是当下最常见的「流行蓝」", en: "A high-saturation royal blue — the fashionable blue of the moment" },
        { zh: "与已有的雾霭蓝区分清楚，两套不会看着像", en: "Clearly distinct from the mist blue already in the set" },
      ] },
      { title: { zh: "老账号不用动", en: "Existing accounts keep working" }, points: [
        { zh: "色板键名由 clay / slate 改为 wine / klein", en: "The palette keys change from clay / slate to wine / klein" },
        { zh: "旧键名在读取与保存时都会自动换成新配色，不会退回默认色", en: "Old keys are mapped on both read and save, never falling back to the default" },
        { zh: "仍是 7 套配色，主题依旧跟随当前登录账号保存", en: "Still seven palettes, still saved to the signed-in account" },
      ] },
    ],
  },
  {
    date: "2026-12-02",
    version: APP_VERSION,
    title: { zh: "明亮主题下侧边栏看得清，主题按钮换成调色盘图标", en: "Readable light-theme sidebar, palette icon for themes" },
    summary: { zh: "上一批把侧边栏整套装成随主题切换之后，还剩两处尾巴没收，这一批一起修掉。一是浅底上的字太淡：分组标题（「排课中心」「资源与商品」这些）、鼠标移上去展开的子菜单浮层、部分导航文字与品牌副标题仍然是按深色侧边栏写死的浅色值，落到米白或淡粉的底上几乎消失。现在这些颜色全部拆成随主题切换的变量——明亮主题下分组标题换成与主色同系的深棕 / 玫红，子菜单浮层改成近白浅底 + 深色文字 + 同色系边框，导航正文与副标题一并加深，对比度都在 4.5:1 以上；顺带修掉一个老问题，变量表里的 --sidebar-text 曾经写成自己引用自己，等于没有取值。二是导航底部的主题按钮：原来是一颗填着当前主题色的实心圆点，松墨绿主题下就是深绿圆点压在深绿侧边栏上，基本看不见，用户不知道那里能点；现在换成调色盘图标，只用一种颜色、跟随侧边栏文字色，7 套配色下都一眼可辨，点开仍是 7 套配色可选，主题依旧跟着当前登录账号保存。", en: "Two loose ends from the previous release are settled here. First, some text was too pale on the light backgrounds: the sidebar group headings (排课中心, 资源与商品 and the rest), the sub-menu flyout that opens on hover, parts of the navigation text and the brand subtitle were all still hard-coded for the dark sidebar, so on a cream or blush background they more or less disappeared. These colours are now theme variables too — on bright themes the group headings turn a deep brown or rose to match the main colour, the flyout becomes a near-white panel with dark text and a matching border, and the navigation text and subtitle are darkened, all above a 4.5:1 contrast ratio. An old defect is fixed along the way: --sidebar-text was defined as a reference to itself, which meant it had no value. Second, the theme button in the sidebar footer used to be a solid dot filled with the current theme colour, so on the pine theme it was a dark green dot on a dark green sidebar — practically invisible, and nobody knew it could be clicked. It is now a palette icon drawn in a single colour that follows the sidebar text colour, clearly visible under all seven palettes; clicking it still offers the same seven palettes, and the theme is still saved against the signed-in account." },
    groups: [
      { title: { zh: "明亮主题下侧边栏的文字全部看得清", en: "Everything in the light-theme sidebar is readable" }, points: [
        { zh: "分组标题（排课中心、资源与商品等）改成随主题切换", en: "Group headings now follow the theme" },
        { zh: "展开的子菜单浮层改成近白浅底 + 深色文字 + 同色系边框", en: "The sub-menu flyout becomes a near-white panel with dark text" },
        { zh: "导航正文与品牌副标题在明亮主题下加深，对比度均在 4.5:1 以上", en: "Navigation text and brand subtitle darkened, contrast above 4.5:1" },
        { zh: "修掉 --sidebar-text 自己引用自己的老问题", en: "The self-referencing --sidebar-text variable is fixed" },
      ] },
      { title: { zh: "主题切换按钮改成调色盘图标", en: "The theme button is now a palette icon" }, points: [
        { zh: "原来那颗与主题同色的圆点基本看不见，已换成调色盘图标", en: "The invisible theme-coloured dot becomes a palette icon" },
        { zh: "图标只用一种颜色，7 套配色下都一眼可辨", en: "One colour only — visible under all seven palettes" },
        { zh: "点开仍是 7 套配色，当前的一套标着「当前」", en: "Clicking it still offers seven palettes, with the current one marked" },
        { zh: "主题依旧跟随当前登录账号保存", en: "The theme is still saved to the signed-in account" },
      ] },
    ],
  },
  {
    date: "2026-12-02",
    version: APP_VERSION,
    title: { zh: "打印只有一张纸，主题色加两套明亮配色", en: "One sheet of paper, two brighter themes" },
    summary: { zh: "上一批把大屏改成深色、把 Ctrl+P 改成打印当前画面之后，紧接着冒出两个尾巴，这一批一并收掉。一是打印多出一张空白纸：按 Ctrl+P 时打印预览写着「共 2 张」，第二张整张全白——后台页面的最小高度正好等于一整页，纸面宽度也没有按 A3 锁住，内容稍微高一点点就溢到了第二页，溢出来的那点在白纸上什么也看不见。现在纸面宽度锁死在 A3 横向的可打印区域，页面高度改成「内容多高纸就多高」，再把当天全部教室整体缩放压进一页，打印预览从 2 张回到 1 张；用浏览器菜单直接打印也一样只有一页。二是配色都是深色：新增的雾霭蓝、暖陶棕、暮山紫、墨岩灰四套侧边栏都是深色，这一批补上晨曦橙与樱花粉两套明亮浅色配色，连同原来的松墨绿共 7 套；为了让明亮配色站得住，侧边栏的底色、文字、悬停、选中、品牌字与头像一整套颜色都改成随主题切换的变量，品牌字在浅底上也换成深色——原来固定白字，浅底上几乎看不见。主题仍然跟随当前登录账号保存。", en: "Two loose ends from the previous release are settled here. First, printing produced a blank second sheet: Chrome’s preview said “2 pages” and the second one was completely empty — the admin page’s minimum height is exactly one page tall, and the width was never locked to A3, so anything a little taller spilled onto page two, where it was invisible on white paper. The width is now pinned to A3 landscape’s printable area, the page height follows the content, and the whole board is scaled down to fit one sheet: the preview is back to a single page, and printing through the browser menu gives the same result. Second, the palettes were all dark: mist blue, clay, dusk violet and slate all had dark sidebars. Two bright ones join them now — sunrise orange and sakura pink — making seven in all. The sidebar’s background, text, hover, active state, brand lettering and avatar now all follow the theme, and the brand lettering turns dark on light sidebars; it used to be fixed white and was nearly invisible on a pale background. The theme is still saved against the signed-in account." },
    groups: [
      { title: { zh: "打印不再多出第二张空白纸", en: "No more blank second sheet" }, points: [
        { zh: "打印预览从「共 2 张」回到「共 1 张」", en: "The preview goes from “2 pages” back to “1 page”" },
        { zh: "页面最小高度放开，内容多高纸就多高，不再凭空溢出一页", en: "The minimum height is released, so the page grows with the content instead of overflowing" },
        { zh: "纸面宽度按 A3 横向的可打印区域锁死", en: "The width is pinned to A3 landscape’s printable area" },
        { zh: "当天全部教室整体缩放压进一页", en: "The whole day of rooms is scaled down onto one sheet" },
        { zh: "浏览器菜单直接打印同样只有一页", en: "Printing through the browser menu gives one page too" },
      ] },
      { title: { zh: "主题色增加到 7 套，两套明亮配色", en: "Seven palettes, two of them bright" }, points: [
        { zh: "新增晨曦橙（米白底 + 橙色主色）与樱花粉（淡粉底 + 玫红主色）", en: "Sunrise orange (cream and orange) and sakura pink (blush and rose)" },
        { zh: "侧边栏底色、文字、悬停、选中与头像一律随主题切换", en: "Sidebar background, text, hover, active state and avatar all follow the theme" },
        { zh: "品牌字在明亮主题下改成深色，不再是看不清的白字", en: "Brand lettering turns dark on bright themes instead of unreadable white" },
        { zh: "主题依旧跟随当前登录账号保存", en: "The theme is still saved to the signed-in account" },
      ] },
    ],
  },
  {
    date: "2026-12-02",
    version: APP_VERSION,
    title: { zh: "大屏默认深色、打印当前画面，后台可换主题色", en: "A darker board, printing the board you see, and five admin themes" },
    summary: { zh: "这一批把公共区域大屏与后台的整体观感一起调了一遍。一是全屏排课表默认改成深色模式，右上角那行操作提示的字号放大一倍（12 像素 → 24 像素），站在远处也看得清，深浅色切换按钮照旧保留。二是 Ctrl+P 终于打对了东西：以前按打印打出来的是普通的教室总览页面——浏览器的打印预览会重新加载网页，大屏状态直接丢掉；现在改成拦截 Ctrl/Cmd+P，把当前大屏单独渲染到一个打印窗口再输出，一律浅色、并且不打印任何背景填充（省墨），纸张仍是 A3 横向一页放下。三是左侧导航底部的图标改成不带外框的文字标记：语言切换显示 EN（中文界面）或 中（英文界面），帮助改成 ?，主页仍是小房子，并新增第四个标记——主题色块，点开可选 5 套配色（松墨绿 / 雾霭蓝 / 暖陶棕 / 暮山紫 / 墨岩灰），整个后台立刻变色；主题选择跟随当前登录账号保存，换台电脑登录仍是同一套配色，不同账号各选各的。", en: "This release refreshes the public-area board and the look of the whole admin console. First, the full-screen schedule board now opens in dark mode, and the hint line at the top right is twice as large (12px → 24px); the light/dark toggle is still there. Second, Ctrl+P finally prints the right thing: it used to print the ordinary classroom overview, because Chrome's print preview re-loads the page and loses the board state. The shortcut is now intercepted and the current board is rendered into its own print window — always light, and with no background fills at all so it saves ink — still A3 landscape on a single page. Third, the icons at the bottom of the left navigation are now frameless text marks: the language switch reads EN (in the Chinese interface) or 中 (in the English one), help became a ?, the home icon stayed, and a fourth mark was added — the theme swatch. Clicking it offers five palettes (pine, mist blue, clay, dusk violet and slate) and the whole console changes colour immediately. The theme is saved against the signed-in account, so it follows you to another machine, and each account can pick its own." },
    groups: [
      { title: { zh: "全屏排课表默认深色，提示文字放大一倍", en: "The board now opens dark, with a bigger hint" }, points: [
        { zh: "大屏打开即是深色模式，深浅色切换按钮照旧保留", en: "The board opens in dark mode; the light/dark toggle is unchanged" },
        { zh: "右上角操作提示的字号由 12 像素放大到 24 像素", en: "The hint at the top right grows from 12px to 24px" },
        { zh: "手机端的拖动提示同样放大", en: "The mobile drag hint is enlarged as well" },
      ] },
      { title: { zh: "Ctrl+P 打印当前这一屏大屏", en: "Ctrl+P prints the board you are looking at" }, points: [
        { zh: "以前打印出来的是普通后台页面，现在打出来就是眼前这一屏", en: "It used to print the ordinary admin page; now it prints the board itself" },
        { zh: "一律输出浅色版本，不打印任何背景填充，省墨", en: "Always light, with no background fills — ink-friendly" },
        { zh: "A3 横向一页放下当天全部教室", en: "A3 landscape, every room of the day on one page" },
      ] },
      { title: { zh: "侧边栏四个无边框标记与 5 套主题色", en: "Four frameless marks and five palettes" }, points: [
        { zh: "语言切换用文字表示：中文界面显示 EN，英文界面显示 中", en: "The language switch reads EN in Chinese and 中 in English" },
        { zh: "帮助改成问号，主页仍是小房子，三个标记都不带外框", en: "Help becomes a ?, home stays a house, and none of them is boxed" },
        { zh: "新增主题色块，点开可选 5 套配色，整个后台立刻变色", en: "A new theme swatch offers five palettes and recolours the console at once" },
        { zh: "主题跟随当前登录账号保存，换设备登录仍是同一套配色", en: "The theme is saved to the account and follows you to another device" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "小程序中英双语：设置页可切换语言", en: "The mini program is now bilingual" },
    summary: { zh: "会员端小程序从上线起，所有文案——首页的四个入口、课表的日 / 周切换、「我的」页的四个标签、签到说明、购卡说明、登录页与设置页——都写死成中文，一个字都没法改。这一批把小程序做成真正可切换的中英双语：「设置」页新增「语言」一栏，中文与 English 随时切换，点一下当前页立刻生效，底部四个标签栏（首页 / 课表 / 我的 / 设置）与顶部导航标题一起改写；选择保存在手机本地，下次打开仍是上次选的语言，首次启动还会按微信的系统语言自动判断，英文系统直接进英文界面。同时建立了一套统一的双语词条表（中文 / 英文各 218 条），八个页面的界面文案、日期写法、席位与预约 / 购卡申请 / 会员卡状态、课程类型以及网络与接口的兜底提示全部补齐双语；课程名、教练名、教室名、场馆名与地址在后台本来就维护了英文名，英文语言下自动改用英文名，缺英文时回退中文。顺带修掉一个小问题：「我的」页的会员卡状态以前直接显示后端的英文状态键（active、expired…），现在按语言显示「正常」「已过期」或 Active / Expired。", en: "Every string in the member mini program has been hard-coded in Chinese since launch: the four entries on the home screen, the day / week switch on the schedule, the four tabs under “Me”, the check-in and card-buying instructions, the sign-in page and the settings page. The mini program is now genuinely bilingual. The settings page gained a “Language” section with Chinese and English; picking one updates the current page instantly and rewrites both the four tab-bar labels (Home / Schedule / Me / Settings) and the navigation bar title. The choice is stored on the phone, so it survives a restart, and on the very first launch the app follows the WeChat system language — an English system opens straight into the English interface. A single shared dictionary now backs all eight pages (218 entries per language): interface copy, date and weekday formats, seat states, booking / card-request / membership-card states, course types and every network or API fallback message. Course, coach, room, venue names and the address already have English versions maintained in the admin console, so the English interface picks those up automatically and falls back to Chinese when an English name is missing. A small defect was fixed along the way: the membership-card status used to show the raw backend key (active, expired…) and now reads “正常”, “已过期” or Active / Expired depending on the language." },
    groups: [
      { title: { zh: "「设置」页新增语言选择", en: "A language switch in Settings" }, points: [
        { zh: "新增「语言」一栏，中文与 English 随时切换，当前选中的用主色标出", en: "A new “Language” section with Chinese and English; the current choice is highlighted" },
        { zh: "点一下当前页立刻换成对应语言", en: "The current page switches language immediately" },
        { zh: "底部四个标签栏与顶部导航标题一起改写", en: "The four tab-bar labels and the navigation title are rewritten as well" },
        { zh: "选择保存在手机本地，首次启动按微信系统语言自动判断", en: "The choice is stored on the phone; the first launch follows the WeChat system language" },
      ] },
      { title: { zh: "八个页面全部补齐中英双语", en: "All eight pages are now bilingual" }, points: [
        { zh: "统一的双语词条表，中文与英文各 218 条", en: "One shared dictionary with 218 entries per language" },
        { zh: "日期与星期双语：12 月 1 日 周二 / Dec 1 Tue", en: "Dates and weekdays: 12 月 1 日 周二 / Dec 1 Tue" },
        { zh: "席位、预约、购卡申请、会员卡与课程类型的状态全部随语言切换", en: "Seat, booking, card-request, card and course-type labels all follow the language" },
        { zh: "网络与接口的兜底提示一并双语", en: "Network and API fallback messages are bilingual too" },
      ] },
      { title: { zh: "英文语言下自动改用后台的英文名", en: "English names come from the admin console" }, points: [
        { zh: "课程、教练、教室、场馆与地址自动取后台维护的英文名，缺英文时回退中文", en: "Courses, coaches, rooms, venue and address use the English names from the admin console, falling back to Chinese" },
        { zh: "会员的预约记录、会员卡与购卡申请同步改用英文名与英文状态", en: "Members’ bookings, cards and requests use English names and statuses too" },
        { zh: "会员卡状态以前显示后端英文状态键，现按语言显示「正常」或 Active", en: "Card status used to show the raw backend key; it now reads “正常” or Active" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "会员名单导出真的带上照片，登录提示更清楚", en: "The member export really carries photos now" },
    summary: { zh: "后台「会员管理 → 导出 → 导出会员名单（Excel，含照片）」，菜单名字里明明写着「含照片」，可打开导出的文件一看，「照片」那一列是空的——历史数据里的会员照片绝大多数存成外链地址，而导出程序只会读取本地上传的那一类照片，于是五千多张脸一张都没进表格。现在导出前会把外链照片取回来、缓存到服务器本地，并统一转成 96 像素的 JPEG 缩略图（Excel 只认 JPG / PNG），再真的嵌进单元格里；同一个地址只下载一次，第二次导出直接复用缓存。取不到或格式异常的照片自动跳过，并在「卡种统计」页写明「照片：已嵌入 N 张，M 张未能取得」。实测 5241 名会员的完整导出嵌入 5234 张照片，文件 9.3 MB，用时 11.6 秒；客户档案的单页导出同样带上 240 像素的照片。导出窗口新增「附带会员照片」勾选项，默认勾上，不需要时取消即可——不联网、导出更快、文件也小得多。同一批里，会员端手机号登录弹窗上那行「演示会员可使用 13900001001」也撤掉了，改成「首次登录会自动建立会员档案，验证码已自动发送」；《会员手机端操作指南》的登录示意图同步更新。", en: "Under “Members → Export → Export member list (Excel)”, the menu promised photos, but the “photo” column of the exported file was empty: most legacy member photos are external links and the exporter only read locally uploaded images, so not one of five thousand faces made it into the workbook. Exported photos are now fetched, cached on the server and converted to 96-pixel JPEG thumbnails (Excel only accepts JPG and PNG) before being embedded in the cells; each address is downloaded once and reused afterwards. Photos that cannot be fetched are skipped, and the “card-type summary” sheet states how many were embedded. A full export of 5241 members embedded 5234 photos — 9.3 MB in 11.6 seconds — and the single-member profile export carries a 240-pixel photo too. The export dialog gained an “Include member photos” checkbox, on by default; untick it and the export stays offline, faster and far smaller. The same batch removed the demo phone number from the member sign-in dialog, which now reads “Your membership profile is created automatically on first sign-in”, and the member guide was updated to match." },
    groups: [
      { title: { zh: "导出 Excel 真的把照片嵌进去", en: "Photos are really embedded now" }, points: [
        { zh: "外链照片导出前自动下载并缓存成 96 像素 JPEG 缩略图", en: "External photos are downloaded and cached as 96-pixel JPEG thumbnails" },
        { zh: "同一个地址只下载一次，第二次导出直接复用缓存", en: "Each address is downloaded once and reused afterwards" },
        { zh: "取不到的照片自动跳过，并在「卡种统计」页写明嵌入数量", en: "Unfetchable photos are skipped and the summary sheet states the count" },
        { zh: "实测 5241 名会员的导出嵌入了 5234 张照片，用时 11.6 秒", en: "5241 members exported with 5234 embedded photos in 11.6 seconds" },
      ] },
      { title: { zh: "导出窗口可按需取舍照片", en: "Photos are optional in the export dialog" }, points: [
        { zh: "新增「附带会员照片」勾选项，默认勾上", en: "A new “Include member photos” checkbox, on by default" },
        { zh: "取消勾选后不联网、导出更快、文件也小得多", en: "Unticking it keeps the export offline, faster and much smaller" },
      ] },
      { title: { zh: "会员端登录提示去掉演示账号", en: "The demo account is gone from the sign-in dialog" }, points: [
        { zh: "「演示会员可使用 13900001001」整个删除", en: "The “Demo member: 13900001001” hint is removed" },
        { zh: "改为「首次登录会自动建立会员档案，验证码已自动发送」", en: "It now reads “Your membership profile is created automatically on first sign-in”" },
        { zh: "《会员手机端操作指南》的登录示意图同步更新", en: "The member guide’s sign-in illustration was updated to match" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "全屏排课表字号全面放大，课程名自动换行不再被截断", en: "Bigger type on the big board, long class names wrap instead of being cut" },
    summary: { zh: "全屏排课表是投到公共区域大屏上给会员看的，字却一直只有十几像素，坐在三米外根本看不清；课程名一长就被一行文字截掉后半截。现在整块大屏的字号全面放大——左上角标题 15 → 26 像素、左侧时间刻度 11 → 18 像素（时间轴本身从 52 加宽到 76 像素）、标题栏教室名 12 → 22 像素并可占两行，中间的日期与实时时钟也同步放大；右上角那几行操作提示保持原样。排课块里的文字改成自动换行，并按格子的宽高挑一个尽量大的字号：短名字用大字号（实测 20 像素），长课程名自动折行并适当缩小，实在放不下时先舍掉时间那一行，把位置让给课程名。实测 24 字课程名折行后完整显示，30 字日程标题折成两行、字号降到 11 像素，依然一字不落。手机端的缩放与拖动查看不受影响。", en: "The full-screen schedule is what members see on a public display, yet its text was barely a dozen pixels tall — unreadable from across the room — and a long class name was cut off mid-sentence. Type is now much larger throughout: the title in the top left goes from 15 to 26 pixels, the hourly scale on the left from 11 to 18 pixels (the axis itself widens from 52 to 76 pixels), the room names in the header from 12 to 22 pixels and may now take two lines, and the centred date and ticking clock are enlarged too; the hint text in the top right stays as it was. Text inside the blocks now wraps automatically and each block picks the largest font that fits its own cell — short names get a big font (21 pixels measured), long names wrap and shrink, and when the block is too short the time line gives up its space to the class name. A 24-character class name wraps and shows in full; a 30-character booking wraps to two lines at 11 pixels with nothing missing. Zooming and panning on phones are unaffected." },
    groups: [
      { title: { zh: "整块大屏的字号全面放大", en: "Bigger type throughout the board" }, points: [
        { zh: "左上角标题 15 → 26 像素，日期与实时时钟同步放大", en: "The top-left title grows from 15 to 26 pixels, along with the date and clock" },
        { zh: "左侧时间刻度 11 → 18 像素，时间轴加宽到 76 像素", en: "The hourly scale grows from 11 to 18 pixels and the axis widens to 76" },
        { zh: "标题栏教室名 12 → 22 像素，名字长的教室可以占两行", en: "Room names grow from 12 to 22 pixels and may take two lines" },
        { zh: "右上角的操作提示保持原样", en: "The hint text in the top right stays as it was" },
      ] },
      { title: { zh: "排课内容自动换行，尽量完整显示", en: "Block text wraps so nothing is lost" }, points: [
        { zh: "排课块与日程块的文字自动换行，长课程名折成两行", en: "Class and booking text wraps instead of running on one line" },
        { zh: "每个块按格子的宽高挑尽量大的字号，短名字用大字号", en: "Each block picks the largest font that fits its own cell" },
        { zh: "格子矮时先舍掉时间那一行，把位置让给课程名", en: "In a short block the time line gives up its space to the class name" },
        { zh: "实测 24 字课程名与 30 字日程标题都完整显示", en: "A 24-character class name and a 30-character booking both show in full" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "全屏排课表只显示当天有排课的教室，列宽平均占满全宽", en: "The big board shows only the rooms booked that day" },
    summary: { zh: "「全屏排课表」是投到公共区域大屏上给会员看的。以前它把场馆里所有教室都摆出来，没排课的教室就是一条空柱子，白占着宽度，把真正有课的教室挤得又窄又挤，课程块里的字也看不清。现在大屏只显示当天有安排的教室——有团课排期，或有内部使用、公司活动、Outlook 会议等占用——空教室不再占那一列。剩下的这几间教室把整屏宽度平均分掉：实测 4 间教室时每列 383 像素，四列相加正好等于表格宽度，一点不浪费，课程块里的时间与课程名宽出一大截，站在远处也看得清。当天一间教室都没有安排时，大屏中央直接显示「当天没有排课」，而不是一整屏空格子。手机端的缩放与拖动查看不受影响。", en: "The “Full screen schedule” is what members see on a public display. It used to lay out every room in the venue, so rooms with nothing booked were blank columns taking up width while the rooms that did have classes were squeezed. The board now shows only the rooms with something on that day — a class, or an internal, company or Outlook booking — and those rooms share the full width equally: with four rooms each column measures 383 pixels and the four add up to exactly the table width, so every column is much wider and the text inside the blocks is readable from across the room. On a day with nothing scheduled the board says so in the middle instead of showing an empty grid. Zooming and panning on phones are unaffected." },
    groups: [
      { title: { zh: "只显示当天有排课的教室", en: "Only the rooms booked that day" }, points: [
        { zh: "大屏只保留当天有内容的教室：团课排期或内部占用", en: "Only rooms with a class or a booking that day are kept" },
        { zh: "当天完全空闲的教室不再占那一列", en: "Rooms with nothing on no longer take a column" },
        { zh: "当天没有安排时，中央显示「当天没有排课」", en: "On a day with nothing scheduled the board says so in the middle" },
      ] },
      { title: { zh: "列宽平均占满全宽", en: "Columns share the full width" }, points: [
        { zh: "剩下的教室平均分掉整屏宽度，不再空出一大片", en: "The remaining rooms split the full width evenly" },
        { zh: "实测 4 间教室时每列 383 像素，四列正好等于表格宽度", en: "With four rooms each column measures 383 pixels and the four add up to the table width" },
        { zh: "课程块里的时间与课程名宽出一大截，远处也看得清", en: "Times and class names inside the blocks are much easier to read" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "小程序课表页与首页：按钮不再挤占课程信息", en: "Mini program buttons no longer squeeze the class info" },
    summary: { zh: "小程序「课表」页与「首页」的今日团课里，每节课右边那颗按钮原来撑得很宽，把左边的课程信息挤成两三行，扫一眼看不全。现在按钮只留「三个字」左右的宽度——「预约 / 已预约 / 已满员 / 已结束」都是这么窄的一颗；左侧的课程名、时间、讲师、教室与余位各占一行，不用再眯着眼分辨哪段是哪段；小程序里的按钮也顺手统一了一遍。", en: "On the mini program’s “Schedule” tab and home page the button beside each class was far too wide, squeezing the class details on the left into two or three lines. The buttons are now only about three characters wide (“Book”, “Booked”, “Full”, “Ended”), and the class name, time, teacher, room and remaining seats each sit on their own line." },
    groups: [
      { title: { zh: "按钮只留三个字", en: "Three-character buttons" }, points: [
        { zh: "「预约 / 已预约 / 已满员 / 已结束」统一收到「三个字」左右的宽度", en: "“Book”, “Booked”, “Full” and “Ended” are all sized to about three characters" },
        { zh: "左侧课程信息因此宽敞许多，一行放得下，不再折成两三行", en: "The details on the left now fit on one line instead of wrapping" },
        { zh: "按钮状态照旧：过时的课「已结束」并置灰，可约的「预约」", en: "States are unchanged: finished classes show a disabled “Ended” button" },
        { zh: "全站按钮统一：按文字排版的按钮一律按文字宽度收缩", en: "Buttons across the app now shrink to their text" },
        { zh: "只有「登录」「退出登录」这类整行主操作保持满行宽度", en: "Only full-width primary actions such as Sign in and Sign out stay full width" },
      ] },
      { title: { zh: "全站按钮统一", en: "One button style app-wide" }, points: [
        { zh: "小程序里所有按文字排版的按钮都改成按文字宽度收缩，不再撑满整行", en: "Every text-sized button in the mini program now hugs its label instead of filling the row" },
        { zh: "引导者「详情」、购卡「申请购买」、「我的」页的「复制 / 取消」一并收窄", en: "Teacher “Details”, product “Apply to buy” and the “Copy / Cancel” buttons on “Me” are narrowed too" },
        { zh: "「登录」「退出登录」「保存资料」这类整行主操作保持满行宽度", en: "Full-width actions such as Sign in, Sign out and Save stay full width" },
      ] },
      { title: { zh: "信息各占一行", en: "One detail per line" }, points: [
        { zh: "课程名单独一行，时间与讲师一行，教室与余位一行", en: "The class name, the time with teacher, and the room with seats each get a line" },
        { zh: "日视图与周视图同步调整，首页的团课列表一并调整", en: "Day and Week views are adjusted the same way, as is the home page list" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "教室总览去掉顶部色块条，纵向空间让给日程表", en: "Room overview loses the colour-chip strip" },
    summary: { zh: "教室总览的多教室视图里，筛选条下面还有一排：左边的 ← → 方向键、中间一串按当天安排着色的教室色块、右边一句「色块：绿=有排课 橙=仅占用 灰=空闲」。这一排整个去掉，色块说明也一并撤掉——筛选条右侧本来就有「课程占用 / 内部使用 / 企业活动 / Outlook 会议」四种颜色的正式图例，说明并不缺。少掉的一整排高度全部让给下面的排课时间轴，日程表整体上提，一屏能多看出一段时间。", en: "In the multi-room overview there was still a strip under the filter bar: ← → arrows on the left, a row of room chips coloured by that day’s bookings in the middle, and the note “Green=classes Amber=reserved Grey=free” on the right. The whole strip is removed, notes included — the filter bar already carries the proper legend for classes, internal use, corporate events and Outlook meetings. The freed height goes entirely to the timetable below, which now starts higher on the page." },
    groups: [
      { title: { zh: "顶部那一排整个去掉", en: "The strip is gone" }, points: [
        { zh: "← → 方向键、教室色块与色块说明一并删除", en: "The arrows, the room chips and the colour note are all removed" },
        { zh: "筛选条右侧的四种颜色图例原样保留，颜色含义不缺", en: "The four-colour legend stays in the filter bar" },
        { zh: "教室多的时候仍可横向拖动表格，左侧时间轴保持可见", en: "The table can still be dragged sideways with the time axis pinned" },
      ] },
      { title: { zh: "空间让给日程表", en: "Room for the timetable" }, points: [
        { zh: "省下的一整排高度全部让给下面的排课时间轴", en: "The freed height goes entirely to the timetable below" },
        { zh: "表头高度与时间刻度维持原样，左右两列仍然严格对齐", en: "Header height and time marks are unchanged, so the columns still line up" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "小程序课表页：去掉月视图与扫码签到，左右滑动翻页", en: "A leaner mini program schedule" },
    summary: { zh: "小程序的「课表」页是会员最常看的一页，可它在手机上并不顺手：整月的日历挤在屏幕里，要一天一天点；工具条右边还挂着一个「扫码签到」，而签到在首页和「我的」页都能做；日期左右的箭头小得难点；已经上过的课点了预约才弹提示。这一批把月视图整个去掉，只留「日」「周」；「扫码签到」撤走，签到统一去「首页 → 到店签到」或「我的」页；箭头按钮加大成圆形，并新增左右滑动翻页——日视图翻一天，周视图翻一周；已经上过的课，预约按钮直接显示「已结束」并且点不动。", en: "The mini program’s “Schedule” tab is the page members open most, yet it did not suit a phone: the month calendar was cramped and needed day-by-day tapping; a “Scan to check in” button sat in the toolbar even though check-in exists on the home and Me pages; the date arrows were tiny; and finished classes only complained after you tapped “Book”. The month view is gone, leaving Day and Week; the scan button has moved to “Home → Check in” or “Me”; the arrows are now round and larger, and swiping the page steps to the previous or next day (a whole week in Week view); classes that have already started show a disabled “Ended” button right away." },
    groups: [
      { title: { zh: "只留日 / 周", en: "Day and week only" }, points: [
        { zh: "月视图整个去掉，顶部切换只剩「日」「周」两个", en: "The month view is removed; only Day and Week remain" },
        { zh: "看某一天在日视图里翻过去，看整周安排切到周视图", en: "Step to a single day in Day view, or switch to Week for the whole week" },
      ] },
      { title: { zh: "扫码签到撤走", en: "Scan check-in moved" }, points: [
        { zh: "工具条上的「扫码签到」按钮删除，这一页空间腾给课表内容", en: "The “Scan to check in” button is removed, freeing room for the schedule" },
        { zh: "签到在「首页 → 到店签到」与「我的」页都能做，功能不受影响", en: "Check-in still lives on “Home → Check in” and the “Me” tab" },
      ] },
      { title: { zh: "翻页更顺手", en: "Easier paging" }, points: [
        { zh: "日期左右的箭头按钮加大成圆形，点得准", en: "The arrows beside the date are now round and larger" },
        { zh: "页面上左右滑动即可切换上一天 / 下一天，周视图一次翻一周", en: "Swipe the page to step a day back or forward; Week view steps a whole week" },
        { zh: "竖着滑动仍是正常上下滚动，不会误触翻页", en: "Vertical swipes still scroll normally and never trigger paging" },
      ] },
      { title: { zh: "过时的课直接置灰", en: "Finished classes show as ended" }, points: [
        { zh: "开始时间已过的课，预约按钮直接显示「已结束」并且点不动", en: "Classes that already started show a disabled “Ended” button" },
        { zh: "不用点了才弹出「课程已开始，无法预约」的提示", en: "No more warning dialog after tapping a finished class" },
        { zh: "与网页端说法一致，两边都是「已结束」", en: "Matches the member website, which also says “Ended”" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "小程序「我的」页改成横排图标入口，新增「设置」页", en: "Icon shortcuts on “Me” and a new Settings tab" },
    summary: { zh: "小程序登录后，「我的」页原来是「上传照片 / 更换手机号 / 到店签到」几行竖着排的按钮，底部还单独放着一个「退出登录」按钮。现在头部改成三个横排图标入口——手机（更换手机号）、扫码框（到店签到）、箭头出门（退出登录），画法与首页那四个入口一致，每个图标下面一行小字，底部那个退出登录按钮随之删除。头像可以直接点，右下角带一个小相机角标，点开就是上传或更换照片。场馆信息整个从「我的」页移除，底部导航加到四个 Tab：首页 / 课表 / 我的 / 设置。「设置」页里有软件版本信息（版本号与运行环境）、场馆信息（地址点开直接唤起地图导航、电话点开直接拨号），最下面是退出登录按钮。为了让地址真的能导航，后台「系统设置 → 场馆资料」加了两栏场馆经纬度：填好坐标点地址就跳导航，没填则把地址复制到剪贴板并提示。", en: "After signing in, the mini program’s “Me” tab used to stack “Upload photo / Change mobile number / Check in” as separate buttons in a column, with a lone sign-out button at the bottom. The header now shows three icons side by side — a phone (change mobile number), a scan frame (check in) and an arrow leaving a door (sign out) — drawn in the same style as the four entries on the home page, each with a short label underneath; the bottom sign-out button is gone. The avatar itself is now tappable, with a small camera badge in the corner, opening the upload or replace flow. Venue details are removed from the “Me” tab entirely, and the bottom bar grows to four tabs: Home, Schedule, Me and Settings. Settings shows the app version (version number and environment), the venue details (tap the address for turn-by-turn navigation, tap the phone number to dial) and ends with the sign-out button. To make navigation actually work, “Settings → Venue & booking” gained two fields for the venue coordinates: with coordinates filled in, tapping the address opens the map; without them the address is copied to the clipboard with a hint." },
    groups: [
      { title: { zh: "「我的」页头部", en: "The “Me” header" }, points: [
        { zh: "更换手机号、到店签到、退出登录改成三个横排图标入口，画法与首页一致", en: "Change mobile number, check in and sign out are now three icons in a row, drawn like the home page entries" },
        { zh: "每个图标下面一行小字，一眼认得出功能", en: "Each icon carries a short label underneath" },
        { zh: "页面底部原来的「退出登录」按钮删除", en: "The old sign-out button at the bottom of the page is removed" },
      ] },
      { title: { zh: "头像直接换", en: "Tap the avatar to change the photo" }, points: [
        { zh: "点头像直接上传或更换照片，头像右下角带小相机角标", en: "Tapping the avatar uploads or replaces the photo, with a small camera badge in the corner" },
        { zh: "页面上有一行小字提示「点击头像可上传或更换照片」", en: "A short hint tells members the avatar is tappable" },
      ] },
      { title: { zh: "新增「设置」页", en: "A new Settings tab" }, points: [
        { zh: "底部导航加到四个 Tab：首页 / 课表 / 我的 / 设置", en: "The bottom bar grows to four tabs: Home, Schedule, Me and Settings" },
        { zh: "场馆信息整个从「我的」页移除，挪进「设置」页", en: "Venue details move out of the “Me” tab into Settings" },
        { zh: "「设置」页含软件版本信息：版本号与运行环境（开发版 / 体验版 / 正式版）", en: "Settings shows the app version and the environment (dev / trial / release)" },
        { zh: "地址点开直接唤起地图导航，电话点开直接拨号", en: "The address opens turn-by-turn navigation and the phone number opens the dialer" },
        { zh: "「设置」页最后是退出登录按钮", en: "The sign-out button sits at the bottom of Settings" },
      ] },
      { title: { zh: "后台补上场馆坐标", en: "Venue coordinates in the admin" }, points: [
        { zh: "「系统设置 → 场馆资料」新增场馆纬度与场馆经度两栏", en: "Settings → Venue details gains venue latitude and longitude fields" },
        { zh: "纬度 -90–90、经度 -180–180，超出范围直接提示，不让保存", en: "Latitude must be -90–90 and longitude -180–180; out-of-range values are rejected" },
        { zh: "没填坐标时点地址会把地址复制到剪贴板并提示，不会报错", en: "Without coordinates, tapping the address copies it to the clipboard with a hint" },
      ] },
    ],
  },
  {
    date: "2026-12-01",
    version: APP_VERSION,
    title: { zh: "预约教室的时间并成一格，结束时间必须晚于开始", en: "One cell for both times, and the end always comes later" },
    summary: { zh: "「预约教室」弹窗里，开始时间和结束时间以前是两个各自占一格的字段，一个格子放一件事，填的时候要上下对着看。现在两个时间合并成一个「起止时间」格子，左右各占一半宽度，左格开始、右格结束。同时加上一条硬规矩：结束时间必须晚于开始时间，填反了当场提示并挡住保存，提示就贴在弹窗里，不用关掉窗口才看得到。", en: "In the “Reserve room” dialog the start and end times used to sit in two separate cells, one field per row, so you had to match them up by eye. Both times now share a single “Start & end time” cell, each taking half the width — start on the left, end on the right. The dialog also enforces one rule: the end time must be later than the start time, and a reversed pair is reported right away and blocked from being saved, with the message visible inside the dialog." },
    groups: [
      { title: { zh: "起止时间合并", en: "One cell for both times" }, points: [
        { zh: "开始与结束时间合并到同一个单元格，标题改为「起止时间」", en: "Start and end times share one cell titled “Start & end time”" },
        { zh: "两个输入框各占一半宽度，左格开始、右格结束", en: "Each input takes half the width — start on the left, end on the right" },
        { zh: "弹窗因此省下一整行，教室、用途名称、预约日期、起止时间依次排开", en: "The dialog loses a row as the fields now sit side by side" },
      ] },
      { title: { zh: "结束时间必须晚于开始时间", en: "The end time must be later" }, points: [
        { zh: "保存前先在前端校验，填反了当场提示并挡住提交", en: "The form is checked before saving and a reversed pair is blocked" },
        { zh: "提示留在弹窗内可见，改好时间再保存即可", en: "The message shows inside the dialog, so it can be fixed right away" },
        { zh: "后端本就有同样校验，前后端各挡一道", en: "The server keeps its own check, so both ends of the flow are covered" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "入账类别做成词典，税率按类别自动算", en: "A category dictionary with per-category tax rates" },
    summary: { zh: "不同产品可能有不同税率，但「入账类别」以前是写死的七项，税率更是直接写死在小票里（永远 6%）。现在「入账类别」升级成后台可维护的词典：新增「系统设置 → 类别词典」页签，每条类别带中文名、英文名、税率与说明，还能排序与停用；财务入账与卡课产品两处下拉都改读这份词典，手动入账选好类别自动带出该类别的税率、也可逐单临时改；账单小票按入账那一刻的税率算税额（价内税率），之后改税率不影响已经开出的流水和小票。已被产品或流水引用的类别不能删、只能停用，删掉的进回收站可恢复。", en: "Different products may carry different tax rates, yet the entry categories were hard-coded and the receipt always applied 6%. Categories are now maintained in a dictionary under Settings → Category dictionary, with a Chinese name, an English name, a tax rate and a note for each entry, plus ordering and deactivation. The finance and product dropdowns read that dictionary, manual entries pick up the category’s rate automatically and can override it for a single entry, and receipts calculate the tax at the rate stored when the entry was posted — so later rate changes never alter past transactions or receipts. A category already used by products or transactions can only be deactivated, never deleted; deleted ones can be restored from the recycle bin." },
    groups: [
      { title: { zh: "类别词典", en: "Category dictionary" }, points: [
        { zh: "「系统设置 → 类别词典」可新建、编辑、启用停用入账类别", en: "Create, edit, enable or disable entry categories under Settings" },
        { zh: "每条类别带中文名、英文名、税率、说明与排序", en: "Each entry carries a Chinese name, English name, tax rate, note and order" },
        { zh: "类别代码是产品与流水认人的稳定键，创建后不能改", en: "The code is the stable key used by products and transactions and cannot be changed later" },
        { zh: "改名后报表、导出与小票上的类别名一起跟着变", en: "Renaming updates labels across reports, exports and receipts" },
      ] },
      { title: { zh: "按类别计税", en: "Tax by category" }, points: [
        { zh: "财务入账与卡课产品的类别下拉都改读词典，新增类别两处立刻可选", en: "Both dropdowns read the dictionary, so a new category shows up right away" },
        { zh: "手动入账选中类别后自动带出该类别的税率，单笔可临时改", en: "Manual entries auto-fill the category rate and allow a per-entry override" },
        { zh: "价内税率：去税金额 = 含税金额 ÷ (1 + 税率)", en: "Tax-inclusive: net amount = gross ÷ (1 + rate)" },
        { zh: "税率在入账那一刻存进流水，之后改词典不影响已开出的单与小票", en: "The rate is snapshotted into the transaction, so later changes leave past receipts untouched" },
      ] },
      { title: { zh: "删除保护", en: "Deletion guard" }, points: [
        { zh: "已被产品或流水引用的类别不允许删除，提示改为停用", en: "Categories in use cannot be deleted; the prompt suggests deactivating instead" },
        { zh: "停用的类别不再出现在下拉里，历史流水仍按原类别显示", en: "Deactivated categories leave the dropdowns while history keeps its category" },
        { zh: "误删的类别进回收站，180 天内可恢复", en: "Deleted categories land in the recycle bin and can be restored for 180 days" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "小程序首页瘦身，后台预约页加载提速", en: "A leaner mini program home and much faster booking pages" },
    summary: { zh: "小程序首页原先顶上是一整块场馆信息——场馆名、Logo、一句标语、地址、电话，占掉小屏上一大块地方，底下的四个入口反而被挤到要滚动才看全。现在首页只留四个入口与今日团课，场馆名、地址与电话挪到「我的」页底部，电话照样点一下就拨打；首页顺带少取一次接口。同一批把上传照片改成先弹「隐私保护指引」再调起相册，正式版不会被平台拦下；并在小程序说明里补齐了从备案到提审发布的六步上线流程。后台这边，「团课 / 私教 / 评估 / 工作坊预约」四个页面以前每次打开都要传 1.4 MB 上下的一整包数据，明显比别的页面慢；现在接口响应与前端资源全部压缩，会员下拉改为按输入内容到服务端检索，爽约记录改成精简结构且不再卡首屏，Logo 与 favicon 单独走极小的接口——实测接口数据降到 100 KB 上下，首屏出现时间从数秒降到 120–140 毫秒。另修复教室总览多教室视图点时间格子保存预约报「预约日期格式应为 YYYY-MM-DD」的问题：「预约教室」窗口里补上了「预约日期」字段。", en: "The mini program home used to open with a full venue block — name, logo, tagline, address and phone — that took up most of a small screen and pushed the four entries below the fold. The home page now keeps only the four entries and today’s classes, while the venue name, address and phone move to the bottom of the “Me” tab, where the phone number is still one tap away. The home page also loads one request less. Photo upload now asks for privacy authorisation first, so the production build is no longer blocked by the platform, and the mini program guide gained the six steps from filing to release. On the admin side the four booking pages used to pull 1.4 MB of JSON per visit and were noticeably slower than the rest; responses and front-end assets are now compressed, the member dropdown searches the server instead of downloading every member, the no-show list returns a trimmed structure off the critical path, and the logo and favicon come from a tiny dedicated endpoint — around 100 KB per page now, with first paint at 120–140 ms. Also fixed: saving a room reservation from the multi-room grid failed with “预约日期格式应为 YYYY-MM-DD”; the reserve dialog now shows a date field." },
    groups: [
      { title: { zh: "小程序首页瘦身", en: "A leaner mini program home" }, points: [
        { zh: "首页只留四个快捷入口与今日团课，场馆名、地址、电话挪到「我的」页底部", en: "The home page keeps only the four entries and today’s classes; venue details move to the bottom of the “Me” tab" },
        { zh: "电话仍然是点击即拨打，位置换了但功能没丢", en: "The phone number is still one tap away" },
        { zh: "首页不再拉取整包场馆信息，少一次接口请求", en: "The home page no longer fetches the full venue payload" },
      ] },
      { title: { zh: "上传照片先问隐私授权", en: "Privacy consent before uploading a photo" }, points: [
        { zh: "点上传先弹「隐私保护指引」，同意后再调起相册", en: "Tapping upload shows the privacy guide first, then opens the album once consent is given" },
        { zh: "不同意时提示「请先同意隐私保护指引，再上传照片」", en: "Declining shows a clear Chinese prompt" },
        { zh: "基础库版本过老、没有隐私授权接口时自动跳过，老设备照常可用", en: "Older base libraries without the API skip the step" },
      ] },
      { title: { zh: "后台预约四个页面提速", en: "Faster admin booking pages" }, points: [
        { zh: "接口响应与前端资源全部启用压缩，同样内容体积降到四分之一左右", en: "Responses and assets are compressed, cutting the payload to about a quarter" },
        { zh: "会员下拉改为按输入内容到服务端检索，不再每次拉回整份名单", en: "The member dropdown searches the server instead of downloading the whole list" },
        { zh: "爽约记录改成精简结构，并且不再卡住首屏", en: "The no-show list is trimmed and no longer blocks first paint" },
        { zh: "Logo 与 favicon 单独走极小的接口，不再为一两个地址拖整包数据", en: "Logo and favicon come from a tiny dedicated endpoint" },
        { zh: "实测接口数据从 1.4–1.7 MB 降到 100 KB 上下，首屏出现时间降到 120–140 毫秒", en: "Around 100 KB per page now, with first paint at 120–140 ms" },
      ] },
      { title: { zh: "修复教室预约保存失败", en: "Room reservation save fixed" }, points: [
        { zh: "多教室视图点时间格子保存预约不再报「预约日期格式应为 YYYY-MM-DD」", en: "Saving from the multi-room grid no longer fails the date check" },
        { zh: "「预约教室」窗口补上「预约日期」字段，点哪个格子默认就是哪一天，也可以自己改", en: "The reserve dialog now shows a date field, prefilled from the cell you clicked" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "小程序首页四个入口改成图标，一行摆开", en: "The mini program home now shows four icons" },
    summary: { zh: "小程序首页的场馆卡片下面以前挤着四个按钮——到店签到、购卡、引导者、登录，屏幕窄一点就换行排成两排，又密又乱。现在改成四个图标入口排成一行：扫码框（到店签到）、会员卡（购卡）、指南针（引导者）、人像（登录 / 我的），每个图标下面配一行小字，一眼就认得出。已登录时第四个图标显示「我的」，未登录时显示「登录」，两种状态下都是四个图标，排版不会跳来跳去。四个图标全部是页面现画的线条图形，不额外占用图片资源。", en: "The mini program’s home card used to carry four buttons — check in, buy a card, instructors and sign in — which wrapped onto two cramped rows on a narrow screen. They are now four icons in a single row: a scan frame for check-in, a membership card, a compass for instructors and a person for sign in / me, each with a small label underneath. The fourth icon reads “Me” once you are signed in and “Sign in” before that, so the layout never shifts. Every icon is drawn by the page itself in CSS, with no extra image assets." },
    groups: [
      { title: { zh: "四个图标，一行摆开", en: "Four icons in one row" }, points: [
        { zh: "扫码框＝到店签到、会员卡＝购卡、指南针＝引导者、人像＝登录 / 我的", en: "Scan frame for check-in, membership card for buying, compass for instructors, person for sign in / me" },
        { zh: "每个图标下面一行小字，屏幕窄了也不会换行排成两排", en: "Each icon carries a small label, and the row no longer wraps onto two rows" },
        { zh: "已登录显示「我的」、未登录显示「登录」，排版不跳", en: "It reads “Me” when signed in and “Sign in” before that, so the layout never shifts" },
        { zh: "图标全部用 CSS 现画，不占用图片资源", en: "Every icon is drawn in CSS, with no extra image assets" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "全屏大屏固定只看当天，不再被单教室搅乱", en: "The full-screen board always shows a single day" },
    summary: { zh: "在「单教室模式」下点「全屏排课表」，大屏以前直接沿用了页面上那间教室的数据，于是整周甚至整月的占用被一起塞进同一条日时间轴，色块层层叠压、字号撑到几百像素，一眼根本看不明白。现在全屏大屏固定显示所选日期当天的全部教室排课：进大屏就是干净的一天，和投到公共区域大屏的用途完全一致；大屏里的左右箭头只翻大屏自己的日期，底下的页面不动。色块文字另外加了字号上限，教室少的时候也不会被撑成大号字挤在一起。", en: "Opening the full-screen schedule while the single-room mode was on used to reuse that room’s data, so a whole week or month of bookings was crammed onto one day’s timeline — blocks piled on top of each other and the type blew up to hundreds of pixels. The board now always shows the chosen date across every room: a clean single day, exactly what a public display needs. The arrow keys page the board’s own date and leave the page behind untouched. Block text is capped as well, so a venue with few rooms no longer ends up with giant overlapping labels." },
    groups: [
      { title: { zh: "大屏永远只看当天", en: "The board is always a single day" }, points: [
        { zh: "大屏的数据单独取：只按所选日期请求各教室的占用，不带教室与区间参数", en: "The board fetches its own data: the rooms for the chosen date only, with no room or range filter" },
        { zh: "不管底下页面停在单教室的日 / 周 / 月哪一种视图，大屏看到的都是当天全部教室", en: "Whatever the single-room day, week or month view is showing behind it, the board shows every room for that one day" },
        { zh: "左右箭头只翻大屏自己的日期，底下页面的日期不动", en: "The arrow keys page the board’s own date; the page behind stays where it was" },
        { zh: "色块文字加了字号上限，教室少时不再被撑成大号字挤在一起", en: "Block text is capped, so a venue with few rooms no longer gets giant overlapping labels" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "单教室模式默认打开月视图，整月安排一眼摊开", en: "Single-room mode now opens on the month view" },
    summary: { zh: "教室总览的「单教室模式」进入后，视图以前默认停在日视图，想看一间教室这个月被排了什么只能一天一天往前翻。现在默认就是月视图：一间教室的整月安排一眼摊开，每格列出当天的课程与占用并标出有安排的天数；要细看某一天，点「查看当天」跳回当天。日 / 周视图照旧随时可切，左右箭头仍按当前视图翻页——看月视图时就是前后一个月。", en: "Opening the room overview’s single-room mode used to land on the day view, so finding out what one room looked like over a month meant paging through the days by hand. It now opens on the month view: the whole month laid out as a calendar grid, each cell listing that day’s classes and reservations and marking how many items fall on it. Tap “Open day” on any cell to jump back to that day. The day and week views are still a click away, and the arrows still page by the current unit — a month when the month view is showing." },
    groups: [
      { title: { zh: "进去就是月视图", en: "It opens on the month" }, points: [
        { zh: "进入单教室模式后默认停在月视图，整月按日历格摊开", en: "Single-room mode opens on the month view, the whole month laid out as a calendar grid" },
        { zh: "每格列出当天的课程与占用，并标出当天有几项安排", en: "Each cell lists that day’s classes and reservations and shows how many items fall on it" },
        { zh: "要细看某一天，点「查看当天」跳回当天的日视图", en: "Tap “Open day” to jump back to that day’s timeline" },
        { zh: "日 / 周视图照旧随时可切，左右箭头按当前视图翻页", en: "The day and week views are still a click away; the arrows page by the current unit" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "后台页头统一压成一行，纵向空间还给内容", en: "Every admin page header is now one line" },
    summary: { zh: "后台每个页面的顶部以前都是三行：一句英文小标、一个中文大标题、再加一段说明小字，光这几行就吃掉近百像素，下方真正要看的内容被整体推下去一屏。现在整个后台的页头统一压成一行：标题在左、操作按钮在右，英文小标与说明小字一律去掉；标题字号从 31 收到 26，与下方内容的间距从 27 收到 14 像素。教室总览、会员管理、排课、预约与签到、财务入账、报表中心、卡课产品、课程库、会员通知、系统设置、教室与教练管理、今天的安排——所有后台页面一处不落地改成同一副样子，每页多出约 60 像素的正文空间，教室总览的日程表因此能多露出近一个小时段。", en: "Every admin page used to open with three lines: a small English kicker, the Chinese title and a short description. Those lines alone took close to a hundred pixels and pushed the content you actually came for down a screen. All admin headers are now a single row — title on the left, actions on the right — with the English kicker and the description dropped. The title drops from 31 to 26 pixels and the gap to the content from 27 to 14. The room overview, members, schedule, bookings, finance, reports, products, courses, notices, settings, room and instructor management and the dashboard all share the same look, giving each page about 60 extra pixels of content — the room overview schedule alone now shows nearly an extra hour." },
    groups: [
      { title: { zh: "标题在左，按钮在右，只占一行", en: "Title left, actions right" }, points: [
        { zh: "英文小标与说明小字一律去掉，标题字号由 31 收到 26", en: "The English kicker and the description are gone; the title drops from 31 to 26 pixels" },
        { zh: "与下方内容的间距由 27 收到 14 像素，操作按钮垂直居中", en: "The gap to the content drops from 27 to 14 pixels, with the actions centred" },
        { zh: "所有后台页面一处不落地统一：教室总览、会员管理、排课、预约与签到、财务、报表、卡课产品、课程库、会员通知、系统设置、资源管理与今天的安排", en: "Every admin page shares the same look: room overview, members, schedule, bookings, finance, reports, products, courses, notices, settings, resources and the dashboard" },
        { zh: "手机窄屏下标题仍独占一行，按钮自动换行铺满", en: "On a narrow phone the title still takes its own line and the buttons wrap underneath" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "后台短信登录加倒计时，别再重复点发送", en: "The staff sign-in code button now counts down" },
    summary: { zh: "员工后台用手机号登录时，点「获取验证码」以后按钮一直停在原样，既看不出验证码是不是已经发出去，也不知道还能不能再点；硬着头皮再点一次，后端就回一句「发送过于频繁，请 58 秒后再试」。现在点下按钮立刻变成秒数倒计时，从 60 往下走，走完才恢复成「获取验证码」，倒计时期间按钮直接禁用。这与后端同一手机号 60 秒内只发一条的限制正好对齐，会员端网页与小程序本来就是这么做的，这次把后台补齐，三处口径一致。", en: "On the staff sign-in screen, the “Send code” button used to look exactly the same after you clicked it — there was no way to tell whether the code had gone out or whether you could click again, and a second click came back with “too frequent, try again in 58 seconds”. The button now turns into a countdown the moment the code is sent, ticking down from 60 and only returning to “Send code” when it reaches zero, with the button disabled in between. That matches the backend rule of one code per phone number per minute, and the member web and mini program already behaved this way — now all three line up." },
    groups: [
      { title: { zh: "点一下就进入倒计时", en: "One click, then it counts down" }, points: [
        { zh: "验证码发送成功后按钮立刻变成秒数，从 60 逐秒往下走，走完自动恢复成「获取验证码」", en: "Once the code is sent the button turns into seconds, ticking down from 60 and returning to “Send code” at zero" },
        { zh: "倒计时期间按钮处于禁用状态，点不动，不会连点被后端拦下", en: "The button is disabled during the countdown, so repeated taps can’t trip the backend limit" },
        { zh: "倒计时长度与后端「同一手机号 60 秒内只发一条」的限制对齐", en: "The countdown matches the backend rule of one code per phone number per minute" },
        { zh: "会员端网页与小程序原本就有倒计时，这次把后台补齐，三处口径一致", en: "The member web and mini program already had one — this brings the staff side in line" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "会员端微信小程序上线，微信里就能约课和签到", en: "The member WeChat mini program is live" },
    summary: { zh: "会员端此前只有网页版：会员要自己记住网址、在手机浏览器里打开、再处理「添加到主屏幕」，很多长辈干脆不订。现在有了原生微信小程序：微信里搜小程序名就能用，底部三个按钮「首页 / 课表 / 我的」，与网页端共用同一套后台、同一份数据——网页端约的课小程序里立刻能看到，小程序约的课前台名单上立刻出现。首页显示场馆信息、电话一键拨打与今日团课；课表支持日 / 周 / 月三种视图与左右箭头翻页，并能扫前台课程码自助签到；到店签到页把二维码直接画在屏幕上，60 秒倒计时自动换码；「我的」分个人信息、我的预约、我的卡、购卡申请四栏，含改姓名生日、拍照上传、两步换手机号、取消预约与取消购卡申请。前台流程一点没变，预约、签到、扣次、购卡核销的规则与网页端完全一致。签到二维码改由服务端直接渲染成 PNG 返回，小程序端不必引入二维码库。", en: "The member side used to be web-only: members had to remember the address, open it in a phone browser and then add it to the home screen, and plenty of older members simply never booked. There is now a native WeChat mini program — find it by name in WeChat and it just works, with three bottom tabs (Home, Schedule, Me). It talks to the same backend and the same data as the web version, so a class booked on one shows up on the other instantly. The home page carries the venue details, a tap-to-call number and today’s classes; the schedule offers day, week and month views with arrows, plus a scan-to-check-in button; the check-in page draws the QR code straight on screen and refreshes it on a 60-second countdown; “Me” is split into profile, bookings, cards and card orders, with name and birthday editing, photo upload, a two-step phone change, and self-service cancellation of bookings and card orders. Nothing changes for the front desk — booking, check-in, benefit deduction and card redemption all follow exactly the same rules as on the web. The check-in QR code is now rendered server-side as a PNG, so the mini program needs no QR library." },
    groups: [
      { title: { zh: "底部三个按钮：首页 / 课表 / 我的", en: "Three tabs: Home, Schedule, Me" }, points: [
        { zh: "首页显示场馆名称、地址与电话（点一下直接拨打）以及今日团课的时间、教练、教室与余位", en: "The home page shows the venue, address, a tap-to-call number and today’s classes with time, guide, room and seats left" },
        { zh: "余位紧张标琥珀色、约满标红色，在卡片上直接就能预约", en: "Few seats left shows in amber, full in red; booking happens right on the card" },
        { zh: "课表支持日 / 周 / 月三种视图，左右箭头按当前视图翻页，月视图点某天直接切到那天", en: "The schedule offers day, week and month views; the arrows page by the current unit, and tapping a day in the month grid jumps to it" },
        { zh: "「我的」分个人信息、我的预约、我的卡、购卡申请四栏，含改姓名生日、拍照上传、两步换手机号", en: "“Me” is split into profile, bookings, cards and card orders, with name and birthday editing, photo upload and a two-step phone change" },
      ] },
      { title: { zh: "到店签到：二维码直接显示在手机上", en: "Check-in: the code is right on the phone" }, points: [
        { zh: "到店签到页直接显示二维码，60 秒倒计时自动换一张，前台扫码枪照着扫就行", en: "The check-in page draws the code directly, refreshing on a 60-second countdown for the front-desk scanner" },
        { zh: "课表页还可以扫前台大屏上的课程码自助签到，扫完直接扣次", en: "The schedule page can also scan the class code on the studio screen and check in, deducting the benefit on the spot" },
        { zh: "签到二维码由服务端直接渲染成 PNG 返回，小程序端不必引入二维码库", en: "The QR code is rendered server-side as a PNG, so the mini program needs no QR library" },
        { zh: "签到规则与网页端完全相同：开课前 30 分钟到课程结束可签，重复扫码不会重复扣次", en: "The rules match the web version exactly: 30 minutes before class until it ends, and duplicate scans never deduct twice" },
      ] },
      { title: { zh: "开发者工具直接能跑，不依赖打包器", en: "Runs straight in the DevTools, no bundler" }, points: [
        { zh: "原生工程，没有构建步骤、没有 npm 依赖，微信开发者工具导入目录就能编译运行", en: "A native project with no build step and no npm dependencies — import the folder and it compiles" },
        { zh: "开发调试指向本机后端，「不校验合法域名」已预置在项目配置里", en: "Development points at the local backend, and the “skip domain check” flag ships pre-set in the project config" },
        { zh: "发布前只需改接口地址为 https 域名（不带端口），并在公众平台配置服务器域名白名单", en: "Before release, change the API address to an https domain (no port) and add it to the server-domain whitelist" },
        { zh: "开发模式下验证码直接显示在登录页，接入短信通道后这行提示自然消失", en: "In development the code is shown on the sign-in screen; that hint disappears once the SMS channel is live" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "教室总览筛选条压成一行，下方版面让出来", en: "The room overview filter bar is now a single line" },
    summary: { zh: "教室总览顶上那条筛选区以前是「上标题、下控件」的叠放写法，教室、日历、楼层各带一行小标题，整条近一百像素高，下面的日历和月视图被压掉一截。现在标签与控件并到同一行：教室下拉框、日历「日 / 周 / 月」切换与左右箭头、楼层下拉框、今天按钮、图例一行排开，整条压到 58 像素，下方版面原样让出来。图例的四色说明照旧齐全——课程占用、内部使用、企业活动、Outlook 会议，只是跟着筛选条一起并到同一行，不再单独占一行地方。", en: "The filter bar at the top of the room overview used to stack a small caption above each control, which made the whole bar nearly a hundred pixels tall and squeezed the calendar below it. Captions and controls now sit on one line: the room dropdown, the day / week / month switch with its arrows, the floor dropdown, the Today button and the legend all line up in a single row, and the bar is down to 58 pixels. All four legend entries stay — classes, internal use, corporate events and Outlook meetings — they simply share that same row instead of taking one of their own." },
    groups: [
      { title: { zh: "一条筛选区，一行排开", en: "One row, one bar" }, points: [
        { zh: "教室、日历、楼层各自的标签与控件并到同一行，整条由近一百像素压到 58 像素", en: "Captions and controls share one line; the bar drops from nearly a hundred pixels to 58" },
        { zh: "下拉框、按钮与日历切换按钮的高度一并调低，行内节奏一致", en: "Dropdowns, buttons and the view switch are all trimmed to match" },
        { zh: "普通多教室视图与单教室模式共用这条筛选区，两边都是同样的紧凑排布", en: "The multi-room view and the single-room mode share the same compact bar" },
        { zh: "手机窄屏下自动换行，标签仍与控件同行", en: "On narrow phones the fields wrap, captions still sit beside their controls" },
      ] },
      { title: { zh: "图例四色照旧", en: "The legend stays complete" }, points: [
        { zh: "图例课程占用、内部使用、企业活动、Outlook 会议四项一个不少，导入的 Outlook 会议在日历里就是这个颜色", en: "All four legend entries stay: classes, internal use, corporate events and Outlook meetings" },
        { zh: "图例不再单独占一行，跟着筛选条并到同一行靠右贴齐", en: "The legend no longer takes a row of its own; it lines up at the right of the same row" },
        { zh: "只是排版调整，不改变任何数据、颜色与导入逻辑", en: "Layout only — no change to data, colours or the import logic" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "教室总览加单教室模式，一间教室的日 / 周 / 月摊开看", en: "Room overview gains a single-room mode with day, week and month views" },
    summary: { zh: "以前教室总览是一屏并排所有教室、看的是某一天，某一间教室这一周、这个月被排了什么，只能一天一天翻。现在顶部多了一个「单教室模式」按钮：打开后，原来选日期的位置变成教室下拉框，选定一间教室，右边接着是「日 / 周 / 月」日历切换与左右箭头。日视图是熟悉的时间轴，周视图把一周七天并排铺开，月视图是整月的日历格、每格列出当天的课程与占用；左右箭头按当前视图翻页——日看前后一天、周看前后一周、月看前后一个月。周视图里点某一天的空白时段直接预约，日期就落在那一天；月视图里点「查看当天」跳回那天的日视图。原来的多教室视图丝毫不受影响，随时点「退出单教室模式」回到原样。", en: "The room overview used to show every room side by side for a single day, so finding out what one room looked like over a week or a month meant paging through the days by hand. There is now a “Single room” button at the top: switch it on and the date field turns into a room dropdown — pick one room and the calendar switch (day / week / month) with arrows appears next to it. The day view is the familiar timeline, the week view lays seven days side by side, and the month view is a calendar grid where each cell lists that day’s classes and reservations. The arrows page by the current unit — a day, a week or a month. Click an empty slot on a given day in the week view and the booking form already carries that day’s date; in the month view, “Open day” jumps back to that day. The multi-room view is untouched: press “Exit single room” to go back." },
    groups: [
      { title: { zh: "一个按钮切成单教室视角", en: "One button, one room" }, points: [
        { zh: "教室总览右上角新增「单教室模式」按钮，打开后按钮变为「退出单教室模式」", en: "A new “Single room” button sits at the top right and turns into “Exit single room” once you are in" },
        { zh: "原来选日期的位置变成教室下拉框，选定哪间就看哪间", en: "The date field becomes a room dropdown — pick one room and that is the room you see" },
        { zh: "楼层筛选、「今天」按钮与图例照旧可用", en: "Floor filter, the “Today” button and the legend keep working" },
        { zh: "手机端同样可用：窄屏下切换成按天列出的卡片", en: "It works on phones too: on a narrow screen the days are listed as cards" },
      ] },
      { title: { zh: "日 / 周 / 月三种看法", en: "Day, week and month" }, points: [
        { zh: "日视图是熟悉的时间轴，周视图把一周七天并排铺开", en: "The day view is the familiar timeline; the week view lays seven days side by side" },
        { zh: "月视图是七列日历格，每格列出当天的课程与占用，当天高亮", en: "The month view is a seven-column calendar grid; each cell lists that day’s classes and reservations, and today is highlighted" },
        { zh: "左右箭头按当前视图翻页：日看前后一天、周看前后一周、月看前后一个月", en: "The arrows page by the current unit: a day, a week or a month" },
        { zh: "月视图里点「查看当天」跳回那天的日视图", en: "“Open day” in the month view jumps back to that day’s day view" },
      ] },
      { title: { zh: "在周视图里直接约到那一天", en: "Book straight from the week" }, points: [
        { zh: "周视图里点某一天的空时段，预约弹窗自动带上那一天的日期", en: "Click an empty slot on a given day and the booking form already carries that day’s date" },
        { zh: "每列抬头右边有「排课」与「预约」两个快捷按钮", en: "Each column header carries “schedule” and “reserve” shortcut buttons" },
        { zh: "原来的多教室视图接口与画面均未改动，随时可退出单教室模式", en: "The multi-room view is unchanged in both the API and the screen; you can leave single-room mode at any time" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "30MB 的日历也能导完，分段上传看得见进度", en: "A 30 MB calendar now imports fine, in parts, with visible progress" },
    summary: { zh: "这一批解决的是「日历文件太大导不进来」。几十 MB 的 Outlook 会议室日历以前必须整个塞进一次请求，导入过程没有进度、看不到走到哪一步；服务端又是逐条查库、逐条比冲突，同一份文件里几千条日程要两两互相比对，条数一多就成倍变慢。现在浏览器会在文件里按日程边界切成若干段（每段最多 1500 条 / 2MB）依次上传，导入时明确显示「正在导入 文件名 第 2 / 8 段」，几十 MB 不用裁剪、不用按年份分批。服务端的查重与冲突检测改成整批完成，同一次导入内部的重叠检查也按教室与日期分桶。实测：3000 条日程从 19.7 秒降到 1.15 秒，3 万条日程（16.8MB）从 419 秒降到 21 秒，42.6MB 的大文件整批导入约 24 秒。同一份文件重复导入依旧按日程 UID 跳过，不会产生重复占用。", en: "This batch fixes the case of a calendar too large to import. A room calendar of tens of MB used to be pushed in a single request with no progress to look at, and the server checked duplicates and conflicts one event at a time — thousands of events in one file were compared against each other pairwise, so the slower it got the more it dragged. The browser now cuts the file along event boundaries (up to 1500 events / 2 MB per part) and uploads the parts one by one, showing “importing file, part 2 of 8” while it runs, so big files need neither trimming nor splitting by year. On the server, duplicate checks and conflict detection are done for the whole batch at once, and the overlap check inside one import is bucketed by room and day. Measured: 3000 events went from 19.7 s to 1.15 s, 30000 events (16.8 MB) from 419 s to 21 s, and a 42.6 MB file now imports in about 24 s. Re-importing the same file still skips by event UID, so nothing is duplicated." },
    groups: [
      { title: { zh: "大文件自动分段上传", en: "Big files upload in parts" }, points: [
        { zh: "几十 MB 的 .ics 直接传即可，不用裁剪、不用按年份分批", en: "Tens of MB can be uploaded as they are — no trimming, no splitting by year" },
        { zh: "按日程边界切成若干段，每段最多 1500 条 / 2MB，一段一段依次提交", en: "The file is cut along event boundaries, at most 1500 events / 2 MB per part, and the parts are posted one by one" },
        { zh: "导入中实时显示「正在导入 文件名 第 2 / 8 段」，导入期间请勿关闭页面", en: "The window shows “importing file, part 2 of 8” while it runs — do not close the page" },
        { zh: "导完统一提示导入条数与解析条数；被跳过的条数与前几条原因也会列出", en: "One summary at the end gives the imported and parsed counts, plus how many were skipped and why" },
      ] },
      { title: { zh: "导入不再越导越慢", en: "Imports no longer slow down" }, points: [
        { zh: "查重与冲突检测由逐条查库改为整批完成", en: "Duplicate checks and conflict detection are done for the whole batch instead of row by row" },
        { zh: "同一次导入内部的重叠检查按教室与日期分桶，不再两两互相比对", en: "The overlap check inside one import is bucketed by room and day instead of comparing every pair" },
        { zh: "3000 条日程 19.7 秒 → 1.15 秒；3 万条日程 419 秒 → 21 秒", en: "3000 events: 19.7 s → 1.15 s; 30000 events: 419 s → 21 s" },
        { zh: "重复导入同一份文件依旧按日程 UID 跳过，不会产生重复占用", en: "Re-importing the same file is still skipped by event UID, so nothing is duplicated" },
      ] },
    ],
  },
  {
    date: "2026-11-30",
    version: APP_VERSION,
    title: { zh: "Outlook 日历按教室导入，一个教室一个日历一次搞定", en: "Outlook calendars import per room: one room, one calendar, one pass" },
    summary: { zh: "教室的 Outlook 日历导入改成「按教室归位」。以前导入窗口一次只处理一个 .ics 文件，教室要靠日程里写的地点名去猜；几个会议室各用各的 Outlook 日历时很容易导错地方。现在每一行就是一间教室加它自己的 .ics 文件：左边选教室、右边选文件，点「再加一间教室」继续加行，一个教室一个日历一次全部导完。选定了教室，该文件里的全部日程都归到这一间教室，不再依赖日程里写的地点，留空则仍按地点自动匹配。教室列表取全部教室，不受当前查看日期与楼层筛选影响；每间教室的标题栏还多了一个导入按钮，点一下就只导入那一间教室，教室已经选好、只需挑文件。选了一个不存在的教室时明确提示「所选教室不存在，请重新选择」，不再悄悄退回自动匹配。", en: "Outlook room calendars now import per room. The import window used to handle a single .ics file and had to guess the room from the event location, which is error-prone when every room keeps its own Outlook calendar. Each row is now one room plus its own .ics file: pick the room on the left and the file on the right, add rows as needed, and import them all in one go. When a room is chosen, every event in that file belongs to that room — no more relying on the location text; leaving the room empty still matches by location. The room list contains every room, no longer filtered by the date or floor on screen, and each room’s header gained an import button that opens the window with that room already selected. Picking a room that does not exist now says so instead of quietly falling back to matching by location." },
    groups: [
      { title: { zh: "一行一间教室", en: "One row per room" }, points: [
        { zh: "「导入 Outlook 日历」窗口里每一行 = 一间教室 + 它自己的 .ics 文件", en: "Each row in the import window is one room plus its own .ics file" },
        { zh: "点「再加一间教室」可以继续加行，一次点「开始导入」全部导完", en: "Add rows as needed and press “Import” once to do them all" },
        { zh: "选定了教室，该文件里的全部日程都归到这一间教室", en: "With a room selected, every event in that file belongs to that room" },
        { zh: "留空则仍按日程里的地点自动匹配教室；每行右边的「×」可删掉该行", en: "Leave it empty to match by the event location; the “×” on a row removes it" },
      ] },
      { title: { zh: "教室标题栏就能导入", en: "Import from the room header" }, points: [
        { zh: "教室总览里每间教室的标题栏新增第三个按钮（下载箭头）", en: "Each room header in the overview gained a third button (a down arrow)" },
        { zh: "点开即打开导入窗口，并且已经把这一间教室选好，只需挑文件", en: "It opens the import window with that room already selected — you only pick the file" },
        { zh: "手机端的教室卡片上同样有这个按钮", en: "The same button is on the room cards on phones" },
      ] },
      { title: { zh: "教室列表与选错提示", en: "Room list and wrong-room checks" }, points: [
        { zh: "导入窗口里的教室列表取全部教室，不受当前日期或楼层筛选影响", en: "The room list in the import window holds every room, regardless of the date or floor on screen" },
        { zh: "选了一个不存在的教室时明确提示「所选教室不存在，请重新选择」", en: "Picking a room that does not exist now says “The selected room does not exist, please pick again”" },
        { zh: "重复导入同一条日程依旧按日程 UID 跳过，不会产生重复占用", en: "Re-importing the same event is still skipped by its UID, so nothing is duplicated" },
      ] },
    ],
  },
  {
    date: "2026-11-29",
    version: APP_VERSION,
    title: { zh: "小票在浏览器里直接打开，样张不用点预览，短信失败不再反复重发", en: "Receipts open in the browser, samples show up without clicking, failed SMS stop retrying" },
    summary: { zh: "这一批围绕「用起来顺手」做了四处调整。账单小票不再下载成附件：财务流水里点「账单小票」会直接在新标签页用浏览器自带的 PDF 阅读器打开，可以直接放大、打印或另存，浏览器里也留着随时再翻。小票样张直接显示在「系统设置 → 小票模板」页面上，三套版式并排画出来（宽度与字号跟 75mm 热敏纸一比一），改抬头、留言或开关信息块时样张同步变化，不必再点「预览」才知道长什么样。打印上，小票按卷轴热敏机的特性处理：纸张高度由内容决定、不设上限，内容再多也不会被压到第二页；长备注、长客户名放不下时会自动折到标签下方，绝不会和标签、金额叠在一起。短信方面，发送失败不再每 20 秒重试一次：命中黑词这类内容被拦截的失败不再自动重发，失败记录留在「短信发送日志」里供人工排查；只有网络异常才会补发一次。签字栏也一并改好：签字线从标签右侧一直画到纸边，线上方留出 5 毫米手写空白，签名不用再挤在那一小截下划线上。「内容显示」里还多了一个「显示摘要（备注）」开关，备注这行要不要印由你决定（默认打印）。", en: "Four adjustments, all about convenience. Receipts no longer download as attachments: “Receipt” in the finance ledger now opens in a new tab using the browser’s built-in PDF reader, so you can zoom, print or save it, and keep the tab for later. The receipt samples are drawn straight onto the “Settings → Receipt template” page — all three layouts side by side at exactly 75 mm with the same type sizes — and they follow your edits to the header, footer note and content switches, so you no longer have to click “Preview” to see what you are choosing. Printing now suits a roll thermal printer: the paper length follows the content with no upper limit, so a long receipt is never squeezed onto a second page; and when a long note or member name will not fit beside its label it wraps underneath instead of colliding with the label or the amount. Finally, failed SMS messages no longer retry every 20 seconds: a message rejected for content reasons is not resent automatically, and the failure stays in the SMS log for you to look at; only network errors get one extra attempt. The signature block was widened as well: the rule now runs from the label all the way to the edge of the paper, with 5 mm of blank space above it to write in. A new “Show the note” switch decides whether the note is printed at all (on by default)." },
    groups: [
      { title: { zh: "账单小票直接在浏览器打开", en: "Receipts open in the browser" }, points: [
        { zh: "财务流水里的「账单小票」不再下载成附件，改成在新标签页用浏览器 PDF 阅读器打开", en: "“Receipt” in the finance ledger no longer downloads; it opens in the browser’s PDF reader in a new tab" },
        { zh: "浏览器里可直接放大、打印、另存，标签页留着随时再翻", en: "Zoom, print or save straight from the browser, and keep the tab for later" },
        { zh: "小票接口改为内嵌显示（inline），第三方工具直接访问链接也是显示而不是下载", en: "The endpoint now returns the PDF inline, so any tool opening the link shows it instead of downloading" },
        { zh: "预览样例小票同样改成内嵌打开", en: "The sample preview opens inline as well" },
      ] },
      { title: { zh: "小票样张直接显示在设置页", en: "Samples on the settings page" }, points: [
        { zh: "「系统设置 → 小票模板」页直接画出三套版式样张，不必点预览才看得到", en: "The three layouts are drawn on the page — no need to click preview to see them" },
        { zh: "样张宽度 75mm、字号用磅值，与热敏纸 1:1 对应，看到的就是打出来的样子", en: "Samples are 75 mm wide with point-sized type, matching the thermal paper one to one" },
        { zh: "改抬头、副标题、底部留言或开关信息块，三张样张同步变化", en: "All three samples follow your changes to the header, note and content switches" },
        { zh: "「预览当前排版」按钮保留，用来放大核对或直接打印样例", en: "The “Preview the layout” button stays, for enlarging or printing a sample" },
        { zh: "新增「显示摘要（备注）」开关，备注这行要不要印由你决定（默认打印）", en: "A new “Show the note” switch decides whether the note is printed (on by default)" },
      ] },
      { title: { zh: "打印更稳：不限高、不重叠", en: "Steadier printing" }, points: [
        { zh: "卷轴热敏机纸张长度不限，小票页高完全由内容决定，没有上限", en: "Roll printers have no fixed paper length, so the receipt height follows the content with no limit" },
        { zh: "内容再长也保证只占一页，不会被挤到第二页", en: "Even a long receipt stays on a single page instead of spilling onto a second one" },
        { zh: "标签与右侧内容一行放不下时自动改成上下两行，绝不重叠", en: "When a label and its content do not fit on one line, the content wraps underneath" },
        { zh: "现代版里过长的备注独占一行并横跨整行，不再被挤成窄条", en: "In the Modern layout a long note takes a full row of its own instead of a narrow column" },
      ] },
      { title: { zh: "签字栏更好签", en: "A signature line you can sign" }, points: [
        { zh: "签字线不再是一小截下划线，改成从标签右侧一直画到版心右边缘", en: "The signature rule is no longer a short row of underscores — it runs from the label to the right edge of the paper" },
        { zh: "线上方留出 5 毫米空白，写名字更从容", en: "5 mm of blank space above the line gives room to actually write" },
        { zh: "设置页上的三张样张同步改成一样的画法，打印与预览一致", en: "The three samples on the settings page use the same drawing, so the preview matches the printout" },
      ] },
      { title: { zh: "短信失败不再每 20 秒重试", en: "Failed SMS stop retrying" }, points: [
        { zh: "发送失败（命中黑词等）不再自动重发，失败记录留在「短信发送日志」里", en: "A rejected message (blacklisted content, for instance) is not resent; the failure stays in the SMS log" },
        { zh: "只有网络异常这类偶发失败会补发一次，且要隔够 10 分钟", en: "Only a network error gets one extra attempt, and only after ten minutes" },
        { zh: "群发通知在通道未开启时不再反复调用网关，也不刷发送日志", en: "Scheduled notices no longer call the gateway — or flood the log — while the channel is off" },
      ] },
    ],
  },
  {
    date: "2026-11-29",
    version: APP_VERSION,
    title: { zh: "小票三套版式可自定义，1129 补充需求逐条修完", en: "Three receipt layouts you can customise, and the 1129 follow-up requests fixed" },
    summary: { zh: "这一批两条线并行。一是《1129-2》的 8 条补充修改逐条落地：数字与金额输入框不再默认显示一个 0（空着就是空着，聚焦即全选，直接输入即可覆盖）；从私教签到或预约名单进会员档案后，购卡、停卡会立刻刷新会员卡区；请假 / 停卡的状态改写为「请假/停卡中」并放大显示，用与「未激活」同款的黄色；年度身心套餐的团课权益由 365 次改为一年内不限次，已有卡与在售产品一并转换；年卡分项权益的剩余次数字号放大并改成绿色；多权益年卡的「手动调整剩余次数」改为按类别分别调整；小票顶部空白去掉、中文字体改为嵌入方式随 PDF 一起带走；会员端「引导者」的教练卡片可点开查看详情。二是小票版式重新设计：做了经典明细、现代分层、极简账目三套专业模板，后台「系统设置 → 小票模板」可随时切换，也能自定义抬头、底部留言并按需开关各个信息块，改完点「预览当前排版」立刻出样例小票，不影响正式数据。", en: "Two tracks in one batch. First, the eight follow-up items of MODIFY1129-2: number and amount fields no longer come pre-filled with a zero (they stay blank and select on focus, so typing overwrites), buying a card or freezing one from inside a member profile refreshes the card list immediately, the frozen status now reads “On leave” in an enlarged amber badge, the annual wellness package’s group-class entitlement became unlimited within the year (both the products on sale and the cards already issued were converted), the remaining sessions of an annual card are now larger and green, “adjust remaining sessions” on a multi-benefit card is now adjusted per benefit type, the blank strip at the top of the receipt is gone and the Chinese font is embedded in the PDF, and the coach cards on the member site’s guide page now open a detail dialog. Second, the receipt was redesigned: three ready-made layouts — Classic, Modern and Minimal — selectable under “Settings → Receipt template”, with a custom header, footer note and per-block switches, plus a live sample preview that never touches real records." },
    groups: [
      { title: { zh: "数字与金额输入框默认留空", en: "Number fields start blank" }, points: [
        { zh: "售价、实收价格、有效期、总次数、排序编号、均摊天数等数字框不再预先显示一个 0", en: "Price, amount, validity, session count and similar fields no longer come pre-filled with a zero" },
        { zh: "点进输入框自动全选，直接键入即可覆盖旧值，不用先手动删掉那个 0", en: "Focusing on the field selects its contents, so typing overwrites it straight away" },
        { zh: "自己输入的 0 会被如实保留（例如售价 0 表示免费体验）", en: "A zero you type yourself is kept — a price of 0 still means a free session" },
        { zh: "全站统一：卡课产品、排课、购卡升卡、财务入账与系统设置都用同一种输入框", en: "Applied across products, scheduling, purchases, the finance ledger and settings" },
      ] },
      { title: { zh: "会员档案与会员卡显示", en: "Member profile and card display" }, points: [
        { zh: "从私教签到或预约名单进档案后购卡、停卡，会员卡区域立刻刷新，不必关掉抽屉重进", en: "Buying or freezing a card inside the profile now refreshes the card list on the spot" },
        { zh: "卡状态由「已冻结」改写为「请假/停卡中」，用与「未激活」同款的黄色标签", en: "The frozen status now reads “On leave” in the same amber as “Not activated”" },
        { zh: "请假 / 停卡的标签与区间字号放大，停到哪天单独标出，不用再翻备注", en: "The leave badge and its date range are larger, and the range is shown on its own" },
        { zh: "年度身心套餐的团课权益改为一年内不限次；编辑器里每项权益都可勾「不限次」", en: "The annual package’s group classes are now unlimited for the year, and each benefit can be marked unlimited" },
        { zh: "已售出的卡与在售产品一并转换，限时次卡不受影响", en: "Cards already issued and the products on sale are converted alike; limited-count cards are untouched" },
        { zh: "年卡分项权益的剩余次数放大并改成绿色，一行看清还剩多少", en: "Remaining sessions per benefit are larger and green, so the balance reads at a glance" },
        { zh: "多权益年卡的「手动调整剩余次数」改为按类别分别调整，保存后逐项生效", en: "Adjusting remaining sessions on a multi-benefit card is now per benefit type, and each takes effect" },
      ] },
      { title: { zh: "小票三套版式", en: "Three receipt layouts" }, points: [
        { zh: "经典明细：居中抬头 + 明细表格 + 税额拆分，稳重通用", en: "Classic: centred header, itemised table and tax breakdown" },
        { zh: "现代分层：色块抬头 + 分区小标题 + 金额高亮，层次感最强", en: "Modern: colour-blocked header, section headings and a highlighted total" },
        { zh: "极简账目：无图无装饰的紧凑账目单，点线引导便于核对", en: "Minimal: an undecorated compact slip with dotted leaders" },
        { zh: "小票顶部空白去掉，页高按内容自适应；中文字体嵌入 PDF，热敏打印机不再缺字", en: "The blank top strip is gone, the page height follows the content, and the Chinese font is embedded in the PDF" },
      ] },
      { title: { zh: "后台自定义小票排版", en: "Customise the receipt in the back office" }, points: [
        { zh: "新增「系统设置 → 小票模板」页，三套版式以卡片形式并排展示", en: "A new “Settings → Receipt template” page shows the three layouts side by side" },
        { zh: "可自定义抬头主标题、抬头副标题与底部留言，留空则沿用场馆资料", en: "Custom header, sub-header and footer note; leave them blank to fall back to the venue details" },
        { zh: "Logo、小票编号与时间、客户姓名、税额明细、签字栏、门店地址六个信息块可按需开关", en: "Six blocks — logo, receipt number, member name, tax breakdown, signature line and venue contact — can be switched on and off" },
        { zh: "「预览当前排版」立刻弹出一张样例小票，用的是假数据，不影响正式流水", en: "“Preview the layout” opens a sample receipt built from dummy data" },
      ] },
      { title: { zh: "会员端引导者", en: "The member site’s guide page" }, points: [
        { zh: "教练卡片整张可点，头像、姓名与擅长方向都进得去", en: "The whole coach card is clickable — photo, name and speciality" },
        { zh: "点开弹出教练详情：照片、擅长方向、个人介绍与英文名", en: "A dialog opens with the photo, speciality, biography and English name" },
        { zh: "卡片上新增「查看教练介绍 →」提示，键盘也能 Tab 聚焦、回车打开", en: "A “View profile →” hint appears, and the card is reachable by keyboard" },
      ] },
    ],
  },
  {
    date: "2026-11-28",
    version: APP_VERSION,
    title: { zh: "会员档案打开不再卡，上课记录分页加载", en: "Member profiles open instantly, class history loads page by page" },
    summary: { zh: "会员卡多、上课记录多的老会员，以前打开档案要等很久：档案接口把这位会员的全部上课记录一次取回来，每条记录里还重复带了一份会员资料（含备注）和课程简介，一位有 1461 条记录的会员接口体积达到 6.9 MB。现在上课记录改为按标签页懒加载并分页——点开标签页才取这一类，每次 20 条，底部显示「已显示 X / 共 Y 条」并提供「加载更多」；接口体积降到 117 KB，服务端处理时间 380 毫秒降到 35 毫秒，重复查询从 1572 次降到 8 次。会员名单的卡片也改成只带摘要，名单接口从 214 KB 降到 143 KB。会员端的「我的预约」是同一个毛病，一并修掉：接口体积从 6.5 MB 降到 700 KB、查询从 1526 次降到 1 次，列表先渲染最近 30 条，点「查看更多」再往下追加。档案顶部另加了「导出档案」按钮，一份 Excel、11 张 Sheet，把客户档案整包导出。", en: "Members with many cards and a long class history used to make the profile slow to open: the profile endpoint returned every booking at once, and each booking repeated the member record (notes included) plus the full course and instructor details — for a member with 1,461 bookings the response reached 6.9 MB. Class history now loads on demand and page by page: open a tab to fetch that kind, twenty rows at a time, with “X of Y shown” and a “Load more” button underneath. The response drops to 117 KB, server time from 380 ms to 35 ms, and the N+1 queries from 1,572 to 8. Cards in the member list are now sent as summaries too, taking the list from 214 KB to 143 KB. The member site’s booking list had the same problem and is fixed here: 6.5 MB → 700 KB, 1,526 queries → 1, and the list renders 30 rows at a time with a “Show more” button." },
    groups: [
      { title: { zh: "上课记录分页加载", en: "Paged class history" }, points: [
        { zh: "「团课预约记录」与「私教预约记录」改为按需加载：点开标签页才取这一类记录", en: "Group bookings and PT bookings are fetched when their tab is opened" },
        { zh: "每次先显示最近 20 条，底部显示「已显示 X / 共 Y 条」", en: "Twenty rows at a time, with an “X of Y shown” counter underneath" },
        { zh: "点「加载更多」在现有记录后继续追加；切换会员时自动重新拉取", en: "“Load more” appends the next page, and switching members reloads the list" },
      ] },
      { title: { zh: "接口瘦身", en: "Leaner payloads" }, points: [
        { zh: "上课记录不再重复携带会员资料与课程简介，只返回表格用得到的字段", en: "Bookings no longer repeat the member record and course details; only the fields the table needs are returned" },
        { zh: "一位有 1461 条记录、40 张卡的会员：接口体积 6.9 MB → 117 KB，服务端 380 毫秒 → 35 毫秒", en: "For a member with 1,461 bookings and 40 cards: 6.9 MB → 117 KB and 380 ms → 35 ms" },
        { zh: "打开一次档案的数据库查询从 1572 次降到 8 次，会员卡与共享名单一次性取回", en: "Opening a profile now runs 8 queries instead of 1,572; cards and shares are fetched in one go" },
        { zh: "会员名单里的卡片改成摘要，名单接口 214 KB → 143 KB", en: "Cards in the member list are now summaries: 214 KB → 143 KB" },
      ] },
      { title: { zh: "会员端同步提速", en: "The member site gets the same fix" }, points: [
        { zh: "会员端「我的预约」的接口也从 6.5 MB 降到 700 KB，数据库查询从 1526 次降到 1 次", en: "The member site’s booking list drops from 6.5 MB to 700 KB, and from 1,526 queries to 1" },
        { zh: "列表先渲染最近 30 条，底部「查看更多（还有 N 条）」每次再追加 30 条", en: "The list renders the latest 30 rows first; “Show more (N left)” adds 30 at a time" },
        { zh: "课程名、教练、教室、时间与取消预约、加日历均保持不变", en: "Course, instructor, room, time, cancelling and calendar export all stay the same" },
      ] },
      { title: { zh: "会员档案抽屉加宽", en: "Wider member profile drawer" }, points: [
        { zh: "会员列表点开会员后的档案抽屉，最大宽度从 1440 像素增加到 1720 像素", en: "The member profile drawer now opens up to 1,720 px wide, up from 1,440 px" },
        { zh: "窗口不够宽时仍按「窗口宽度减 48 像素」铺满靠右，笔记本上与以前一致", en: "On narrower screens it still fills the window minus 48 px, exactly as before" },
        { zh: "左侧会员清单顶部的搜索框改为吸顶，往下拉也随时能搜索切换会员", en: "The search box at the top of the member list now sticks, so you can always look someone up while scrolling" },
      ] },
      { title: { zh: "客户档案整包导出", en: "Export the whole member profile" }, points: [
        { zh: "档案顶部新增「导出档案」按钮，点一次下载一份 Excel", en: "A new “Export profile” button at the top of the profile downloads one Excel file" },
        { zh: "一份文件 11 张 Sheet：基本信息、会员卡、团课 / 私教 / 其它预约记录、私教跟进、体测评估、消费记录、体验券、提醒、合同与资料", en: "Eleven sheets in one file: basics, cards, group / PT / other bookings, PT follow-ups, assessments, transactions, vouchers, reminders and documents" },
        { zh: "导出的是全量记录：页面上的上课记录虽然分页懒加载，导出的 Excel 不会漏掉任何一条", en: "The export is complete: the profile pages its bookings lazily on screen, but the Excel file never leaves one out" },
      ] },
      { title: { zh: "会员资料新增邮件地址", en: "New email field on the member profile" }, points: [
        { zh: "编辑客户资料时，备注上面一行并排放三个输入框：微信号、紧急联系电话、邮件地址", en: "In the member form, WeChat, emergency contact and email now sit side by side on the row above the notes" },
        { zh: "邮件地址会做基本格式校验，填错时提示「邮件地址格式不正确」", en: "The email address is checked for basic format, with a clear message when it does not look right" },
        { zh: "会员档案顶部最后一格直接显示邮件地址，不另加标题，省得占横向空间", en: "The profile header shows the email address in the last slot, without a label, so it takes no extra width" },
      ] },
      { title: { zh: "档案操作按钮上移到顶栏", en: "Profile actions moved into the header bar" }, points: [
        { zh: "编辑资料、上传照片、购卡·购课、提醒、赠体验券、导出档案、删除这一排按钮移到抽屉顶栏，不再占内容区的一整行", en: "Edit, upload photo, buy card, reminder, offer voucher, export and delete now sit in the drawer header instead of taking a row of the content area" },
        { zh: "内容区多出约 80 像素高度，会员资料、会员卡与上课记录表格一屏能多看一截", en: "The content area gains about 80 pixels, so more of the profile, the cards and the booking table fit on screen" },
        { zh: "按钮的权限规则不变，窄屏自动换行或横向滑动，顶栏不会被撑破", en: "The permission rules are unchanged; on narrow screens the buttons wrap or scroll sideways" },
      ] },
      { title: { zh: "会员卡默认只看有效卡", en: "Cards default to valid only" }, points: [
        { zh: "打开会员档案时，会员卡区域默认停在「有效卡」上，一进来看到的就是还能用的卡", en: "The card list opens on “Valid cards”, so the first thing you see is the cards that still work" },
        { zh: "「全部卡」「失效卡」随时可切换，切换只影响显示范围，不动数据", en: "“All cards” and “Invalid cards” are one click away; switching only changes what is shown" },
        { zh: "标题旁的「会员卡 40」仍是卡总数，不受筛选影响", en: "The count next to the heading is still the total number of cards, whatever is filtered" },
      ] },
      { title: { zh: "操作日志与短信日志支持分页", en: "Audit and SMS logs are paged" }, points: [
        { zh: "「系统设置 → 操作日志」的操作审计与短信发送日志以前只显示最近 50 条，现在都能翻页查历史", en: "The audit trail and SMS logs under “Settings → Logs” used to stop at the latest 50 rows; both can now be paged through" },
        { zh: "每页条数可选 20 / 50 / 100，配首页、上一页、下一页、末页", en: "Choose 20, 50 or 100 rows per page, with first / previous / next / last buttons" },
        { zh: "切换标签页或点查询回到第 1 页，分页按筛选结果计算", en: "Switching tabs or running a search returns to page 1; paging follows the filtered result" },
      ] },
      { title: { zh: "全站数据列表行距收紧", en: "Tighter rows across every data list" }, points: [
        { zh: "表格行距整体收窄：每页 20 条时，同一屏从看八九行变成能看十六行", en: "Row spacing tightened across the board: a page of twenty rows now shows sixteen on one screen instead of eight or nine" },
        { zh: "姓名后面的编号、生日、楼层等次要信息改为与主信息同行显示，用「·」隔开", en: "Secondary details such as IDs, birth dates and floors now sit on the same line as the main value, separated by a middot" },
        { zh: "实测行高：会员名单 75 → 41 像素，财务流水 100 → 63 像素，卡课产品 71 → 45 像素", en: "Measured row heights: member list 75 → 41 px, finance ledger 100 → 63 px, products 71 → 45 px" },
        { zh: "手机窄屏的卡片排版同步收紧，次要信息仍单独占一行保持易读", en: "The narrow-screen card layout tightens as well, while secondary details keep their own line for readability" },
      ] },
    ],
  },
  {
    date: "2026-11-28",
    version: APP_VERSION,
    title: { zh: "会员卡状态统一口径，权限矩阵可勾选，排课支持批量操作", en: "Card statuses unified, permission matrix editable, bulk session handling" },
    summary: { zh: "按《MODIFY1129》逐条落地：持卡状态筛选改成多选并统一叫法（有效卡 / 未激活 / 已过期 / 已用完 / 无会员卡），名单与档案的卡状态直接用颜色标出；会员档案的卡按团课、私教、体测评估、年卡·组合套餐、工作坊分组，有效卡排最前，可一键只看有效卡或失效卡；会员名单翻页条新增首页、末页与页码输入；卡片外侧多余的红色「删除」取消，作废一张卡请走「销卡」；档案备注放大两号并在框内滚动；「教练管理」等资源维护权限开放给前台；角色权限矩阵从只读改为可勾选；排课新增复选框批量删除与按日期复制课表。另附 Outlook 会议室预定导入的可行性与公司网络加载慢的代码层排查结论。", en: "Every item of MODIFY1129 landed: the card-status filter became multi-select with consistent wording (active card / not activated / expired / used up / no card), and card statuses are colour-coded in both the member list and the profile. Profile cards are grouped by group class, private training, assessment, annual package and workshop with valid cards first, plus one-tap filters for valid or invalid cards. The member list pager gained first / last buttons and a page box; the redundant red delete button on cards is gone — use “void card” instead. Profile notes are two sizes larger and scroll inside the box. Resource maintenance (coaches, rooms, courses) is open to front desk, and the role permission matrix is now tickable instead of read-only. Scheduling gained checkboxes for bulk removal and copy-by-date. A feasibility note on importing Outlook room reservations and a code-level investigation of slow loading on the corporate network are included." },
    groups: [
      { title: { zh: "持卡状态筛选与配色", en: "Card-status filter and colours" }, points: [
        { zh: "「有有效卡」统一写作「有效卡」，同一组选项对齐为无会员卡、未激活、已过期、已用完", en: "“有有效卡” is now just “有效卡”, with the same filter listing no card, not activated, expired and used up" },
        { zh: "持卡状态改为多选，可同时勾选多项，勾选之间是「或」的关系", en: "The card-status filter is multi-select; ticked options are combined with OR" },
        { zh: "名单与档案统一上色：正常使用中绿色、未激活黄色、已过期与已用完红色、无会员卡灰色", en: "Both screens share one colour rule: green for active, amber for not activated, red for expired or used up, grey for no card" },
      ] },
      { title: { zh: "会员档案的卡", en: "Cards in the member profile" }, points: [
        { zh: "卡按团课、私教、体测评估（单列）、年卡·组合套餐、工作坊分组，有效卡排最前", en: "Cards are grouped by group class, private training, assessment, annual package and workshop, with valid cards first" },
        { zh: "新增「全部卡 / 有效卡 / 失效卡」筛选按钮", en: "New all / valid / invalid card filter buttons" },
        { zh: "卡外侧多余的红色「删除」取消，作废一张卡统一走「销卡」", en: "The redundant red delete button is removed; voiding a card goes through “销卡”" },
        { zh: "备注字号加大两号并设最高高度，超出后框内滚动", en: "Profile notes are two sizes larger and scroll inside a height-limited box" },
      ] },
      { title: { zh: "名单翻页", en: "Member list paging" }, points: [
        { zh: "翻页条新增「首页」与「末页」按钮，并可直接输入页码跳转", en: "The pager gained first / last buttons and a box for jumping to a page" },
      ] },
      { title: { zh: "权限矩阵可勾选", en: "Editable permission matrix" }, points: [
        { zh: "角色权限表从只读改为可勾选，保存后立即生效；管理员一列固定全选", en: "The role matrix is now tickable and takes effect on save; the admin column stays locked" },
        { zh: "「教练管理」等资源维护权限开放给前台", en: "Resource maintenance — coaches, rooms and course templates — is open to front desk" },
      ] },
      { title: { zh: "排课批量操作", en: "Bulk session handling" }, points: [
        { zh: "排课列表加复选框，可批量取消课程或移入回收站；已产生预约的不允许进回收站", en: "Sessions can be ticked and cancelled in bulk or sent to the recycle bin; sessions with bookings cannot be recycled" },
        { zh: "支持按日期复制课表，可单组或多组日期一一对应复制", en: "A day’s timetable can be copied to another date, one pair or several pairs at once" },
      ] },
      { title: { zh: "评估与排查", en: "Assessment and investigation" }, points: [
        { zh: "Outlook 会议室预定可导入：系统已有 .ics 导入功能，2027 年底前的预定可批量导入", en: "Outlook room reservations can be imported: the .ics importer already exists, so reservations up to the end of 2027 can be brought over" },
        { zh: "公司网络加载慢的主因不在后端（列表查询已改到 SQL 层过滤，单次从约 0.22 秒降到 0.09～0.15 秒），剩余是静态资源的带宽与延迟", en: "The corporate-network slowness is not the backend (list queries now filter in SQL, dropping from ~0.22 s to 0.09–0.15 s); what remains is static-asset bandwidth and latency" },
      ] },
    ],
  },
  {
    date: "2026-11-28",
    version: APP_VERSION,
    title: { zh: "员工手机号撞号不再报错，回收站号码自动转移", en: "Staff phone clashes no longer error, and recycled numbers transfer automatically" },
    summary: { zh: "把员工账号移入回收站后再把它的手机号绑给别人，以前会直接报 500。现在统一处理：在职账号占用时给出中文提示「该手机号已被 姓名（登录名）绑定」并显示在弹窗内；只被回收站账号占用时自动完成号码转移，操作照常成功。另外把 qrcode 的类型声明写进依赖，重装依赖后前端打包也能通过。", en: "Binding a staff phone number that belonged to an account in the recycle bin used to fail with a 500. The rule is now unified: a clash with an active account names that account in Chinese and is shown inside the dialog, while a number held only by a recycled account is transferred automatically and the change succeeds. The qrcode type package is now a declared dependency, so a fresh install builds cleanly." },
    groups: [
      { title: { zh: "手机号占用", en: "Phone number clashes" }, points: [
        { zh: "新建员工、修改员工、员工自助改资料三个入口统一判断手机号占用", en: "Creating, editing and self-service profile updates all share one phone-clash check" },
        { zh: "被在职账号占用时提示「该手机号已被 姓名（登录名）绑定」，不再返回 500", en: "A clash with an active account now reads “该手机号已被 姓名（登录名）绑定” instead of returning a 500" },
        { zh: "只被回收站账号占用时自动把号码转给新账号，被删除账号的其余资料保留、可还原", en: "When only a recycled account holds the number it is transferred automatically; the deleted account keeps its details and can be restored" },
        { zh: "提示直接显示在编辑弹窗里，手机号格式错误仍提示「手机号格式不正确」", en: "The message appears inside the edit dialog, and an invalid number still reports “手机号格式不正确”" },
      ] },
      { title: { zh: "构建与依赖", en: "Build and dependencies" }, points: [
        { zh: "qrcode 的类型声明正式写进 devDependencies，干净环境 npm ci 后 npm run build 通过", en: "The qrcode typings are now a declared dev dependency, so npm ci followed by npm run build succeeds on a clean machine" },
      ] },
    ],
  },
  {
    date: "2026-11-28",
    version: APP_VERSION,
    title: { zh: "签到留在弹窗内，教练可自己排序，名单到处能检索", en: "Check-in stays in the roster, instructors can be ordered, lists are searchable" },
    summary: { zh: "团课签到消课后不再跳回外层页面，弹窗留在原地并提示结果；健康评估也能消课，权益改为按类别集合匹配，扣不动时列出会员现有卡与原因；排课选教练可检索，教练新增排序编号并支持表头排序与前移后移，同样的检索与排序补到其他名单页；教室名中英文上下并排、会员档案记录改白底、购卡产品可排序可检索。", en: "Checking in a member no longer leaves the group roster: the dialog stays open and reports the result. Health assessments can now consume a benefit — matching moved from a single course type to a set of categories, and failures list the member’s cards and the reason. Instructors can be searched when scheduling and now carry a sort order, with clickable column sorting and move up / move down; the same search and sorting reached the other list pages. Room names show Chinese above English, member-profile records use white cards, and products in the purchase dialog can be reordered and searched." },
    groups: [
      { title: { zh: "签到与消课", en: "Check-in and consumption" }, points: [
        { zh: "团课“预约名单”里签到消课、取消签到、取消与爽约都在弹窗内完成，顶部提示结果，可接着给下一位会员签到", en: "Checking in, undoing a check-in, cancelling or marking a no-show all happen inside the roster dialog, which stays open and reports the result" },
        { zh: "健康评估也能消课：卡产品类别选成团课或私教也认，团课名健康评估优先用评估卡", en: "Health assessments can now consume a benefit, even when the card product is filed under group classes or private training" },
        { zh: "扣不动课时会列出会员现有卡与被拒原因（类别不适用 / 次数不足 / 已到期 / 停卡冻结）", en: "When nothing can be consumed the message lists the member’s cards and why each was rejected" },
      ] },
      { title: { zh: "教练与名单排序", en: "Instructors and list ordering" }, points: [
        { zh: "排课时选择教练可以边输入边筛，姓名、擅长课程、手机号都能过滤", en: "The instructor picker filters as you type — by name, specialty or phone number" },
        { zh: "教练档案新增“排序编号”，编号小的排前面；表头可点击排序，也能一键前移 / 后移", en: "Instructor profiles carry a sort order, smaller numbers first; column headers sort, and rows can be moved up or down" },
        { zh: "课程库、卡课产品、预约名单、会员通知与财务流水同样支持检索与表头排序", en: "Courses, products, session rosters, member notices and finance ledger all gained search and clickable column sorting" },
      ] },
      { title: { zh: "界面细节", en: "Interface details" }, points: [
        { zh: "教室总览里教室的中英文名上下两行显示，只填中文就只显示中文", en: "Room names show the Chinese name above the English one in the room overview" },
        { zh: "“预约教室”里用不到的“Outlook 会议”选项已删除，日历导入功能保留", en: "The unused “Outlook meeting” option is gone from room reservations; calendar import is untouched" },
        { zh: "会员档案的团课预约、私教预约与消费记录改用与“体测 / Assessment”一致的白色卡片", en: "Group bookings, private bookings and transactions in the member profile now use the same white cards as Assessment" },
        { zh: "购卡界面的卡课产品可自己排序，也能输入名称直接检索，并按类别分组显示", en: "Products in the purchase dialog can be reordered, searched by name and shown grouped by category" },
      ] },
    ],
  },
  {
    date: "2026-11-26",
    version: APP_VERSION,
    title: { zh: "会员名单只留真客户、评估单列、通知群发与 Outlook 日历导入", en: "Member lists keep only real card holders, assessments split out, notices and Outlook calendar import" },
    summary: { zh: "会员列表与导出只统计真正买过卡的客户，可按卡种多选；评估预约独立成页，签到后可直接点进会员档案；后台新增会员群发通知与 Outlook 会议室日历导入，并准备了会员手机端操作指南 PDF。", en: "Member lists and exports now count only people who actually bought a card and can be filtered by card type; assessment bookings have their own page and the roster links straight into a member profile; the admin gains scheduled member notices, Outlook room-calendar import, and a ready-to-send member app guide PDF." },
    groups: [
      { title: { zh: "名单与导出", en: "Lists and exports" }, points: [
        { zh: "会员列表、报表导出和“当月新进会员”只显示真正买过卡的客户，散客不再混进来", en: "Member lists, report exports and “new this month” only include people who actually bought a card" },
        { zh: "导出前可按卡种多选：团课、私教、年卡/组合套餐", en: "Before exporting you can pick card types: group classes, private training, annual / package" },
        { zh: "会员列表默认按会员卡种类自动排序，底部显示每种卡的人数", en: "The member list sorts by card type by default and shows how many people hold each card" },
        { zh: "“套餐”统一改称“年卡/组合套餐”，“新建会员”改称“新建客户”", en: "“Package” is now “annual / package”, and “New member” is now “New customer”" },
      ] },
      { title: { zh: "评估与会员档案", en: "Assessments and member profiles" }, points: [
        { zh: "健康评估从私教中独立出来，后台新增“评估预约”，签到时只扣评估权益", en: "Health assessments now stand apart from private training; a new “Assessment bookings” page consumes only the assessment benefit" },
        { zh: "私教/评估签到名单里点会员名字可直接打开会员档案，不用再回会员列表里找", en: "Tap a name in the private/assessment roster to open that member’s profile right away" },
        { zh: "会员档案头部放大：照片与姓名在左侧（英文名放在中文名下方），详细信息在右侧分两行展示，字号更大更好读", en: "The member profile header is enlarged: photo and name on the left with the English name below the Chinese one, details in two rows on the right" },
        { zh: "常用颜色补全，去掉点不开的“更多颜色”，改为提示点击左边色块选择", en: "Common colours are completed; the broken “more colours” button is replaced by a hint to tap the swatches" },
      ] },
      { title: { zh: "入账方式与通知", en: "Revenue options and notices" }, points: [
        { zh: "购卡与升卡都可以像手动入账一样选择“入流水 / 入营收 / 营收每日均摊”，并提示系统默认口径", en: "Buying and upgrading cards can now choose “cash only / recognise revenue / spread daily”, with the system default shown" },
        { zh: "后台新增“会员通知”，可预约发送日期，到点自动群发短信，也能一键取消", en: "A new “Member notices” page can schedule a date and send SMS automatically, or be cancelled" },
        { zh: "内置“预约系统切换”通知模板，填入 12 月 1 日启用新系统的说明即可", en: "A built-in “system switch” template is ready for announcing the new booking system" },
        { zh: "会员手机端操作指南 PDF 可在通知页一键下载后转发给会员", en: "The member app guide PDF can be downloaded from the notices page and forwarded to members" },
      ] },
      { title: { zh: "Outlook 日历", en: "Outlook calendar" }, points: [
        { zh: "教室页可导入 Outlook 会议室日历（.ics），自动生成教室占用", en: "The rooms page can import an Outlook room calendar (.ics) and create the room bookings for you" },
        { zh: "按日程地点自动匹配教室，也可手动指定；同一日程重复导入不会重复占用", en: "Rooms are matched from the event location or picked manually; re-importing the same event creates no duplicate" },
        { zh: "与已有课程冲突的日程会跳过，不会覆盖现有排课", en: "Events that clash with existing classes are skipped rather than overwriting them" },
      ] },
      { title: { zh: "后台导航", en: "Admin navigation" }, points: [
        { zh: "左侧导航栏可一键折叠为图标栏，内容区随之变宽；再点一次展开", en: "The sidebar can be collapsed to icons in one click, giving the content area more room" },
        { zh: "折叠后把鼠标移到分组图标上，子菜单仍以浮层展开；折叠状态会被记住", en: "Hovering a group icon still opens its submenu as a flyout, and the collapsed state is remembered" },
      ] },
      { title: { zh: "会员名单分页与排版", en: "Paginated member list" }, points: [
        { zh: "会员上千后名单按页显示，默认每页 50 条，底部可切换每页条数并翻页，改筛选条件自动回到第 1 页", en: "With thousands of members the list is paginated — 50 per page by default, with a rows-per-page switch and page navigation; changing a filter jumps back to page 1" },
        { zh: "表格固定列宽：长姓名换行显示，手机号、购卡价格与到期日始终保持一行，不再被挤断", en: "Column widths are fixed: long names wrap, while phone numbers, prices and expiry dates always stay on one line" },
        { zh: "一位会员有多张有效卡时逐张小标签排列并自动换行，超过 4 张折叠成「+N」", en: "A member with several active cards now shows them as separate chips that wrap, folding to “+N” beyond four" },
        { zh: "会员档案侧边清单新增搜索框，按姓名或手机号查找即可切换会员；预约、财务与通知页改用精简会员名单，加载更快", en: "The member list beside a profile gained a search box; the bookings, finance and notices pages now use a lightweight member list and load faster" },
      ] },
      { title: { zh: "勤鸟历史数据导入", en: "RocketBird legacy import" }, points: [
        { zh: "后台“系统设置 → 历史数据导入”可上传勤鸟导出的 ZIP，把会员、会员卡、排课、签到、消课与流水整套导入", en: "“Settings → Legacy data import” accepts a ZIP of the RocketBird export and brings in members, cards, sessions, check-ins, consumptions and transactions" },
        { zh: "先勾“先演练”只看统计不写库，确认各表的读取 / 导入 / 跳过数量后再正式导入", en: "Tick “Dry run” first to review per-table read / imported / skipped counts, then import for real" },
        { zh: "重复导入按外部 ID 幂等跳过，不会产生重复会员、会员卡、预约或流水，也不覆盖已有档案", en: "Re-importing skips existing records by external ID — no duplicate members, cards, bookings or transactions, and nothing is overwritten" },
        { zh: "营收按本系统口径重算：团课购卡确认、年卡与套餐按天均摊、私教与评估消课时确认", en: "Revenue is recalculated with this system’s rules: group cards at purchase, annual cards and packages amortized daily, private training and assessments on consumption" },
      ] },
      { title: { zh: "中英文名称分家", en: "Chinese and English names separated" }, points: [
        { zh: "资源与商品里中英文混在一起的名称自动拆开：中文进名称栏、英文进英文名栏，界面和导出不再混排", en: "Mixed Chinese/English names in classes, rooms, instructors and card products are split automatically: Chinese goes to the name field, English to the English-name field" },
        { zh: "像「瑜伽拉伸与声音共振 Yogic Stretch & Sound Resonance」「健康评估Assessment」这类写法都能正确分家，中文名里本来带的 FIT、Pro 等缩写会留在中文侧", en: "Names such as “瑜伽拉伸与声音共振 Yogic Stretch & Sound Resonance” and “健康评估Assessment” split correctly, while abbreviations that belong to the Chinese name (FIT, Pro) stay put" },
        { zh: "提供适配脚本，把勤鸟导出数据另存一份带中英文分列的 ZIP，导入后即是干净资料", en: "An adaptation script produces a second RocketBird export with the Chinese and English names in separate columns, ready to import" },
        { zh: "已导入的旧库再次导入时，混排的名称会被顺手改写好，排期与签到的匹配不受影响", en: "Re-importing an older library rewrites the mixed names in place without breaking schedule or check-in matching" },
      ] },
      { title: { zh: "一键清除数据", en: "One-click data wipe" }, points: [
        { zh: "后台“系统设置 → 数据清除”可一键清空全部业务数据，重新导入一套干净资料", en: "“Settings → Data wipe” clears all business data so a clean set of records can be imported again" },
        { zh: "清除码只通过短信发送到内置手机号，界面和接口都不会显示清除码", en: "The wipe code is sent by SMS only to the built-in mobile number; neither the screen nor the API shows it" },
        { zh: "清除后只保留当前管理员账号（密码重置为一次性随机口令），场馆名称、Logo、备份计划与短信通道等设置原样保留", en: "Only the current admin account is kept (password reset to a one-time random value); venue name, logo, backup plan and SMS settings stay as they are" },
        { zh: "清除后不再自动写入演示数据，重启后台也不会冒出示例会员", en: "Demo data is no longer written automatically after a wipe, so restarting the backend will not bring back sample members" },
      ] },
    ],
  },
  {
    date: "2026-11-23",
    version: APP_VERSION,
    title: { zh: "登录更安全：图片验证码、短信二次验证与演示账号开关", en: "Safer sign-in: image captcha, SMS two-step verification and a demo-account switch" },
    summary: { zh: "员工账号密码登录现在带图片验证码；后台可开启短信二次验证（MFA），口令通过后还要手机号验证码才算登录成功。测试期自动填入 admin / admin123 的便利也做成了开关，正式上线前关掉即可。", en: "Staff password sign-in now asks for an image captcha. Administrators can enable SMS two-step verification (MFA) so a valid password still needs a code on the bound phone. The test-period auto-fill of admin / admin123 is now a switch you turn off before going live." },
    groups: [
      { title: { zh: "登录安全", en: "Sign-in security" }, points: [
        { zh: "账号密码登录新增 4 位图片验证码，挡住脚本批量试密码", en: "Password sign-in now adds a 4-character image captcha to block scripted guessing" },
        { zh: "看不清可点击图片刷新，5 分钟有效、一次一用", en: "Click the image to refresh; valid for 5 minutes and single-use" },
        { zh: "短信二次验证（MFA）默认关闭，可在“系统设置 → 场馆与预约 → 登录安全”里开启", en: "SMS two-step verification (MFA) is off by default and can be enabled under “Settings → Venue & booking → Sign-in security”" },
        { zh: "开启后口令通过后还要输入绑定手机号收到的验证码，未绑定手机号的员工需先补手机号", en: "When on, a valid password still needs the code sent to the bound mobile number; staff without one must add it first" },
      ] },
      { title: { zh: "上线前开关", en: "Go-live switches" }, points: [
        { zh: "“登录页自动填充演示账号”可一键关闭，登录页不再显示 admin / admin123", en: "One click turns off the prefilled demo account, and the page no longer shows admin / admin123" },
        { zh: "服务器环境变量 LOGIN_DEMO_CREDENTIALS=false 可强制关闭，后台勾选不再生效", en: "The LOGIN_DEMO_CREDENTIALS=false environment variable forces it off and overrides the admin checkbox" },
        { zh: "预约成功短信默认措辞去掉“预约编号”，避免被运营商判为敏感词", en: "The default booking SMS no longer says “预约编号”, which carriers can flag as a blocked word" },
        { zh: "短信模板可在“系统设置 → 短信通知”里随时改写，保存即生效", en: "SMS templates can be reworded any time under “Settings → SMS notifications”, effective as soon as you save" },
      ] },
    ],
  },
  {
    date: "2026-11-23",
    version: APP_VERSION,
    title: { zh: "照片上传可裁剪，头像按页面显示取景", en: "Crop photos before upload so avatars match the page" },
    summary: { zh: "选好照片后先弹出裁剪窗口：拖动照片调整位置、滑块放大缩小，方框里看到的就是保存后头像的样子。会员端自传、后台代传、教练照片与课程图片共用同一个裁剪窗口。", en: "Picking a photo now opens a crop window: drag to reposition, zoom with the slider, and the frame shows exactly how the avatar will look. Member self-service, staff uploads, instructor portraits and class images all share it." },
    groups: [
      { title: { zh: "裁剪窗口", en: "The crop window" }, points: [
        { zh: "拖动照片移动位置，滑块缩放，框内即最终取景", en: "Drag to reposition, zoom with the slider; the frame is the final framing" },
        { zh: "提供“重置 / 取消 / 确认裁剪”，取消不保存任何内容", en: "Reset, cancel or apply — cancelling changes nothing" },
        { zh: "会员照片按方形保存（640 × 640），头像、会员清单与签到名单显示一致", en: "Member photos are saved square (640 × 640), so the avatar, member list and check-in roster match" },
      ] },
      { title: { zh: "覆盖范围", en: "Where it applies" }, points: [
        { zh: "会员端“我的 → 个人信息 → 会员照片”，手机可直接拍照", en: "Member site: “Me → Profile → Profile photo”, with the phone camera on mobile" },
        { zh: "后台会员档案“上传照片”，前台可代会员调整取景", en: "Admin member profile: staff can set the framing for the member" },
        { zh: "教练照片按竖版比例（120 : 140）裁剪，课程图片按方形裁剪", en: "Instructor portraits crop to a portrait frame (120 : 140), class images to a square" },
        { zh: "课程图片可点“使用原图”保留原始文件", en: "Class images can keep the original file with “Use original”" },
      ] },
    ],
  },
  {
    date: "2026-11-23",
    version: APP_VERSION,
    title: { zh: "会员端手机改成多页：底部按钮切换", en: "The member app on phones becomes multi-page with a bottom tab bar" },
    summary: { zh: "手机端不再是一整页从上拉到底，底部新增首页、预约、引导者、卡课、我的五个按钮，点哪个显示哪个页面；“我的”成为独立页面。电脑端保持原来的整页滚动样式不变。", en: "Phones no longer scroll through one long page: a bottom bar switches between Home, Book, Guides, Cards and Me, and “Me” is now a page of its own. The desktop layout is unchanged." },
    groups: [
      { title: { zh: "手机端多页", en: "Multi-page on phones" }, points: [
        { zh: "底部新增五个导航按钮：首页、预约、引导者、卡课、我的", en: "Five bottom tabs: Home, Book, Guides, Cards and Me" },
        { zh: "每个页面只放一类内容，“我的”是独立页面，含个人信息、我的预约、我的会员卡、购卡记录与到店签到", en: "Each page holds one topic; “Me” is a page with profile, bookings, cards, card orders and check-in" },
        { zh: "当前页面按钮加深加粗，一眼看出所在位置", en: "The active tab is highlighted so you always know where you are" },
        { zh: "未登录点“我的”直接弹出登录窗口，登录后自动进入“我的”", en: "Tapping “Me” while signed out opens the sign-in window, and lands on “Me” once signed in" },
      ] },
      { title: { zh: "桌面端", en: "On the desktop" }, points: [
        { zh: "电脑版仍是完整的一整页，从上往下依次浏览，不显示底部导航", en: "The desktop keeps the full scrolling page and shows no bottom bar" },
        { zh: "右上角头像仍然弹出“我的”窗口，与手机端功能完全一致", en: "The avatar in the top right still opens the “Me” dialog, with exactly the same content as on phones" },
        { zh: "上一版的“点标题展开”折叠区被多页导航取代，手机端引导者与卡课现在各自独立成页", en: "The previous tap-to-expand sections are replaced by the tab bar; guides and cards are now pages of their own" },
      ] },
    ],
  },
  {
    date: "2026-11-22",
    version: APP_VERSION,
    title: { zh: "会员端更顺手：登录简化、已约可取消、手机端教室总览", en: "A smoother member app: simpler login, one-tap cancel, mobile room overview" },
    summary: { zh: "会员端登录只需手机号加验证码，预约后按钮变为“已约”可直接取消；手机端教室总览能看到全部教室并支持缩放拖拽；后台弹窗报错不再需要关掉弹窗才看得见。", en: "Member login now needs only a phone number and code, booked classes can be cancelled with one tap, the mobile room overview shows every room with pinch-to-zoom, and admin errors show on top of open dialogs." },
    groups: [
      { title: { zh: "会员端登录与预约", en: "Member login and booking" }, points: [
        { zh: "登录只保留手机号与验证码，去掉姓名输入框，验证码打开弹窗即自动发送", en: "Login now only asks for a phone number and code; the name field is gone and the code is sent automatically" },
        { zh: "记住上次登录的手机号，下次打开直接输验证码即可", en: "The phone number is remembered, so the next sign-in only needs the code" },
        { zh: "预约成功后按钮变为“已约”，点一下就能取消预约，不用再去“我的预约”里找", en: "After booking the button turns into “Booked” and a tap cancels the booking right away" },
        { zh: "团课预约界面只显示团课，不再混入私教与评估", en: "The group-class booking view only lists group classes" },
      ] },
      { title: { zh: "手机端体验", en: "On the phone" }, points: [
        { zh: "“身心引导者”与“会员卡课”改为点按展开，手机端不再一屏拉得很长", en: "Guides and membership cards now collapse behind a tap on the phone" },
        { zh: "日期条适配大字体与窄屏，周日等最后一天完整显示不再被裁掉", en: "The date strip fits large font sizes and narrow screens, so the last day is no longer cut off" },
        { zh: "教室总览新增全部教室色块条与紧凑列表，手机上一次就能看到所有教室的安排", en: "The room overview gains a chip bar and a compact list so every room is visible on a phone" },
        { zh: "手机端新增全屏排课表入口，双指缩放、单指拖动，大屏布局保持不变", en: "The full-screen schedule is now available on phones with pinch-to-zoom and drag; the big-screen layout is unchanged" },
      ] },
      { title: { zh: "后台可见性", en: "Admin visibility" }, points: [
        { zh: "弹窗里的操作失败时，报错直接浮在弹窗上方，不用关掉弹窗才发现没成功", en: "When an action inside a dialog fails, the error appears on top of the dialog instead of behind it" },
        { zh: "会员端年卡类目改为中文：体测评估 / 团课 / 私教 / 工作坊", en: "Annual card categories read 体测评估 / 团课 / 私教 / 工作坊" },
        { zh: "会员端“申请购卡”改为“线下购买”", en: "“Request card” is now “Buy at studio”" },
      ] },
    ],
  },
  {
    date: "2026-11-22",
    version: APP_VERSION,
    title: { zh: "财务入账：按结账方式查账，合计口径更清楚", en: "Finance ledger: filter by payment method with clearer totals" },
    summary: { zh: "财务入账新增结账方式多选筛选，合计金额改名为流水总额、营收总额与退款总额，报表中心也能按结账方式筛选。", en: "The finance ledger gains a multi-select payment-method filter; totals are renamed to ledger, revenue and refund totals, and the report centre can filter by payment method too." },
    groups: [
      { title: { zh: "按结账方式查账", en: "Filter by payment method" }, points: [
        { zh: "财务入账新增结账方式多选筛选，现金、微信、有赞、大众点评等可同时勾选", en: "The ledger now filters by payment method; cash, WeChat, Youzan, Dianping and more can be selected together" },
        { zh: "导出的财务流水 PDF 沿用当前筛选，并在抬头注明类别与结账方式", en: "Exported ledger PDFs keep the current filter and note the category and payment methods in the header" },
        { zh: "报表中心选择财务流水数据源时，可先按结账方式筛选再分组统计", en: "In the report centre, the transaction dataset can be filtered by payment method before grouping" },
      ] },
      { title: { zh: "合计口径", en: "Totals" }, points: [
        { zh: "合计改为流水总额（已扣退款）、营收总额（已扣退款）与退款总额三项", en: "Totals are now ledger total (net of refunds), revenue total (net of refunds) and refund total" },
        { zh: "三项金额都跟随筛选条件同步变化", en: "All three totals follow the current filters" },
      ] },
    ],
  },
  {
    date: "2026-11-22",
    version: APP_VERSION,
    title: { zh: "报表中心：多种维度报表与 Excel 导出", en: "Report centre: multi-dimension reports with Excel export" },
    summary: { zh: "报表页升级为报表中心，销售、财务、管理、总经理与会员经营各有预设，维度与指标可自由组合，全部改为导出 Excel。", en: "The reports page is now a report centre with presets for sales, finance, management, executive and member views; dimensions and metrics combine freely and every report exports to Excel." },
    groups: [
      { title: { zh: "报表类型", en: "Report types" }, points: [
        { zh: "销售业绩报表：按顾问与产品看合同金额、笔数与客单价", en: "Sales report: contract amount, entry count and average order by advisor and product" },
        { zh: "财务报表：按月份与类别看现金实收、确认营收、退款与流水笔数", en: "Finance report: cash received, recognised revenue, refunds and entries by month and category" },
        { zh: "教学管理报表：按教练看排课、取消、上课人次、课时与出席率", en: "Management report: classes, cancellations, attendance, hours and attendance rate by instructor" },
        { zh: "总经理经营报表与会员经营报表：月度趋势与会员规模、到期情况", en: "Executive and member reports: monthly trends plus member size and expiries" },
      ] },
      { title: { zh: "自定义与导出", en: "Customisation and export" }, points: [
        { zh: "数据源、分组维度、统计指标都能自行勾选，切换后立即重算并给出合计行", en: "Pick the data source, grouping dimensions and metrics yourself; results recalculate instantly with a totals row" },
        { zh: "经营总览导出为多页签 Excel：总览、分类汇总、课程、教练与教室使用率各一页", en: "The overview exports as a multi-sheet Excel: summary, categories, classes, instructors and room usage" },
        { zh: "报表一律导出 Excel，原“导出报表 PDF”已取消，财务流水与账单小票 PDF 不变", en: "Reports now export to Excel only; the report PDF is gone, while the transaction ledger and receipt PDFs stay" },
      ] },
    ],
  },
  {
    date: "2026-11-22",
    version: APP_VERSION,
    title: { zh: "会员照片、名单导出、会员卡操作与开卡日期待定", en: "Member photos, roster export, card operations and pending card start" },
    summary: { zh: "补齐会员照片与名单导出，会员卡支持编辑、续卡、请假停卡与跨类目升卡，并把开卡日期与营收口径交还给管理员。", en: "Member photos and Excel roster export are in; membership cards can be edited, renewed, paused and upgraded; card start date and revenue policy are now admin-controlled." },
    groups: [
      { title: { zh: "会员资料", en: "Member profiles" }, points: [
        { zh: "会员新增照片字段，会员端可自行拍照上传，后台也能代为更换或移除", en: "Members now have a photo: they can take and upload one themselves, and staff can replace or remove it" },
        { zh: "会员列表支持按名称、手机号、卡状态与来源筛选，筛选结果可导出 Excel 名单", en: "The member list filters by name, phone, card status and source, and the filtered result exports to Excel" },
      ] },
      { title: { zh: "会员卡操作", en: "Card operations" }, points: [
        { zh: "会员卡新增编辑、续卡、请假停卡与跨类目升卡四类操作，卡片上直接进入", en: "Cards gained edit, renew, pause and cross-category upgrade actions, all reachable from the card itself" },
        { zh: "续卡即重新购卡，保留原卡的记录并生成新的购卡流水", en: "Renewing is simply buying again: the old card is kept and a new purchase record is created" },
        { zh: "请假停卡只冻结冻结区间内的权益，区间之外照常可用", en: "A paused card only freezes benefits inside the paused window; outside it the card works normally" },
        { zh: "升卡自动结转原卡剩余次数与有效期并生成升卡流水", en: "Upgrading carries over remaining sessions and validity and produces an upgrade record" },
      ] },
      { title: { zh: "开卡日期待定与营收口径", en: "Pending start and revenue policy" }, points: [
        { zh: "购卡时可选择“开卡日期待定”，卡片立即可用，首次签到当天自动开卡并按产品有效期顺延", en: "A card can be bought with a pending start date: it is usable at once and opens automatically on the first check-in" },
        { zh: "撤销签到时若本次才开卡，会退回“开卡日期待定”状态，均摊起始日一并清空", en: "Undoing the check-in that opened a pending card returns it to pending and clears the amortisation start" },
        { zh: "营收确认口径移入系统设置，可选按卡种自动、购卡即全额确认或按有效期每日均摊", en: "Revenue policy moved to system settings: automatic by card type, full recognition at purchase, or daily amortisation" },
        { zh: "私教与评估类始终不入营收，实际消课后单独确认，规则不受全局设置影响", en: "Private and assessment sessions never enter revenue at purchase; they are recognised after delivery, regardless of the global setting" },
      ] },
    ],
  },
  {
    date: "2026-11-18",
    version: APP_VERSION,
    title: { zh: "1117 需求全量落地：财务口径分离与运营效率", en: "All 1117 requirements delivered: separated finance bases and operational efficiency" },
    summary: { zh: "把“现金实收”与“确认营收”拆成两件事，并补齐导出与小票，是本批次的主线。", en: "Cash received and recognised revenue are now separated, with exports and receipts added to close the batch." },
    groups: [
      { title: { zh: "流水与营收分离", en: "Cash flow vs. revenue" }, points: [
        { zh: "购卡购课与手动入账新增“入流水 / 入营收 / 营收每日均摊”三个可选项，可自由组合", en: "Card purchases and manual entries now offer “record cash / record revenue / amortise daily”, freely combinable" },
        { zh: "默认口径随类别自动带出：私教评估只入流水，年卡与组合套餐每日均摊，团课卡购卡即确认营收", en: "Defaults follow the category: private & assessment record cash only, annual & package amortise daily, group cards recognise revenue at purchase" },
        { zh: "私教评估消课后可单独确认营收，撤销签到自动冲销，重复入账会被拦截", en: "Private & assessment sessions can recognise revenue separately; undoing a check-in reverses it automatically" },
        { zh: "结账方式新增“健身会员”，用于私教消课营收确认", en: "“Fitness member” added as a payment method for private-session revenue" },
        { zh: "流水列表新增“入账类型”标签，报表分列现金实收与确认营收", en: "The ledger gained an entry-type tag; reports separate cash received from recognised revenue" },
      ] },
      { title: { zh: "导出与小票", en: "Exports and receipts" }, points: [
        { zh: "账单小票按 14.5cm × 7.5cm 输出，含 Octave 抬头、入账类型、去税与增值税、签字栏与店址电话", en: "Receipts print at 14.5 × 7.5 cm with the Octave header, entry type, tax breakdown, signature line and store details" },
        { zh: "教室总览可导出次日排课安排，列出活动名称、类型、时间、教练、教室、预约人数与备注", en: "The room overview exports the next day’s schedule with name, type, time, guide, room, bookings and notes" },
        { zh: "财务流水明细与经营分析报表均可导出 PDF", en: "Transaction details and business reports can both be exported as PDF" },
      ] },
      { title: { zh: "会员自助资料与获客来源", en: "Member self-service and acquisition sources" }, points: [
        { zh: "会员端“我的”新增“个人信息”，可自助查看会员编号、入会时间与绑定手机号", en: "A new “Profile” tab in the member area shows the member number, join date and masked mobile" },
        { zh: "姓名与生日可自行修改，姓名不可为空、生日不可填未来日期", en: "Members can update their name and birth date, with the same validation as the front desk" },
        { zh: "更换手机号需原手机号与新手机号分别通过短信验证，两段验证码都通过才生效", en: "Changing the mobile number requires SMS verification of both the old and the new number" },
        { zh: "后台“获客来源”由自由输入改为下拉选择，内置 16 个行业常用渠道", en: "The acquisition source is now a dropdown with 16 standard industry channels" },
        { zh: "选择“其他”可补充说明；历史自定义写法仍可保留，不会被自动改写", en: "“Other” allows a detail note; existing custom values stay untouched" },
      ] },
      { title: { zh: "日常操作提效", en: "Everyday efficiency" }, points: [
        { zh: "教室总览时间轴从 07:00 起算，表头与房间名分离", en: "The room timeline now starts at 07:00 with a separate header row" },
        { zh: "颜色选择改为先选常用色、再进调色盘", en: "Colour picking now offers swatches first and a full palette on demand" },
        { zh: "课程图片改为本地上传并支持一键移除，去掉多余的图片网址输入框", en: "Class images upload from the device with one-click removal; the image-URL field is gone" },
        { zh: "排课时课程可搜索选择，与教练字段视觉分隔", en: "Classes can be searched when scheduling and are visually separated from the guide field" },
        { zh: "会员档案补齐字段名并放大字号，附件改为直接查看，资料区改为并排标签", en: "Member profiles gained field labels and larger type; attachments open inline and records sit in parallel tabs" },
        { zh: "课程与卡课产品的类目统一为中文口径", en: "Class and product categories now use one consistent Chinese set" },
      ] },
      { title: { zh: "教室总览导航", en: "Room overview navigation" }, points: [
        { zh: "教室总览顶部新增左右滚动按键，不用再拖到页面底部的滚动条", en: "Left and right buttons at the top of the room overview replace the bottom scrollbar" },
        { zh: "顶部教室色块按当天安排着色：绿=有排课、橙=仅内部占用、灰=空闲", en: "Room chips are coloured by the day's schedule: green=classes, amber=reserved, grey=free" },
        { zh: "点击色块即可横向定位到对应教室，色块条与表格滚动位置联动", en: "Click a chip to jump to that room; the chip strip follows the table's scroll position" },
        { zh: "左右按键在该方向存在有排课的教室时高亮提示", en: "The scroll buttons highlight when scheduled classes lie in that direction" },
        { zh: "教室列宽压缩到 104 像素，一屏可见更多教室，横向滚动时时间轴保持可见", en: "Room columns narrowed to 104px so more fit on screen, and the time axis stays visible while scrolling" },
      ] },
      { title: { zh: "会员档案头部重排", en: "Member profile header" }, points: [
        { zh: "会员档案头部改为一行：头像旁是中文名（大字）与英文名（小字）", en: "The member profile header is now one row: the Chinese name in large type with the English name in small type beside it" },
        { zh: "头像改为深底白字，与浅色背景形成反差，文字清晰可辨", en: "The avatar now uses a dark background with light text for clear contrast" },
        { zh: "手机号、性别、出生日期、获客来源、会籍归属、微信号、紧急联系合并为一行铺满宽度", en: "Mobile, gender, birth date, source, advisor, WeChat and emergency contact now share one full-width row" },
        { zh: "会员备注直接显示在头部下方，打开档案即可看到", en: "Member notes now appear directly under the header" },
        { zh: "整体压缩上下留白，把会员卡与记录表的可用高度让出来", en: "Vertical padding is trimmed so the cards and record tables below get more room" },
      ] },
      { title: { zh: "教室总览大屏视图", en: "Room overview big screen" }, points: [
        { zh: "右上角新增“全屏排课表”按钮，一键打开整屏排课表，适合放在公共区域的大屏幕", en: "A “Full screen” button in the top-right action bar opens the full-screen schedule for a public display" },
        { zh: "浏览器同时进入全屏（等同按 F11），地址栏与工具栏全部隐藏，屏幕上只剩排课内容", en: "The browser enters full screen too (like pressing F11), hiding the address bar and toolbars so only the schedule remains" },
        { zh: "全屏铺开所有教室，教室多时自动压缩列宽、屏幕放不下时自动压缩行高，无需上下左右滚动", en: "All rooms are laid out at once; column width and row height shrink automatically so nothing needs scrolling" },
        { zh: "日期与实时时钟置于标题栏正中，时钟精确到秒并逐秒走动", en: "The date and a live clock sit in the centre of the header, the clock ticking to the second" },
        { zh: "左右方向键切换日期，Esc 退出，Ctrl+P 直接打印当前画面", en: "Arrow keys change the date, Esc exits, and Ctrl+P prints the current view" },
        { zh: "打印按 A3 横向排版，一天的完整安排正好一页纸", en: "Printing uses A3 landscape, fitting a whole day on a single page" },
        { zh: "排课块高度覆盖所在的整段时间区间，块内只显示时间段与主题，字号随格子大小自适应", en: "Each block covers the full time range it occupies, showing only the time range and title, with the font scaled to the cell" },
      ] },
      { title: { zh: "大屏深色模式", en: "Dark mode for the big screen" }, points: [
        { zh: "全屏排课表支持浅色 / 深色两种模式，标题栏右上角一键切换，选择结果会被记住", en: "The full-screen schedule now supports light and dark modes, toggled from the header and remembered for next time" },
        { zh: "深色下底色改为墨绿黑，课程色块保留各自颜色并重新调校对比度，网格线与文字更适合远看", en: "Dark mode uses a deep pine background with re-tuned course colours, grid lines and text for long-distance reading" },
        { zh: "打印时无论当前模式，一律输出浅色版本，保证白纸上可读", en: "Printing always outputs the light version so it stays readable on paper" },
      ] },
      { title: { zh: "教室总览布局收紧", en: "Tighter room overview layout" }, points: [
        { zh: "日期选择并入左上角，下拉框左右各加一个箭头，直接翻上一日、下一日", en: "The date picker moved to the top left with arrows on both sides for the previous and next day" },
        { zh: "表格上方那一整行（上一日/下一日 + 全屏按钮）整体移除，高度全部留给下方表格", en: "The whole row with the date arrows and full-screen button was removed, giving all its height to the table" },
        { zh: "全屏排课表按钮移到右上角按钮区，放在“导出安排 PDF”与“预约教室”之间", en: "The full-screen button moved to the top-right action bar, between Export PDF and Reserve room" },
        { zh: "每小时行高由 60px 收到 44px，同一屏可看到 07:00–20:00 的完整安排", en: "Row height dropped from 60px to 44px per hour, so 07:00–20:00 fits on one screen" },
      ] },
      { title: { zh: "经营概览今日安排", en: "Today's schedule on the dashboard" }, points: [
        { zh: "概览面板由“今日课程”改为“今日安排”，教室里的内部使用、公司活动、企业活动也一并列出", en: "The dashboard panel is now “Today's schedule”; internal use, company and corporate events in rooms are listed too" },
        { zh: "课程与教室占用按时间混排，右侧用标签区分类型：课程显示已约/容量，占用显示类型", en: "Classes and room reservations are mixed by time, tagged on the right to tell them apart" },
        { zh: "“完整课表”改为直接打开教室大屏并进入浏览器全屏，投屏一步到位", en: "“Full schedule” now opens the room big screen straight into browser full screen" },
        { zh: "修复教室总览左侧时间刻度整体上移一格的问题，刻度与网格线、课程块严格对齐", en: "Fixed the room overview time labels sitting one hour too high; they now line up with the grid and blocks" },
      ] },
    ],
  },
  {
    date: "2026-11-18",
    version: APP_VERSION,
    title: { zh: "后台导航、课程库与角色能力矩阵", en: "Admin navigation, course library and the role capability matrix" },
    summary: { zh: "菜单可见性、页面可达性与操作权限统一由服务端下发的能力清单决定。", en: "Menu visibility, page access and action rights now all follow one capability list served by the backend." },
    groups: [
      { title: { zh: "导航重构", en: "Navigation" }, points: [
        { zh: "左侧菜单重新分组并按角色显示，隐藏的菜单其页面也打不开", en: "The sidebar is regrouped and role-aware; hidden sections are unreachable even by URL" },
        { zh: "“排课中心”移除私教排课，私教统一在“预约与签到 → 私教预约”完成", en: "Private scheduling left the scheduling centre and moved into private bookings" },
        { zh: "侧边栏底部的语言、操作指南与会员预约端收为三个精简图标按钮", en: "Language, user guide and member site collapsed into three compact icon buttons" },
      ] },
      { title: { zh: "课程库独立成页", en: "Course library" }, points: [
        { zh: "课程库提升为“资源与商品 → 课程库”独立页面，位置与其他资源一致", en: "The course library is now a first-class page under Resources & Products" },
        { zh: "支持类别、状态与名称筛选，卡片与列表视图可切换", en: "Filter by category, status and name; switch between card and list views" },
        { zh: "新增、编辑、启停、图片上传与移除、移入回收站增删改查齐全", en: "Create, edit, activate, image upload and removal, and recycling all work here" },
      ] },
      { title: { zh: "角色能力矩阵", en: "Role capabilities" }, points: [
        { zh: "19 项能力 × 5 种角色的矩阵，后台可直接查看，菜单与接口共用同一判定", en: "A 19-capability × 5-role matrix, viewable in the admin and shared by menus and APIs" },
        { zh: "教练可书写跟进记录但不能改会员资料与财务；财务可维护产品与核销但不能改排课", en: "Guides can log follow-ups but not edit members or finance; finance can maintain products but not the schedule" },
        { zh: "前台保留电子码核销，不再显示完整收支流水", en: "Front desk keeps code redemption but no longer sees the full ledger" },
      ] },
    ],
  },
  {
    date: "2026-11-18",
    version: APP_VERSION,
    title: { zh: "教练账号关联、员工自助与数据一致性修复", en: "Instructor accounts, staff self-service and data consistency fixes" },
    summary: { zh: "教练与员工账号打通，员工可自助管理资料；同时修复了座位扣减等数据一致性缺陷。", en: "Instructor and staff accounts are linked and staff can self-manage their details; seat-count and consistency bugs are fixed." },
    groups: [
      { title: { zh: "账号与资料", en: "Accounts and profiles" }, points: [
        { zh: "教练档案可关联角色为“教练”的员工账号，一账号只关联一位教练", en: "An instructor can be linked to one instructor-role staff account, one account per instructor" },
        { zh: "教练移入回收站时关联账号自动停用，恢复或彻底删除后随之还原", en: "Recycling an instructor disables the linked account and restoring brings it back" },
        { zh: "左下角头像可打开个人中心，任何角色都能改姓名与手机号、自助修改密码", en: "The avatar opens a personal centre where any staff member can edit their name, mobile and password" },
        { zh: "登录名、角色与启停仍由管理员统一管理", en: "Usernames, roles and activation stay under administrator control" },
      ] },
      { title: { zh: "本次修复", en: "Fixes" }, points: [
        { zh: "修复后台取消预约时课程剩余席位被重复扣减", en: "Fixed reserved seats being deducted twice when a booking is cancelled" },
        { zh: "修复同一导入文件内重复手机号导致整批导入失败", en: "Fixed duplicate numbers inside one import file failing the whole batch" },
        { zh: "会员卡改为版本校验的乐观锁，避免并发修改互相覆盖", en: "Membership cards now use version-checked optimistic locking" },
        { zh: "撤销签到与取消预约统一返还权益并冲销营收", en: "Undoing a check-in or cancelling now restores benefits and reverses revenue" },
        { zh: "价格、次数、有效天数等字段增加范围校验并给出中文提示", en: "Price, session count and validity inputs are range-checked with clear messages" },
      ] },
    ],
  },
  {
    date: "2026-11-11",
    version: "1.0.0",
    title: { zh: "首个正式版本：预约、签到、购卡与经营闭环", en: "First release: booking, check-in, cards and operations" },
    summary: { zh: "覆盖会员预约、双向二维码签到、购卡申请、排课与教室、会员档案与卡课权益、财务与报表、数据维护与开放 API。", en: "Covers member booking, two-way QR check-in, card requests, scheduling, profiles, finance, reporting, data maintenance and the open API." },
    groups: [
      { title: { zh: "会员端", en: "Member site" }, points: [
        { zh: "手机号验证码登录、日周月课表、分类筛选与手机日历导出", en: "Phone-code sign-in, day/week/month schedules, category filters and calendar export" },
        { zh: "会员与课程两种动态二维码签到，重复扫码幂等，误签到可撤销并返还权益", en: "Two dynamic QR flows for member and class check-in; repeats are idempotent and mistakes can be undone" },
        { zh: "购卡申请需二次确认，生成电子码到店核销，支持会员自主申请退款", en: "Card requests need confirmation and produce a redeemable code; members can request refunds" },
      ] },
      { title: { zh: "后台与开放能力", en: "Admin and open API" }, points: [
        { zh: "排课、教室、教练、会员档案、会员卡与体验券的完整维护", en: "Full management of sessions, rooms, instructors, members, cards and vouchers" },
        { zh: "财务入账、经营报表、PDF 导出与自动备份", en: "Finance entry, business reports, PDF exports and automatic backups" },
        { zh: "开放 API 支持 API Key 与细粒度 scope，回收站支持误删恢复", en: "The open API uses keys with fine-grained scopes, and the recycle bin restores accidental deletions" },
      ] },
    ],
  },
];
