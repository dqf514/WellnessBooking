const { request, getToken, clearToken, getStaffToken, getStaffUser } = require("../../utils/api");
const i18n = require("../../utils/i18n");

function wechatLoginCode() {
  return new Promise((resolve, reject) => {
    wx.login({ success: (result) => result.code ? resolve(result.code) : reject(new Error("微信身份验证失败")), fail: () => reject(new Error("微信身份验证失败")) });
  });
}

// 「设置」页：场馆信息（地址可导航、电话可拨号）、语言切换、软件版本信息与退出登录。
Page({
  data: {
    t: {},
    logged: false,
    venue: null,
    venueName: "",
    venueAddress: "",
    versionText: "",
    envText: "",
    lang: "zh",
    error: "",
    staffUser: null,
    notificationItems: [],
    notifyBusy: false,
  },

  onShow() {
    const t = i18n.dict();
    this.setData({ t, lang: i18n.getLang(), logged: !!getToken(), staffUser: getStaffToken() ? getStaffUser() : null });
    i18n.applyChrome("nav_settings");
    // 自定义底部导航：告诉它现在选中第几个。
    const bar = typeof this.getTabBar === "function" ? this.getTabBar() : null;
    if (bar) bar.setData({ selected: 3, t });
    this.loadVenue();
    this.loadVersion();
    if (getToken()) this.loadNotifications();
    else this.setData({ notificationItems: [] });
  },

  /** 场馆资料用轻量的 branding 接口，不拉 bootstrap 里的课程与产品。 */
  loadVenue() {
    request({ url: "/api/public/branding" })
      .then((res) => {
        const venue = (res && res.venue) || null;
        this.setData({ venue, venueName: this.venueName(venue), venueAddress: this.venueAddress(venue) });
      })
      .catch(() => this.setData({ venue: null, venueName: "", venueAddress: "" }));
  },

  /** 场馆名与地址都有中英两份，英文语言下优先取英文。 */
  venueName(venue) {
    return venue ? i18n.pick(venue.name, venue.name_en) : "";
  },

  venueAddress(venue) {
    return venue ? i18n.pick(venue.address, venue.address_en) : "";
  },

  /** 版本信息取自微信：正式版显示版本号，开发与体验版显示环境名。 */
  loadVersion() {
    const t = this.data.t;
    try {
      const info = wx.getAccountInfoSync ? wx.getAccountInfoSync() : null;
      const mini = (info && info.miniProgram) || {};
      const envMap = { develop: t.envDevelop, trial: t.envTrial, release: t.envRelease };
      this.setData({ versionText: mini.version || t.envDevelop, envText: envMap[mini.envVersion] || t.envDevelop });
    } catch (err) {
      this.setData({ versionText: t.envDevelop, envText: t.envDevelop });
    }
  },

  /** 切换语言：立刻落盘、刷新本页文案，并同步改写标签栏与导航标题。 */
  changeLang(event) {
    const lang = event.currentTarget.dataset.lang === "en" ? "en" : "zh";
    if (lang === this.data.lang) return;
    i18n.setLang(lang);
    const t = i18n.dict();
    this.setData({ t, lang, venueName: this.venueName(this.data.venue), venueAddress: this.venueAddress(this.data.venue) });
    i18n.applyChrome("nav_settings");
    // 底部导航是自定义的，标签文字也要跟着语言换。
    const bar = typeof this.getTabBar === "function" ? this.getTabBar() : null;
    if (bar) bar.setData({ t });
    this.loadVersion();
    wx.showToast({ title: lang === "en" ? "English" : "中文", icon: "none" });
  },

  /** 点地址打开地图导航；后台没登记坐标时改为复制地址。 */
  openMap() {
    const venue = this.data.venue || {};
    const latitude = Number(venue.venue_latitude || 0);
    const longitude = Number(venue.venue_longitude || 0);
    const address = i18n.pick(venue.address, venue.address_en);
    if (!latitude || !longitude) {
      if (!address) {
        wx.showToast({ title: this.data.t.toastNoAddress, icon: "none" });
        return;
      }
      wx.setClipboardData({ data: address, success: () => wx.showToast({ title: this.data.t.toastAddressCopied, icon: "none" }) });
      return;
    }
    wx.openLocation({
      latitude,
      longitude,
      name: this.data.venueName || this.data.t.venue,
      address,
      scale: 16,
      fail: () => wx.showToast({ title: this.data.t.toastMapFailed, icon: "none" }),
    });
  },

  /** 点电话直接拨号。 */
  callVenue() {
    const venue = this.data.venue || {};
    const phone = venue.phone || "";
    if (!phone) {
      wx.showToast({ title: this.data.t.toastNoPhone, icon: "none" });
      return;
    }
    wx.makePhoneCall({ phoneNumber: phone, fail: () => wx.showToast({ title: this.data.t.toastCallCancelled, icon: "none" }) });
  },

  goLogin() {
    wx.navigateTo({ url: "/pages/login/login" });
  },

  goStaff() {
    wx.navigateTo({ url: getStaffToken() ? "/pages/staff/staff" : "/pages/staff-login/staff-login" });
  },

  async loadNotifications() {
    try {
      const result = await request({ url: "/api/public/me/notification-options", auth: true });
      const labels = { booking: this.data.t.notifyKindBooking, cancel: this.data.t.notifyKindCancel, reminder: this.data.t.notifyKindReminder, card_expiry: this.data.t.notifyKindCard };
      this.setData({ notificationItems: (result.items || []).map((item) => Object.assign({}, item, { label: labels[item.kind] || item.label })) });
    } catch (err) {
      this.setData({ notificationItems: [] });
    }
  },

  async requestNotifications() {
    if (this.data.notifyBusy) return;
    const configured = this.data.notificationItems.filter((item) => item.configured && item.template_id);
    if (!configured.length) {
      this.setData({ error: this.data.t.notifyNotConfigured });
      return;
    }
    this.setData({ notifyBusy: true, error: "" });
    const accepted = [];
    try {
      for (let index = 0; index < configured.length; index += 3) {
        const group = configured.slice(index, index + 3);
        const result = await new Promise((resolve, reject) => {
          wx.requestSubscribeMessage({ tmplIds: group.map((item) => item.template_id), success: resolve, fail: reject });
        });
        group.forEach((item) => {
          if (result[item.template_id] === "accept") accepted.push({ kind: item.kind, template_id: item.template_id });
        });
      }
      if (accepted.length) {
        const wechatCode = await wechatLoginCode();
        await request({ url: "/api/public/me/subscriptions", method: "POST", data: { subscriptions: accepted, request_id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`, wechat_code: wechatCode }, auth: true });
      }
      wx.showToast({ title: accepted.length ? this.data.t.notifyAuthorized : this.data.t.notifyDeclined, icon: "none" });
      await this.loadNotifications();
    } catch (err) {
      this.setData({ error: err.errMsg ? this.data.t.notifyFailed : err.message });
    } finally {
      this.setData({ notifyBusy: false });
    }
  },

  logout() {
    wx.showModal({
      title: this.data.t.modalSignOut,
      content: this.data.t.modalSignOutBody,
      success: (res) => {
        if (!res.confirm) return;
        clearToken();
        this.setData({ logged: false });
        wx.showToast({ title: this.data.t.toastSignedOut, icon: "none" });
      },
    });
  },
});
