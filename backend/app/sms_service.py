import hashlib
import json
import os
import random
import re
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .config import SMS_DEV_CODE, SMS_DEV_LOG, SMS_DEV_MODE
from .log_util import sms_log
from .models import AppSettings, Booking, ClassSession, SmsOtpCode, SmsSendLog, SmsSettings
from .security import hash_otp
from .sms_gateway import send_sms_batch
from .wechat_message_service import send_booking_message

DEFAULT_BOOKING = "尊敬的{name}，您已预约{course}：{date} {time}，教室{room}。如需取消请在开课前操作。"
DEFAULT_CANCEL = "尊敬的{name}，您于{date} {time}的{course}预约已取消。"
DEFAULT_REMINDER = "尊敬的{name}，提醒您预约的{course}将于{date} {time}开始，教室{room}，请提前到场。"


def get_settings(db: Session) -> SmsSettings:
    row = db.get(SmsSettings, 1)
    if row:
        return row
    row = SmsSettings(id=1, template_booking=DEFAULT_BOOKING, template_cancel=DEFAULT_CANCEL, template_reminder=DEFAULT_REMINDER)
    db.add(row)
    db.commit()
    db.refresh(row)
    return row


def password_md5(row: SmsSettings) -> str:
    raw = (row.password_md5 or "").strip() or os.environ.get("SMS_XINXINYUN_PASSWORD_MD5", "").strip()
    if re.fullmatch(r"[a-fA-F0-9]{32}", raw):
        return raw.lower()
    return hashlib.md5(raw.encode("utf-8")).hexdigest() if raw else ""


def sp_id(row: SmsSettings) -> str:
    return (row.sp_id or "").strip() or os.environ.get("SMS_XINXINYUN_SP_ID", "").strip()


def provider_error(result: dict) -> str | None:
    """网关是否受理成功；返回 None 表示已发送。

    欣欣云的回包里 `code=0` 且带 `msg_id` 就是「已受理并下发」。回包里的 `failed_data`
    只是网关附带的拦截码备注（WL:xxx），现场核对过这类短信会员都收到了，
    所以不再据此判失败——它只作为备注展示（见 `gateway_note`）。
    """
    if result.get("code") is None:
        return "missing_code"
    if str(result.get("code")) != "0":
        return "code_not_zero"
    if not result.get("msg_id"):
        return "missing_msg_id"
    return None


def gateway_note(provider_json: str | None) -> str:
    """从网关回包里取出 failed_data 里的拦截码，供日志展示；解析不了或没有就返回空串。"""
    try:
        data = json.loads(provider_json or "{}")
    except (TypeError, ValueError):
        return ""
    failed = data.get("failed_data") if isinstance(data, dict) else None
    if not failed:
        return ""
    if isinstance(failed, dict):
        codes = sorted({str(value) for value in failed.values() if str(value)})
    else:
        codes = [str(failed)]
    return "、".join(codes)


def deliver(db: Session, *, purpose: str, phone: str, content: str, booking_id: int | None = None) -> dict:
    row = get_settings(db)
    if not row.enabled:
        sms_log(db, purpose=purpose, phone=phone, content=content, status="blocked", reason="sms_disabled", booking_id=booking_id)
        db.commit()
        return {"sent": False, "reason": "sms_disabled"}
    sp = sp_id(row)
    pwd = password_md5(row)
    if not sp or not pwd:
        sms_log(db, purpose=purpose, phone=phone, content=content, status="blocked", reason="sms_not_configured", booking_id=booking_id)
        db.commit()
        return {"sent": False, "reason": "sms_not_configured"}
    try:
        result = send_sms_batch(sp_id=sp, password_md5=pwd, mobiles=phone, content=content, send_url=row.send_url)
        error = provider_error(result)
        sms_log(db, purpose=purpose, phone=phone, content=content, status="failed" if error else "sent", reason=error or "ok", booking_id=booking_id, provider=result)
        db.commit()
        return {"sent": not error, "reason": error or "ok", "provider": result}
    except Exception as exc:
        sms_log(db, purpose=purpose, phone=phone, content=content, status="failed", reason="exception", booking_id=booking_id, provider={"error": str(exc)})
        db.commit()
        return {"sent": False, "reason": "exception", "error": str(exc)}


def _write_dev_code(phone: str, purpose: str, code: str) -> None:
    """开发模式下把验证码落到本地文件，替代「在接口响应里回显」。

    回显验证码等于把登录凭据交给任何能访问接口的人；本地文件只有运维看得到，
    位置在 backend/data/dev-sms.log（该目录已 gitignore）。
    """
    try:
        SMS_DEV_LOG.parent.mkdir(parents=True, exist_ok=True)
        with SMS_DEV_LOG.open("a", encoding="utf-8") as handle:
            handle.write(f"{datetime.now().isoformat(timespec='seconds')}\t{purpose}\t{phone}\t{code}\n")
    except OSError:
        pass


