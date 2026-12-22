"""手机网页通过微信小程序确认登录的短期票据。"""
from __future__ import annotations

import secrets
import threading
import time

from .wechat_service import WechatError, mini_program_url_link, wechat_enabled

WEB_LOGIN_PATH = "pages/web-login/web-login"
WEB_LOGIN_TTL_SECONDS = 600
_MAX_PENDING = 500
_START_WINDOW_SECONDS = 60
_START_LIMIT = 5

_lock = threading.Lock()
_challenges: dict[str, dict] = {}
_starts: dict[str, list[float]] = {}


def _cleanup(now: float) -> None:
    for ticket, row in list(_challenges.items()):
        if float(row.get("expires_at") or 0) < now - 60 or row.get("status") == "consumed":
            _challenges.pop(ticket, None)
    for key, timestamps in list(_starts.items()):
        recent = [value for value in timestamps if value > now - _START_WINDOW_SECONDS]
        if recent:
            _starts[key] = recent
        else:
            _starts.pop(key, None)


def start_web_login(client_key: str) -> dict:
    if not wechat_enabled():
        raise WechatError("微信登录尚未开通，请使用手机号验证码登录")
    now = time.time()
    with _lock:
        _cleanup(now)
        key = client_key[:80] or "unknown"
        recent = [value for value in _starts.get(key, []) if value > now - _START_WINDOW_SECONDS]
        if len(recent) >= _START_LIMIT:
            raise WechatError("微信验证发起过于频繁，请 1 分钟后再试")
        if len(_challenges) >= _MAX_PENDING:
            raise WechatError("当前微信验证人数较多，请稍后再试")
        recent.append(now)
        _starts[key] = recent
        ticket = secrets.token_urlsafe(32)
        _challenges[ticket] = {"status": "pending", "member_id": None, "expires_at": now + WEB_LOGIN_TTL_SECONDS}
    try:
        launch_url = mini_program_url_link(WEB_LOGIN_PATH, f"ticket={ticket}", WEB_LOGIN_TTL_SECONDS)
    except Exception:
        with _lock:
            _challenges.pop(ticket, None)
        raise
    return {"ticket": ticket, "launch_url": launch_url, "expires_in": WEB_LOGIN_TTL_SECONDS}


def confirm_web_login(ticket: str, member_id: int) -> None:
    ticket = (ticket or "").strip()
    with _lock:
        row = _challenges.get(ticket)
        now = time.time()
        if not ticket or row is None or float(row.get("expires_at") or 0) <= now:
            if row is not None:
                _challenges.pop(ticket, None)
            raise WechatError("微信验证已过期，请回到手机网页重新发起")
        if row.get("status") != "pending":
            raise WechatError("微信验证已处理，请回到手机网页查看")
        row["status"] = "confirmed"
        row["member_id"] = int(member_id)


def claim_web_login(ticket: str) -> dict:
    ticket = (ticket or "").strip()
    with _lock:
        row = _challenges.get(ticket)
        now = time.time()
        if not ticket or row is None or float(row.get("expires_at") or 0) <= now:
            if row is not None:
                _challenges.pop(ticket, None)
            raise WechatError("微信验证已过期，请重新发起")
        if row.get("status") == "pending":
            return {"status": "pending"}
        if row.get("status") != "confirmed" or not row.get("member_id"):
            raise WechatError("微信验证已使用，请重新发起")
        row["status"] = "consumed"
        return {"status": "confirmed", "member_id": int(row["member_id"])}
