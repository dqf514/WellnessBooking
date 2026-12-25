const { staffRequest, getStaffUser, downloadBinary, cleanupQrFiles } = require("../../utils/api");
const staff = require("../../utils/staff");
const { absolute } = require("../../utils/api");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    id: 0,
    session: null,
    bookings: [],
    user: null,
    canCheckIn: false,
    canManage: false,
    canRecords: false,
    loading: true,
    busy: false,
    error: "",
    message: "",
    bookingOpen: false,
    memberKeyword: "",
    memberResults: [],
    memberId: 0,
    bookingNotes: "",
    qrOpen: false,
    qrPath: "",
    countdown: 0,
    revenueOpen: false,
    revenueBooking: null,
    revenueAmount: "",
    revenueMethod: "fitness_member",
    revenueNote: "",
    paymentMethods: [],
  },

  onLoad(options) {
    this.setData({ id: Number(options.id || 0) });
  },

  onShow() {
    if (!staff.requireStaff()) return;
    const user = getStaffUser();
    this.setData({ user, canCheckIn: staff.canAny(user, ["bookings.write", "checkin.write"]), canManage: staff.can(user, "bookings.write"), canRecords: staff.can(user, "records.write") });
    this.load();
  },

  onUnload() {
    this.clearQrTimer();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  async load() {
    if (!this.data.id) return;
    this.setData({ loading: true, error: "" });
    try {
      const result = await staffRequest({ url: `/api/staff/sessions/${this.data.id}` });
      const bookings = (result.bookings || []).map((item) => Object.assign({}, item, {
        statusLabel: staff.bookingLabel(item.status),
        member: Object.assign({}, item.member, { photo_url: absolute(item.member.photo_url), initial: (item.member.name || "员").slice(0, 1) }),
      }));
      this.setData({ session: Object.assign({}, result, { typeLabel: staff.typeLabel(result.course.course_type) }), bookings });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  openScan() {
    wx.navigateTo({ url: `/pages/staff-scan/staff-scan?mode=checkin&session_id=${this.data.id}` });
  },

  openMember(event) {
    const record = event.currentTarget.dataset.record ? "&record=1" : "";
    wx.navigateTo({ url: `/pages/staff-members/staff-members?id=${event.currentTarget.dataset.id}${record}` });
  },

  async manualCheckIn(event) {
    const id = Number(event.currentTarget.dataset.id);
    if (this.data.busy) return;
    if (!(await staff.modalConfirm("确认签到并消课？", "将按系统规则扣除会员卡、共享卡或体验券权益。", "签到消课"))) return;
    this.setData({ busy: true, error: "", message: "" });
    try {
      const result = await staffRequest({ url: `/api/staff/bookings/${id}/check-in`, method: "POST" });
      this.setData({ message: `${result.member.name} 已签到消课${result.requires_revenue ? "，请继续确认营收" : ""}` });
      await this.load();
      if (result.requires_revenue && result.can_revenue) this.openRevenue({ currentTarget: { dataset: { id } } });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  async undo(event) {
    const id = Number(event.currentTarget.dataset.id);
    if (!(await staff.modalConfirm("取消这次签到？", "将返还本次消耗的卡或体验券权益，并冲销相关营收。", "取消签到"))) return;
    this.setData({ busy: true, error: "", message: "" });
    try {
      await staffRequest({ url: `/api/staff/bookings/${id}/undo-check-in`, method: "POST" });
      this.setData({ message: "已取消签到并返还权益" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  async bookingAction(event) {
    const id = Number(event.currentTarget.dataset.id);
    const action = event.currentTarget.dataset.action;
    const noShow = action === "no_show";
    if (!(await staff.modalConfirm(noShow ? "标记为爽约？" : "取消这条预约？", noShow ? "标记爽约会按后台规则限制会员后续预约，请确认确实未到店。" : "取消后席位会释放；如已消课，相关权益与营收会按规则返还或冲销。", noShow ? "标记爽约" : "确认取消"))) return;
    this.setData({ busy: true, error: "", message: "" });
    try {
      await staffRequest({ url: `/api/staff/bookings/${id}/action`, method: "POST", data: { action } });
      this.setData({ message: noShow ? "已标记爽约" : "预约已取消" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  openBooking() {
    this.setData({ bookingOpen: true, memberKeyword: "", memberResults: [], memberId: 0, bookingNotes: "", error: "" });
  },

  closeBooking() {
    this.setData({ bookingOpen: false });
  },

  onMemberKeyword(event) {
    this.setData({ memberKeyword: event.detail.value });
  },

  async searchMembers() {
    this.setData({ busy: true, error: "" });
    try {
      const result = await staffRequest({ url: `/api/staff/members?q=${encodeURIComponent(this.data.memberKeyword.trim())}` });
      this.setData({ memberResults: result.items || [] });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  selectMember(event) {
    this.setData({ memberId: Number(event.currentTarget.dataset.id) });
  },

  onBookingNotes(event) {
    this.setData({ bookingNotes: event.detail.value });
  },

  async createBooking() {
    if (!this.data.memberId) {
      this.setData({ error: "请先搜索并选择会员" });
      return;
    }
    this.setData({ busy: true, error: "", message: "" });
    try {
      const result = await staffRequest({ url: `/api/staff/sessions/${this.data.id}/bookings`, method: "POST", data: { member_id: this.data.memberId, notes: this.data.bookingNotes } });
      this.setData({ bookingOpen: false, message: `已为 ${result.member.name} 创建预约` });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  clearQrTimer() {
    if (this.qrTimer) {
      clearInterval(this.qrTimer);
      this.qrTimer = null;
    }
  },

  async showQr() {
    this.setData({ busy: true, error: "" });
    try {
      const code = await staffRequest({ url: `/api/staff/sessions/${this.data.id}/check-in-code` });
      this.qrSeq = (this.qrSeq || 0) + 1;
      const qrPath = await downloadBinary(`/api/staff/sessions/${this.data.id}/check-in-code.png`, `staff-session-${this.qrSeq}.png`, { "X-Check-In-Token": code.token }, "staff");
      this.setData({ qrOpen: true, qrPath, countdown: Number(code.expires_in || 60) });
      cleanupQrFiles(qrPath);
      this.clearQrTimer();
      this.qrTimer = setInterval(() => {
        const countdown = this.data.countdown - 1;
        this.setData({ countdown });
        if (countdown <= 0) {
          this.clearQrTimer();
          this.showQr();
        }
      }, 1000);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  closeQr() {
    this.clearQrTimer();
    this.setData({ qrOpen: false });
  },

  async openRevenue(event) {
    const booking = this.data.bookings.find((item) => item.id === Number(event.currentTarget.dataset.id));
    if (!booking) return;
    this.setData({ revenueOpen: true, revenueBooking: booking, revenueAmount: String(booking.consumption_amount || ""), revenueNote: `${this.data.session.course.name} · 小程序签到消课营收`, error: "" });
    try {
      const result = await staffRequest({ url: "/api/admin/payment-methods" });
      this.setData({ paymentMethods: (result.items || []).filter((item) => item.active) });
    } catch (err) {
      this.setData({ error: err.message });
    }
  },

  closeRevenue() {
    this.setData({ revenueOpen: false, revenueBooking: null });
  },

  onRevenueAmount(event) {
    this.setData({ revenueAmount: event.detail.value });
  },

  onRevenueMethod(event) {
    this.setData({ revenueMethod: this.data.paymentMethods[Number(event.detail.value)].code });
  },

  onRevenueNote(event) {
    this.setData({ revenueNote: event.detail.value });
  },

  async postRevenue() {
    const amount = Number(this.data.revenueAmount);
    if (!this.data.revenueBooking || !(amount > 0)) {
      this.setData({ error: "营收金额必须大于 0" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      await staffRequest({ url: `/api/staff/bookings/${this.data.revenueBooking.id}/revenue`, method: "POST", data: { amount, payment_method: this.data.revenueMethod, note: this.data.revenueNote } });
      this.setData({ revenueOpen: false, revenueBooking: null, message: "消课营收已入账" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  noop() {},
});
