// 隐私保护指引的统一入口。
//
// 微信从 2023 年起要求：调用相册、相机、手机号这类隐私接口前，用户必须在
// 「隐私保护指引」上同意过。隐私保护指引已通过平台审核，会员在系统弹窗
// （requirePrivacyAuthorize）里同意即可；小程序里不再自己放「查看隐私保护指引」
// 的入口——平台协议页（openPrivacyContract）在真机上打不开。

/**
 * 读取当前的隐私授权状态。
 * @returns {Promise<{needAuthorization: boolean, privacyContractId: string}>}
 */
function getPrivacySetting() {
  return new Promise((resolve) => {
    if (typeof wx.getPrivacySetting !== "function") {
      resolve({ needAuthorization: false, privacyContractId: "" });
      return;
    }
    wx.getPrivacySetting({
      success: (res) => resolve({ needAuthorization: !!res.needAuthorization, privacyContractId: res.privacyContractId || "" }),
      fail: () => resolve({ needAuthorization: false, privacyContractId: "" }),
    });
  });
}

/**
 * 弹出微信的隐私同意框（系统弹窗）。基础库太老没有这个接口时直接放行。
 * @param {Function} [onOk] 同意后的回调
 * @param {Function} [onFail] 拒绝或失败时的回调
 */
function authorize(onOk, onFail) {
  if (typeof wx.requirePrivacyAuthorize !== "function") {
    if (onOk) onOk();
    return;
  }
  wx.requirePrivacyAuthorize({
    success: () => {
      if (onOk) onOk();
    },
    fail: (err) => {
      if (onFail) onFail(err);
    },
  });
}

module.exports = { getPrivacySetting, authorize };
