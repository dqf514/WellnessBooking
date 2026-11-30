const { request, getToken, requireLogin } = require("../../utils/api");
const format = require("../../utils/format");

Page({
  data: {
    venue: null,
    todayLabel: "",
    sessions: [],
    bookings: [],
    logged: false,
    loading: true,
    error: "",
    message: "",
  },

  onShow() {
    this.load();
  },

  onPullDownRefresh() {
    this.load().then(() => wx.stopPullDownRefresh());
  },

  async load() {
    const logged = !!getToken();
    this.setData({ logged, loading: true, error: "" });
    const today = format.today();
    try {
      const [boot, sessions] = await Promise.all([
        request({ url: "/api/public/bootstrap" }),
        request({ url: `/api/public/sessions?date_from=${today}&date_to=${today}&course_type=group` }),
      ]);
      this.setData({
        venue: boot.venue,
        sessions: sessions.items || [],
        todayLabel: format.dateLabel(today),
      });
      if (logged) {
        const me = await request({ url: "/api/public/me", auth: true });
        const bookings = (me.bookings || []).filter((item) => item.status === "booked").slice(0, 3);
        this.setData({ bookings });
      } else {
        this.setData({ bookings: [] });
      }
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  async book(event) {
    const sessionId = Number(event.currentTarget.dataset.id);
    if (!requireLogin("pages/home/home")) return;
    try {
      await request({ url: "/api/public/bookings", method: "POST", data: { session_id: sessionId }, auth: true });
      wx.showToast({ title: "预约成功", icon: "success" });
      await this.load();
    } catch (err) {
      wx.showModal({ title: "预约失败", content: err.message, showCancel: false });
    }
  },

  async cancelBooking(event) {
    const bookingId = Number(event.currentTarget.dataset.id);
    const confirmed = await new Promise((resolve) => {
      wx.showModal({ title: "取消预约", content: "确定要取消这节课吗？取消后席位会释放给其他会员。", success: (res) => resolve(res.confirm) });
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

  callVenue() {
    const phone = this.data.venue && this.data.venue.phone;
    if (!phone) {
      wx.showToast({ title: "场馆未登记电话", icon: "none" });
      return;
    }
    wx.makePhoneCall({ phoneNumber: phone });
  },

  openSchedule() {
    wx.switchTab({ url: "/pages/schedule/schedule" });
  },

  openCode() {
    wx.navigateTo({ url: "/pages/code/code" });
  },

  openCards() {
    wx.navigateTo({ url: "/pages/cards/cards" });
  },

  openGuides() {
    wx.navigateTo({ url: "/pages/guides/guides" });
  },

  openMe() {
    wx.switchTab({ url: "/pages/me/me" });
  },
});
