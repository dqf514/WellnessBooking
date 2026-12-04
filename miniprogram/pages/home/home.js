const { request, getToken, requireLogin } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");

Page({
  data: {
    t: {},
    todayLabel: "",
    sessions: [],
    bookings: [],
    logged: false,
    loading: true,
    error: "",
    message: "",
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_home");
    // 自定义底部导航：告诉它现在选中第几个。
    const bar = typeof this.getTabBar === "function" ? this.getTabBar() : null;
    if (bar) bar.setData({ selected: 0, t: i18n.dict() });
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  async load() {
    const logged = !!getToken();
    this.setData({ logged, loading: true, error: "" });
    const today = format.today();
    try {
      const sessions = await request({ url: `/api/public/sessions?date_from=${today}&date_to=${today}&course_type=group` });
      this.setData({
        sessions: (sessions.items || []).map((item) => ({
          ...item,
          courseName: i18n.pick(item.course && item.course.name, item.course && item.course.name_en),
          teacherName: i18n.pick(item.teacher && item.teacher.name, item.teacher && item.teacher.name_en),
          roomName: i18n.pick(item.room && item.room.name, item.room && item.room.name_en),
          statusLabel: format.sessionStatus(item),
        })),
        todayLabel: format.dateLabel(today),
      });
      if (logged) {
        const me = await request({ url: "/api/public/me", auth: true });
        const bookings = (me.bookings || [])
          .filter((item) => item.status === "booked")
          .slice(0, 3)
          .map((item) => ({
            ...item,
            courseName: i18n.pick(item.course_name, item.course_name_en),
            teacherName: i18n.pick(item.teacher_name, item.teacher_name_en),
            roomName: i18n.pick(item.room_name, item.room_name_en),
          }));
        this.setData({ bookings });
      } else {
        this.setData({ bookings: [] });
      }
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken(), bookings: getToken() ? this.data.bookings : [] });
    } finally {
      this.setData({ loading: false });
    }
  },

  async book(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    if (!requireLogin("pages/home/home")) return;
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
      wx.showModal({ title: this.data.t.modalCancelBooking, content: this.data.t.modalCancelBookingBody, success: (res) => resolve(res.confirm) });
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

  openSchedule() {
    wx.switchTab({ url: "/pages/schedule/schedule" });
  },

  openCode() {
    wx.navigateTo({ url: "/pages/code/code" });
  },

  openCards() {
    wx.navigateTo({ url: "/pages/cards/cards" });
  },

  openGuides() {
    wx.navigateTo({ url: "/pages/guides/guides" });
  },

  openMe() {
    wx.switchTab({ url: "/pages/me/me" });
  },
});
