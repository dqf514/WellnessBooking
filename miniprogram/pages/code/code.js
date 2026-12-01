const { request, downloadBinary, getToken } = require("../../utils/api");
const i18n = require("../../utils/i18n");

Page({
  data: {
    t: {},
    imagePath: "",
    countdown: 0,
    loading: false,
    error: "",
    tip: "",
  },

  onShow() {
    const t = i18n.dict();
    this.setData({ t, tip: t.codeTip });
    i18n.applyChrome("nav_code");
    this.visible = true;
    if (!getToken()) {
      wx.navigateTo({ url: "/pages/login/login?redirect=pages/code/code" });
      return;
    }
    this.refresh();
  },

  onHide() {
    this.visible = false;
    this.clearTimer();
  },

  onUnload() {
    this.visible = false;
    this.clearTimer();
  },

  clearTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  },

  /** 取一个新签到码，并把后端画好的二维码图片拉下来显示。 */
  async refresh() {
    if (this.data.loading) return;
    this.setData({ loading: true, error: "" });
    try {
      const code = await request({ url: "/api/public/me/check-in-code", auth: true });
      this.seq = (this.seq || 0) + 1;
      const imagePath = await downloadBinary("/api/public/me/check-in-code.png", `checkin-${this.seq}.png`, { "X-Check-In-Token": code.token });
      this.setData({ imagePath });
      if (this.visible) this.startCountdown(code);
    } catch (err) {
      this.setData({ error: err.message });
      if (!getToken()) {
        this.clearTimer();
        wx.navigateTo({ url: "/pages/login/login?redirect=pages/code/code" });
      }
    } finally {
      this.setData({ loading: false });
    }
  },

  /** 倒计时到 0 就自动换一张，签到码 60 秒过期、30 秒后建议刷新。 */
  startCountdown(code) {
    this.clearTimer();
    const expiresAt = Number(code.expires_at || 0);
    const tick = () => {
      const left = Math.max(0, expiresAt - Math.floor(Date.now() / 1000));
      this.setData({ countdown: left });
      if (left <= 0) {
        this.clearTimer();
        this.refresh();
      }
    };
    tick();
    this.timer = setInterval(tick, 1000);
  },

  manualRefresh() {
    this.refresh();
  },
});
