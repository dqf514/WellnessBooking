// 会员端小程序的中英双语：词条表、当前语言的读取与切换、标签栏与导航标题的实时改写。
// 语言保存在本地（wellness_lang），首次启动按微信系统语言自动判断，之后由「设置」页手动切换。
const LANG_KEY = "wellness_lang";

const ZH = {
  // 标签栏与导航栏标题
  tab_home: "首页",
  tab_schedule: "课表",
  tab_me: "我的",
  tab_settings: "设置",
  nav_home: "音昱 Wellness",
  nav_schedule: "课表",
  nav_me: "我的",
  nav_settings: "设置",
  nav_login: "登录",
  nav_web_login: "微信验证",
  nav_cards: "预约会员卡",
  nav_code: "到店签到",
  nav_guides: "引导者",

  // 通用词条
  loading: "正在加载…",
  notSet: "未登记",
  all: "全部",
  copy: "复制",
  copied: "已复制",
  loadMore: "加载更多",
  cancel: "取消",
  unitSession: "次",
  unitDay: "天",
  unitMinute: "分钟",
  remaining: "剩余",
  validPeriod: "有效期",
  validTo: "至",
  validUntil: "有效期至",
  seatsLeft: "余位",
  sharedWith: "共享给：",
  member: "会员",
  photo: "照片",
  address: "地址",
  venue: "场馆",
  navigate: "导航",
  call: "拨号",
  version: "版本号",
  runtimeEnv: "运行环境",
  envDevelop: "开发版",
  envTrial: "体验版",
  envRelease: "正式版",
  language: "语言",
  languageZh: "中文",
  languageEn: "English",
  notifyTitle: "微信通知",
  notifySubtitle: "订阅消息",
  notifyKindBooking: "预约成功",
  notifyKindCancel: "预约取消",
  notifyKindReminder: "上课提醒",
  notifyKindCard: "卡到期提醒",
  notifyReady: "已授权待发",
  notifyNotReady: "需要授权",
  notifyOff: "未开通",
  notifyAction: "管理微信通知授权",
  notifyNote: "一次授权可发送一次同类通知，可再次授权增加次数。未配置或未授权时，原有短信通知不受影响。",
  notifyNotConfigured: "场馆尚未配置微信订阅消息模板",
  notifyAuthorized: "授权已保存",
  notifyDeclined: "本次未新增授权",
  notifyFailed: "无法打开微信订阅授权，请稍后重试",

  // 团课席位状态
  statusBooked: "已预约",
  statusFull: "已满员",
  statusFewLeft: "仅剩少量",
  statusOpen: "可预约",
  statusEnded: "已结束",

  // 预约状态
  bookingBooked: "已预约",
  bookingCheckedIn: "已签到",
  bookingCompleted: "已完成",
  bookingCancelled: "已取消",
  bookingNoShow: "已爽约",

  // 卡预约状态
  orderPending: "待到店支付",
  orderPaid: "已开卡",
  orderRefunded: "已退款",
  orderCancelled: "已取消",

  // 会员卡状态
  cardActive: "正常",
  cardPending: "未激活",
  cardExpired: "已过期",
  cardUsedUp: "已用完",
  cardVoid: "已销卡",
  cardUpgraded: "已升卡",
  cardFrozen: "请假/停卡中",
  cardValid: "有效",

  // 课程类型
  typeGroup: "团课",
  typePrivate: "私教",
  typeAssessment: "体测评估",
  typeWorkshop: "工作坊",
  typeTraining: "培训课",
  typeEnterprise: "企业课",
  typeAnnual: "年卡",
  typeOther: "其他",

  // 首页
  homeCheckIn: "到店签到",
  homeBuyCard: "预约卡",
  homeReserve: "预约",
  homeGuides: "引导者",
  homeMe: "我的",
  homeLogin: "登录",
  homeToday: "今日安排",
  homeNoSession: "今天没有团课安排",
  homeBookingAction: "预约",
  homeViewSchedule: "查看完整课表",
  homeMyBookings: "我的预约",

  // 预约与取消
  toastBooked: "预约成功",
  modalConfirmBooking: "确认预约",
  bookingTips: "请按时到现场签到（开课前 30 分钟起可签到）。\n可在「我的预约」中查看，开课前可随时取消。",
  modalBookFailed: "预约失败",
  modalCancelBooking: "取消预约",
  modalCancelBookingBody: "确定要取消这节课吗？取消后席位会释放给其他会员。",
  modalCancelBookingBodyShort: "确定要取消这节课吗？",
  toastCancelled: "已取消",
  modalCancelFailed: "取消失败",

  // 课表页
  schDay: "日",
  schTomorrow: "明天",
  schDayAfter: "后天",
  schPickDate: "选择日期",
  courseNoIntro: "这节课暂时没有课程介绍，问一下前台就好。",
  minutesUnit: "分钟",
  schWeek: "周",
  schToday: "今天",
  calendarWeekLabels: ["日", "一", "二", "三", "四", "五", "六"],
  schCancelNotAllowed: "不可取消",
  cancelCutoffNote: "开课前 {n} 分钟内不能取消，如需取消请联系前台",
  schSwipeTip: "左右滑动可切换上一天 / 下一天",
  schNoSession: "这一天没有团课安排",
  schCountUnit: "项",
  schNoArrangement: "当天没有安排",

  // 我的
  meNotLogged: "还没有登录",
  signInPhone: "登录",
  tabProfile: "个人信息",
  tabBookings: "我的预约",
  tabCards: "我的卡",
  tabOrders: "卡预约",
  meAvatarTip: "点击头像可上传或更换照片",
  meChangePhone: "更换手机号",
  meCheckIn: "到店签到",
  meSignOut: "退出登录",
  meBasic: "基本资料",
  meName: "姓名",
  meNamePlaceholder: "请输入姓名",
  meBirth: "出生日期",
  meBirthPlaceholder: "请选择出生日期",
  meSave: "保存资料",
  meVoucher: "体验券",
  meNoVoucher: "暂时没有可用的体验券",
  meUpcoming: "待上课程",
  meCountUnit: "节",
  meNoUpcoming: "暂无待上的课",
  meHistory: "历史记录",
  meRecordUnit: "条",
  meNoHistory: "还没有历史记录",
  meMyCards: "我的卡",
  meCardUnit: "张",
  meNoCards: "还没有会员卡",
  meMoreCards: "看看还有哪些卡可以预约",
  meOrders: "卡预约",
  meOrderUnit: "条",
  meNoOrders: "还没有卡预约",
  meCode: "电子码",
  meShowOrderCode: "出示核销码",
  meOrderCodeTitle: "卡预约核销码",
  meOrderCodeTip: "到店后出示给前台。前台会先核对订单与金额，确认现场收款后再开卡。",
  meCancelOrder: "取消预约",
  meGoShopping: "去预约",

  // 更换手机号
  phoneTitle: "更换手机号",
  phoneClose: "关闭",
  phoneStep1: "第一步：验证原手机号",
  phoneStep2: "第二步：设置新手机号",
  phoneNewPlaceholder: "请输入新的手机号",
  phoneNewCode: "新手机号验证码",
  codePlaceholder: "6 位验证码",
  codeGet: "获取验证码",
  phoneSubmit: "确认更换",
  toastSaved: "已保存",
  toastPhotoUpdated: "照片已更新",
  toastCodeSent: "验证码已发送",
  toastPhoneChanged: "手机号已更换",
  errorPrivacy: "微信还没有拿到隐私授权，请点下面的「同意并继续」",
  errorPhoto: "无法打开相册，请检查相册权限后重试",
  errorPhone: "请输入正确的新手机号",
  modalSignOut: "退出登录",
  modalSignOutBody: "退出后需要重新用手机号登录。",
  modalCancelOrder: "取消预约",
  modalCancelOrderBody: "确定要取消这张卡的预约吗？",

  // 预约会员卡
  cardsTitle: "会员卡",
  cardsSub: "线上预约，到店现场支付开卡",
  cardsEmpty: "暂时没有可预约的卡",
  cardsOnline: "可线上预约",
  cardsOffline: "请到店办理",
  cardsApply: "预约",
  cardsGuide: "预约说明",
  cardsTip1: "1. 线上提交预约后不扣款，状态为「待到店支付」。",
  cardsTip2: "2. 到店出示电子码，现场支付后由前台开卡。",
  cardsTip3: "3. 在「我的 · 卡预约」里可以查看或取消未支付的预约。",
  cardsTip4: "4. 私教卡、超大额卡等产品请直接联系前台预约。",
  cardsCallFront: "请联系前台预约",
  cardsCallFrontBody: "该产品需要到店办理，可致电前台咨询。",
  cardsSubmit: "提交预约",
  cardsSubmitBody: "提交后到店现场支付并开卡。",
  cardsSubmitted: "预约已提交",
  cardsSubmittedBody: "请到店现场支付后开卡，也可在「我的 · 卡预约」里查看。",
  cardsSubmitFailed: "提交失败",

  // 到店签到
  codeTitle: "会员动态签到码",
  codeTip: "请把二维码对准前台扫码枪",
  codeGenerating: "正在生成…",
  codeNone: "暂无二维码",
  codeRefreshing: "正在刷新",
  codeAutoRefresh: "秒后自动更新",
  codeManual: "手动刷新",
  codeGuide: "签到说明",
  codeTip1: "1. 到店后打开本页面，把二维码对准前台扫码枪。",
  codeTip2: "2. 前台扫码后自动完成签到并扣减会员卡或体验券次数。",
  codeTip3: "3. 二维码每分钟失效一次，到期会自动刷新，也可以手动刷新。",
  codeTip4: "4. 同一节课重复扫码不会重复扣课。",
  codeScanTitle: "扫描课程码",
  codeScanText: "前台或教练展示课程码时，用此功能签到本人已预约的课程。只能签到一次，不会重复扣次。",
  codeScanAction: "扫课程码签到",
  codeAlready: "已签到，无需重复消课",
  codeSuccess: "签到成功，已完成消课",
  codeCardSynced: "会员卡权益已同步更新",

  // 引导者
  guidesTitle: "引导者",
  guidesCountUnit: "位",
  guidesEmpty: "暂时没有可展示的引导者",
  guidesDetail: "详情",
  guidesSpecialty: "擅长：",
  guidesClose: "关闭",

  // 登录
  loginSub: "会员登录后可预约课程、查看会员卡与到店签到",
  loginPhone: "手机号",
  loginPhonePlaceholder: "请输入手机号",
  loginCodeLabel: "短信验证码",
  loginCodePlaceholder: "验证码",
  loginGetCode: "获取验证码",
  loginSeconds: "秒",
  loginDevLogHint: "（短信通道未启用，验证码见后端本地日志 backend/data/dev-sms.log）",
  loginSubmit: "登录",
  loginTip: "登录即表示同意场馆的服务条款。验证码 5 分钟内有效。",
  loginErrorPhone: "请输入正确的手机号",
  loginErrorCode: "请输入短信验证码",
  loginCodeSent: "验证码已发送",
  loginSuccess: "登录成功",
  loginWechat: "微信一键登录",
  loginWechatTip: "用微信登录，只需授权你在微信绑定的手机号",
  loginWechatBindTip: "请点下面的按钮，授权你在微信绑定的手机号，授权后自动登录。",
  loginWechatBindButton: "授权手机号并登录",
  loginWechatBindFallback: "授权不成功时，可直接用下方手机号验证码登录",
  loginWechatDenied: "你取消了手机号授权，可改用手机号验证码登录",
  loginWechatDeniedHint: "若是误点，可在微信「我 → 设置 → 小程序 → 权限管理」里重置手机号授权，再点一次上面的按钮",
  loginWechatNoCode: "没有拿到手机号授权，请升级微信后重试",
  loginWechatNoPermission: "小程序还没有开通「手机号快速验证」组件，请联系场馆管理员",
  loginWechatPrivacy: "微信还没有拿到隐私授权，请先同意隐私保护指引",
  loginWechatPrivacyOk: "已同意隐私保护指引，请再点一次「授权手机号并登录」",
  loginWechatPrivacyHint: "请点页面底部的「隐私保护指引」，同意后再点一次上面的按钮",
  loginWechatQuota: "手机号验证次数已达小程序上限，请联系场馆管理员，或改用手机号验证码登录",
  loginWechatRawPrefix: "微信原始提示：",
  loginWechatSystemError: "微信服务暂时不可用，请稍后再试或改用手机号验证码登录",
  loginWechatBound: "已绑定微信账号",
  loginOtherWay: "其他登录方式",
  errWxLogin: "微信登录失败，请重试",
  webLoginTitle: "确认登录手机网页",
  webLoginText: "手机网页请求通过微信验证。确认后，将使用你在本小程序登录的会员账号完成网页登录。",
  webLoginNeedLogin: "请先登录小程序，再回来确认这次网页登录。",
  webLoginGoLogin: "先去登录小程序",
  webLoginConfirm: "确认登录手机网页",
  webLoginInvalid: "验证链接无效，请回到手机网页重新发起",
  webLoginSuccessTitle: "微信验证成功",
  webLoginSuccessText: "手机网页已获得本次登录授权。",
  webLoginReturn: "请返回刚才的手机网页，页面会自动完成登录。",
  webLoginFinish: "完成并关闭",
  webLoginTip: "只有你主动点确认后，手机网页才会登录；验证请求 10 分钟内有效。",

  // 隐私保护指引
  privacyAgree: "同意并继续",
  privacyNeedTitle: "需要同意隐私保护指引",
  privacyNeedText: "微信要求先同意隐私保护指引才能打开相册。点「同意并继续」同意后，再点一次头像就能上传照片。",
  privacyAgreed: "已同意隐私保护指引，请再点一次头像",

  // 设置
  setVenueInfo: "场馆信息",
  setPhoneLabel: "电话",
  setVersionTitle: "软件版本",
  toastNoAddress: "场馆未登记地址",
  toastAddressCopied: "地址已复制，可粘贴到地图软件",
  toastMapFailed: "无法打开地图，请稍后重试",
  toastNoPhone: "场馆未登记电话",
  toastCallCancelled: "拨号已取消",
  toastSignedOut: "已退出登录",

  // 接口与网络错误
  errSignInFirst: "请先登录",
  errRequest: "请求失败，请稍后重试",
  errNetwork: "网络异常，请检查网络后重试",
  errUpload: "上传失败，请稍后重试",
  errUploadNetwork: "上传失败，请检查网络后重试",
  errQrFetch: "二维码获取失败，请重试",
  errQrNetwork: "二维码获取失败，请检查网络",
  errQrSave: "二维码保存失败，请重试",
};

