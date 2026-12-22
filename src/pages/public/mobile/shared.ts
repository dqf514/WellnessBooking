import { addDays, isPast, isoDate, minutesUntil, monthEnd, monthStart, today as todayIso, weekday } from "@/lib/date";
import type { MKey } from "@/lib/mobileI18n";
import type { Benefit, MemberBooking, MemberCard, Session, Venue } from "@/types";

/** 登录成功后记下手机号，下次打开登录页直接带出来。 */
export const PHONE_KEY = "wellness_member_phone";
export const WECHAT_PENDING_KEY = "wellness_wechat_web_pending";

/** 手机站会员端的导航模型：底部四个 tab + 带返回箭头的二级页（内存页面栈，不用真实路由）。 */
export type MobileTab = "home" | "schedule" | "me" | "settings";
export type SubPageKey = "login" | "code" | "cards" | "guides" | "usage";
/** 登录成功后要接着办的事：把会员点过但被登录拦下的操作续上。 */
export type Resume =
  | { kind: "booking"; sessionId: number }
  | { kind: "order"; productId: number }
  | { kind: "page"; page: SubPageKey }
  | { kind: "tab"; tab: MobileTab };
export type SubPage = { key: SubPageKey; resume?: Resume };
export type WechatPending = { ticket: string; launch_url: string; resume?: Resume };

export function readWechatPending(): WechatPending | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(WECHAT_PENDING_KEY) || "null") as WechatPending | null;
    return value?.ticket && value.launch_url ? value : null;
  } catch { return null; }
}

export type Mt = (key: MKey, vars?: Record<string, string | number>) => string;
export type SeatStatus = "available" | "limited" | "full";

/** 席位状态：满员 / 仅剩少量（不超过四分之一）/ 可预约。桌面端课表也用这一套。 */
export function seatStatus(session: Session): SeatStatus {
  if (session.available <= 0) return "full";
  return session.available <= Math.max(1, Math.ceil(session.capacity * .25)) ? "limited" : "available";
}

/** 前后推若干个月，落在当月 1 号。 */
export function shiftMonth(value: string, amount: number) {
  const date = new Date(`${monthStart(value)}T12:00:00`);
  date.setMonth(date.getMonth() + amount);
  return isoDate(date);
}

/** 课程取消规则：开课前 N 分钟内会员端不能自己取消（后台不受限）。 */
export function canCancelBooking(booking: MemberBooking, cutoff: number) {
  if (!cutoff) return true;
  return minutesUntil(booking) > cutoff;
}

export type BookingButton = { kind: "ended" | "checked" | "cancel" | "locked" | "full" | "book"; label: MKey; tone: "primary" | "outline" | "danger"; disabled: boolean };

/** 首页与课表共用的六态预约按钮：已结束 / 已签到 / 取消 / 不可取消 / 已满员 / 预约。 */
export function bookingButtonState(session: Session, booking: MemberBooking | undefined, cutoff: number): BookingButton {
  if (isPast(session)) return { kind: "ended", label: "statusEnded", tone: "outline", disabled: true };
  if (booking?.status === "checked_in") return { kind: "checked", label: "bookingCheckedIn", tone: "outline", disabled: true };
  if (booking) return canCancelBooking(booking, cutoff) ? { kind: "cancel", label: "cancel", tone: "danger", disabled: false } : { kind: "locked", label: "schCancelNotAllowed", tone: "outline", disabled: true };
  if (session.available <= 0) return { kind: "full", label: "statusFull", tone: "outline", disabled: true };
  return { kind: "book", label: "homeBookingAction", tone: "primary", disabled: false };
}

const COURSE_TYPE_KEYS: Record<string, MKey> = { group: "typeGroup", private: "typePrivate", assessment: "typeAssessment", workshop: "typeWorkshop", training: "typeTraining", enterprise: "typeEnterprise", annual: "typeAnnual", package: "typeAnnual" };
const BOOKING_STATUS_KEYS: Record<string, MKey> = { booked: "bookingBooked", checked_in: "bookingCheckedIn", completed: "bookingCompleted", cancelled: "bookingCancelled", no_show: "bookingNoShow" };
const ORDER_STATUS_KEYS: Record<string, MKey> = { pending: "orderPending", paid: "orderPaid", refunded: "orderRefunded", cancelled: "orderCancelled" };
const CARD_STATUS_KEYS: Record<string, MKey> = { active: "cardActive", pending: "cardPending", expired: "cardExpired", used_up: "cardUsedUp", void: "cardVoid", upgraded: "cardUpgraded", frozen: "cardFrozen" };

export function courseTypeLabel(type: string, mt: Mt) {
  const key = COURSE_TYPE_KEYS[type];
  return key ? mt(key) : type || mt("typeOther");
}
export function bookingStatusLabel(status: string, mt: Mt) {
  const key = BOOKING_STATUS_KEYS[status];
  return key ? mt(key) : status;
}
export function orderStatusLabel(status: string, mt: Mt) {
  const key = ORDER_STATUS_KEYS[status];
  return key ? mt(key) : status;
}
export function cardStatusLabel(card: MemberCard, mt: Mt) {
  const key = CARD_STATUS_KEYS[card.display_status ?? ""];
  if (key) return mt(key);
  if (card.status === "expired") return mt("cardExpired");
  return card.status === "active" ? mt("cardValid") : card.status;
}

