"""微信小程序登录与手机号快捷授权。

需要在环境变量里配置小程序的 AppID 与 AppSecret（`backend/app/config.py` 读取）：

    WX_APPID=wx1234567890  WX_SECRET=xxxxxxxx

两个都没配时，微信相关接口会返回「微信登录尚未开通」，小程序自动退回手机号验证码登录。
手机号快捷授权（button open-type="getPhoneNumber"）需要小程序已开通「手机号快速验证」组件，
并且是已认证的企业主体；未开通时前端会收到明确的中文提示。
"""

from __future__ import annotations

import base64
import json
import re
import threading
import time
import urllib.error
import urllib.parse
import urllib.request

from .config import WX_API_BASE, WX_APPID, WX_SECRET

WX_API = WX_API_BASE

# 小程序接口调用凭证缓存：{"token": str, "expires_at": float}
_access_token_cache: dict[str, object] = {"token": "", "expires_at": 0.0}
_miniprogram_qr_cache = {"content": b""}
_miniprogram_qr_lock = threading.Lock()

# session_key 缓存：{openid: {"key": str, "expires_at": float}}。
# session_key 是敏感数据，不能放进发给客户端的票据里，只留在服务端进程内。
_session_cache: dict[str, dict] = {}
SESSION_TTL_SECONDS = 1800

# 微信错误码 → 中文提示
_ERROR_MESSAGES = {
    40013: "微信小程序配置有误，请联系场馆管理员",
    40029: "微信登录凭证无效，请重试",
    40003: "微信授权信息无效，请重新授权",
    40226: "微信登录凭证已过期，请重新登录",
    45011: "微信接口调用过于频繁，请稍后再试",
    48001: "微信接口未授权，请联系场馆管理员",
    50107: "微信账号未授权手机号，请改用手机号验证码登录",
}

# 换手机号这一步的错误码单独一套说法：这里的凭证是「手机号授权码」，
# 过期或重复使用时让会员再点一次授权按钮即可，不用换登录方式。
_PHONE_ERROR_MESSAGES = {
    40013: "微信小程序配置有误，请联系场馆管理员",
    40029: "微信手机号授权码已失效，请再点一次「授权手机号并登录」",
    40003: "微信授权信息无效，请重新授权",
    40226: "微信手机号授权码已过期，请重新授权",
    45011: "微信接口调用过于频繁，请稍后再试",
    48001: "小程序没有开通「手机号快速验证」接口，请联系场馆管理员",
    50107: "微信账号未授权手机号，请改用手机号验证码登录",
}


class WechatError(Exception):
    """微信接口调用失败，消息面向会员（中文提示）。"""


def wechat_enabled() -> bool:
    """是否配置了小程序 AppID 与 AppSecret。"""
    return bool(WX_APPID and WX_SECRET)


def _friendly(errcode: int, errmsg: str, table: dict | None = None) -> str:
    table = table or _ERROR_MESSAGES
    if errcode in table:
        return table[errcode]
    return f"微信服务暂时不可用（{errcode}），请稍后再试"


def _request_json(url: str, payload: dict | None = None, timeout: int = 10, table: dict | None = None) -> dict:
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
        raise WechatError(_friendly(errcode, str(result.get("errmsg") or ""), table))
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
    session_key = str(result.get("session_key") or "")
    if session_key:
        remember_session(openid, session_key)
    return {"openid": openid, "unionid": str(result.get("unionid") or ""), "session_key": session_key}


def remember_session(openid: str, session_key: str) -> None:
    """记下 session_key：老式「encryptedData + iv」授权要用它解密手机号。"""
    if not openid or not session_key:
        return
    _session_cache[openid] = {"key": session_key, "expires_at": time.time() + SESSION_TTL_SECONDS}


def _take_session(openid: str) -> str:
    row = _session_cache.get(openid or "")
    if not row:
        return ""
    if float(row.get("expires_at") or 0) < time.time():
        _session_cache.pop(openid, None)
        return ""
    return str(row.get("key") or "")


def _aes_cbc_decrypt(key: bytes, data: bytes, iv: bytes) -> bytes:
    from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes

    decryptor = Cipher(algorithms.AES(key), modes.CBC(iv)).decryptor()
    return decryptor.update(data) + decryptor.finalize()


def _extract_message(plain: bytes) -> str:
    """明文结构：16 字节随机数 + 4 字节消息长度（网络序）+ 消息体 + AppID。"""
    try:
        msg_len = int.from_bytes(plain[16:20], "big")
        msg = plain[20 : 20 + msg_len].decode("utf-8", "ignore")
        if msg.startswith("<"):
            return msg
    except Exception:  # noqa: BLE001 - 落到下面的兜底解析
        pass
    text = plain.decode("utf-8", "ignore")
    match = re.search(r"<xml>.*?</xml>", text, re.S)
    return match.group(0) if match else ""