const EN = {
  tab_home: "Home",
  tab_schedule: "Schedule",
  tab_me: "Me",
  tab_settings: "Settings",
  nav_home: "Octave Wellness",
  nav_schedule: "Schedule",
  nav_me: "Me",
  nav_settings: "Settings",
  nav_login: "Sign in",
  nav_web_login: "WeChat verification",
  nav_cards: "Membership cards",
  nav_code: "Check in",
  nav_guides: "Coaches",

  loading: "Loading…",
  notSet: "Not set",
  all: "All",
  copy: "Copy",
  copied: "Copied",
  loadMore: "Load more",
  cancel: "Cancel",
  unitSession: "sessions",
  unitDay: "days",
  unitMinute: "min",
  remaining: "Remaining",
  validPeriod: "Valid",
  validTo: "to",
  validUntil: "Valid until",
  seatsLeft: "Seats",
  sharedWith: "Shared with: ",
  member: "Member",
  photo: "Photo",
  address: "Address",
  venue: "Venue",
  navigate: "Directions",
  call: "Call",
  version: "Version",
  runtimeEnv: "Environment",
  envDevelop: "Development",
  envTrial: "Trial",
  envRelease: "Production",
  language: "Language",
  languageZh: "Chinese",
  languageEn: "English",
  notifyTitle: "WeChat notifications",
  notifySubtitle: "Subscriptions",
  notifyKindBooking: "Booking confirmed",
  notifyKindCancel: "Booking cancelled",
  notifyKindReminder: "Class reminder",
  notifyKindCard: "Card expiry",
  notifyReady: "Authorized",
  notifyNotReady: "Authorization needed",
  notifyOff: "Not enabled",
  notifyAction: "Manage notification consent",
  notifyNote: "Each consent allows one message of that type; consent again to add more. Existing SMS notifications are unaffected when WeChat messages are not configured or authorized.",
  notifyNotConfigured: "The venue has not configured WeChat subscription templates",
  notifyAuthorized: "Consent saved",
  notifyDeclined: "No new consent added",
  notifyFailed: "Unable to open WeChat notification consent; please try again",

  statusBooked: "Booked",
  statusFull: "Full",
  statusFewLeft: "Almost full",
  statusOpen: "Open",
  statusEnded: "Finished",

  bookingBooked: "Booked",
  bookingCheckedIn: "Checked in",
  bookingCompleted: "Completed",
  bookingCancelled: "Cancelled",
  bookingNoShow: "No-show",

  orderPending: "Awaiting payment at venue",
  orderPaid: "Activated",
  orderRefunded: "Refunded",
  orderCancelled: "Cancelled",

  cardActive: "Active",
  cardPending: "Not activated",
  cardExpired: "Expired",
  cardUsedUp: "Used up",
  cardVoid: "Cancelled",
  cardUpgraded: "Upgraded",
  cardFrozen: "On leave",
  cardValid: "Valid",

  typeGroup: "Group",
  typePrivate: "Private",
  typeAssessment: "Assessment",
  typeWorkshop: "Workshop",
  typeTraining: "Training",
  typeEnterprise: "Corporate",
  typeAnnual: "Annual",
  typeOther: "Other",

  homeCheckIn: "Check in",
  homeBuyCard: "Reserve a card",
  homeReserve: "Reserve",
  homeGuides: "Coaches",
  homeMe: "Me",
  homeLogin: "Sign in",
  homeToday: "Today",
  homeNoSession: "No group classes today",
  homeBookingAction: "Book",
  homeViewSchedule: "View the full schedule",
  homeMyBookings: "My bookings",

  toastBooked: "Booked",
  modalConfirmBooking: "Confirm booking",
  bookingTips: "Please check in at the venue (check-in opens 30 minutes before the class).\nYou can find it under “Me · Bookings”; cancel any time before the class starts.",
  modalBookFailed: "Booking failed",
  modalCancelBooking: "Cancel booking",
  modalCancelBookingBody: "Cancel this class? The seat will be released to other members.",
  modalCancelBookingBodyShort: "Cancel this class?",
  toastCancelled: "Cancelled",
  modalCancelFailed: "Cancellation failed",

  schDay: "Day",
  schTomorrow: "Tomorrow",
  schDayAfter: "Day after",
  schPickDate: "Pick a date",
  courseNoIntro: "This class has no description yet — just ask at the front desk.",
  minutesUnit: "min",
  schWeek: "Week",
  schToday: "Today",
  calendarWeekLabels: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  schCancelNotAllowed: "Cannot cancel",
  cancelCutoffNote: "Bookings cannot be cancelled within {n} minutes of the class — please ask the front desk.",
  schSwipeTip: "Swipe left or right to switch days",
  schNoSession: "No group classes on this day",
  schCountUnit: "items",
  schNoArrangement: "Nothing scheduled",

  meNotLogged: "Not signed in",
  signInPhone: "Sign in",
  tabProfile: "Profile",
  tabBookings: "Bookings",
  tabCards: "Cards",
  tabOrders: "Reservations",
  meAvatarTip: "Tap the photo to upload or change it",
  meChangePhone: "Change number",
  meCheckIn: "Check in",
  meSignOut: "Sign out",
  meBasic: "Basic info",
  meName: "Name",
  meNamePlaceholder: "Enter your name",
  meBirth: "Date of birth",
  meBirthPlaceholder: "Pick a date",
  meSave: "Save",
  meVoucher: "Trial voucher",
  meNoVoucher: "No trial vouchers available",
  meUpcoming: "Upcoming classes",
  meCountUnit: "classes",
  meNoUpcoming: "No upcoming classes",
  meHistory: "History",
  meRecordUnit: "records",
  meNoHistory: "No history yet",
  meMyCards: "My cards",
  meCardUnit: "cards",
  meNoCards: "No membership cards yet",
  meMoreCards: "See which cards you can reserve",
  meOrders: "Card reservations",
  meOrderUnit: "requests",
  meNoOrders: "No card reservations yet",
  meCode: "Code",
  meShowOrderCode: "Show code",
  meOrderCodeTitle: "Card reservation code",
  meOrderCodeTip: "Show this at the front desk. Staff will verify the order and amount before confirming venue payment and activating your card.",
  meCancelOrder: "Cancel reservation",
  meGoShopping: "Browse cards",

  phoneTitle: "Change mobile number",
  phoneClose: "Close",
  phoneStep1: "Step 1: verify your current number",
  phoneStep2: "Step 2: set the new number",
  phoneNewPlaceholder: "Enter the new mobile number",
  phoneNewCode: "Code for the new number",
  codePlaceholder: "6-digit code",
  codeGet: "Send code",
  phoneSubmit: "Confirm",
  toastSaved: "Saved",
  toastPhotoUpdated: "Photo updated",
  toastCodeSent: "Code sent",
  toastPhoneChanged: "Mobile number updated",
  errorPrivacy: "WeChat has not collected the privacy consent yet — tap “Agree and continue” below",
  errorPhoto: "Cannot open the album — please check the photo permission and try again",
  errorPhone: "Please enter a valid mobile number",
  modalSignOut: "Sign out",
  modalSignOutBody: "You will need to sign in again with your mobile number.",
  modalCancelOrder: "Cancel reservation",
  modalCancelOrderBody: "Cancel the reservation for this card?",

  cardsTitle: "Membership cards",
  cardsSub: "Reserve online, pay at the venue",
  cardsEmpty: "No cards available right now",
  cardsOnline: "Reserve online",
  cardsOffline: "Visit the venue",
  cardsApply: "Reserve",
  cardsGuide: "How it works",
  cardsTip1: "1. Reserving online does not charge you; the reservation stays “Awaiting payment at venue”.",
  cardsTip2: "2. Show the code at the venue, pay on site, and the front desk will activate the card.",
  cardsTip3: "3. You can check or cancel an unpaid reservation under “Me · Reservations”.",
  cardsTip4: "4. For private training or high-value cards, please reserve them directly with the front desk.",
  cardsCallFront: "Contact the front desk",
  cardsCallFrontBody: "This product has to be arranged at the venue; please call the front desk.",
  cardsSubmit: "Submit the reservation",
  cardsSubmitBody: "Pay at the venue and the card will be activated.",
  cardsSubmitted: "Reservation submitted",
  cardsSubmittedBody: "Pay at the venue to activate the card; you can also check it under “Me · Reservations”.",
  cardsSubmitFailed: "Submission failed",

  codeTitle: "Your check-in code",
  codeTip: "Show this code to the front desk scanner",
  codeGenerating: "Generating…",
  codeNone: "No code yet",
  codeRefreshing: "Refreshing",
  codeAutoRefresh: "s until auto refresh",
  codeManual: "Refresh now",
  codeGuide: "How check-in works",
  codeTip1: "1. When you arrive, open this page and point the QR code at the front desk scanner.",
  codeTip2: "2. Scanning signs you in and deducts a session from your card or trial voucher.",
  codeTip3: "3. The code expires every minute; it refreshes by itself and you can also refresh it manually.",
  codeTip4: "4. Scanning the same class twice never deducts a session twice.",
  codeScanTitle: "Scan a class code",
  codeScanText: "When the front desk or coach shows a class code, scan it here to check in to your own booking. Duplicate scans never deduct twice.",
  codeScanAction: "Scan class code",
  codeAlready: "Already checked in; no extra deduction",
  codeSuccess: "Checked in and consumed",
  codeCardSynced: "Your card entitlement is up to date",

  guidesTitle: "Coaches",
  guidesCountUnit: "people",
  guidesEmpty: "No coaches to show right now",
  guidesDetail: "Details",
  guidesSpecialty: "Specialties: ",
  guidesClose: "Close",

  loginSub: "Sign in to book classes, check your cards and check in at the venue",
  loginPhone: "Mobile number",
  loginPhonePlaceholder: "Enter your mobile number",
  loginCodeLabel: "Verification code",
  loginCodePlaceholder: "Code",
  loginGetCode: "Send code",
  loginSeconds: "s",
  loginDevLogHint: "(SMS gateway is off; the code was written to backend/data/dev-sms.log)",
  loginSubmit: "Sign in",
  loginTip: "By signing in you agree to the venue's terms. The code is valid for 5 minutes.",
  loginErrorPhone: "Please enter a valid mobile number",
  loginErrorCode: "Please enter the verification code",
  loginCodeSent: "Code sent",
  loginSuccess: "Signed in",
  loginWechat: "Sign in with WeChat",
  loginWechatTip: "Sign in with WeChat — we only ask for the mobile number linked to your WeChat account",
  loginWechatBindTip: "Tap the button below to authorise the mobile number linked to your WeChat account. You will be signed in straight after.",
  loginWechatBindButton: "Authorise number and sign in",
  loginWechatBindFallback: "If the authorisation does not go through, sign in with a verification code below",
  loginWechatDenied: "Authorisation cancelled — you can sign in with a verification code instead",
  loginWechatDeniedHint: "If it was a mis-tap, reset the phone-number permission in WeChat (Me → Settings → Mini Programs → Permissions) and tap the button again",
  loginWechatNoCode: "No mobile number authorisation received — please update WeChat and try again",
  loginWechatNoPermission: "This mini program has not enabled the phone-number verification component — please contact the venue",
  loginWechatPrivacy: "WeChat has not collected the privacy consent yet — please accept the privacy policy",
  loginWechatPrivacyOk: "Privacy policy accepted — please tap “Authorise number and sign in” again",
  loginWechatPrivacyHint: "Open the “Privacy guide” at the bottom of the page, agree, then tap the button above again",
  loginWechatQuota: "The phone-number verification quota for this mini program is used up — please contact the venue or sign in with a verification code",
  loginWechatRawPrefix: "WeChat says: ",
  loginWechatSystemError: "WeChat is temporarily unavailable — please try again later or sign in with a verification code",
  loginWechatBound: "WeChat account linked",
  loginOtherWay: "Other ways in",
  errWxLogin: "WeChat sign-in failed, please try again",
  webLoginTitle: "Confirm mobile web sign-in",
  webLoginText: "The mobile website requested WeChat verification. Confirm to sign in with the member account currently used in this mini program.",
  webLoginNeedLogin: "Sign in to the mini program first, then return to approve this web sign-in.",
  webLoginGoLogin: "Sign in to the mini program",
  webLoginConfirm: "Confirm mobile web sign-in",
  webLoginInvalid: "This verification link is invalid. Start again from the mobile website.",
  webLoginSuccessTitle: "WeChat verified",
  webLoginSuccessText: "The mobile website has been authorised for this sign-in.",
  webLoginReturn: "Return to the mobile website you came from. It will finish signing you in automatically.",
  webLoginFinish: "Done and close",
  webLoginTip: "The website only signs in after you explicitly confirm. Verification requests expire after 10 minutes.",

  // Privacy guide
  privacyAgree: "Agree and continue",
  privacyNeedTitle: "Privacy consent needed",
  privacyNeedText: "WeChat needs your consent on the privacy guide before it can open the album. Tap “Agree and continue”, then tap your photo again to upload it.",
  privacyAgreed: "Privacy agreed — tap your photo again",

  setVenueInfo: "Venue",
  setPhoneLabel: "Phone",
  setVersionTitle: "App version",
  toastNoAddress: "The venue has no address on file",
  toastAddressCopied: "Address copied — paste it into a maps app",
  toastMapFailed: "Could not open the map, please try again",
  toastNoPhone: "The venue has no phone number on file",
  toastCallCancelled: "Call cancelled",
  toastSignedOut: "Signed out",

  errSignInFirst: "Please sign in first",
  errRequest: "Request failed, please try again later",
  errNetwork: "Network error, please check your connection and try again",
  errUpload: "Upload failed, please try again later",
  errUploadNetwork: "Upload failed, please check your connection and try again",
  errQrFetch: "Could not load the QR code, please try again",
  errQrNetwork: "Could not load the QR code, please check your network",
  errQrSave: "Could not save the QR code, please try again",
};

