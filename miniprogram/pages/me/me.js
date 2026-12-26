const { request, uploadImage, downloadBinary, cleanupQrFiles, absolute, getToken, clearToken } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");
const privacy = require("../../utils/privacy");
const subscriptions = require("../../utils/subscriptions");

function bookingView(row, t) {
  return Object.assign({}, row, {
    courseName: i18n.pick(row.course_name, row.course_name_en),
    teacherName: i18n.pick(row.teacher_name, row.teacher_name_en),
    roomName: i18n.pick(row.room_name, row.room_name_en),
    cardLabel: row.card_name === "免费体验券" ? t.meVoucher : row.card_name,
    statusLabel: format.bookingStatusLabel(row.status),
    canCancel: (row.status === "booked" || row.status === "checked_in") && !format.isPast({ session_date: row.session_date, start_time: row.start_time }),
  });
}

function orderView(row) {
  return Object.assign({}, row, {
    productName: i18n.pick(row.product_name, row.product_name_en),
    statusLabel: format.orderStatusLabel(row.status),
    amountLabel: format.money(row.amount),
  });
}

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    t: {},
    tab: "profile",
    tabs: [],
    logged: false,
    loading: false,
    error: "",
    message: "",
    member: null,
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
    privacyNeed: false,
    busy: false,
    orderCodePath: "",
    orderCodeOrder: null,
    historyPage: 1,
    historyPages: 1,
    orderPage: 1,
    orderPages: 1,
    subscriptionItems: [],
  },

  onShow() {
    const t = i18n.dict();
    this.setData({
      t,
      logged: !!getToken(),
      tab: this.data.tab === "orders" ? "profile" : this.data.tab,
      tabs: [
        { key: "profile", label: t.tabProfile },
        { key: "bookings", label: t.tabBookings },
        { key: "cards", label: t.tabCards },
      ],
    });
    i18n.applyChrome("nav_me");
    // 自定义底部导航：告诉它现在选中第几个。
    const bar = typeof this.getTabBar === "function" ? this.getTabBar() : null;
    if (bar) bar.setData({ selected: 2, t });
    if (this.data.logged) this.load();
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const [me, bookingResult, transactionResult, subscriptionItems] = await Promise.all([
        request({ url: "/api/public/me/summary", auth: true }),
        request({ url: "/api/public/me/bookings?page=1&page_size=20", auth: true }),
        request({ url: "/api/public/me/transactions?page=1&page_size=20", auth: true }),
        subscriptions.loadOptions(),
      ]);
      const upcoming = (me.bookings || []).map((row) => bookingView(row, this.data.t));
      const upcomingIds = upcoming.map((row) => row.id);
      const history = (bookingResult.items || []).map((row) => bookingView(row, this.data.t)).filter((row) => !upcomingIds.includes(row.id));
      const orders = (transactionResult.items || []).filter((row) => row.kind === "purchase" && row.redemption_code).map(orderView);
      const cards = (me.cards || []).filter((row) => ["active", "pending", "frozen"].includes(row.display_status)).map((row) => ({
        ...row,
        productName: i18n.pick(row.product_name, row.product_name_en),
        statusLabel: format.cardStatusLabel(row),
        sharedNames: (row.shared_with || []).map((item) => item.name).join(i18n.isEnglish() ? ", " : "、"),
      }));
      const vouchers = (me.vouchers || []).map((row) => ({ ...row, typeLabel: format.courseTypeLabel(row.course_type) }));
      this.setData({
        member: me.member,
        photoUrl: absolute(me.member.photo_url),
        cards,
        vouchers,
        bookings: [...upcoming, ...history],
        upcoming,
        history,
        orders,
        transactions: transactionResult.items || [],
        historyPage: bookingResult.page || 1,
        historyPages: bookingResult.pages || 1,
        orderPage: transactionResult.page || 1,
        orderPages: transactionResult.pages || 1,
        subscriptionItems,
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

  async loadMoreHistory() {
    if (this.data.loading || this.data.historyPage >= this.data.historyPages) return;
    this.setData({ loading: true, error: "" });
    try {
      const result = await request({ url: `/api/public/me/bookings?page=${this.data.historyPage + 1}&page_size=20`, auth: true });
      const existing = this.data.bookings.map((row) => row.id);
      const additions = (result.items || []).map((row) => bookingView(row, this.data.t)).filter((row) => !existing.includes(row.id));
      this.setData({ history: [...this.data.history, ...additions], bookings: [...this.data.bookings, ...additions], historyPage: result.page, historyPages: result.pages });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  async loadMoreOrders() {
    if (this.data.loading || this.data.orderPage >= this.data.orderPages) return;
    this.setData({ loading: true, error: "" });
    try {
      const result = await request({ url: `/api/public/me/transactions?page=${this.data.orderPage + 1}&page_size=20`, auth: true });
      const existing = this.data.orders.map((row) => row.id);
      const additions = (result.items || []).filter((row) => row.kind === "purchase" && row.redemption_code && !existing.includes(row.id)).map(orderView);
      this.setData({ orders: [...this.data.orders, ...additions], transactions: [...this.data.transactions, ...(result.items || [])], orderPage: result.page, orderPages: result.pages });
    } catch (err) {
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
      wx.showToast({ title: this.data.t.toastSaved, icon: "success" });
      await this.load();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  /** 上传照片属于隐私接口：正式版要用户先在「隐私保护指引」上同意，否则相册会被平台拦下。 */
  choosePhoto() {
    this.setData({ error: "", privacyNeed: false });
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
          wx.showToast({ title: this.data.t.toastPhotoUpdated, icon: "success" });
          await this.load();
        } catch (err) {
          this.setData({ error: err.message });
        } finally {
          this.setData({ busy: false });
        }
      },
      // 以前没写这个回调：相册被平台拦下（没同意隐私指引、没给相册权限）时点头像一点反应都没有。
      fail: (err) => {
        const msg = String((err && err.errMsg) || "");
        if (msg.indexOf("cancel") >= 0) return;
        // 隐私保护指引没同意是一种提示，系统相册权限没给是另一种。
        if (/privacy|agreement|scope/i.test(msg)) {
          this.setData({ error: this.data.t.errorPrivacy, privacyNeed: true });
          return;
        }
        this.setData({ error: this.data.t.errorPhoto });
      },
    });
    // 先问一遍微信：这位会员到底同意过没有。没同意就把同意框调出来，
    // 同意后接着选照片——不然只会留下一句「请先同意隐私保护指引」，会员不知道去哪点。
    privacy.getPrivacySetting().then((state) => {
      if (!state.needAuthorization) { pick(); return; }
      privacy.authorize(
        () => pick(),
        () => this.setData({ error: this.data.t.errorPrivacy, privacyNeed: true }),
      );
    });
  },

  /** 会员点了「同意并继续」：再弹一次微信的同意框，通过了就接着选照片。 */
  agreePrivacy() {
    privacy.authorize(
      () => {
        this.setData({ privacyNeed: false, error: "" });
        wx.showToast({ title: this.data.t.privacyAgreed, icon: "none" });
        this.choosePhoto();
      },
      () => this.setData({ error: this.data.t.errorPrivacy, privacyNeed: true }),
    );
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
      wx.showToast({ title: this.data.t.toastCodeSent, icon: "none" });
      this.setData({ codeSent: true });
    } catch (err) {
      this.setData({ error: err.message });
    }
  },

  async sendNewCode() {
    if (!/^1[0-9]{10}$/.test(this.data.newPhone)) {
      this.setData({ error: this.data.t.errorPhone });
      return;
    }
    try {
      await request({ url: "/api/public/me/phone/code", method: "POST", data: { purpose: "new", phone: this.data.newPhone }, auth: true });
      wx.showToast({ title: this.data.t.toastCodeSent, icon: "none" });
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
      wx.showToast({ title: this.data.t.toastPhoneChanged, icon: "success" });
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
      wx.showModal({ title: this.data.t.modalCancelBooking, content: this.data.t.modalCancelBookingBodyShort, success: (res) => resolve(res.confirm) });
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

  copyBooking(event) {
    const id = Number(event.currentTarget.dataset.id);
    const booking = this.data.bookings.find((row) => row.id === id);
    if (!booking) return;
    const text = `${booking.courseName}\n${booking.session_date} ${booking.start_time}-${booking.end_time}\n${booking.teacherName} · ${booking.roomName}`;
    wx.setClipboardData({ data: text, success: () => wx.showToast({ title: this.data.t.copied, icon: "success" }) });
  },

  async openOrderCode(event) {
    const order = this.data.orders.find((row) => row.id === Number(event.currentTarget.dataset.id));
    if (!order || order.status !== "pending" || this.data.busy) return;
    this.setData({ busy: true, error: "" });
    try {
      const orderCodePath = await downloadBinary(`/api/public/orders/${order.id}/code.png`, `order-${order.id}-${Date.now()}.png`);
      this.setData({ orderCodePath, orderCodeOrder: order });
      cleanupQrFiles(orderCodePath);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  closeOrderCode() {
    this.setData({ orderCodePath: "", orderCodeOrder: null });
  },

  async cancelOrder(event) {
    const orderId = Number(event.currentTarget.dataset.id);
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: this.data.t.modalCancelOrder, content: this.data.t.modalCancelOrderBody, success: (res) => resolve(res.confirm) });
    });
    if (!confirmed) return;
    try {
      await request({ url: `/api/public/orders/${orderId}`, method: "DELETE", auth: true });
      wx.showToast({ title: this.data.t.toastCancelled, icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: this.data.t.modalCancelFailed, content: err.message, showCancel: false });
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
      title: this.data.t.modalSignOut,
      content: this.data.t.modalSignOutBody,
      success: (res) => {
        if (!res.confirm) return;
        clearToken();
        this.setData({ logged: false, member: null, cards: [], bookings: [], transactions: [], vouchers: [] });
      },
    });
  },
});
