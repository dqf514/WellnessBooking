const { request, absolute } = require("../../utils/api");
const format = require("../../utils/format");
const i18n = require("../../utils/i18n");

Page({
  data: {
    t: {},
    teachers: [],
    courses: [],
    current: null,
    loading: true,
    error: "",
  },

  onShow() {
    this.setData({ t: i18n.dict() });
    i18n.applyChrome("nav_guides");
    this.load();
  },

  async load() {
    this.setData({ loading: true, error: "" });
    try {
      const boot = await request({ url: "/api/public/bootstrap" });
      const teachers = (boot.teachers || []).map((row) => {
        const specialties = i18n.pick(row.specialties, row.specialties_en);
        return {
          ...row,
          teacherName: i18n.pick(row.name, row.name_en),
          photoUrl: row.image_url ? absolute(row.image_url) : "",
          specialtiesLabel: specialties,
          bioLabel: i18n.pick(row.bio, row.bio_en),
          specialtyList: (specialties || "").split(/[、,，]/).filter((item) => item.trim()),
        };
      });
      // bootstrap 会把所有课程一次性下发，这里只展示会员能自己预约的团课。
      const courses = (boot.courses || [])
        .filter((row) => row.course_type === "group")
        .map((row) => ({
          ...row,
          courseName: i18n.pick(row.name, row.name_en),
          descriptionLabel: i18n.pick(row.description, row.description_en),
          typeLabel: format.courseTypeLabel(row.course_type),
        }));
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