def decrypt_session_data(encrypted_data: str, iv: str, session_key: str) -> str:
    """解微信老式加密包（encryptedData + iv + session_key），取出其中的明文。

    微信不同版本的 encryptedData 有两种拼法：纯密文（iv 单独给）或密文前面带 iv，
    两种都试一遍，取能解出 XML 的那种。
    """
    if not encrypted_data or not session_key:
        raise WechatError("微信授权信息不完整，请重新授权")
    try:
        key = base64.b64decode(session_key)
        data = base64.b64decode(encrypted_data)
    except Exception as exc:  # noqa: BLE001 - 编码不对一律转成中文提示
        raise WechatError("微信授权信息不完整，请重新授权") from exc
    plans: list[tuple[bytes, bytes]] = []
    try:
        if iv:
            plans.append((base64.b64decode(iv), data))
    except Exception:  # noqa: BLE001 - iv 解不开就只用另一种拼法
        pass
    if len(data) > 16:
        plans.append((data[:16], data[16:]))
    for iv_bytes, cipher_data in plans:
        if len(iv_bytes) != 16 or len(cipher_data) % 16:
            continue
        try:
            plain = _aes_cbc_decrypt(key, cipher_data, iv_bytes)
        except Exception:  # noqa: BLE001 - 换另一种拼法继续试
            continue
        msg = _extract_message(plain)
        if msg:
            return msg
    raise WechatError("微信授权信息解密失败，请重新授权")


def phone_by_encrypted_data(openid: str, encrypted_data: str, iv: str) -> str:
    """老式授权：客户端只拿到 encryptedData + iv 时，用 session_key 解出手机号。"""
    session_key = _take_session(openid)
    if not session_key:
        raise WechatError("微信登录已超时，请重新点一次「微信一键登录」")
    msg = decrypt_session_data(encrypted_data, iv, session_key)
    match = re.search(r"<purePhoneNumber>(.*?)</purePhoneNumber>", msg) or re.search(r"<phoneNumber>(.*?)</phoneNumber>", msg)
    phone = match.group(1).strip() if match else ""
    if not phone:
        raise WechatError("没有拿到手机号授权，请重新授权")
    return phone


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


def miniprogram_qr_code() -> bytes:
    cached = _miniprogram_qr_cache["content"]
    if cached:
        return cached
    with _miniprogram_qr_lock:
        cached = _miniprogram_qr_cache["content"]
        if cached:
            return cached
        token = access_token()
        url = f"{WX_API}/wxa/getwxacodeunlimit?access_token={urllib.parse.quote(token)}"
        payload = json.dumps({"scene": "home", "page": "pages/home/home", "width": 560, "check_path": False, "env_version": "release"}).encode("utf-8")
        request = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=15) as response:
                body = response.read(2_000_001)
                content_type = response.headers.get("Content-Type", "")
        except urllib.error.URLError as exc:
            raise WechatError("暂时无法生成小程序二维码，请稍后再试") from exc
        except Exception as exc:
            raise WechatError("微信服务暂时不可用，请稍后再试") from exc
        if len(body) > 2_000_000:
            raise WechatError("微信返回的小程序二维码异常")
        if "json" in content_type.lower() or body.startswith(b"{"):
            try:
                result = json.loads(body.decode("utf-8", "ignore"))
            except json.JSONDecodeError:
                result = {}
            errcode = int(result.get("errcode") or 0)
            raise WechatError(_friendly(errcode, str(result.get("errmsg") or "")))
        if not body.startswith(b"\x89PNG\r\n\x1a\n"):
            raise WechatError("微信返回的小程序二维码异常")
        _miniprogram_qr_cache["content"] = body
        return body


def send_subscribe_message(openid: str, template_id: str, data: dict, page: str = "") -> dict:
    token = access_token()
    url = f"{WX_API}/cgi-bin/message/subscribe/send?access_token={urllib.parse.quote(token)}"
    payload = {"touser": openid, "template_id": template_id, "data": data}
    if page:
        payload["page"] = page
    return _request_json(url, payload)


def phone_by_code(phone_code: str) -> str:
    """用手机号授权拿到的 code 换手机号（用户在微信里绑定的手机号）。"""
    phone_code = (phone_code or "").strip()
    if not phone_code:
        raise WechatError("没有拿到手机号授权，请重新授权")
    token = access_token()
    url = f"{WX_API}/wxa/business/getuserphonenumber?access_token={urllib.parse.quote(token)}"
    result = _request_json(url, {"code": phone_code}, table=_PHONE_ERROR_MESSAGES)
    info = result.get("phone_info") or {}
    phone = str(info.get("purePhoneNumber") or info.get("phoneNumber") or "")
    if not phone:
        raise WechatError("没有拿到手机号授权，请重新授权")
    return phone
