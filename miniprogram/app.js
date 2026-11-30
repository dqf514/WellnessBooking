// 会员端小程序：与后台同一套接口，会员令牌存在本地（与网页端同一个键名）。
App({
  globalData: {
    venue: null,
  },
  onLaunch() {
    // 冷启动时清掉过期的会员令牌：后端令牌默认 7 天有效，失效后接口会返回 401。
    const { getToken } = require("./utils/api");
    this.globalData.token = getToken();
  },
});
