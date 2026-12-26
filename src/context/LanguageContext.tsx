import { createContext, useContext, useState, type ReactNode } from "react";
import { adminCopy } from "@/lib/adminTranslations";
import { translateAdminMessage } from "@/lib/adminMessages";

export type Language = "zh" | "en";
const copy = {
  zh: { home: "首页", book: "预约", account: "我的", schedule: "本周课表", teachers: "身心引导者", membership: "会员卡课", heroEyebrow: "让身体，回到自己的节律", heroTitle: "留一小时，听见自己。", heroText: "团课、私教与健康评估。在城市的日常里，为自己留下一处安静、专业的练习空间。", viewSchedule: "查看本周课表", explore: "了解音昱", all: "全部", group: "团课", private: "私教", assessment: "体测评估", workshop: "工作坊", training: "培训", enterprise: "企业课", "5d": "5D 课程", bookNow: "立即预约", booked: "已约", available: "可约", full: "已约满", cancelled: "已取消", login: "手机号登录", phone: "手机号", code: "验证码", sendCode: "获取验证码", name: "姓名", submit: "登录并继续", logout: "退出登录", myBookings: "我的预约", myCards: "我的会员卡", myOrders: "购卡记录", noBookings: "还没有预约，从本周课表开始吧。", noCards: "暂无会员卡", cancel: "取消预约", addCalendar: "加入日历", details: "课程详情", minutes: "分钟", teacher: "教练", room: "教室", close: "关闭", buy: "线下购买", validDays: "天有效", sessions: "次", unlimited: "不限次", orderCreated: "购买申请已提交，请凭电子码到店支付并核销。", staff: "员工后台", language: "English", loading: "加载中…", error: "操作未完成", loginRequired: "请先登录会员账号", devCode: "本地演示验证码", onlineSale: "支持线上申请", contactSale: "到店咨询", remaining: "剩余", expires: "有效期至", statusBooked: "待上课", statusChecked: "已签到", statusCompleted: "已完成", statusCancelled: "已取消", statusNoShow: "爽约", confirmedBooking: "预约成功", cancelledBooking: "预约已取消" },
  en: { home: "Home", book: "Book", account: "Me", schedule: "This week", teachers: "Your guides", membership: "Membership", heroEyebrow: "RETURN TO YOUR OWN RHYTHM", heroTitle: "An hour to hear yourself.", heroText: "Group classes, personal training and wellness assessments. A quiet, professional space for practice in the middle of city life.", viewSchedule: "View this week", explore: "Discover Yinyu", all: "All", group: "Group", private: "Private", assessment: "Assessment", workshop: "Workshop", training: "Training", enterprise: "Corporate", "5d": "5D course", bookNow: "Book now", booked: "booked", available: "spots", full: "Full", cancelled: "Cancelled", login: "Sign in with phone", phone: "Mobile number", code: "Verification code", sendCode: "Send code", name: "Your name", submit: "Sign in & continue", logout: "Sign out", myBookings: "My bookings", myCards: "My membership", myOrders: "My orders", noBookings: "No bookings yet. Start with this week's schedule.", noCards: "No membership cards yet", cancel: "Cancel booking", addCalendar: "Add to calendar", details: "Class details", minutes: "min", teacher: "Guide", room: "Room", close: "Close", buy: "Buy at studio", validDays: "days validity", sessions: "sessions", unlimited: "Unlimited", orderCreated: "Purchase request submitted. Pay and redeem this code at the studio.", staff: "Staff portal", language: "中文", loading: "Loading…", error: "Something went wrong", loginRequired: "Please sign in first", devCode: "Local demo code", onlineSale: "Online request", contactSale: "Ask at studio", remaining: "Remaining", expires: "Valid until", statusBooked: "Upcoming", statusChecked: "Checked in", statusCompleted: "Completed", statusCancelled: "Cancelled", statusNoShow: "No show", confirmedBooking: "Booking confirmed", cancelledBooking: "Booking cancelled" },
} as const;

type CopyKey = keyof typeof copy.zh;
interface LanguageValue { language: Language; setLanguage: (value: Language) => void; t: (key: CopyKey) => string; local: (zh: string, en?: string) => string; admin: (zh: string, en?: string) => string }
const LanguageContext = createContext<LanguageValue>({ language: "zh", setLanguage: () => {}, t: (key) => copy.zh[key], local: (zh) => zh, admin: (zh) => zh });

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>(() => localStorage.getItem("wellness_language") === "en" ? "en" : "zh");
  const setLanguage = (value: Language) => { localStorage.setItem("wellness_language", value); setLanguageState(value); };
  const local = (zh: string, en?: string) => language === "en" && en ? en : zh;
  const admin = (zh: string, en?: string) => local(zh, en ?? adminCopy[zh] ?? translateAdminMessage(zh));
  return <LanguageContext.Provider value={{ language, setLanguage, t: (key) => copy[language][key], local, admin }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() { return useContext(LanguageContext); }
