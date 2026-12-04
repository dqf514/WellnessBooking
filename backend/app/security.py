import hashlib
from datetime import datetime, timedelta, timezone

import bcrypt
import jwt
from jwt import PyJWTError

from .config import ACCESS_TOKEN_EXPIRE_MINUTES, JWT_ALGORITHM, JWT_SECRET


def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")


def verify_password(raw: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(raw.encode("utf-8"), hashed.encode("utf-8"))
    except (ValueError, TypeError):
        return False


def create_access_token(subject: str, role: str) -> str:
    expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    return jwt.encode({"sub": subject, "role": role, "exp": expire}, JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict | None:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except PyJWTError:
        return None


def create_wechat_ticket(openid: str, unionid: str = "") -> str:
    """微信登录中间票据：换到手机号之前用，15 分钟过期。"""
    expire = datetime.now(timezone.utc) + timedelta(minutes=15)
    return jwt.encode({"sub": f"wx:{openid}", "unionid": unionid, "exp": expire}, JWT_SECRET, algorithm=JWT_ALGORITHM)


def read_wechat_ticket(token: str) -> dict | None:
    """校验微信登录票据；不是本系统签发的票据返回 None。"""
    try:
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
    except PyJWTError:
        return None
    if not str(payload.get("sub", "")).startswith("wx:"):
        return None
    return payload


def hash_otp(code: str) -> str:
    return hashlib.sha256(f"{JWT_SECRET}:otp:{code}".encode("utf-8")).hexdigest()