const DICT = { zh: ZH, en: EN };

// 标签栏四项：顺序与 app.json 里的 tabBar.list 一致。icon 是自定义导航用的图标名。
const TAB_BAR = [
  { index: 0, key: "tab_home", icon: "home", pagePath: "pages/home/home" },
  { index: 1, key: "tab_schedule", icon: "calendar", pagePath: "pages/schedule/schedule" },
  { index: 2, key: "tab_me", icon: "user", pagePath: "pages/me/me" },
  { index: 3, key: "tab_settings", icon: "gear", pagePath: "pages/settings/settings" },
];

/** 首次启动按微信系统语言判断：en 开头算英文，其余一律中文。 */
function detectLang() {
  try {
    const info = wx.getSystemInfoSync ? wx.getSystemInfoSync() : null;
    const raw = String((info && info.language) || "").toLowerCase();
    if (raw.indexOf("en") === 0) return "en";
  } catch (err) {
    // 取不到系统语言就按中文处理。
  }
  return "zh";
}

function setLang(lang) {
  const value = lang === "en" ? "en" : "zh";
  try {
    wx.setStorageSync(LANG_KEY, value);
  } catch (err) {
    // 存不进去也不影响本次会话内的切换。
  }
  return value;
}

function getLang() {
  try {
    const saved = wx.getStorageSync(LANG_KEY);
    if (saved === "zh" || saved === "en") return saved;
  } catch (err) {
    // 读不到本地存储就按系统语言来。
  }
  const lang = detectLang();
  setLang(lang);
  return lang;
}

