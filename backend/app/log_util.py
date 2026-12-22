import json
from datetime import datetime

from sqlalchemy.orm import Session

from .models import Member, OperationLog, SmsSendLog, User


def audit(db: Session, actor: User | Member | None, category: str, action: str, entity: str, entity_id: int | str | None = None, detail: dict | list | str | None = None) -> None:
    member = actor if isinstance(actor, Member) else None
    user = actor if isinstance(actor, User) else None
    if member:
        metadata = {"member_id": member.id, "phone_tail": member.phone[-4:]}
        if isinstance(detail, dict):
            detail = {**metadata, **detail}
        elif detail is not None:
            detail = {**metadata, "detail": detail}
        else:
            detail = metadata
    db.add(OperationLog(
        actor_user_id=user.id if user else None,
        actor_username=user.username if user else member.name if member else "system",
        actor_role=user.role if user else "member" if member else "system",
        category=category,
        action=action,
        entity=entity,
        entity_id=str(entity_id or (member.id if member else "")),
        detail_json=json.dumps(detail, ensure_ascii=False) if detail is not None else "",
        created_at=datetime.now(),
    ))


def sms_log(db: Session, *, purpose: str, phone: str, content: str, status: str, reason: str = "", booking_id: int | None = None, provider: dict | list | str | None = None) -> None:
    db.add(SmsSendLog(
        purpose=purpose,
        phone=phone,
        booking_id=booking_id,
        content=content,
        status=status,
        reason=reason,
        provider_json=json.dumps(provider, ensure_ascii=False) if provider is not None else "",
        created_at=datetime.now(),
    ))
