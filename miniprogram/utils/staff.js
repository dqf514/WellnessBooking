const { getStaffToken } = require("./api");

const ROLE_LABELS = { admin: "管理员", finance: "财务", frontdesk: "前台", teacher: "教练", viewer: "只读" };
const STATUS_LABELS = { booked: "待签到", checked_in: "已签到", completed: "已消课", cancelled: "已取消", no_show: "已爽约" };
const TYPE_LABELS = { group: "团课", private: "私教", assessment: "评估", workshop: "工作坊", training: "培训课", enterprise: "企业课", "5d": "5D 课程" };

function can(user, capability) {
  return !!(user && Array.isArray(user.capabilities) && user.capabilities.indexOf(capability) >= 0);
}

function canAny(user, capabilities) {
  return capabilities.some((item) => can(user, item));
}

function requireStaff() {
  if (getStaffToken()) return true;
  wx.navigateTo({ url: "/pages/staff-login/staff-login" });
  return false;
}

function roleLabel(user) {
  return ROLE_LABELS[(user && user.role) || ""] || "员工";
}

function bookingLabel(status) {
  return STATUS_LABELS[status] || status || "未知";
}

function typeLabel(type) {
  return TYPE_LABELS[type] || type || "课程";
}

function sessionView(row) {
  return Object.assign({}, row, {
    typeLabel: typeLabel(row.course && row.course.course_type),
    timeLabel: `${row.start_time}–${row.end_time}`,
    countLabel: `${row.booked_count || 0} / ${row.capacity || 0}`,
  });
}

function scanCode() {
  return new Promise((resolve, reject) => {
    wx.scanCode({
      onlyFromCamera: false,
      scanType: ["qrCode"],
      success(result) {
        const token = result && result.result;
        if (token) resolve(token);
        else reject(new Error("没有识别到二维码内容，请重试"));
      },
      fail(err) {
        const message = String((err && err.errMsg) || "");
        if (/cancel/i.test(message)) resolve("");
        else reject(new Error("无法打开扫码功能，请检查摄像头权限后重试"));
      },
    });
  });
}

function modalConfirm(title, content, confirmText) {
  return new Promise((resolve) => {
    wx.showModal({ title, content, confirmText: confirmText || "确认", success: (result) => resolve(!!result.confirm) });
  });
}

module.exports = { can, canAny, requireStaff, roleLabel, bookingLabel, typeLabel, sessionView, scanCode, modalConfirm };
