const { request, setToken, setPhone, getPhone, getToken } = require("../../utils/api");

const TAB_ROUTES = ["pages/home/home", "pages/schedule/schedule", "pages/me/me"];

Page({
  data: {
    phone: "",
    code: "",
    sending: false,
    submitting: false,
    cooldown: 0,
    error: "",
    message: "",
    devCode: "",
    redirect: "",
  },

  onLoad(options) {
    const redirect = options.redirect ? decodeURIComponent(options.redirect) : "";
    this.setData({ phone: getPhone(), redirect });
    if (getToken()) this.leave();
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
      this.setData({ error: "请输入正确的手机号" });
      return;
    }
    this.setData({ sending: true, error: "", message: "", devCode: "" });
    try {
      const result = await request({ url: "/api/public/auth/send-code", method: "POST", data: { phone } });
      // 后台未接短信通道时，验证码会直接回传（开发模式），这里如实显示出来，方便测试。
      this.setData({ message: result.message || "验证码已发送", devCode: result.dev_code || "" });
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
      this.setData({ error: "请输入正确的手机号" });
      return;
    }
    if (!/^\d{4,6}$/.test(code)) {
      this.setData({ error: "请输入短信验证码" });
      return;
    }
    this.setData({ submitting: true, error: "", message: "" });
    try {
      const result = await request({ url: "/api/public/auth/login", method: "POST", data: { phone, code } });
      setToken(result.access_token);
      setPhone(phone);
      wx.showToast({ title: "登录成功", icon: "success" });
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
