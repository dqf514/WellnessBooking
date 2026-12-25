const { request, getStaffToken, setStaffSession } = require("../../utils/api");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: { phone: "", code: "", busy: false, sending: false, cooldown: 0, error: "", message: "", devHint: "" },

  onLoad() {
    if (getStaffToken()) {
      wx.redirectTo({ url: "/pages/staff/staff" });
    }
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
    if (!/^1[0-9]{10}$/.test(this.data.phone)) {
      this.setData({ error: "请输入员工账号绑定的 11 位手机号" });
      return;
    }
    this.setData({ sending: true, error: "", message: "", devHint: "" });
    try {
      const result = await request({ url: "/api/auth/sms/send-code", method: "POST", data: { phone: this.data.phone } });
      this.setData({ message: "验证码已发送，5 分钟内有效", devHint: result.dev_mode ? "本地开发模式的验证码写在后端 backend/data/dev-sms.log" : "" });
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
      const cooldown = this.data.cooldown - 1;
      this.setData({ cooldown });
      if (cooldown <= 0) {
        clearInterval(this.timer);
        this.timer = null;
      }
    }, 1000);
  },

  async login() {
    if (this.data.busy) return;
    if (!/^1[0-9]{10}$/.test(this.data.phone) || !/^\d{4,6}$/.test(this.data.code)) {
      this.setData({ error: "请输入绑定手机号和收到的验证码" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      const result = await request({ url: "/api/auth/login-sms", method: "POST", data: { phone: this.data.phone, code: this.data.code } });
      setStaffSession(result.access_token, result.user);
      wx.showToast({ title: "员工登录成功", icon: "success" });
      setTimeout(() => wx.redirectTo({ url: "/pages/staff/staff" }), 350);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },
});
