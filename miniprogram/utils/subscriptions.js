const { request } = require("./api");

const ACCEPTED = ["accept", "acceptWithAudio", "acceptWithAlert"];

function loadOptions() {
  return request({ url: "/api/public/me/notification-options", auth: true })
    .then((result) => result.items || [])
    .catch(() => []);
}

function wechatLoginCode() {
  return new Promise((resolve, reject) => {
    wx.login({
      success: (result) => result.code ? resolve(result.code) : reject(new Error("微信身份验证失败")),
      fail: () => reject(new Error("微信身份验证失败")),
    });
  });
}

function authorize(items, kinds) {
  const selected = (items || []).filter((item) => kinds.includes(item.kind) && item.configured && item.template_id);
  if (!selected.length || typeof wx.requestSubscribeMessage !== "function") return Promise.resolve([]);
  return new Promise((resolve) => {
    try {
      wx.requestSubscribeMessage({
        tmplIds: selected.map((item) => item.template_id),
        success: (result) => resolve(selected.filter((item) => ACCEPTED.includes(result[item.template_id])).map((item) => ({ kind: item.kind, template_id: item.template_id }))),
        fail: () => resolve([]),
      });
    } catch (err) {
      resolve([]);
    }
  }).then(async (accepted) => {
    if (!accepted.length) return [];
    try {
      const wechatCode = await wechatLoginCode();
      await request({
        url: "/api/public/me/subscriptions",
        method: "POST",
        data: {
          subscriptions: accepted,
          request_id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
          wechat_code: wechatCode,
        },
        auth: true,
      });
    } catch (err) {
      return [];
    }
    return accepted;
  });
}

module.exports = { loadOptions, authorize };
