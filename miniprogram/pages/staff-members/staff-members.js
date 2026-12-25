const { staffRequest, getStaffUser, absolute } = require("../../utils/api");
const staff = require("../../utils/staff");
const format = require("../../utils/format");

const CARD_LABELS = { active: "正常", pending: "待开卡", frozen: "请假/停卡中", expired: "已过期", used_up: "已用完" };
const RECORD_LABELS = { pt_diary: "私教训练", note: "跟进备注", assessment: "体测评估" };

Page({
  onShareAppMessage() {
    return { title: "音昱 Wellness · 身心预约", path: "/pages/home/home" };
  },

  data: {
    memberId: 0,
    keyword: "",
    members: [],
    detail: null,
    loading: false,
    busy: false,
    error: "",
    message: "",
    canCreate: false,
    canRecords: false,
    createOpen: false,
    newName: "",
    newNameEn: "",
    newPhone: "",
    recordOpen: false,
    recordId: 0,
    recordType: "pt_diary",
    recordTitle: "",
    recordContent: "",
    recordDate: "",
  },

  onLoad(options) {
    const user = getStaffUser();
    this.setData({ memberId: Number(options.id || 0), canCreate: staff.can(user, "members.write"), canRecords: staff.can(user, "records.write") });
    this.openAfterLoad = options.record === "1";
  },

  onShow() {
    if (!staff.requireStaff()) return;
    if (this.data.memberId) this.loadDetail(this.data.memberId);
    else this.search();
  },

  onKeyword(event) {
    this.setData({ keyword: event.detail.value });
  },

  async search() {
    this.setData({ loading: true, error: "", detail: null, memberId: 0 });
    try {
      const result = await staffRequest({ url: `/api/staff/members?q=${encodeURIComponent(this.data.keyword.trim())}` });
      this.setData({ members: result.items || [] });
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  openMember(event) {
    const id = Number(event.currentTarget.dataset.id);
    this.setData({ memberId: id });
    this.loadDetail(id);
  },

  backToList() {
    this.setData({ detail: null, memberId: 0, error: "", message: "" });
    this.search();
  },

  async loadDetail(id) {
    this.setData({ loading: true, error: "", message: "" });
    try {
      const detail = await staffRequest({ url: `/api/staff/members/${id}` });
      detail.member.photo_url = absolute(detail.member.photo_url);
      detail.member.initial = (detail.member.name || "员").slice(0, 1);
      detail.cards = (detail.cards || []).map((item) => Object.assign({}, item, { statusLabel: CARD_LABELS[item.display_status] || item.display_status }));
      detail.records = (detail.records || []).map((item) => Object.assign({}, item, { typeLabel: RECORD_LABELS[item.record_type] || "跟进记录" }));
      this.setData({ detail, memberId: id });
      if (this.openAfterLoad) {
        this.openAfterLoad = false;
        this.openRecord();
      }
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ loading: false });
    }
  },

  openCreate() {
    this.setData({ createOpen: true, newName: "", newNameEn: "", newPhone: "", error: "" });
  },

  closeCreate() {
    this.setData({ createOpen: false });
  },

  onNewName(event) {
    this.setData({ newName: event.detail.value });
  },

  onNewNameEn(event) {
    this.setData({ newNameEn: event.detail.value });
  },

  onNewPhone(event) {
    this.setData({ newPhone: event.detail.value.replace(/\D/g, "") });
  },

  async createMember() {
    if (!this.data.newName.trim() || !/^1[0-9]{10}$/.test(this.data.newPhone)) {
      this.setData({ error: "请填写会员姓名和正确的 11 位手机号" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      const result = await staffRequest({ url: "/api/staff/members", method: "POST", data: { name: this.data.newName, name_en: this.data.newNameEn, phone: this.data.newPhone } });
      this.setData({ createOpen: false, message: "会员建档成功" });
      await this.loadDetail(result.id);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  openRecord(event) {
    const id = Number((event && event.currentTarget.dataset.id) || 0);
    const record = id ? (this.data.detail.records || []).find((item) => item.id === id) : null;
    this.setData({ recordOpen: true, recordId: id, recordType: record && record.record_type !== "assessment" ? record.record_type : "pt_diary", recordTitle: record ? record.title : "", recordContent: record ? record.content : "", recordDate: record ? record.record_date : format.today(), error: "" });
  },

  closeRecord() {
    this.setData({ recordOpen: false, recordId: 0 });
  },

  onRecordType(event) {
    this.setData({ recordType: Number(event.detail.value) === 0 ? "pt_diary" : "note" });
  },

  onRecordTitle(event) {
    this.setData({ recordTitle: event.detail.value });
  },

  onRecordContent(event) {
    this.setData({ recordContent: event.detail.value });
  },

  async saveRecord() {
    if (!this.data.recordTitle.trim() || !this.data.recordContent.trim()) {
      this.setData({ error: "请填写记录标题和详细内容" });
      return;
    }
    this.setData({ busy: true, error: "" });
    try {
      const payload = { record_type: this.data.recordType, title: this.data.recordTitle, content: this.data.recordContent, record_date: this.data.recordDate };
      await staffRequest({ url: this.data.recordId ? `/api/staff/records/${this.data.recordId}` : `/api/staff/members/${this.data.memberId}/records`, method: this.data.recordId ? "PATCH" : "POST", data: payload });
      this.setData({ recordOpen: false, recordId: 0, message: "私教 / 跟进记录已保存" });
      await this.loadDetail(this.data.memberId);
    } catch (err) {
      this.setData({ error: err.message });
    } finally {
      this.setData({ busy: false });
    }
  },

  noop() {},
});
