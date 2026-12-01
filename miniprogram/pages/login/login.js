const { request, setToken, setPhone, getPhone, getToken } = require("../../utils/api");
const i18n = require("../../utils/i18n");

const TAB_ROUTES = ["pages/home/home", "pages/schedule/schedule", "pages/me/me"];

Page({
  data: {
    t: {},
    phone: "",
    code: "",
    sending: false,
    submitting: false,
    cooldown: 0,
    error: "",
    message: "",
    devCode: "",
    devCodeText: "",
    redirect: "",
  },

  onLoad(options) {
    const redirect = options.redirect ? decodeURIComponent(options.redirect) : "";
    this.setData({ phone: getPhone(), redirect, t: i18n.dict() });
    i18n.applyChrome("nav_login");
    if (getToken()) this.leave();
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_login");
  },

  onUnload() {
    if (this.timer) clearInterval(this.timer);
  },

  onPhoneInput(event) {
    this.setData({ phone: event.detail.value.replace(/\D/g, ""), error: "" });
  },

  onCodeInput(event) {
    this.setData({ code: event.detail.value.replace(/\D/g, ""), error: "" });
  },

  async sendCode() {
    if (this.data.sending || this.data.cooldown > 0) return;
    const phone = this.data.phone;
    if (!/^1[0-9]{10}$/.test(phone)) {
      this.setData({ error: this.data.t.loginErrorPhone });
      return;
    }
    this.setData({ sending: true, error: "", message: "", devCode: "", devCodeText: "" });
    try {
      const result = await request({ url: "/api/public/auth/send-code", method: "POST", data: { phone } });
      // 后台未接短信通道时，验证码会直接回传（开发模式），这里如实显示出来，方便测试。
      const devCode = result.dev_code || "";
      this.setData({
        message: this.data.t.loginCodeSent,
        devCode,
        devCodeText: devCode ? `${this.data.t.loginDevCode}${devCode}${this.data.t.loginDevCodeEnd}` : "",
      });
      this.startCooldown();
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ sending: false });
    }
  },

  startCooldown() {
    if (this.timer) clearInterval(this.timer);
    this.setData({ cooldown: 60 });
    this.timer = setInterval(() => {
      const left = this.data.cooldown - 1;
      this.setData({ cooldown: left });
      if (left <= 0 && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }, 1000);
  },

  async login() {
    if (this.data.submitting) return;
    const phone = this.data.phone;
    const code = this.data.code;
    if (!/^1[0-9]{10}$/.test(phone)) {
      this.setData({ error: this.data.t.loginErrorPhone });
      return;
    }
    if (!/^\d{4,6}$/.test(code)) {
      this.setData({ error: this.data.t.loginErrorCode });
      return;
    }
    this.setData({ submitting: true, error: "", message: "" });
    try {
      const result = await request({ url: "/api/public/auth/login", method: "POST", data: { phone, code } });
      setToken(result.access_token);
      setPhone(phone);
      wx.showToast({ title: this.data.t.loginSuccess, icon: "success" });
      setTimeout(() => this.leave(), 600);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ submitting: false });
    }
  },

  leave() {
    const redirect = this.data.redirect;
    if (redirect && TAB_ROUTES.indexOf(redirect) >= 0) {
      wx.switchTab({ url: `/${redirect}` });
      return;
    }
    const pages = getCurrentPages();
    if (pages.length > 1) {
      wx.navigateBack();
      return;
    }
    wx.switchTab({ url: "/pages/home/home" });
  },
});
