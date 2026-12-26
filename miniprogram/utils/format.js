// 日期、金额与状态文案（中文 / 英文随小程序语言切换）。
const i18n = require("./i18n");

const WEEKDAYS = {
  zh: ["周日", "周一", "周二", "周三", "周四", "周五", "周六"],
  en: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const COURSE_TYPE_KEYS = {
  group: "typeGroup",
  private: "typePrivate",
  assessment: "typeAssessment",
  workshop: "typeWorkshop",
  training: "typeTraining",
  enterprise: "typeEnterprise",
  "5d": "typeFiveD",
  annual: "typeAnnual",
  package: "typeAnnual",
};

const BOOKING_STATUS_KEYS = {
  booked: "bookingBooked",
  checked_in: "bookingCheckedIn",
  completed: "bookingCompleted",
  cancelled: "bookingCancelled",
  no_show: "bookingNoShow",
};

const ORDER_STATUS_KEYS = {
  pending: "orderPending",
  paid: "orderPaid",
  refunded: "orderRefunded",
  cancelled: "orderCancelled",
};

const CARD_STATUS_KEYS = {
  active: "cardActive",
  pending: "cardPending",
  expired: "cardExpired",
  used_up: "cardUsedUp",
  void: "cardVoid",
  upgraded: "cardUpgraded",
  frozen: "cardFrozen",
};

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

/** 月份标题：2026年12月 / Dec 2026。 */
function monthLabel(year, month) {
  if (i18n.isEnglish()) return `${MONTHS[month - 1]} ${year}`;
  return `${year}年${month}月`;
}

function weekday(value) {
  const list = WEEKDAYS[i18n.getLang()] || WEEKDAYS.zh;
  return list[new Date(`${value}T12:00:00`).getDay()];
}

/** 2026-11-30 → 11月30日 周一（英文：Nov 30 Mon） */
function dateLabel(value) {
  const month = Number(value.slice(5, 7));
  const day = Number(value.slice(8, 10));
  if (i18n.isEnglish()) return `${MONTHS[month - 1]} ${day} ${weekday(value)}`;
  return `${month}月${day}日 ${weekday(value)}`;
}

function money(value) {
  const amount = Number(value || 0);
  const locale = i18n.isEnglish() ? "en-US" : "zh-CN";
  return `¥${amount.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function dateTime(value) {
  return value ? String(value).slice(0, 16).replace("T", " ") : "—";
}

function sessionStatus(session) {
  if (session.booked) return i18n.t("statusBooked");
  if (session.available <= 0) return i18n.t("statusFull");
  if (session.available <= Math.max(1, Math.ceil(session.capacity * 0.25))) return i18n.t("statusFewLeft");
  return i18n.t("statusOpen");
}

function bookingStatusLabel(status) {
  const key = BOOKING_STATUS_KEYS[status];
  return key ? i18n.t(key) : status;
}

function orderStatusLabel(status) {
  const key = ORDER_STATUS_KEYS[status];
  return key ? i18n.t(key) : status;
}

/** 会员卡显示状态：后端给的是状态键（active / expired …），这里按语言翻成文案。 */
function cardStatusLabel(card) {
  const key = CARD_STATUS_KEYS[card.display_status];
  if (key) return i18n.t(key);
  if (card.status === "expired") return i18n.t("cardExpired");
  return card.status === "active" ? i18n.t("cardValid") : card.status;
}

/** 课程类型：group / private / assessment … 翻成中文或英文。 */
function courseTypeLabel(type) {
  const key = COURSE_TYPE_KEYS[type];
  return key ? i18n.t(key) : type || i18n.t("typeOther");
}

/** 距离开课还有多少分钟（负数表示已经开课）。 */
function minutesUntil(session) {
  const start = new Date(`${session.session_date}T${session.start_time}:00`);
  return Math.round((start.getTime() - Date.now()) / 60000);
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
  monthLabel,
  dateLabel,
  money,
  dateTime,
  sessionStatus,
  bookingStatusLabel,
  orderStatusLabel,
  cardStatusLabel,
  courseTypeLabel,
  isPast,
  minutesUntil,
};
