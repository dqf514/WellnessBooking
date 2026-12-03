// 接口地址配置。
//
// 正式发布（预览版 / 体验版 / 正式版）：走线上域名 https://wb.tsaopc.cn（Nginx 转发到后端），
// **不能带端口**（微信要求 URL 里也不能写 :443），并且要在微信公众平台
// 「开发管理 → 开发设置 → 服务器域名 → request 合法域名」里登记这个域名。
//
// 本地联调：开发者工具里跑「开发版」时自动切回本机后端 http://127.0.0.1:38734，
// 此时需勾选「不校验合法域名、TLS 版本以及 HTTPS 证书」。
// 想在开发者工具里连线上后端，把下面的开发环境地址也改成线上域名即可。
const PROD_API_BASE = "https://wb.tsaopc.cn";
const DEV_API_BASE = "http://127.0.0.1:38734";

function resolveApiBase() {
  try {
    const info = wx.getAccountInfoSync();
    if (info && info.miniProgram && info.miniProgram.envVersion === "develop") return DEV_API_BASE;
  } catch (err) {
    // 老基础库没有这个接口，按正式环境处理。
  }
  return PROD_API_BASE;
}

const API_BASE = resolveApiBase();

module.exports = { API_BASE, PROD_API_BASE, DEV_API_BASE };