/** 剩余次数：不限次卡直接写「不限次」，不照抄小程序里 剩余 null / null 次 的显示。 */
export function cardRemainingText(card: MemberCard, mt: Mt) {
  if (card.total_sessions === null || card.total_sessions === undefined) return mt("unlimited");
  return `${mt("remaining")} ${card.remaining_sessions ?? 0} / ${card.total_sessions} ${mt("unitSession")}`;
}

/** 有效期：开卡日期待定的卡单独说明，不显示一个空的起始日。 */
export function cardValidityText(card: MemberCard, mt: Mt) {
  if (card.start_pending) return card.expires_on ? `${mt("startPending")} · ${mt("validUntil")} ${card.expires_on}` : mt("startPending");
  return `${mt("validPeriod")} ${card.starts_on || "—"} ${mt("validTo")} ${card.expires_on || "—"}`;
}

/** 权益明细行：指定了卡课产品的写产品名，否则写课程类别。 */
export function benefitLines(benefits: Benefit[] | undefined, mt: Mt) {
  return (benefits ?? []).map((benefit) => `${benefit.product_name || courseTypeLabel(benefit.course_type, mt)} ${benefit.unlimited ? mt("unlimited") : `${benefit.quantity} ${mt("unitSession")}`}`);
}

/** 擅长方向按顿号 / 逗号拆成标签。 */
export function splitSpecialties(value: string) {
  return value.split(/[、,，]/).map((item) => item.trim()).filter(Boolean);
}

export function maskPhone(phone: string) {
  return phone && phone.length >= 7 ? `${phone.slice(0, 3)}****${phone.slice(-4)}` : phone;
}

/** 复制到剪贴板：优先用 Clipboard API，被拒或不可用时退回选中 + execCommand。 */
export async function copyText(text: string) {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* 继续走旧办法 */ }
  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    area.remove();
    return copied;
  } catch { return false; }
}

/** 场馆导航链接：安卓走 geo:，苹果走 Apple 地图，其余走高德；没有坐标时返回空串（改用复制地址）。 */
export function mapHref(venue: Venue) {
  const latitude = Number(venue.venue_latitude || 0);
  const longitude = Number(venue.venue_longitude || 0);
  if (!latitude || !longitude) return "";
  const label = encodeURIComponent(venue.name || "场馆");
  const agent = navigator.userAgent;
  if (/android/i.test(agent)) return `geo:${latitude},${longitude}?q=${latitude},${longitude}(${label})`;
  if (/iphone|ipad|ipod/i.test(agent)) return `https://maps.apple.com/?ll=${latitude},${longitude}&q=${label}`;
  return `https://uri.amap.com/marker?position=${longitude},${latitude}&name=${label}`;
}

/** 预约信息复制文本：课程名 / 日期时间 / 老师 · 教室。 */
export function bookingCopyText(booking: MemberBooking, english: boolean) {
  const course = english && booking.course_name_en ? booking.course_name_en : booking.course_name;
  const teacher = english && booking.teacher_name_en ? booking.teacher_name_en : booking.teacher_name;
  const room = english && booking.room_name_en ? booking.room_name_en : booking.room_name;
  return `${course}\n${booking.session_date} ${booking.start_time}-${booking.end_time}\n${teacher} · ${room}`;
}

/** 课表顶部日期条的五个格子：以选中日为中心 ±2，但不早于今天。 */
export function dateBarCells(selected: string, english = false) {
  const now = todayIso();
  const start = selected > now && addDays(selected, -2) > now ? addDays(selected, -2) : now;
  return Array.from({ length: 5 }, (_, index) => {
    const day = addDays(start, index);
    const offset = Math.round((new Date(`${day}T12:00:00`).getTime() - new Date(`${now}T12:00:00`).getTime()) / 86400000);
    return { day, labelKey: (offset === 0 ? "schToday" : offset === 1 ? "schTomorrow" : offset === 2 ? "schDayAfter" : null) as MKey | null, labelText: weekday(day, english) };
  });
}

/** 月历格子：前面补空串对齐星期，末尾补齐整周。 */
export function monthCells(month: string) {
  const first = monthStart(month);
  const lead = new Date(`${first}T12:00:00`).getDay();
  const count = Number(monthEnd(first).slice(8));
  const length = Math.ceil((lead + count) / 7) * 7;
  return Array.from({ length }, (_, index) => (index >= lead && index < lead + count ? addDays(first, index - lead) : ""));
}

/** 待上课程：已预约且还没开课。已签到的归历史（小程序把已签到也算进待上，H5 按正确行为来）。 */
export function upcomingBookings(bookings: MemberBooking[]) {
  return bookings
    .filter((booking) => booking.status === "booked" && !isPast(booking))
    .sort((left, right) => `${left.session_date} ${left.start_time}`.localeCompare(`${right.session_date} ${right.start_time}`));
}

/** 历史记录：其余全部，按上课时间从近到远。 */
export function historyBookings(bookings: MemberBooking[]) {
  return bookings
    .filter((booking) => booking.status !== "booked" || isPast(booking))
    .sort((left, right) => `${right.session_date} ${right.start_time}`.localeCompare(`${left.session_date} ${left.start_time}`));
}
