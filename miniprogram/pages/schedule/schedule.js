const { request, getToken, requireLogin, absolute, getAppConfig } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");
const subscriptions = require("../../utils/subscriptions");

/** 横向滑动切换上/下一天的最小位移与纵向占比。 */
const SWIPE_DISTANCE = 60;
const SWIPE_RATIO = 1.4;
/** 顶部日期条固定五个格子：选中日期居中，左右各两天。 */
const DATE_ROW_DAYS = 5;

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    t: {},
    date: "",
    // 今天：日期条最左边与日历选择器的下限都是今天，不能选过去的日期。
    today: "",
    rangeLabel: "",
    courseTab: "all",
    allSessions: [],
    sessions: [],
    // 顶部日期条：一排「今天 / 明天 / 后天 / 周几 + 日期号」的按钮。
    dateItems: [],
    // 课程行上的「取消」按钮要用预约 ID：按课节 ID 建一张表。
    bookingMap: {},
    cancelCutoff: 0,
    bookingTips: "",
    // 点课程名弹出的课程介绍。
    course: null,
    // 自建日历：只能选今天及以后。
    calendarOpen: false,
    calendarYear: 0,
    calendarMonth: 0,
    calendarTitle: "",
    calendarDays: [],
    calendarWeeks: [],
    loading: true,
    error: "",
    logged: false,
    subscriptionItems: [],
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_schedule");
    // 自定义底部导航：告诉它现在选中第几个。
    const bar = typeof this.getTabBar === "function" ? this.getTabBar() : null;
    if (bar) bar.setData({ selected: 1, t: i18n.dict() });
    this.setData({ logged: !!getToken() });
    const today = format.today();
    if (!this.data.date || this.data.date < today) this.setData({ date: today, today });
    this.buildDateBar();
    this.load();
  },

  /**
   * 顶部日期条：以当前选中的日期为中心，左右各两天（不会早于今天）。
   * 每格里上面是「今天 / 明天 / 后天 / 周几」，下面是这一天的日期号；
   * 过了午夜 0 点，「今天」下面就换成新的日期号。
   * 选中哪一天，这一排就跟着重新居中；往后没有上限，可以一直往后来。
   */
  buildDateBar() {
    const t = this.data.t;
    const today = format.today();
    const labels = [t.schToday, t.schTomorrow, t.schDayAfter];
    const selected = this.data.date < today ? today : this.data.date;
    // 起点最多回到今天往前两天，也就是选中日期往左两天。
    let start = format.addDays(selected, -2);
    if (start < today) start = today;
    const dateItems = [];
    for (let index = 0; index < DATE_ROW_DAYS; index += 1) {
      const day = format.addDays(start, index);
      const offset = this.daysBetween(today, day);
      dateItems.push({
        date: day,
        day: String(Number(day.slice(8, 10))),
        // 今天 / 明天 / 后天用称呼，往后按当天是周几来写。
        label: offset >= 0 && offset < labels.length ? labels[offset] : format.weekday(day),
      });
    }
    this.setData({ dateItems });
  },

  /** 相隔几天（b 比 a 晚多少天）。 */
  daysBetween(a, b) {
    return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / 86400000);
  },

  async load() {
    const date = this.data.date;
    this.setData({ loading: true, error: "" });
    try {
      const [result, config, subscriptionItems] = await Promise.all([
        request({
          url: `/api/public/sessions?date_from=${date}&date_to=${date}&course_type=group,5d`,
          auth: !!getToken(),
        }),
        getAppConfig(true).catch(() => ({})),
        getToken() ? subscriptions.loadOptions() : Promise.resolve([]),
      ]);
      // 课程取消规则：开课前 N 分钟内会员端不能自己取消（后台不受限）。
      const cutoff = Number(config.cancel_cutoff_minutes || 0);
      const bookingTips = i18n.pick(config.booking_notice_zh, config.booking_notice_en) || this.data.t.bookingTips;
      const items = (result.items || []).map((item) => ({
        ...item,
        past: format.isPast(item),
        courseName: i18n.pick(item.course && item.course.name, item.course && item.course.name_en),
        teacherName: i18n.pick(item.teacher && item.teacher.name, item.teacher && item.teacher.name_en),
        teacherPhoto: item.teacher && item.teacher.image_url ? absolute(item.teacher.image_url) : "",
        roomName: i18n.pick(item.room && item.room.name, item.room && item.room.name_en),
        statusLabel: format.sessionStatus(item),
        // 课程介绍面板用的字段（接口已经带上完整课程对象）。
        courseIntro: i18n.pick(item.course && item.course.description, item.course && item.course.description_en),
        courseDuration: item.course ? item.course.duration_minutes : 0,
        coursePrice: item.course ? item.course.price : 0,
        courseImage: item.course && item.course.image_url ? absolute(item.course.image_url) : "",
      }));
      this.setData({ allSessions: items, rangeLabel: format.dateLabel(date), cancelCutoff: cutoff, bookingTips, subscriptionItems });
      this.applyCourseFilter();
      await this.loadBookings();
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken() });
    } finally {
      this.setData({ loading: false });
    }
  },

  applyCourseFilter() {
    const tab = this.data.courseTab;
    const source = tab === "all" ? this.data.allSessions : this.data.allSessions.filter((item) => item.course && item.course.course_type === tab);
    const cutoff = Number(this.data.cancelCutoff || 0);
    const sessions = source.map((item) => ({ ...item, canCancel: !!this.data.bookingMap[item.id] && format.minutesUntil(item) > cutoff }));
    this.setData({ sessions });
  },

  switchCourseTab(event) {
    const tab = event.currentTarget.dataset.tab;
    if (!["all", "group", "5d"].includes(tab)) return;
    this.setData({ courseTab: tab });
    this.applyCourseFilter();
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
      const cutoff = Number(this.data.cancelCutoff || 0);
      this.setData({
        bookingMap: map,
        sessions: (this.data.sessions || []).map((item) => ({ ...item, canCancel: !!map[item.id] && format.minutesUntil(item) > cutoff })),
      });
    } catch (err) {
      this.setData({ bookingMap: {} });
    }
  },

  /** 点日期条上的某一天：切过去，日期条重新以它为中心。 */
  pickDate(event) {
    const date = event.currentTarget.dataset.date;
    if (!date || date === this.data.date) return;
    this.setData({ date });
    this.buildDateBar();
    this.load();
  },

  /** 打开自建日历：显示当前选中那个月的日历。 */
  openCalendar() {
    const today = this.data.today || format.today();
    const picked = this.data.date < today ? today : this.data.date;
    const [year, month] = picked.split("-").map(Number);
    this.setData({ calendarOpen: true, calendarYear: year, calendarMonth: month });
    this.buildCalendar();
  },

  closeCalendar() {
    this.setData({ calendarOpen: false });
  },

  /** 画这个月的日历：今天之前的格子置灰不可点。 */
  buildCalendar() {
    const year = this.data.calendarYear;
    const month = this.data.calendarMonth;
    const today = this.data.today || format.today();
    const lead = new Date(year, month - 1, 1).getDay();
    const daysInMonth = new Date(year, month, 0).getDate();
    const cells = [];
    for (let index = 0; index < lead; index += 1) cells.push({ date: "", day: "", disabled: true });
    for (let day = 1; day <= daysInMonth; day += 1) {
      const date = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      cells.push({
        date,
        day: String(day),
        disabled: date < today,
        today: date === today,
        selected: date === this.data.date,
      });
    }
    this.setData({
      calendarDays: cells,
      calendarTitle: format.monthLabel(year, month),
      calendarWeeks: this.data.t.calendarWeekLabels,
    });
  },

  /** 上个月：只能往前回到本月，再往前就没有可选的了。 */
  calPrevMonth() {
    const { calendarYear: year, calendarMonth: month } = this.data;
    if (year <= Number(this.data.today.slice(0, 4)) && month <= Number(this.data.today.slice(5, 7))) return;
    const prev = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
    this.setData({ calendarYear: prev.year, calendarMonth: prev.month });
    this.buildCalendar();
  },

  calNextMonth() {
    const { calendarYear: year, calendarMonth: month } = this.data;
    const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
    this.setData({ calendarYear: next.year, calendarMonth: next.month });
    this.buildCalendar();
  },

  /** 点日历上的某一天：只能选今天及以后。 */
  pickCalendarDate(event) {
    const date = event.currentTarget.dataset.date;
    if (!date || date < (this.data.today || format.today())) return;
    this.setData({ date, calendarOpen: false });
    this.buildDateBar();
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

  /** 左右滑动翻页：今天是左边界，不能翻到过去的日期；往后没有上限。 */
  shiftBy(step) {
    const today = format.today();
    const next = format.addDays(this.data.date < today ? today : this.data.date, step);
    if (next < today) return;
    this.setData({ date: next });
    this.buildDateBar();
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

  previewTeacherPhoto() {
    const url = this.data.course && this.data.course.teacherPhoto;
    if (url) wx.previewImage({ current: url, urls: [url] });
  },

  async book(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    if (!requireLogin("pages/schedule/schedule")) return;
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
      wx.showModal({ title: this.data.t.modalCancelBooking, content: `${this.data.t.modalCancelBookingBodyShort}${note}`, success: (res) => resolve(res.confirm) });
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
});
