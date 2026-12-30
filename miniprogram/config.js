// 接口地址配置。
//
// 正式发布（预览版 / 体验版 / 正式版）：走线上域名 https://wb.tsaopc.cn（Nginx 转发到后端），
// **不能带端口**（微信要求 URL 里也不能写 :443），并且要在微信公众平台
// 「开发管理 → 开发设置 → 服务器域名 → request 合法域名」里登记这个域名。
//
// 所有开发、预览、体验、审核和正式包默认都走线上域名。
// 只有本机联调时才临时把 USE_LOCAL_BACKEND 改为 true；上传前必须恢复 false。
const PROD_API_BASE = "https://wb.tsaopc.cn";
const DEV_API_BASE = "http://127.0.0.1:38734";
const USE_LOCAL_BACKEND = false;
const API_BASE = USE_LOCAL_BACKEND ? DEV_API_BASE : PROD_API_BASE;

module.exports = { API_BASE, PROD_API_BASE, DEV_API_BASE, USE_LOCAL_BACKEND };
