const { request, getToken, clearToken } = require("../../utils/api");

// 「设置」页：场馆信息（地址可导航、电话可拨号）、软件版本信息与退出登录。
Page({
  data: {
    logged: false,
    venue: null,
    versionText: "开发版",
    envText: "开发版",
    error: "",
  },

  onShow() {
    this.setData({ logged: !!getToken() });
    this.loadVenue();
    this.loadVersion();
  },

  /** 场馆资料用轻量的 branding 接口，不拉 bootstrap 里的课程与产品。 */
  loadVenue() {
    request({ url: "/api/public/branding" })
      .then((res) => this.setData({ venue: (res && res.venue) || null }))
      .catch(() => this.setData({ venue: null }));
  },

  /** 版本信息取自微信：正式版显示版本号，开发与体验版显示环境名。 */
  loadVersion() {
    try {
      const info = wx.getAccountInfoSync ? wx.getAccountInfoSync() : null;
      const mini = (info && info.miniProgram) || {};
      const envMap = { develop: "开发版", trial: "体验版", release: "正式版" };
      this.setData({ versionText: mini.version || "开发版", envText: envMap[mini.envVersion] || "开发版" });
    } catch (err) {
      this.setData({ versionText: "开发版", envText: "开发版" });
    }
  },

  /** 点地址打开地图导航；后台没登记坐标时改为复制地址。 */
  openMap() {
    const venue = this.data.venue || {};
    const latitude = Number(venue.venue_latitude || 0);
    const longitude = Number(venue.venue_longitude || 0);
    if (!latitude || !longitude) {
      const address = venue.address || "";
      if (!address) {
        wx.showToast({ title: "场馆未登记地址", icon: "none" });
        return;
      }
      wx.setClipboardData({ data: address, success: () => wx.showToast({ title: "地址已复制，可粘贴到地图软件", icon: "none" }) });
      return;
    }
    wx.openLocation({
      latitude,
      longitude,
      name: venue.name || "场馆",
      address: venue.address || "",
      scale: 16,
      fail: () => wx.showToast({ title: "无法打开地图，请稍后重试", icon: "none" }),
    });
  },

  /** 点电话直接拨号。 */
  callVenue() {
    const venue = this.data.venue || {};
    const phone = venue.phone || "";
    if (!phone) {
      wx.showToast({ title: "场馆未登记电话", icon: "none" });
      return;
    }
    wx.makePhoneCall({ phoneNumber: phone, fail: () => wx.showToast({ title: "拨号已取消", icon: "none" }) });
  },

  goLogin() {
    wx.navigateTo({ url: "/pages/login/login" });
  },

  logout() {
    wx.showModal({
      title: "退出登录",
      content: "退出后需要重新用手机号登录。",
      success: (res) => {
        if (!res.confirm) return;
        clearToken();
        this.setData({ logged: false });
        wx.showToast({ title: "已退出登录", icon: "none" });
      },
    });
  },
});
