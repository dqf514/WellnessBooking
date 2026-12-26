export function isoDate(date: Date) {
  const year = date.getFullYear();
  return `${year}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function today() { return isoDate(new Date()); }
export function addDays(value: string, days: number) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}
export function weekStart(value: string) {
  const date = new Date(`${value}T12:00:00`);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return isoDate(date);
}
export function shortDate(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return `${date.getMonth() + 1}/${date.getDate()}`;
}
/** 所在月份的第一天。 */
export function monthStart(value: string) {
  const date = new Date(`${value}T12:00:00`);
  return isoDate(new Date(date.getFullYear(), date.getMonth(), 1));
}
/** 所在月份的最后一天。 */
export function monthEnd(value: string) {
  const date = new Date(`${monthStart(value)}T12:00:00`);
  date.setMonth(date.getMonth() + 1, 0);
  return isoDate(date);
}
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** 月份标题：2026年12月 / Dec 2026。 */
export function monthLabel(year: number, month: number, english = false) {
  return english ? `${MONTHS[month - 1]} ${year}` : `${year}年${month}月`;
}
/** 2026-12-15 → 12月15日 周一（英文：Dec 15 Mon）。 */
export function dateLabel(value: string, english = false) {
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  return english ? `${MONTHS[month - 1]} ${day} ${weekday(value, true)}` : `${month}月${day}日 ${weekday(value)}`;
}
/** 2026-12-15T09:30:00 → 2026-12-15 09:30。 */
export function dateTime(value?: string | null) {
  return value ? String(value).slice(0, 16).replace("T", " ") : "—";
}
/** 距离开课还有多少分钟（负数表示已经开课）。 */
export function minutesUntil(session: { session_date: string; start_time: string }) {
  return Math.round((new Date(`${session.session_date}T${session.start_time}:00`).getTime() - Date.now()) / 60000);
}
/** 这节课是否已经开课。 */
export function isPast(session: { session_date: string; start_time: string }) {
  return new Date(`${session.session_date}T${session.start_time}:00`).getTime() <= Date.now();
}
/** 前后推若干个月，落到目标月的同一天（月末不足时取该月最后一天）。 */
export function addMonths(value: string, months: number) {
  const date = new Date(`${value}T12:00:00`);
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return isoDate(target);
}
export function weekday(value: string, english = false) {
  const names = english ? ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] : ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
  return names[new Date(`${value}T12:00:00`).getDay()];
}
export function money(value: number) {
  return new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
}
export function formatDateTime(value?: string | null) {
  return value ? value.slice(0, 16).replace("T", " ") : "—";
}

/**
 * 按课程时长推算结束时间。跨过午夜时返回空字符串——排课只支持当天时间，
 * 静默折回 01:00 会被服务端判为“结束时间早于开始时间”，不如留空让用户调整。
 */
export function endTimeFor(start: string, durationMinutes: number) {
  const [hour, minute] = start.split(":").map(Number);
  const total = hour * 60 + minute + durationMinutes;
  if (!Number.isFinite(total) || total >= 24 * 60) return "";
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

/** 时间转分钟数，用于比较先后顺序。 */
export function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}
