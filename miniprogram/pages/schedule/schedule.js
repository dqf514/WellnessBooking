const { request, getToken, requireLogin } = require("../../utils/api");
const format = require("../../utils/format");

Page({
  data: {
    view: "day",
    date: "",
    rangeLabel: "",
    sessions: [],
    days: [],
    monthCells: [],
    weekdayHeads: ["一", "二", "三", "四", "五", "六", "日"],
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
    if (this.data.view === "month") {
      return { start: format.monthStart(date), end: format.monthEnd(date) };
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
      const items = result.items || [];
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
        monthCells: this.buildMonth(range),
        rangeLabel: this.label(range),
      });
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken() });
    } finally {
      this.setData({ loading: false });
    }
  },

  label(range) {
    if (this.data.view === "month") {
      const start = format.monthStart(this.data.date);
      return `${start.slice(0, 4)} 年 ${Number(start.slice(5, 7))} 月`;
    }
    if (this.data.view === "week") {
      return `${format.shortDate(range.start)} – ${format.shortDate(range.end)}`;
    }
    return format.dateLabel(range.start);
  },

  /** 月视图：整月按周一开头排成 42 格，前后补齐相邻月份的日期。 */
  buildMonth(range) {
    const first = new Date(`${range.start}T12:00:00`);
    const offset = (first.getDay() + 6) % 7;
    const length = Number(range.end.slice(8));
    const total = Math.ceil((offset + length) / 7) * 7;
    const cells = [];
    for (let index = 0; index < total; index += 1) {
      const date = format.addDays(range.start, index - offset);
      const day = index - offset;
      cells.push({
        date,
        day: Number(date.slice(8, 10)),
        inMonth: day >= 0 && day < length,
        today: date === format.today(),
      });
    }
    return cells;
  },

  switchView(event) {
    const view = event.currentTarget.dataset.view;
    if (view === this.data.view) return;
    this.setData({ view });
    this.load();
  },

  shift(event) {
    const step = Number(event.currentTarget.dataset.step);
    const view = this.data.view;
    let date = this.data.date;
    if (view === "day") date = format.addDays(date, step);
    else if (view === "week") date = format.addDays(date, step * 7);
    else date = format.addMonths(date, step);
    this.setData({ date });
    this.load();
  },

  today() {
    this.setData({ date: format.today() });
    this.load();
  },

  openDay(event) {
    const date = event.currentTarget.dataset.date;
    this.setData({ date, view: "day" });
    this.load();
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

  /** 扫前台大屏上的课程码自助签到。 */
  scanCheckIn() {
    if (!requireLogin("pages/schedule/schedule")) return;
    wx.scanCode({
      onlyFromCamera: false,
      success: async (res) => {
        const token = res.result || "";
        try {
          const booking = await request({ url: "/api/public/check-in/scan", method: "POST", data: { token }, auth: true });
          const session = booking.session || {};
          const course = session.course || {};
          wx.showModal({
            title: booking.already_checked_in ? "已签到" : "签到成功",
            content: `${course.name || "课程"} ${session.session_date || ""} ${session.start_time || ""}\n${booking.already_checked_in ? "这节课此前已经签到过了。" : "已自动扣减权益。"}`,
            showCancel: false,
          });
          await this.load();
        } catch (err) {
          wx.showModal({ title: "签到失败", content: err.message, showCancel: false });
        }
      },
      fail() {},
    });
  },
});
