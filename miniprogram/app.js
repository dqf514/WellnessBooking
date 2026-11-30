// 会员端小程序：与后台同一套接口，会员令牌存在本地（与网页端同一个键名）。
App({
  globalData: {},
  onLaunch() {
    // 冷启动读取本地令牌；接口返回 401 时由请求封装统一清理。
    const { getToken } = require("./utils/api");
    this.globalData.token = getToken();
  },
});
