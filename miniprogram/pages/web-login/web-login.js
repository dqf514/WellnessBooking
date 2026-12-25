const { request, getToken } = require("../../utils/api");
const i18n = require("../../utils/i18n");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    t: {},
    ticket: "",
    logged: false,
    busy: false,
    confirmed: false,
    memberName: "",
    phoneTail: "",
    error: "",
  },

  onLoad(options) {
    this.setData({ ticket: (options && options.ticket) || "", t: i18n.dict(), logged: !!getToken() });
    i18n.applyChrome("nav_web_login");
  },

  onShow() {
    this.setData({ t: i18n.dict(), logged: !!getToken() });
    i18n.applyChrome("nav_web_login");
  },

  goLogin() {
    if (!this.data.ticket) {
      this.setData({ error: this.data.t.webLoginInvalid });
      return;
    }
    const redirect = `pages/web-login/web-login?ticket=${encodeURIComponent(this.data.ticket)}`;
    wx.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent(redirect)}` });
  },

  async confirm() {
    if (this.data.busy || this.data.confirmed) return;
    if (!this.data.logged) { this.goLogin(); return; }
    if (!this.data.ticket) {
      this.setData({ error: this.data.t.webLoginInvalid });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      const result = await request({
        url: "/api/public/auth/wechat/web/confirm",
        method: "POST",
        auth: true,
        data: { ticket: this.data.ticket },
      });
      this.setData({ confirmed: true, memberName: result.member_name || "", phoneTail: result.phone_tail || "" });
    } catch (err) {
      this.setData({ error: err.message, logged: !!getToken() });
    } finally {
      this.setData({ busy: false });
    }
  },

  cancel() {
    const pages = getCurrentPages();
    if (pages.length > 1) wx.navigateBack();
    else wx.switchTab({ url: "/pages/home/home" });
  },

  finish() {
    if (typeof wx.exitMiniProgram === "function") {
      wx.exitMiniProgram({ fail: () => this.cancel() });
      return;
    }
    this.cancel();
  },
});
