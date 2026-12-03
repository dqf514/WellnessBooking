const { request, setToken, setPhone, getPhone, getToken, getAppConfig } = require("../../utils/api");
const i18n = require("../../utils/i18n");
const privacy = require("../../utils/privacy");

const TAB_ROUTES = ["pages/home/home", "pages/schedule/schedule", "pages/me/me"];

/** wx.login 换 code：微信登录的第一步。 */
function wxLoginCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success(res) {
        if (res && res.code) resolve(res.code);
        else reject(new Error(i18n.t("errWxLogin")));
      },
      fail() {
        reject(new Error(i18n.t("errWxLogin")));
      },
    });
  });
}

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
    wechatAvailable: false,
    wechatTicket: "",
    wechatStep: "",
    wechatRaw: "",
    wechatHint: "",
  },

  onLoad(options) {
    const redirect = options.redirect ? decodeURIComponent(options.redirect) : "";
    this.setData({ phone: getPhone(), redirect, t: i18n.dict() });
    i18n.applyChrome("nav_login");
    if (getToken()) this.leave();
    this.loadAppConfig();
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_login");
  },

  onUnload() {
    if (this.timer) clearInterval(this.timer);
  },

  /** 后台是否开放了微信登录（没配小程序 AppID 就不显示微信入口）。 */
  async loadAppConfig() {
    try {
      const config = await getAppConfig();
      this.setData({ wechatAvailable: !!(config && config.wechat_login) });
    } catch (err) {
      // 拿不到开关就只留手机号验证码登录，不打扰会员。
    }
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

  /** 微信一键登录：已绑过手机号的直接登录，没绑的引导授权手机号。 */
  async wechatLogin() {
    if (this.data.submitting) return;
    this.setData({ submitting: true, error: "", message: "", devCode: "", devCodeText: "", wechatRaw: "", wechatHint: "" });
    try {
      const code = await wxLoginCode();
      const result = await request({ url: "/api/public/auth/wechat/login", method: "POST", data: { code } });
      if (result && result.access_token) {
        this.finish(result.access_token, result.member && result.member.phone);
        return;
      }
      this.setData({ wechatTicket: (result && result.ticket) || "", wechatStep: "bind" });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ submitting: false });
    }
  },

  /** 用户点了「授权手机号」按钮：拿授权码换手机号并绑定到会员档案。 */
  async onGetPhoneNumber(event) {
    if (this.data.submitting) return;
    const detail = (event && event.detail) || {};
    const errMsg = String(detail.errMsg || "");
    const code = detail.code || "";
    // 老版本的微信只给加密包（encryptedData + iv），由服务端用 session_key 解出手机号。
    const encryptedData = detail.encryptedData || "";
    const iv = detail.iv || "";
    // 微信的原始提示直接显示出来：不同机型/基础库的文案差很多，截图给场馆就能定位。
    const raw = [errMsg, detail.errCode ? `errno:${detail.errCode}` : ""].filter(Boolean).join(" ");
    if (!code && !encryptedData) {
      // 没拿到授权码：说清楚是哪一类问题，并把微信的原始提示报给后台记进操作日志。
      const hint = this.classifyPhoneError(errMsg);
      this.setData({
        error: hint.text,
        wechatStep: "bind",
        wechatRaw: raw ? `${this.data.t.loginWechatRawPrefix}${raw}` : "",
        wechatHint: hint.hint || "",
      });
      this.reportPhoneIssue(/deny|cancel/i.test(errMsg) ? "client_denied" : "client_no_code", raw);
      // 隐私保护指引没同意时，先让微信把协议弹出来，用户同意后再点一次就能拿到手机号。
      if (/privacy|agreement|scope/i.test(errMsg) && typeof wx.requirePrivacyAuthorize === "function") {
        wx.requirePrivacyAuthorize({
          success: () => this.setData({ message: this.data.t.loginWechatPrivacyOk }),
          fail: () => {},
        });
      }
      return;
    }
    this.setData({ submitting: true, error: "", message: "", wechatRaw: "", wechatHint: "" });
    try {
      const result = await request({
        url: "/api/public/auth/wechat/bind-phone",
        method: "POST",
        data: { ticket: this.data.wechatTicket, code, encrypted_data: encryptedData, iv, client_msg: errMsg },
      });
      this.finish(result.access_token, result.member && result.member.phone);
    } catch (err) {
      this.setData({ error: err.message, wechatStep: "bind", wechatRaw: raw ? `${this.data.t.loginWechatRawPrefix}${raw}` : "" });
      this.reportPhoneIssue("bind_failed", `${errMsg} | ${err.message}`);
    } finally {
      this.setData({ submitting: false });
    }
  },

  /**
   * 微信授权失败的原因分类：不同基础库的 errMsg 文案略有差异，按关键词归类。
   * 返回 {text, hint}：text 是给会员看的原因，hint 是可以照着做的下一步。
   */
  classifyPhoneError(errMsg) {
    const msg = String(errMsg || "");
    const t = this.data.t;
    if (/no permission/i.test(msg)) return { text: t.loginWechatNoPermission, hint: "" };
    if (/quota|limit|上限|次数/i.test(msg)) return { text: t.loginWechatQuota, hint: "" };
    if (/privacy|agreement|scope/i.test(msg)) return { text: t.loginWechatPrivacy, hint: t.loginWechatPrivacyHint };
    if (/deny|cancel/i.test(msg)) return { text: t.loginWechatDenied, hint: t.loginWechatDeniedHint };
    if (/system error/i.test(msg)) return { text: t.loginWechatSystemError, hint: "" };
    return { text: t.loginWechatNoCode, hint: "" };
  },

  /** 页面底部的「隐私保护指引」：打开平台的隐私协议页。 */
  openPrivacy() {
    privacy.openContract(() => wx.showToast({ title: this.data.t.privacyContractFailed, icon: "none" }));
  },

  /** 把客户端看到的原始报错报给后台，场馆可以在操作日志里查到。 */
  reportPhoneIssue(stage, message) {
    request({ url: "/api/public/auth/wechat/report", method: "POST", data: { stage, message } }).catch(() => {});
  },

  finish(token, phone) {
    setToken(token);
    if (phone) setPhone(phone);
    this.setData({ wechatStep: "" });
    wx.showToast({ title: this.data.t.loginSuccess, icon: "success" });
    setTimeout(() => this.leave(), 600);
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
