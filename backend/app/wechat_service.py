"""微信小程序登录：wx.login 的 code 换 openid、手机号快捷授权换手机号。

需要在环境变量里配置小程序的 AppID 与 AppSecret（`backend/app/config.py` 读取）：

    WX_APPID=wx1234567890  WX_SECRET=xxxxxxxx

两个都没配时，微信相关接口会返回「微信登录尚未开通」，小程序自动退回手机号验证码登录。
手机号快捷授权（button open-type="getPhoneNumber"）需要小程序已开通「手机号快速验证」组件，
并且是已认证的企业主体；未开通时前端会收到明确的中文提示。
"""

from __future__ import annotations

import json
import time
import urllib.error
import urllib.parse
import urllib.request

from .config import WX_API_BASE, WX_APPID, WX_SECRET

WX_API = WX_API_BASE

# 小程序接口调用凭证缓存：{"token": str, "expires_at": float}
_access_token_cache: dict[str, object] = {"token": "", "expires_at": 0.0}

# 微信错误码 → 中文提示
_ERROR_MESSAGES = {
    40013: "微信小程序配置有误，请联系场馆管理员",
    40029: "微信登录凭证无效，请重试",
    40003: "微信授权信息无效，请重新授权",
    40226: "微信登录凭证已过期，请重新登录",
    45011: "微信接口调用过于频繁，请稍后再试",
    50107: "微信账号未授权手机号，请改用手机号验证码登录",
}


class WechatError(Exception):
    """微信接口调用失败，消息面向会员（中文提示）。"""


def wechat_enabled() -> bool:
    """是否配置了小程序 AppID 与 AppSecret。"""
    return bool(WX_APPID and WX_SECRET)


def _friendly(errcode: int, errmsg: str) -> str:
    if errcode in _ERROR_MESSAGES:
        return _ERROR_MESSAGES[errcode]
    return f"微信服务暂时不可用（{errcode}），请稍后再试"


def _request_json(url: str, payload: dict | None = None, timeout: int = 10) -> dict:
    data = None
    headers = {}
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=data, headers=headers)
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            body = response.read().decode("utf-8", "ignore")
    except urllib.error.URLError as exc:
        raise WechatError("网络不通，暂时连不上微信，请稍后再试") from exc
    except Exception as exc:  # noqa: BLE001 - 任何异常都要转成中文提示
        raise WechatError("微信服务暂时不可用，请稍后再试") from exc
    try:
        result = json.loads(body)
    except json.JSONDecodeError as exc:
        raise WechatError("微信服务返回异常，请稍后再试") from exc
    errcode = int(result.get("errcode") or 0)
    if errcode:
        raise WechatError(_friendly(errcode, str(result.get("errmsg") or "")))
    return result


def code_to_session(code: str) -> dict:
    """用 wx.login 拿到的 code 换 openid（微信用户在本小程序下的唯一标识）。"""
    if not wechat_enabled():
        raise WechatError("微信登录尚未开通，请使用手机号验证码登录")
    code = (code or "").strip()
    if not code:
        raise WechatError("缺少微信登录凭证，请重试")
    params = {"appid": WX_APPID, "secret": WX_SECRET, "js_code": code, "grant_type": "authorization_code"}
    result = _request_json(f"{WX_API}/sns/jscode2session?{urllib.parse.urlencode(params)}")
    openid = str(result.get("openid") or "")
    if not openid:
        raise WechatError("微信登录失败，请重试")
    return {"openid": openid, "unionid": str(result.get("unionid") or ""), "session_key": str(result.get("session_key") or "")}


def access_token() -> str:
    """小程序接口调用凭证（带缓存，提前 1 分钟过期）。"""
    if not wechat_enabled():
        raise WechatError("微信登录尚未开通，请使用手机号验证码登录")
    now = time.time()
    token = str(_access_token_cache.get("token") or "")
    if token and float(_access_token_cache.get("expires_at") or 0) > now + 60:
        return token
    params = {"grant_type": "client_credential", "appid": WX_APPID, "secret": WX_SECRET}
    result = _request_json(f"{WX_API}/cgi-bin/token?{urllib.parse.urlencode(params)}")
    token = str(result.get("access_token") or "")
    if not token:
        raise WechatError("微信服务暂时不可用，请稍后再试")
    _access_token_cache["token"] = token
    _access_token_cache["expires_at"] = now + int(result.get("expires_in") or 7200)
    return token


def phone_by_code(phone_code: str) -> str:
    """用手机号授权拿到的 code 换手机号（用户在微信里绑定的手机号）。"""
    phone_code = (phone_code or "").strip()
    if not phone_code:
        raise WechatError("没有拿到手机号授权，请重新授权")
    token = access_token()
    url = f"{WX_API}/wxa/business/getuserphonenumber?access_token={urllib.parse.quote(token)}"
    result = _request_json(url, {"code": phone_code})
    info = result.get("phone_info") or {}
    phone = str(info.get("purePhoneNumber") or info.get("phoneNumber") or "")
    if not phone:
        raise WechatError("没有拿到手机号授权，请重新授权")
    return phone
