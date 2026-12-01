const { request, getToken, requireLogin } = require("../../utils/api");
const format = require("../../utils/format");

/** 横向滑动切换上/下一天（周）的最小位移与纵向占比。 */
const SWIPE_DISTANCE = 60;
const SWIPE_RATIO = 1.4;

Page({
  data: {
    view: "day",
    date: "",
    rangeLabel: "",
    sessions: [],
    days: [],
    loading: true,
    error: "",
    logged: false,
  },

  onShow() {
    this.setData({ logged: !!getToken() });
    if (!this.data.date) this.setData({ date: format.today() });
    this.load();
  },

  range() {
    const date = this.data.date;
    if (this.data.view === "week") {
      const start = format.weekStart(date);
      return { start, end: format.addDays(start, 6) };
    }
    return { start: date, end: date };
  },

  async load() {
    const range = this.range();
    this.setData({ loading: true, error: "" });
    try {
      const result = await request({
        url: `/api/public/sessions?date_from=${range.start}&date_to=${range.end}&course_type=group`,
        auth: !!getToken(),
      });
      const items = (result.items || []).map((item) => ({ ...item, past: format.isPast(item) }));
      const grouped = new Map();
      items.forEach((item) => {
        const list = grouped.get(item.session_date) || [];
        list.push(item);
        grouped.set(item.session_date, list);
      });
      const days = [];
      for (let index = 0; index < 7; index += 1) {
        const day = format.addDays(range.start, index);
        days.push({ date: day, label: format.dateLabel(day), sessions: grouped.get(day) || [] });
      }
      this.setData({
        sessions: items.filter((item) => item.session_date === range.start),
        days,
        rangeLabel: this.label(range),
      });
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken() });
    } finally {
      this.setData({ loading: false });
    }
  },

  label(range) {
    if (this.data.view === "week") {
      return `${format.shortDate(range.start)} – ${format.shortDate(range.end)}`;
    }
    return format.dateLabel(range.start);
  },

  switchView(event) {
    const view = event.currentTarget.dataset.view;
    if (view === this.data.view) return;
    this.setData({ view });
    this.load();
  },

  /** 翻页：日视图翻一天，周视图翻一周。 */
  shiftBy(step) {
    const date = this.data.view === "week" ? format.addDays(this.data.date, step * 7) : format.addDays(this.data.date, step);
    this.setData({ date });
    this.load();
  },

  shift(event) {
    this.shiftBy(Number(event.currentTarget.dataset.step));
  },

  today() {
    this.setData({ date: format.today() });
    this.load();
  },

  /** 左右滑动切换上/下一天（周）。 */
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

  async book(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    if (!requireLogin("pages/schedule/schedule")) return;
    try {
      await request({ url: "/api/public/bookings", method: "POST", data: { session_id: sessionId }, auth: true });
      wx.showToast({ title: "预约成功", icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: "预约失败", content: err.message, showCancel: false });
    }
  },

  async cancelBooking(event) {
    const bookingId = Number(event.currentTarget.dataset.id);
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: "取消预约", content: "确定要取消这节课吗？", success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    try {
      await request({ url: `/api/public/bookings/${bookingId}`, method: "DELETE", auth: true });
      wx.showToast({ title: "已取消", icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: "取消失败", content: err.message, showCancel: false });
    }
  },
});