def send_otp(db: Session, *, phone: str, purpose: str) -> dict:
    settings = get_settings(db)
    now = datetime.now()
    latest = db.query(SmsOtpCode).filter(SmsOtpCode.phone == phone, SmsOtpCode.purpose == purpose).order_by(SmsOtpCode.id.desc()).first()
    if latest and (now - latest.created_at).total_seconds() < 60:
        wait = max(1, int(60 - (now - latest.created_at).total_seconds()))
        raise HTTPException(429, f"发送过于频繁，请 {wait} 秒后再试")
    dev_mode = not settings.enabled and SMS_DEV_MODE
    if not settings.enabled and not dev_mode:
        # 短信没接通又没开开发模式：验证码无处可送，直接关掉这条登录通道，
        # 而不是用一个固定验证码把「凭手机号登录」变成免验证登录。
        raise HTTPException(503, "短信通道未启用，无法发送验证码。请联系管理员在「短信通知」里配置服务商账号（开发环境可设置 SMS_DEV_MODE=true）")
    code = SMS_DEV_CODE if dev_mode else "".join(random.choice("0123456789") for _ in range(6))
    content = f"{settings.signature_prefix}验证码：{code}，5分钟内有效。如非本人操作请忽略。"
    result = deliver(db, purpose=purpose, phone=phone, content=content)
    if settings.enabled and not result["sent"]:
        raise HTTPException(502, "验证码发送失败，请检查短信配置或稍后重试")
    db.query(SmsOtpCode).filter(SmsOtpCode.phone == phone, SmsOtpCode.purpose == purpose, SmsOtpCode.used_at.is_(None)).update({"used_at": now})
    db.add(SmsOtpCode(phone=phone, purpose=purpose, code_hash=hash_otp(code), expires_at=now + timedelta(minutes=5), created_at=now))
    db.commit()
    if dev_mode:
        _write_dev_code(phone, purpose, code)
    # 响应里永远不带验证码本身；dev_mode 只是告诉前端「验证码在本地日志里」。
    return {
        "ok": True,
        "message": "验证码已发送" if settings.enabled else f"短信通道未启用，验证码已写入本地开发日志 {SMS_DEV_LOG.name}（仅开发模式）",
        "dev_mode": dev_mode,
    }


def verify_otp(db: Session, *, phone: str, purpose: str, code: str) -> None:
    row = db.query(SmsOtpCode).filter(SmsOtpCode.phone == phone, SmsOtpCode.purpose == purpose, SmsOtpCode.used_at.is_(None)).order_by(SmsOtpCode.id.desc()).first()
    if not row or row.expires_at < datetime.now() or row.attempts >= 5:
        raise HTTPException(400, "验证码错误或已过期")
    row.attempts += 1
    if row.code_hash != hash_otp(code.strip()):
        db.commit()
        raise HTTPException(400, "验证码错误或已过期")
    row.used_at = datetime.now()
    db.commit()


def _render(template: str, booking: Booking) -> str:
    session = booking.session
    values = {"name": booking.member.name, "course": session.course.name, "date": session.session_date, "time": session.start_time, "room": session.room.name, "teacher": session.teacher.name, "id": str(booking.id)}

    class SafeDict(dict):
        def __missing__(self, key):
            return ""

    return re.sub(r"\s+", " ", template.format_map(SafeDict(values))).strip()


def notify_booking(db: Session, booking: Booking, cancelled: bool = False, reminder: bool = False) -> dict:
    wechat_kind = "cancel" if cancelled else "reminder" if reminder else "booking"
    wechat_result = send_booking_message(db, booking, wechat_kind)
    settings = get_settings(db)
    if cancelled and not settings.notify_cancel:
        return {"sent": False, "reason": "notify_cancel_disabled", "wechat": wechat_result}
    if reminder and not settings.notify_reminder:
        return {"sent": False, "reason": "notify_reminder_disabled", "wechat": wechat_result}
    if not cancelled and not reminder and not settings.notify_booking:
        return {"sent": False, "reason": "notify_booking_disabled", "wechat": wechat_result}
    template = settings.template_cancel if cancelled else settings.template_reminder if reminder else settings.template_booking
    fallback = DEFAULT_CANCEL if cancelled else DEFAULT_REMINDER if reminder else DEFAULT_BOOKING
    template = re.sub(r"^【[^】]*】\s*", "", (template or fallback).strip())
    content = f"{settings.signature_prefix}{_render(template, booking)}"
    result = deliver(db, purpose="booking_cancel" if cancelled else "class_reminder" if reminder else "booking_success", phone=booking.member.phone, content=content, booking_id=booking.id)
    result["wechat"] = wechat_result
    return result


# 课前提醒的失败重试策略：内容被拦截（黑词、签名不合规等）不再重试；
# 只有网络异常这类偶发失败才补一次，且要等够间隔，避免每 20 秒重复发送。
REMINDER_RETRY_REASONS = {"exception"}
REMINDER_RETRY_DELAY = timedelta(minutes=10)
REMINDER_MAX_ATTEMPTS = 2


def send_due_reminders(db: Session) -> int:
    settings = db.get(AppSettings, 1)
    hours = settings.reminder_hours if settings else 24
    now = datetime.now()
    end = now + timedelta(hours=hours)
    rows = db.query(Booking).join(ClassSession).filter(Booking.status == "booked", Booking.deleted_at.is_(None), ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).all()
    sent = 0
    for booking in rows:
        starts = datetime.fromisoformat(f"{booking.session.session_date}T{booking.session.start_time}:00")
        if not now <= starts <= end:
            continue
        logs = db.query(SmsSendLog).filter(SmsSendLog.booking_id == booking.id, SmsSendLog.purpose == "class_reminder").order_by(SmsSendLog.id.desc()).all()
        if logs:
            latest = logs[0]
            if latest.status in {"sent", "blocked"}:
                continue
            if latest.status == "failed":
                if latest.reason not in REMINDER_RETRY_REASONS or len(logs) >= REMINDER_MAX_ATTEMPTS:
                    continue
                if now - latest.created_at < REMINDER_RETRY_DELAY:
                    continue
        result = notify_booking(db, booking, reminder=True)
        if result.get("sent"):
            sent += 1
    return sent