function isEnglish() {
  return getLang() === "en";
}

/** 取一条词条；当前语言缺词条时回退中文。 */
function t(key, lang) {
  const table = DICT[lang || getLang()] || ZH;
  if (table[key] != null) return table[key];
  return ZH[key] != null ? ZH[key] : key;
}

/** 页面 data 用的整表词条：WXML 里按 {{t.xxx}} 访问，缺词条自动回退中文。 */
function dict(lang) {
  return Object.assign({}, ZH, DICT[lang || getLang()] || {});
}

/** 后端返回的中英双份字段：英文语言下优先取 _en，缺英文时回退中文。 */
function pick(zh, en, lang) {
  const useEn = (lang || getLang()) === "en";
  return useEn && en ? en : zh || "";
}

function currentRoute() {
  const pages = getCurrentPages();
  const page = pages[pages.length - 1];
  return page && page.route ? page.route : "";
}

/**
 * 按当前语言改写标签栏文字与导航栏标题。
 * @param {string} [navKey] 导航标题对应的词条键，不传就不改导航标题。
 */
function applyChrome(navKey) {
  const lang = getLang();
  if (TAB_BAR.some((item) => item.pagePath === currentRoute())) {
    TAB_BAR.forEach((item) => {
      try {
        wx.setTabBarItem({ index: item.index, text: t(item.key, lang) });
      } catch (err) {
        // 少数基础库要求页面在栈顶，改写失败不影响功能。
      }
    });
  }
  if (navKey) {
    try {
      wx.setNavigationBarTitle({ title: t(navKey, lang) });
    } catch (err) {
      // 同上。
    }
  }
}

module.exports = {
  LANG_KEY,
  ZH,
  EN,
  TAB_BAR,
  getLang,
  setLang,
  isEnglish,
  detectLang,
  t,
  dict,
  pick,
  applyChrome,
};
