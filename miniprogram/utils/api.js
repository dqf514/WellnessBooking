// 后端接口封装：统一带上会员令牌、统一把后端的中文提示抛出来。
const { API_BASE } = require("../config");

const TOKEN_KEY = "wellness_member_token";
const PHONE_KEY = "wellness_member_phone";

function getToken() {
  try {
    return wx.getStorageSync(TOKEN_KEY) || "";
  } catch (err) {
    return "";
  }
}

function setToken(token) {
  wx.setStorageSync(TOKEN_KEY, token);
}

function clearToken() {
  wx.removeStorageSync(TOKEN_KEY);
  wx.removeStorageSync(PHONE_KEY);
}

function getPhone() {
  try {
    return wx.getStorageSync(PHONE_KEY) || "";
  } catch (err) {
    return "";
  }
}

function setPhone(phone) {
  wx.setStorageSync(PHONE_KEY, phone);
}

/** 后端 HTTPException 的 detail 有时是字符串，有时是校验错误数组，统一成一句中文。 */
function describeError(data, fallback) {
  const detail = data && data.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0];
    if (first && typeof first.msg === "string") return first.msg.replace(/^Value error,\s*/, "");
  }
  return fallback || "请求失败，请稍后重试";
}

/**
 * 发请求。
 * @param {{url:string, method?:string, data?:object, auth?:boolean, header?:object}} options
 */
function request(options) {
  const method = options.method || "GET";
  const header = Object.assign({ "Content-Type": "application/json" }, options.header || {});
  if (options.auth) {
    const token = getToken();
    if (!token) return Promise.reject(new Error("请先登录"));
    header.Authorization = `Bearer ${token}`;
  }
  return new Promise((resolve, reject) => {
    wx.request({
      url: `${API_BASE}${options.url}`,
      method,
      data: options.data,
      header,
      timeout: 20000,
      success(res) {
        if (res.statusCode === 401 && options.auth) clearToken();
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
          return;
        }
        reject(new Error(describeError(res.data, `请求失败（${res.statusCode}）`)));
      },
      fail(err) {
        reject(new Error(err.errMsg || "网络异常，请检查网络后重试"));
      },
    });
  });
}

/** 上传图片（会员照片）。后端字段名是 file。 */
function uploadImage(filePath, url) {
  return new Promise((resolve, reject) => {
    const token = getToken();
    if (!token) {
      reject(new Error("请先登录"));
      return;
    }
    wx.uploadFile({
      url: `${API_BASE}${url}`,
      filePath,
      name: "file",
      header: { Authorization: `Bearer ${token}` },
      success(res) {
        if (res.statusCode === 401) clearToken();
        let body = res.data;
        try {
          body = JSON.parse(res.data);
        } catch (err) {
          body = null;
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(body);
          return;
        }
        reject(new Error(describeError(body, "上传失败，请稍后重试")));
      },
      fail(err) {
        reject(new Error(err.errMsg || "上传失败，请检查网络后重试"));
      },
    });
  });
}

/** 下载二进制（签到二维码 PNG），写进小程序本地目录后用 <image> 显示。 */
function downloadBinary(url, fileName, extraHeader) {
  return new Promise((resolve, reject) => {
    const token = getToken();
    if (!token) {
      reject(new Error("请先登录"));
      return;
    }
    wx.request({
      url: `${API_BASE}${url}`,
      method: "GET",
      responseType: "arraybuffer",
      header: Object.assign({ Authorization: `Bearer ${token}` }, extraHeader || {}),
      timeout: 20000,
      success(res) {
        if (res.statusCode === 401) clearToken();
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error("二维码获取失败，请重试"));
          return;
        }
        const filePath = `${wx.env.USER_DATA_PATH}/${fileName}`;
        wx.getFileSystemManager().writeFile({
          filePath,
          data: res.data,
          success() {
            resolve(filePath);
          },
          fail() {
            reject(new Error("二维码保存失败，请重试"));
          },
        });
      },
      fail(err) {
        reject(new Error(err.errMsg || "二维码获取失败，请检查网络"));
      },
    });
  });
}

/** 需要登录时的统一处理：跳到登录页，登录完再回到原来那一页。 */
function requireLogin(redirect) {
  if (getToken()) return true;
  const target = redirect || getCurrentPages()[getCurrentPages().length - 1].route;
  wx.navigateTo({ url: `/pages/login/login?redirect=${encodeURIComponent(target || "")}` });
  return false;
}

/** 图片地址补全：后端返回的是 /uploads/... 相对路径，小程序要拼上接口域名。 */
function absolute(url) {
  if (!url) return "";
  if (/^https?:/i.test(url)) return url;
  return `${API_BASE}${url.charAt(0) === "/" ? "" : "/"}${url}`;
}

module.exports = {
  API_BASE,
  absolute,
  getToken,
  setToken,
  clearToken,
  getPhone,
  setPhone,
  request,
  uploadImage,
  downloadBinary,
  requireLogin,
};
