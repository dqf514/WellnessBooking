import json
from datetime import datetime

from sqlalchemy.orm import Session

from .log_util import audit
from .models import AppSettings, Booking, Member, MemberCard, MemberWechatSubscription, WechatMessageLog
from .utils import add_days, today
from .wechat_service import send_subscribe_message

KINDS = ("booking", "cancel", "reminder", "card_expiry")
KIND_LABELS = {"booking": "预约成功", "cancel": "预约取消", "reminder": "上课提醒", "card_expiry": "卡到期提醒"}


def template_id(settings: AppSettings | None, kind: str) -> str:
    if not settings or kind not in KINDS:
        return ""
    return str(getattr(settings, f"wechat_template_{kind}", "") or "").strip()


def notification_options(db: Session, member: Member) -> dict:
    settings = db.get(AppSettings, 1)
    rows = db.query(MemberWechatSubscription).filter(MemberWechatSubscription.member_id == member.id, MemberWechatSubscription.status == "active").all()
    items = []
    for kind in KINDS:
        current = template_id(settings, kind)
        items.append({"kind": kind, "label": KIND_LABELS[kind], "template_id": current, "configured": bool(current), "subscribed_count": sum(1 for row in rows if row.kind == kind and row.template_id == current)})
    return {"items": items}


def save_subscriptions(db: Session, member: Member, subscriptions: list, request_id: str) -> dict:
    settings = db.get(AppSettings, 1)
    client_key = "".join(character for character in request_id if character.isalnum() or character in {"-", "_"})[:70]
    if not client_key:
        raise ValueError("订阅请求编号不能为空")
    saved = 0
    for entry in subscriptions:
        if not isinstance(entry, dict):
            continue
        kind = str(entry.get("kind", ""))
        current = template_id(settings, kind)
        if not current or str(entry.get("template_id", "")) != current:
            continue
        duplicate = db.query(MemberWechatSubscription).filter(MemberWechatSubscription.member_id == member.id, MemberWechatSubscription.kind == kind, MemberWechatSubscription.client_key == client_key).first()
        if duplicate:
            continue
        db.add(MemberWechatSubscription(member_id=member.id, kind=kind, template_id=current, client_key=client_key))
        saved += 1
    audit(db, member, "wechat_message", "subscribe", "member", member.id, {"count": saved, "request_id": client_key})
    db.commit()
    return notification_options(db, member)


def _thing(value: str, length: int = 20) -> str:
    text = " ".join(str(value or "").split())
    return text[:length] or "音昱 Wellness"


def _booking_data(booking: Booking, kind: str) -> dict:
    session = booking.session
    return {
        "thing1": {"value": _thing(session.course.name)},
        "time2": {"value": f"{session.session_date} {session.start_time}"},
        "thing3": {"value": _thing(session.room.name)},
        "phrase4": {"value": {"booking": "预约成功", "cancel": "已取消", "reminder": "即将开始"}[kind]},
    }


def _log(db: Session, member: Member, kind: str, template: str, status: str, reason: str, result: dict, booking: Booking | None = None, card: MemberCard | None = None) -> None:
    db.add(WechatMessageLog(member_id=member.id, booking_id=booking.id if booking else None, card_id=card.id if card else None, kind=kind, template_id=template, status=status, reason=reason[:300], provider_json=json.dumps(result, ensure_ascii=False)))
    audit(db, member, "wechat_message", f"{kind}_{status}", "booking" if booking else "member_card" if card else "member", booking.id if booking else card.id if card else member.id, {"member_id": member.id, "reason": reason[:200], "template_id": template})


def _send(db: Session, member: Member, kind: str, data: dict, *, booking: Booking | None = None, card: MemberCard | None = None) -> dict:
    template = template_id(db.get(AppSettings, 1), kind)
    if not template:
        return {"sent": False, "reason": "not_configured"}
    if not member.wx_openid:
        return {"sent": False, "reason": "wechat_unbound"}
    subscription = db.query(MemberWechatSubscription).filter(
        MemberWechatSubscription.member_id == member.id,
        MemberWechatSubscription.kind == kind,
        MemberWechatSubscription.template_id == template,
        MemberWechatSubscription.status == "active",
    ).order_by(MemberWechatSubscription.created_at, MemberWechatSubscription.id).first()
    if not subscription:
        return {"sent": False, "reason": "no_subscription"}
    try:
        result = send_subscribe_message(member.wx_openid, template, data, "pages/me/me")
        subscription.status = "used"
        subscription.used_at = datetime.now()
        _log(db, member, kind, template, "sent", "ok", result, booking, card)
        db.commit()
        return {"sent": True, "reason": "ok"}
    except Exception as exc:
        _log(db, member, kind, template, "failed", str(exc), {"error": str(exc)}, booking, card)
        db.commit()
        return {"sent": False, "reason": str(exc)}


def send_booking_message(db: Session, booking: Booking, kind: str) -> dict:
    if kind not in {"booking", "cancel", "reminder"}:
        return {"sent": False, "reason": "unsupported_kind"}
    return _send(db, booking.member, kind, _booking_data(booking, kind), booking=booking)


def send_due_card_expiry(db: Session) -> int:
    target = add_days(today(), 7)
    rows = db.query(MemberCard).join(Member).filter(
        MemberCard.expires_on == target,
        MemberCard.status == "active",
        MemberCard.deleted_at.is_(None),
        Member.active.is_(True),
        Member.deleted_at.is_(None),
    ).all()
    sent = 0
    start = datetime.fromisoformat(f"{today()}T00:00:00")
    for card in rows:
        existing = db.query(WechatMessageLog.id).filter(WechatMessageLog.card_id == card.id, WechatMessageLog.kind == "card_expiry", WechatMessageLog.created_at >= start).first()
        if existing:
            continue
        data = {"thing1": {"value": _thing(card.product.name)}, "date2": {"value": card.expires_on}, "phrase3": {"value": "即将到期"}, "thing4": {"value": _thing(card.member.name)}}
        result = _send(db, card.member, "card_expiry", data, card=card)
        sent += int(bool(result.get("sent")))
    return sent
