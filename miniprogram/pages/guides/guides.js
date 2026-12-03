const { request, absolute } = require("../../utils/api");
const i18n = require("../../utils/i18n");

Page({
  data: {
    t: {},
    teachers: [],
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
          bioLabel: i18n.pick(row.bio, row.bio_en),
          specialtyList: (specialties || "").split(/[、,，]/).filter((item) => item.trim()),
        };
      });
      this.setData({ teachers });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  /** 点「详情」：把该引导者放进 current，底部弹出详情面板。 */
  pick(event) {
    const id = Number(event.currentTarget.dataset.id);
    const teacher = this.data.teachers.find((row) => row.id === id);
    if (!teacher) return;
    this.setData({ current: teacher });
  },

  /** 点遮罩或「关闭」：收起详情面板。 */
  close() {
    this.setData({ current: null });
  },

  /** 详情面板内部点击：吃掉事件，避免冒泡到遮罩把面板关掉。 */
  noop() {},

  callTeacher(event) {
    const phone = event.currentTarget.dataset.phone;
    if (!phone) return;
    wx.makePhoneCall({ phoneNumber: phone });
  },
});
