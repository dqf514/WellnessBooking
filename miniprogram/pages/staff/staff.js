const { staffRequest, getStaffToken, getStaffUser, setStaffSession, clearStaffToken } = require("../../utils/api");
const staff = require("../../utils/staff");

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    user: null,
    roleName: "",
    sessions: [],
    loading: true,
    error: "",
    canCheckIn: false,
    canManage: false,
    canMembers: false,
    canRetail: false,
    totalBookings: 0,
  },

  onShow() {
    if (!staff.requireStaff()) return;
    const cached = getStaffUser();
    this.setData({ user: cached, roleName: staff.roleLabel(cached) });
    this.load();
  },

  onPullDownRefresh() {
    this.load().finally(() => wx.stopPullDownRefresh());
  },

  async load() {
    if (!getStaffToken()) return;
    this.setData({ loading: true, error: "" });
    try {
      const result = await staffRequest({ url: "/api/staff/workbench" });
      const user = result.user;
      setStaffSession(getStaffToken(), user);
      const sessions = (result.sessions || []).map(staff.sessionView);
      this.setData({
        user,
        roleName: staff.roleLabel(user),
        sessions,
        totalBookings: sessions.reduce((sum, item) => sum + (item.booked_count || 0), 0),
        canCheckIn: staff.canAny(user, ["bookings.write", "checkin.write"]),
        canManage: staff.can(user, "bookings.write"),
        canMembers: staff.can(user, "members.view"),
        canRetail: staff.can(user, "retail.view"),
      });
    } catch (err) {
      this.setData({ error: err.message });
      if (!getStaffToken()) staff.requireStaff();
    } finally {
      this.setData({ loading: false });
    }
  },

  openScan(event) {
    const sessionId = Number((event.currentTarget.dataset || {}).sessionId || 0);
    wx.navigateTo({ url: `/pages/staff-scan/staff-scan?mode=checkin${sessionId ? `&session_id=${sessionId}` : ""}` });
  },

  openRedeem() {
    wx.navigateTo({ url: "/pages/staff-scan/staff-scan?mode=redeem" });
  },

  openSession(event) {
    wx.navigateTo({ url: `/pages/staff-session/staff-session?id=${event.currentTarget.dataset.id}` });
  },

  openMembers() {
    wx.navigateTo({ url: "/pages/staff-members/staff-members" });
  },

  openRetail() {
    wx.navigateTo({ url: "/pages/staff-retail/staff-retail" });
  },

  async logout() {
    if (!(await staff.modalConfirm("退出员工账号？", "仅退出员工工作台，不会退出当前会员账号。", "退出"))) return;
    clearStaffToken();
    wx.navigateBack({ delta: 1, fail: () => wx.switchTab({ url: "/pages/settings/settings" }) });
  },
});
