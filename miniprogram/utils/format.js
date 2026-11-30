// 日期、金额与状态文案。
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

function pad(value) {
  return value < 10 ? `0${value}` : `${value}`;
}

function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function today() {
  return isoDate(new Date());
}

function addDays(value, days) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return isoDate(date);
}

function weekStart(value) {
  const date = new Date(`${value}T12:00:00`);
  const day = date.getDay() || 7;
  date.setDate(date.getDate() - day + 1);
  return isoDate(date);
}

function monthStart(value) {
  const date = new Date(`${value}T12:00:00`);
  return isoDate(new Date(date.getFullYear(), date.getMonth(), 1));
}

function monthEnd(value) {
  const date = new Date(`${monthStart(value)}T12:00:00`);
  date.setMonth(date.getMonth() + 1, 0);
  return isoDate(date);
}

function addMonths(value, months) {
  const date = new Date(`${value}T12:00:00`);
  const target = new Date(date.getFullYear(), date.getMonth() + months, 1);
  const lastDay = new Date(target.getFullYear(), target.getMonth() + 1, 0).getDate();
  target.setDate(Math.min(date.getDate(), lastDay));
  return isoDate(target);
}

function shortDate(value) {
  return `${Number(value.slice(5, 7))}/${Number(value.slice(8, 10))}`;
}

function weekday(value) {
  return WEEKDAYS[new Date(`${value}T12:00:00`).getDay()];
}

/** 2026-11-30 → 11月30日 周一 */
function dateLabel(value) {
  return `${Number(value.slice(5, 7))}月${Number(value.slice(8, 10))}日 ${weekday(value)}`;
}

function money(value) {
  const amount = Number(value || 0);
  return `¥${amount.toLocaleString("zh-CN", { maximumFractionDigits: 0 })}`;
}

function dateTime(value) {
  return value ? String(value).slice(0, 16).replace("T", " ") : "—";
}

function sessionStatus(session) {
  if (session.booked) return "已预约";
  if (session.available <= 0) return "已满员";
  if (session.available <= Math.max(1, Math.ceil(session.capacity * 0.25))) return "仅剩少量";
  return "可预约";
}

function bookingStatusLabel(status) {
  const labels = { booked: "已预约", checked_in: "已签到", completed: "已完成", cancelled: "已取消", no_show: "已爽约" };
  return labels[status] || status;
}

function orderStatusLabel(status) {
  const labels = { pending: "待到店核销", paid: "已开卡", refunded: "已退款", cancelled: "已取消" };
  return labels[status] || status;
}

function cardStatusLabel(card) {
  if (card.display_status) return card.display_status;
  if (card.status === "expired") return "已过期";
  return card.status === "active" ? "有效" : card.status;
}

function isPast(session) {
  const now = new Date();
  const start = new Date(`${session.session_date}T${session.start_time}:00`);
  return start <= now;
}

module.exports = {
  isoDate,
  today,
  addDays,
  addMonths,
  weekStart,
  monthStart,
  monthEnd,
  shortDate,
  weekday,
  dateLabel,
  money,
  dateTime,
  sessionStatus,
  bookingStatusLabel,
  orderStatusLabel,
  cardStatusLabel,
  isPast,
};
