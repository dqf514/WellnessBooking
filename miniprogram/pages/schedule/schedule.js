const { request, getToken, requireLogin, absolute } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");

/** 横向滑动切换上/下一天的最小位移与纵向占比。 */
const SWIPE_DISTANCE = 60;
const SWIPE_RATIO = 1.4;
/** 下面一排日期铺几天（今天起 14 天）。 */
const DATE_ROW_DAYS = 14;

Page({
  data: {
    t: {},
    date: "",
    rangeLabel: "",
    sessions: [],
    // 顶部日期条：上排快捷标签（今天 / 明天 / 后天 + 本周各周几），下排一排日期。
    chips: [],
    dateItems: [],
    scrollInto: "",
    // 课程行上的「取消」按钮要用预约 ID：按课节 ID 建一张表。
    bookingMap: {},
    // 点课程名弹出的课程介绍。
    course: null,
    loading: true,
    error: "",
    logged: false,
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_schedule");
    // 自定义底部导航：告诉它现在选中第几个。
    const bar = typeof this.getTabBar === "function" ? this.getTabBar() : null;
    if (bar) bar.setData({ selected: 1, t: i18n.dict() });
    this.setData({ logged: !!getToken() });
    if (!this.data.date) this.setData({ date: format.today() });
    this.buildDateBar();
    this.load();
  },

  /**
   * 顶部日期条：上排是快捷标签（今天、明天、后天，再往后是本周的周几），
   * 下排是从今天起 14 天的日期；右边还有一个日历选择器，可以直接挑任意一天。
   */
  buildDateBar() {
    const t = this.data.t;
    const today = format.today();
    const chips = [
      { key: "today", label: t.schToday, date: today },
      { key: "tomorrow", label: t.schTomorrow, date: format.addDays(today, 1) },
      { key: "dayAfter", label: t.schDayAfter, date: format.addDays(today, 2) },
    ];
    // 本周七天：从周一开始排。
    const start = format.weekStart(today);
    for (let index = 0; index < 7; index += 1) {
      const day = format.addDays(start, index);
      chips.push({ key: `w-${day}`, label: format.weekday(day), date: day });
    }
    const dateItems = [];
    for (let index = 0; index < DATE_ROW_DAYS; index += 1) {
      const day = format.addDays(today, index);
      dateItems.push({ date: day, day: String(Number(day.slice(8, 10))), label: format.dateLabel(day) });
    }
    this.setData({ chips, dateItems, scrollInto: `d-${this.data.date}` });
  },

  async load() {
    const date = this.data.date;
    this.setData({ loading: true, error: "" });
    try {
      const result = await request({
        url: `/api/public/sessions?date_from=${date}&date_to=${date}&course_type=group`,
        auth: !!getToken(),
      });
      const items = (result.items || []).map((item) => ({
        ...item,
        past: format.isPast(item),
        courseName: i18n.pick(item.course && item.course.name, item.course && item.course.name_en),
        teacherName: i18n.pick(item.teacher && item.teacher.name, item.teacher && item.teacher.name_en),
        roomName: i18n.pick(item.room && item.room.name, item.room && item.room.name_en),
        statusLabel: format.sessionStatus(item),
        // 课程介绍面板用的字段（接口已经带上完整课程对象）。
        courseIntro: i18n.pick(item.course && item.course.description, item.course && item.course.description_en),
        courseDuration: item.course ? item.course.duration_minutes : 0,
        coursePrice: item.course ? item.course.price : 0,
        courseImage: item.course && item.course.image_url ? absolute(item.course.image_url) : "",
      }));
      this.setData({ sessions: items, rangeLabel: format.dateLabel(date) });
      await this.loadBookings();
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken() });
    } finally {
      this.setData({ loading: false });
    }
  },

  /** 会员自己的预约：课程行上要显示「取消」，需要预约 ID。 */
  async loadBookings() {
    if (!getToken()) {
      this.setData({ bookingMap: {} });
      return;
    }
    try {
      const me = await request({ url: "/api/public/me", auth: true });
      const map = {};
      (me.bookings || []).forEach((item) => {
        if (item.status === "booked" && !format.isPast(item)) map[item.session_id] = item.id;
      });
      this.setData({ bookingMap: map });
    } catch (err) {
      this.setData({ bookingMap: {} });
    }
  },

  /** 点快捷标签或下面的日期：切到那一天。 */
  pickDate(event) {
    const date = event.currentTarget.dataset.date;
    if (!date || date === this.data.date) return;
    this.setData({ date, scrollInto: `d-${date}` });
    this.load();
  },

  /** 日历选择器：挑任意一天。 */
  onPickDate(event) {
    const date = event.detail.value;
    if (!date) return;
    this.setData({ date, scrollInto: `d-${date}` });
    this.load();
  },

  /** 左右滑动切换上/下一天。 */
  onTouchStart(event) {
    const touch = event.touches && event.touches[0];
    this.touchX = touch ? touch.clientX : 0;
    this.touchY = touch ? touch.clientY : 0;
  },

  onTouchEnd(event) {
    const touch = event.changedTouches && event.changedTouches[0];
    if (!touch || !this.touchX) return;
    const dx = touch.clientX - this.touchX;
    const dy = touch.clientY - this.touchY;
    this.touchX = 0;
    if (Math.abs(dx) < SWIPE_DISTANCE || Math.abs(dx) < Math.abs(dy) * SWIPE_RATIO) return;
    this.shiftBy(dx < 0 ? 1 : -1);
  },

  shiftBy(step) {
    this.setData({ date: format.addDays(this.data.date, step), scrollInto: `d-${format.addDays(this.data.date, step)}` });
    this.load();
  },

  /** 弹层里点空白处不要把面板关掉。 */
  noop() {},

  /** 点课程名：弹出这节课的介绍。 */
  showCourse(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    const item = (this.data.sessions || []).find((row) => row.id === sessionId);
    if (!item) return;
    this.setData({ course: { ...item, title: item.courseName } });
  },

  closeCourse() {
    this.setData({ course: null });
  },

  async book(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    if (!requireLogin("pages/schedule/schedule")) return;
    // 先弹提醒让会员确认，避免手滑点错：框里回显课程与时间，并说明签到与取消规则。
    const item = (this.data.sessions || []).find((row) => row.id === sessionId);
    const summary = item ? `${item.courseName}\n${format.dateLabel(item.session_date)} ${item.start_time}–${item.end_time}\n\n${this.data.t.bookingTips}` : this.data.t.bookingTips;
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: this.data.t.modalConfirmBooking, content: summary, success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    try {
      await request({ url: "/api/public/bookings", method: "POST", data: { session_id: sessionId }, auth: true });
      wx.showToast({ title: this.data.t.toastBooked, icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: this.data.t.modalBookFailed, content: err.message, showCancel: false });
    }
  },

  async cancelBooking(event) {
    const bookingId = Number(event.currentTarget.dataset.id);
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: this.data.t.modalCancelBooking, content: this.data.t.modalCancelBookingBodyShort, success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    try {
      await request({ url: `/api/public/bookings/${bookingId}`, method: "DELETE", auth: true });
      wx.showToast({ title: this.data.t.toastCancelled, icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: this.data.t.modalCancelFailed, content: err.message, showCancel: false });
    }
  },
});
