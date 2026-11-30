const { request, uploadImage, absolute, getToken, clearToken } = require("../../utils/api");
const format = require("../../utils/format");

Page({
  data: {
    tab: "profile",
    tabs: [
      { key: "profile", label: "个人信息" },
      { key: "bookings", label: "我的预约" },
      { key: "cards", label: "我的卡" },
      { key: "orders", label: "购卡申请" },
    ],
    logged: false,
    loading: false,
    error: "",
    message: "",
    member: null,
    venue: null,
    photoUrl: "",
    cards: [],
    vouchers: [],
    bookings: [],
    upcoming: [],
    history: [],
    orders: [],
    transactions: [],
    name: "",
    birthDate: "",
    phone: "",
    phonePanel: false,
    phoneStep: 1,
    currentCode: "",
    newPhone: "",
    newCode: "",
    codeSent: false,
    busy: false,
  },

  onShow() {
    const logged = !!getToken();
    this.setData({ logged });
    if (logged) this.load();
    this.loadVenue();
  },

  /** 场馆信息放在页面底部，登录与否都能看到（首页为了省空间已经不放了）。 */
  async loadVenue() {
    try {
      const boot = await request({ url: "/api/public/bootstrap" });
      this.setData({ venue: boot.venue || null });
    } catch (err) {
      this.setData({ venue: null });
    }
  },

  callVenue() {
    const phone = this.data.venue && this.data.venue.phone;
    if (!phone) {
      wx.showToast({ title: "场馆未登记电话", icon: "none" });
      return;
    }
    wx.makePhoneCall({ phoneNumber: phone });
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const me = await request({ url: "/api/public/me", auth: true });
      const bookings = (me.bookings || []).map((row) => ({
        ...row,
        statusLabel: format.bookingStatusLabel(row.status),
        canCancel: (row.status === "booked" || row.status === "checked_in") && !format.isPast({ session_date: row.session_date, start_time: row.start_time }),
      }));
      const orders = (me.transactions || [])
        .filter((row) => row.kind === "purchase" && row.redemption_code)
        .map((row) => ({ ...row, statusLabel: format.orderStatusLabel(row.status), amountLabel: format.money(row.amount) }));
      const cards = (me.cards || []).map((row) => ({
        ...row,
        sharedNames: (row.shared_with || []).map((item) => item.name).join("、"),
      }));
      this.setData({
        member: me.member,
        photoUrl: absolute(me.member.photo_url),
        cards,
        vouchers: me.vouchers || [],
        bookings,
        upcoming: bookings.filter((row) => row.canCancel),
        history: bookings.filter((row) => !row.canCancel),
        orders,
        transactions: me.transactions || [],
        name: me.member.name || "",
        birthDate: me.member.birth_date || "",
        phone: me.member.phone || "",
      });
    } catch (err) {
      if (/登录|过期/.test(err.message)) {
        clearToken();
        this.setData({ logged: false });
      }
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  switchTab(event) {
    this.setData({ tab: event.currentTarget.dataset.tab });
  },

  /** 弹层里的空白点击不关闭面板。 */
  noop() {},

  goLogin() {
    wx.navigateTo({ url: "/pages/login/login" });
  },

  onNameInput(event) {
    this.setData({ name: event.detail.value });
  },

  onBirthChange(event) {
    this.setData({ birthDate: event.detail.value });
  },

  async saveProfile() {
    if (this.data.busy) return;
    this.setData({ busy: true, error: "", message: "" });
    try {
      await request({
        url: "/api/public/me/profile",
        method: "PATCH",
        data: { name: this.data.name, birth_date: this.data.birthDate },
        auth: true,
      });
      wx.showToast({ title: "已保存", icon: "success" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  /** 上传照片属于隐私接口：正式版要用户先在「隐私保护指引」上同意，否则相册会被平台拦下。 */
  choosePhoto() {
    const pick = () => wx.chooseMedia({
      count: 1,
      mediaType: ["image"],
      sourceType: ["album", "camera"],
      sizeType: ["compressed"],
      success: async (res) => {
        const filePath = res.tempFiles && res.tempFiles[0] && res.tempFiles[0].tempFilePath;
        if (!filePath) return;
        this.setData({ busy: true, error: "" });
        try {
          await uploadImage(filePath, "/api/public/me/photo");
          wx.showToast({ title: "照片已更新", icon: "success" });
          await this.load();
        } catch (err) {
          this.setData({ error: err.message });
        } finally {
          this.setData({ busy: false });
        }
      },
    });
    // 基础库 2.32.3 以下没有隐私授权接口，直接选照片即可。
    if (typeof wx.requirePrivacyAuthorize !== "function") { pick(); return; }
    wx.requirePrivacyAuthorize({
      success: pick,
      fail: () => this.setData({ error: "请先同意隐私保护指引，再上传照片" }),
    });
  },

  /** 换手机号：先验原号码，再验新号码。 */
  openPhonePanel() {
    this.setData({ phonePanel: true, phoneStep: 1, currentCode: "", newPhone: "", newCode: "", codeSent: false, error: "" });
  },

  closePhonePanel() {
    this.setData({ phonePanel: false });
  },

  onCurrentCodeInput(event) {
    this.setData({ currentCode: event.detail.value.replace(/\D/g, "") });
  },

  onNewPhoneInput(event) {
    this.setData({ newPhone: event.detail.value.replace(/\D/g, "") });
  },

  onNewCodeInput(event) {
    this.setData({ newCode: event.detail.value.replace(/\D/g, "") });
  },

  async sendCurrentCode() {
    try {
      await request({ url: "/api/public/me/phone/code", method: "POST", data: { purpose: "current", phone: this.data.phone }, auth: true });
      wx.showToast({ title: "验证码已发送", icon: "none" });
      this.setData({ codeSent: true });
    } catch (err) {
      this.setData({ error: err.message });
    }
  },

  async sendNewCode() {
    if (!/^1[0-9]{10}$/.test(this.data.newPhone)) {
      this.setData({ error: "请输入正确的新手机号" });
      return;
    }
    try {
      await request({ url: "/api/public/me/phone/code", method: "POST", data: { purpose: "new", phone: this.data.newPhone }, auth: true });
      wx.showToast({ title: "验证码已发送", icon: "none" });
    } catch (err) {
      this.setData({ error: err.message });
    }
  },

  async submitPhone() {
    if (this.data.busy) return;
    this.setData({ busy: true, error: "" });
    try {
      await request({
        url: "/api/public/me/phone",
        method: "POST",
        data: {
          new_phone: this.data.newPhone,
          current_code: this.data.currentCode,
          new_code: this.data.newCode,
        },
        auth: true,
      });
      wx.showToast({ title: "手机号已更换", icon: "success" });
      this.setData({ phonePanel: false });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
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

  copyBooking(event) {
    const id = Number(event.currentTarget.dataset.id);
    const booking = this.data.bookings.find((row) => row.id === id);
    if (!booking) return;
    const text = `${booking.course_name}\n${booking.session_date} ${booking.start_time}-${booking.end_time}\n${booking.teacher_name} · ${booking.room_name}`;
    wx.setClipboardData({ data: text, success: () => wx.showToast({ title: "已复制", icon: "success" }) });
  },

  async cancelOrder(event) {
    const orderId = Number(event.currentTarget.dataset.id);
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: "取消申请", content: "确定要取消这张卡的购买申请吗？", success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    try {
      await request({ url: `/api/public/orders/${orderId}`, method: "DELETE", auth: true });
      wx.showToast({ title: "已取消", icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: "取消失败", content: err.message, showCancel: false });
    }
  },

  openCards() {
    wx.navigateTo({ url: "/pages/cards/cards" });
  },

  openCode() {
    wx.navigateTo({ url: "/pages/code/code" });
  },

  logout() {
    wx.showModal({
      title: "退出登录",
      content: "退出后需要重新用手机号登录。",
      success: (res) => {
        if (!res.confirm) return;
        clearToken();
        this.setData({ logged: false, member: null, cards: [], bookings: [], transactions: [], vouchers: [] });
      },
    });
  },
});
