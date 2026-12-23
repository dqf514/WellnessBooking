// 后端接口封装：会员与员工令牌分开保存、分别处理 401，统一抛出后端中文提示。
// 本地兜底文案按小程序语言给出；后端返回的 detail 保持后端口径。
const { API_BASE } = require("../config");
const i18n = require("./i18n");

const TOKEN_KEY = "wellness_member_token";
const PHONE_KEY = "wellness_member_phone";
const STAFF_TOKEN_KEY = "wellness_staff_token";
const STAFF_USER_KEY = "wellness_staff_user";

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

function getStaffToken() {
  try {
    return wx.getStorageSync(STAFF_TOKEN_KEY) || "";
  } catch (err) {
    return "";
  }
}

function setStaffSession(token, user) {
  wx.setStorageSync(STAFF_TOKEN_KEY, token);
  wx.setStorageSync(STAFF_USER_KEY, user || {});
}

function getStaffUser() {
  try {
    return wx.getStorageSync(STAFF_USER_KEY) || null;
  } catch (err) {
    return null;
  }
}

function clearStaffToken() {
  wx.removeStorageSync(STAFF_TOKEN_KEY);
  wx.removeStorageSync(STAFF_USER_KEY);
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

/** 后端 HTTPException 的 detail 有时是字符串，有时是校验错误数组，统一成一句话。 */
function describeError(data, fallback) {
  const detail = data && data.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail) && detail.length) {
    const first = detail[0];
    if (first && typeof first.msg === "string") return first.msg.replace(/^Value error,\s*/, "");
  }
  return fallback || i18n.t("errRequest");
}

/**
 * 发请求。
 * @param {{url:string, method?:string, data?:object, auth?:boolean, header?:object}} options
 */
let unauthorizedRedirecting = false;

function handleUnauthorized(staff) {
  if (unauthorizedRedirecting) return;
  const pages = getCurrentPages();
  const current = pages.length ? pages[pages.length - 1].route : "";
  if (current === "pages/login/login" || current === "pages/staff-login/staff-login") return;
  unauthorizedRedirecting = true;
  wx.navigateTo({
    url: staff ? "/pages/staff-login/staff-login" : `/pages/login/login?redirect=${encodeURIComponent(current || "pages/home/home")}`,
    complete: () => setTimeout(() => { unauthorizedRedirecting = false; }, 500),
  });
}

function request(options) {
  const method = options.method || "GET";
  const header = Object.assign({ "Content-Type": "application/json" }, options.header || {});
  const staff = options.tokenKind === "staff";
  if (options.auth) {
    const token = staff ? getStaffToken() : getToken();
    if (!token) return Promise.reject(new Error(staff ? "请先登录员工账号" : i18n.t("errSignInFirst")));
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
        if (res.statusCode === 401 && options.auth) {
          if (staff) clearStaffToken();
          else clearToken();
          handleUnauthorized(staff);
        }
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve(res.data);
          return;
        }
        reject(new Error(describeError(res.data, `${i18n.t("errRequest")}（${res.statusCode}）`)));
      },
      fail(err) {
        reject(new Error(err.errMsg || i18n.t("errNetwork")));
      },
    });
  });
}

function staffRequest(options) {
  return request(Object.assign({}, options, { auth: true, tokenKind: "staff" }));
}

/** 上传图片（会员照片）。后端字段名是 file。 */
function uploadImage(filePath, url) {
  return new Promise((resolve, reject) => {
    const token = getToken();
    if (!token) {
      reject(new Error(i18n.t("errSignInFirst")));
      return;
    }
    wx.uploadFile({
      url: `${API_BASE}${url}`,
      filePath,
      name: "file",
      header: { Authorization: `Bearer ${token}` },
      timeout: 20000,
      success(res) {
        if (res.statusCode === 401) {
          clearToken();
          handleUnauthorized(false);
        }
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
        reject(new Error(describeError(body, i18n.t("errUpload"))));
      },
      fail(err) {
        reject(new Error(err.errMsg || i18n.t("errUploadNetwork")));
      },
    });
  });
}

/** 下载二进制（签到二维码 PNG），写进小程序本地目录后用 <image> 显示。 */
function downloadBinary(url, fileName, extraHeader, tokenKind) {
  return new Promise((resolve, reject) => {
    const staff = tokenKind === "staff";
    const token = staff ? getStaffToken() : getToken();
    if (!token) {
      reject(new Error(staff ? "请先登录员工账号" : i18n.t("errSignInFirst")));
      return;
    }
    wx.request({
      url: `${API_BASE}${url}`,
      method: "GET",
      responseType: "arraybuffer",
      header: Object.assign({ Authorization: `Bearer ${token}` }, extraHeader || {}),
      timeout: 20000,
      success(res) {
        if (res.statusCode === 401) {
          if (staff) clearStaffToken();
          else clearToken();
          handleUnauthorized(staff);
        }
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(i18n.t("errQrFetch")));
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
            reject(new Error(i18n.t("errQrSave")));
          },
        });
      },
      fail(err) {
        reject(new Error(err.errMsg || i18n.t("errQrNetwork")));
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

/* 运行期开关与会员提示：登录页复用缓存，首页 / 课表显示时强制刷新后台修改。 */
let appConfigCache = null;
let appConfigPromise = null;
let appConfigVersion = 0;

/** 取公开配置；refresh=true 时重新请求，并防止较早的慢响应覆盖较新的设置。 */
function getAppConfig(refresh) {
  if (appConfigCache && !refresh) return Promise.resolve(appConfigCache);
  if (!appConfigPromise || refresh) {
    const version = ++appConfigVersion;
    appConfigPromise = request({ url: "/api/public/app-config" })
      .then((data) => {
        if (version === appConfigVersion) appConfigCache = data || {};
        return data || {};
      })
      .catch((err) => {
        if (version === appConfigVersion) appConfigPromise = null;
        throw err;
      });
  }
  return appConfigPromise;
}

function cleanupQrFiles(keepPath) {
  const manager = wx.getFileSystemManager();
  manager.readdir({
    dirPath: wx.env.USER_DATA_PATH,
    success(result) {
      (result.files || []).forEach((name) => {
        if (!/^(checkin|staff-session|order)-.*\.png$/.test(name)) return;
        const filePath = `${wx.env.USER_DATA_PATH}/${name}`;
        if (filePath !== keepPath) manager.unlink({ filePath, fail: () => {} });
      });
    },
    fail: () => {},
  });
}

module.exports = {
  API_BASE,
  absolute,
  getToken,
  setToken,
  clearToken,
  getStaffToken,
  setStaffSession,
  getStaffUser,
  clearStaffToken,
  getPhone,
  setPhone,
  request,
  staffRequest,
  uploadImage,
  downloadBinary,
  cleanupQrFiles,
  requireLogin,
  getAppConfig,
};
