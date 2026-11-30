const { request, absolute } = require("../../utils/api");

Page({
  data: {
    teachers: [],
    courses: [],
    current: null,
    loading: true,
    error: "",
  },

  onShow() {
    this.load();
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const boot = await request({ url: "/api/public/bootstrap" });
      const teachers = (boot.teachers || []).map((row) => ({
        ...row,
        photoUrl: row.image_url ? absolute(row.image_url) : "",
        specialtyList: (row.specialties || "").split(/[、,，]/).filter((item) => item.trim()),
      }));
      // bootstrap 会把所有课程一次性下发，这里只展示会员能自己预约的团课。
      const courses = (boot.courses || []).filter((row) => row.course_type === "group");
      this.setData({ teachers, courses });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  pick(event) {
    const id = Number(event.currentTarget.dataset.id);
    const teacher = this.data.teachers.find((row) => row.id === id);
    if (!teacher) return;
    this.setData({ current: teacher });
  },

  close() {
    this.setData({ current: null });
  },

  callTeacher(event) {
    const phone = event.currentTarget.dataset.phone;
    if (!phone) return;
    wx.makePhoneCall({ phoneNumber: phone });
  },
});
