const { staffRequest, getStaffToken } = require("../../utils/api");
const staff = require("../../utils/staff");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    mode: "checkin",
    sessionId: 0,
    busy: false,
    error: "",
    result: null,
    selection: null,
    order: null,
    redeemResult: null,
    manualCode: "",
    revenueOpen: false,
    revenueAmount: "",
    revenueMethod: "fitness_member",
    revenueNote: "",
    paymentMethods: [],
  },

  onLoad(options) {
    const mode = options.mode === "redeem" ? "redeem" : "checkin";
    this.setData({ mode, sessionId: Number(options.session_id || 0) });
    wx.setNavigationBarTitle({ title: mode === "redeem" ? "卡预约核销" : "扫码签到消课" });
  },

  async scan() {
    if (this.data.busy) return;
    this.setData({ error: "", result: null, selection: null, order: null, redeemResult: null });
    try {
      const token = await staff.scanCode();
      if (!token) return;
      if (this.data.mode === "redeem") await this.previewOrder(token);
      else await this.checkIn(token);
    } catch (err) {
      this.setData({ error: err.message });
    }
  },

  async checkIn(token, sessionId) {
    if (!getStaffToken()) return staff.requireStaff();
    this.setData({ busy: true, error: "" });
    this.lastToken = token;
    try {
      const result = await staffRequest({ url: "/api/staff/check-in/scan", method: "POST", data: { token, session_id: sessionId || this.data.sessionId || undefined } });
      if (result.requires_selection) {
        this.setData({ selection: result, result: null });
      } else {
        this.setData({ result, selection: null });
        wx.vibrateShort({ type: "light" });
      }
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  selectCourse(event) {
    this.checkIn(this.lastToken, Number(event.currentTarget.dataset.id));
  },

  async previewOrder(code) {
    this.setData({ busy: true, error: "" });
    try {
      const result = await staffRequest({ url: `/api/staff/orders/preview?code=${encodeURIComponent(code.trim())}` });
      this.setData({ order: Object.assign({}, result.order, { amount: Number(result.order.amount || 0).toFixed(2) }), redeemResult: null });
    } catch (err) {
      this.setData({ error: err.message, order: null });
    } finally {
      this.setData({ busy: false });
    }
  },

  onManualCodeInput(event) {
    this.setData({ manualCode: event.detail.value.toUpperCase(), error: "" });
  },

  previewManual() {
    if (!this.data.manualCode.trim()) {
      this.setData({ error: "请输入会员出示的电子码" });
      return;
    }
    this.previewOrder(this.data.manualCode);
  },

  async redeem() {
    if (this.data.busy || !this.data.order) return;
    const order = this.data.order;
    if (!(await staff.modalConfirm("确认收款并开卡？", `${order.member_name}\n${order.product_name}\n实收金额 ¥${Number(order.amount).toFixed(2)}\n\n确认已完成现场收款，核销后将为会员开卡。`, "确认开卡"))) return;
    this.setData({ busy: true, error: "" });
    try {
      const result = await staffRequest({ url: "/api/staff/orders/redeem", method: "POST", data: { redemption_code: order.redemption_code } });
      this.setData({ redeemResult: result, order: null, manualCode: "" });
      wx.vibrateShort({ type: "light" });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  reset() {
    this.setData({ error: "", result: null, selection: null, order: null, redeemResult: null });
    this.scan();
  },

  async openRevenue() {
    const result = this.data.result;
    if (!result) return;
    this.setData({ revenueOpen: true, revenueAmount: String(result.consumption_amount || ""), revenueNote: `${result.session.course.name} · 小程序签到消课营收`, error: "" });
    try {
      const methods = await staffRequest({ url: "/api/admin/payment-methods" });
      this.setData({ paymentMethods: (methods.items || []).filter((item) => item.active) });
    } catch (err) {
      this.setData({ error: err.message });
    }
  },

  closeRevenue() {
    this.setData({ revenueOpen: false });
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
    if (!this.data.result || !(amount > 0)) {
      this.setData({ error: "营收金额必须大于 0" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      await staffRequest({ url: `/api/staff/bookings/${this.data.result.id}/revenue`, method: "POST", data: { amount, payment_method: this.data.revenueMethod, note: this.data.revenueNote } });
      this.setData({ revenueOpen: false, result: Object.assign({}, this.data.result, { requires_revenue: false, revenue_posted: true }) });
      wx.showToast({ title: "营收已入账", icon: "success" });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  openMember() {
    const member = this.data.result && this.data.result.member;
    if (member) wx.navigateTo({ url: `/pages/staff-members/staff-members?id=${member.id}` });
  },

  noop() {},
});
