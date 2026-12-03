// 隐私保护指引的统一入口。
//
// 微信从 2023 年起要求：调用相册、相机、手机号这类隐私接口前，用户必须在
// 「隐私保护指引」上同意过。同意的入口只有两个：系统弹窗（requirePrivacyAuthorize）
// 与协议页（openPrivacyContract）。小程序里如果不给会员一个能点的地方，
// 会员只会看到「请先同意隐私保护指引」却不知道去哪里点——所以这两处都要留入口。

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

/**
 * 打开隐私保护指引页面。拿不到协议编号（平台没配置）时退回系统同意框。
 * @param {Function} [onFail] 两条路都走不通时的回调
 */
function openContract(onFail) {
  getPrivacySetting().then((state) => {
    if (state.privacyContractId && typeof wx.openPrivacyContract === "function") {
      wx.openPrivacyContract({
        contractId: state.privacyContractId,
        fail: () => authorize(() => {}, onFail),
      });
      return;
    }
    authorize(() => {}, onFail);
  });
}

module.exports = { getPrivacySetting, authorize, openContract };
