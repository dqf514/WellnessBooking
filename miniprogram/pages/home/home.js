const { request, getToken, requireLogin, absolute, getAppConfig } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");
const subscriptions = require("../../utils/subscriptions");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    t: {},
    todayLabel: "",
    sessions: [],
    bookings: [],
    bookingMap: {},
    cancelCutoff: 0,
    bookingTips: "",
    // 首页轮播图：后台「系统设置 → 小程序轮播图」里维护，这里只管显示。
    carousel: [],
    // 点课程名弹出的课程介绍。
    course: null,
    logged: false,
    loading: true,
    error: "",
    message: "",
    subscriptionItems: [],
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
      const [sessions, config, subscriptionItems] = await Promise.all([
        request({ url: `/api/public/sessions?date_from=${today}&date_to=${today}&course_type=group,5d` }),
        getAppConfig(true).catch(() => ({})),
        logged ? subscriptions.loadOptions() : Promise.resolve([]),
      ]);
      // 课程取消规则：开课前 N 分钟内会员端不能自己取消（后台不受限）。
      const cutoff = Number(config.cancel_cutoff_minutes || 0);
      const bookingTips = i18n.pick(config.booking_notice_zh, config.booking_notice_en) || this.data.t.bookingTips;
      const items = (sessions.items || []).map((item) => ({
          ...item,
          courseName: i18n.pick(item.course && item.course.name, item.course && item.course.name_en),
          teacherName: i18n.pick(item.teacher && item.teacher.name, item.teacher && item.teacher.name_en),
          teacherPhoto: item.teacher && item.teacher.image_url ? absolute(item.teacher.image_url) : "",
          roomName: i18n.pick(item.room && item.room.name, item.room && item.room.name_en),
          statusLabel: format.sessionStatus(item),
          past: format.isPast(item),
          // 课程介绍面板用的字段（接口已经带上完整课程对象）。
          courseIntro: i18n.pick(item.course && item.course.description, item.course && item.course.description_en),
          courseDuration: item.course ? item.course.duration_minutes : 0,
          coursePrice: item.course ? item.course.price : 0,
          courseImage: item.course && item.course.image_url ? absolute(item.course.image_url) : "",
        }));
      await this.loadCarousel();
      this.setData({ subscriptionItems });
      if (logged) {
        const me = await request({ url: "/api/public/me/summary", auth: true });
        // 首页只显示还没上的预约：过期的课程不再出现在下面，也不能再取消。
        const upcoming = (me.bookings || [])
          .filter((item) => item.status === "booked" && !format.isPast(item))
          .sort((a, b) => `${a.session_date} ${a.start_time}`.localeCompare(`${b.session_date} ${b.start_time}`));
        // 课程行上的「取消」按钮要用预约 ID：按课节 ID 建一张表。
        const bookingMap = upcoming.reduce((acc, item) => {
          acc[item.session_id] = item.id;
          return acc;
        }, {});
        this.setData({
          bookings: upcoming.slice(0, 3).map((item) => ({
            ...item,
            courseName: i18n.pick(item.course_name, item.course_name_en),
            teacherName: i18n.pick(item.teacher_name, item.teacher_name_en),
            roomName: i18n.pick(item.room_name, item.room_name_en),
          })),
          bookingMap,
          cancelCutoff: cutoff,
          bookingTips,
          sessions: items.map((item) => ({ ...item, canCancel: !!bookingMap[item.id] && format.minutesUntil(item) > cutoff })),
        });
      } else {
        this.setData({ bookings: [], bookingMap: {}, cancelCutoff: cutoff, bookingTips, sessions: items.map((item) => ({ ...item, canCancel: false })) });
      }
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken(), bookings: getToken() ? this.data.bookings : [] });
    } finally {
      this.setData({ loading: false });
    }
  },

  /** 首页轮播图：取不到就当没有，页面照常用。 */
  async loadCarousel() {
    try {
      const result = await request({ url: "/api/public/carousel" });
      const items = (result.items || []).map((item) => ({ ...item, url: absolute(item.url) }));
      this.setData({ carousel: items });
    } catch (err) {
      this.setData({ carousel: [] });
    }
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

  previewTeacherPhoto() {
    const url = this.data.course && this.data.course.teacherPhoto;
    if (url) wx.previewImage({ current: url, urls: [url] });
  },

  async book(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    if (!requireLogin("pages/home/home")) return;
    // 先弹提醒让会员确认，避免手滑点错：框里回显课程与时间，并说明签到与取消规则。
    const item = (this.data.sessions || []).find((row) => row.id === sessionId);
    const summary = item ? `${item.courseName}\n${format.dateLabel(item.session_date)} ${item.start_time}–${item.end_time}\n\n${this.data.bookingTips || this.data.t.bookingTips}` : (this.data.bookingTips || this.data.t.bookingTips);
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: this.data.t.modalConfirmBooking, content: summary, success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    await subscriptions.authorize(this.data.subscriptionItems, ["booking", "reminder"]);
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
    const cutoff = Number(this.data.cancelCutoff || 0);
    const note = cutoff > 0 ? `

${this.data.t.cancelCutoffNote.replace("{n}", String(cutoff))}` : "";
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: this.data.t.modalCancelBooking, content: `${this.data.t.modalCancelBookingBody}${note}`, success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    await subscriptions.authorize(this.data.subscriptionItems, ["cancel"]);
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

  openGuides() {
    wx.navigateTo({ url: "/pages/guides/guides" });
  },

  openMe() {
    wx.switchTab({ url: "/pages/me/me" });
  },
});
