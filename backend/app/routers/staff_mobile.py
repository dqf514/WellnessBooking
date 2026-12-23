from datetime import datetime

from fastapi import APIRouter, Body, Depends, HTTPException, Query, Request, Response
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from ..booking_service import create_booking, transition_booking
from ..card_state import card_display_status
from ..checkin_service import issue_session_check_in_code, qr_png, read_session_code, scan_member_code
from ..database import get_db
from ..deps import require_bookings_view, require_bookings_write, require_checkin_write, require_members_view, require_members_write, require_records_write, require_revenue
from ..log_util import audit
from ..membership_service import due_reminders
from ..models import Booking, ClassSession, ExperienceVoucher, Member, MemberCard, MemberCardShare, MemberRecord, MemberReminder, Teacher, Transaction, User
from ..permissions import has_capability
from ..serializers import transaction_dict, user_dict
from ..sms_service import notify_booking
from ..utils import today, valid_date, valid_phone
from .admin_finance import post_booking_revenue, redeem_order

router = APIRouter(prefix="/api/staff", tags=["staff-mobile"])

require_staff_members_write = require_members_write


def _teacher(db: Session, user: User) -> Teacher | None:
    if user.role != "teacher":
        return None
    row = db.query(Teacher).filter(Teacher.user_id == user.id, Teacher.deleted_at.is_(None), Teacher.active.is_(True)).first()
    if not row:
        raise HTTPException(403, "员工账号尚未关联有效教练档案，请联系管理员")
    return row


def _session_query(db: Session):
    return db.query(ClassSession).options(
        joinedload(ClassSession.course),
        joinedload(ClassSession.teacher),
        joinedload(ClassSession.room),
    ).filter(ClassSession.deleted_at.is_(None))


def _scoped_session(db: Session, user: User, session_id: int, *, write: bool = False) -> ClassSession:
    row = _session_query(db).filter(ClassSession.id == session_id).first()
    if not row:
        raise HTTPException(404, "课程不存在")
    teacher = _teacher(db, user)
    if teacher and row.teacher_id != teacher.id:
        raise HTTPException(403, "只能查看和操作本人课程")
    if teacher and write and row.course.course_type != "group":
        raise HTTPException(403, "教练移动端仅支持本人团课签到；私教与评估请由前台完成消课和营收入账")
    return row


def _member_summary(row: Member, user: User) -> dict:
    phone = row.phone or ""
    if user.role == "teacher" and len(phone) >= 7:
        phone = f"{phone[:3]}****{phone[-4:]}"
    return {"id": row.id, "name": row.name, "name_en": row.name_en, "phone": phone, "photo_url": row.photo_url, "active": row.active}


def _session_summary(row: ClassSession) -> dict:
    return {
        "id": row.id,
        "session_date": row.session_date,
        "start_time": row.start_time,
        "end_time": row.end_time,
        "capacity": row.capacity,
        "booked_count": row.reserved_count,
        "available": max(0, row.capacity - row.reserved_count),
        "status": row.status,
        "notes": row.notes or "",
        "course": {"id": row.course.id, "name": row.course.name, "name_en": row.course.name_en, "course_type": row.course.course_type, "color": row.course.color},
        "teacher": {"id": row.teacher.id, "name": row.teacher.name, "name_en": row.teacher.name_en},
        "room": {"id": row.room.id, "name": row.room.name, "name_en": row.room.name_en, "floor": row.room.floor},
    }


def _revenue_posted(db: Session, booking_id: int) -> bool:
    rows = db.query(Transaction.amount).filter(
        Transaction.booking_id == booking_id,
        Transaction.kind.in_(["consumption", "consumption_reversal"]),
        Transaction.status == "paid",
        Transaction.deleted_at.is_(None),
    ).all()
    return round(sum(float(row[0]) for row in rows), 2) > 0


def _booking_mobile(db: Session, row: Booking, user: User, *, include_session: bool = True) -> dict:
    course_type = row.session.course.course_type
    revenue_posted = _revenue_posted(db, row.id)
    consumption_amount = round(row.member_card.purchase_price / row.member_card.total_sessions, 2) if row.member_card and row.member_card.total_sessions else 0
    result = {
        "id": row.id,
        "session_id": row.session_id,
        "member_id": row.member_id,
        "member": _member_summary(row.member, user),
        "status": row.status,
        "source": row.source,
        "booked_at": row.booked_at.isoformat(timespec="seconds") if row.booked_at else "",
        "checked_in_at": row.checked_in_at.isoformat(timespec="seconds") if row.checked_in_at else "",
        "cancelled_at": row.cancelled_at.isoformat(timespec="seconds") if row.cancelled_at else "",
        "cancelled_by": row.cancelled_by or "",
        "card_name": row.member_card.product.name if row.member_card else "免费体验券" if row.experience_voucher_id else "签到时匹配",
        "consumption_amount": consumption_amount,
        "revenue_posted": revenue_posted,
        "requires_revenue": course_type in {"private", "assessment"} and row.status in {"checked_in", "completed"} and not revenue_posted,
        "can_revenue": has_capability(user.role, "revenue.write"),
        "can_undo": has_capability(user.role, "bookings.write"),
    }
    if include_session:
        result["session"] = _session_summary(row.session)
    return result


def _scan_result(db: Session, result: dict, user: User) -> dict:
    if result.get("requires_selection"):
        choices = []
        for item in result.get("choices", []):
            booking = db.get(Booking, item["id"])
            if booking:
                choices.append(_booking_mobile(db, booking, user))
        return {"requires_selection": True, "member": _member_summary(db.get(Member, result["member"]["id"]), user), "choices": choices}
    booking = db.get(Booking, result["id"])
    return {
        **_booking_mobile(db, booking, user),
        "already_checked_in": bool(result.get("already_checked_in")),
        "check_in_method": result.get("check_in_method") or "manual",
        "member_reminders": result.get("member_reminders") or [],
    }


def _assert_member_scope(db: Session, user: User, member_id: int) -> Member:
    row = db.get(Member, member_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    teacher = _teacher(db, user)
    if teacher:
        related = db.query(Booking.id).join(ClassSession).filter(
            Booking.member_id == member_id,
            Booking.deleted_at.is_(None),
            ClassSession.teacher_id == teacher.id,
            ClassSession.deleted_at.is_(None),
        ).first()
        if not related:
            raise HTTPException(403, "只能查看本人课程相关的会员")
    return row


def _card_mobile(row: MemberCard) -> dict:
    return {
        "id": row.id,
        "product_name": row.product.name,
        "product_name_en": row.product.name_en,
        "display_status": card_display_status(row),
        "remaining_sessions": row.remaining_sessions,
        "total_sessions": row.total_sessions,
        "expires_on": row.expires_on,
        "start_pending": bool(row.start_pending),
        "frozen_until": row.frozen_until or "",
    }


@router.get("/workbench")
def workbench(db: Session = Depends(get_db), user: User = Depends(require_bookings_view)):
    teacher = _teacher(db, user)
    query = _session_query(db).filter(ClassSession.session_date == today())
    if teacher:
        query = query.filter(ClassSession.teacher_id == teacher.id)
    rows = query.order_by(ClassSession.start_time, ClassSession.id).all()
    return {"user": user_dict(user), "sessions": [_session_summary(row) for row in rows]}


@router.get("/sessions")
def sessions(date_from: str = Query(""), date_to: str = Query(""), course_type: str = Query(""), db: Session = Depends(get_db), user: User = Depends(require_bookings_view)):
    start = valid_date(date_from or today())
    end = valid_date(date_to or start)
    if (datetime.fromisoformat(end) - datetime.fromisoformat(start)).days > 62:
        raise HTTPException(400, "一次最多查询 63 天课程")
    teacher = _teacher(db, user)
    query = _session_query(db).filter(ClassSession.session_date >= start, ClassSession.session_date <= end)
    if teacher:
        query = query.filter(ClassSession.teacher_id == teacher.id)
    if course_type:
        query = query.filter(ClassSession.course.has(course_type=course_type))
    rows = query.order_by(ClassSession.session_date, ClassSession.start_time, ClassSession.id).all()
    return {"items": [_session_summary(row) for row in rows]}


@router.get("/sessions/{session_id}")
def session_detail(session_id: int, db: Session = Depends(get_db), user: User = Depends(require_bookings_view)):
    row = _scoped_session(db, user, session_id)
    bookings = sorted((item for item in row.bookings if item.deleted_at is None), key=lambda item: (item.status == "cancelled", item.booked_at))
    return {**_session_summary(row), "bookings": [_booking_mobile(db, item, user, include_session=False) for item in bookings]}


@router.get("/sessions/{session_id}/check-in-code")
def session_code(session_id: int, response: Response, db: Session = Depends(get_db), user: User = Depends(require_checkin_write)):
    row = _scoped_session(db, user, session_id, write=True)
    response.headers["Cache-Control"] = "no-store"
    result = issue_session_check_in_code(row)
    return {**result, "session": _session_summary(row)}


@router.get("/sessions/{session_id}/check-in-code.png")
def session_code_png(session_id: int, request: Request, db: Session = Depends(get_db), user: User = Depends(require_checkin_write)):
    row = _scoped_session(db, user, session_id, write=True)
    token = request.headers.get("X-Check-In-Token", "").strip()
    if token:
        if not read_session_code(token, row.id):
            raise HTTPException(400, "签到码无效或已过期，请刷新后重试")
    else:
        token = issue_session_check_in_code(row)["token"]
    return Response(content=qr_png(token), media_type="image/png", headers={"Cache-Control": "no-store"})


@router.post("/check-in/scan")
def staff_scan(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_checkin_write)):
    token = str(payload.get("token", "")).strip()
    if not token:
        raise HTTPException(400, "请扫描会员签到二维码")
    teacher = _teacher(db, user)
    session_id = payload.get("session_id")
    if session_id is not None:
        _scoped_session(db, user, int(session_id), write=True)
    result = scan_member_code(db, token, user, int(session_id) if session_id is not None else None, teacher_id=teacher.id if teacher else None, group_only=bool(teacher), channel="miniprogram")
    return _scan_result(db, result, user)


@router.post("/bookings/{booking_id}/check-in")
def manual_check_in(booking_id: int, db: Session = Depends(get_db), user: User = Depends(require_checkin_write)):
    booking = db.get(Booking, booking_id)
    if not booking or booking.deleted_at is not None:
        raise HTTPException(404, "预约不存在")
    _scoped_session(db, user, booking.session_id, write=True)
    transition_booking(db, booking, "check_in", user.username)
    audit(db, user, "booking", "check_in", "booking", booking.id, {"member_id": booking.member_id, "session_id": booking.session_id, "channel": "miniprogram"})
    alerts = due_reminders(db, booking.member)
    db.commit()
    return {**_booking_mobile(db, booking, user), "already_checked_in": False, "member_reminders": alerts}


@router.post("/bookings/{booking_id}/undo-check-in")
def undo_check_in(booking_id: int, db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    booking = db.get(Booking, booking_id)
    if not booking or booking.deleted_at is not None:
        raise HTTPException(404, "预约不存在")
    transition_booking(db, booking, "undo_check_in", user.username)
    audit(db, user, "booking", "undo_check_in", "booking", booking.id, {"member_id": booking.member_id, "session_id": booking.session_id, "channel": "miniprogram"})
    db.commit()
    return _booking_mobile(db, booking, user)


@router.post("/bookings/{booking_id}/action")
def booking_action(booking_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    action = str(payload.get("action", ""))
    if action not in {"cancel", "no_show"}:
        raise HTTPException(400, "仅支持取消预约或标记爽约")
    booking = db.get(Booking, booking_id)
    if not booking or booking.deleted_at is not None:
        raise HTTPException(404, "预约不存在")
    transition_booking(db, booking, action, user.username)
    audit(db, user, "booking", action, "booking", booking.id, {"member_id": booking.member_id, "session_id": booking.session_id, "channel": "miniprogram"})
    db.commit()
    if action == "cancel":
        notify_booking(db, booking, cancelled=True)
    return _booking_mobile(db, booking, user)


@router.post("/sessions/{session_id}/bookings")
def add_booking(session_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    row = _scoped_session(db, user, session_id)
    member = db.get(Member, int(payload.get("member_id") or 0))
    if not member or member.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    booking = create_booking(db, session=row, member=member, source="staff_mobile")
    booking.notes = str(payload.get("notes", ""))
    audit(db, user, "booking", "create", "booking", booking.id, {"session_id": session_id, "member_id": member.id, "channel": "miniprogram"})
    db.commit()
    notify_booking(db, booking)
    return _booking_mobile(db, booking, user)


@router.get("/members")
def search_members(q: str = Query(""), db: Session = Depends(get_db), user: User = Depends(require_members_view)):
    query = db.query(Member).filter(Member.deleted_at.is_(None), Member.active.is_(True))
    teacher = _teacher(db, user)
    if teacher:
        query = query.join(Booking, Booking.member_id == Member.id).join(ClassSession, Booking.session_id == ClassSession.id).filter(Booking.deleted_at.is_(None), ClassSession.teacher_id == teacher.id, ClassSession.deleted_at.is_(None))
    if q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(or_(Member.name.like(term), Member.name_en.like(term), Member.phone.like(term)))
    rows = query.distinct().order_by(Member.name).limit(30).all()
    return {"items": [_member_summary(row, user) for row in rows]}


@router.post("/members")
def create_member(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_staff_members_write)):
    name = str(payload.get("name", "")).strip()
    phone = valid_phone(str(payload.get("phone", "")))
    if not name:
        raise HTTPException(400, "会员姓名不能为空")
    if len(name) > 40:
        raise HTTPException(400, "会员姓名不能超过 40 个字")
    if db.query(Member).filter(Member.phone == phone).first():
        raise HTTPException(400, "该手机号已存在会员档案，请直接搜索并选择")
    row = Member(name=name, name_en=str(payload.get("name_en", "")).strip()[:120], phone=phone, source="员工小程序")
    db.add(row)
    db.flush()
    audit(db, user, "member", "create", "member", row.id, {"name": name, "phone": phone, "channel": "miniprogram"})
    db.commit()
    return _member_summary(row, user)


@router.get("/members/{member_id}")
def member_detail(member_id: int, db: Session = Depends(get_db), user: User = Depends(require_members_view)):
    row = _assert_member_scope(db, user, member_id)
    own_cards = db.query(MemberCard).options(joinedload(MemberCard.product)).filter(MemberCard.member_id == row.id, MemberCard.deleted_at.is_(None)).all()
    shared = db.query(MemberCard).options(joinedload(MemberCard.product)).join(MemberCardShare, MemberCardShare.card_id == MemberCard.id).filter(MemberCardShare.member_id == row.id, MemberCardShare.deleted_at.is_(None), MemberCard.deleted_at.is_(None)).all()
    cards = [_card_mobile(card) for card in [*own_cards, *shared] if card_display_status(card) in {"active", "pending", "frozen"}]
    vouchers = db.query(ExperienceVoucher).filter(ExperienceVoucher.member_id == row.id, ExperienceVoucher.status == "active", ExperienceVoucher.deleted_at.is_(None)).all()
    reminders = db.query(MemberReminder).filter(MemberReminder.member_id == row.id, MemberReminder.active.is_(True), MemberReminder.deleted_at.is_(None)).order_by(MemberReminder.remind_on).all()
    records = db.query(MemberRecord).options(joinedload(MemberRecord.teacher)).filter(MemberRecord.member_id == row.id, MemberRecord.deleted_at.is_(None)).order_by(MemberRecord.record_date.desc(), MemberRecord.id.desc()).limit(50).all()
    return {
        "member": _member_summary(row, user),
        "cards": cards,
        "vouchers": [{"id": item.id, "course_type": item.course_type, "remaining_sessions": item.remaining_sessions, "expires_on": item.expires_on} for item in vouchers],
        "reminders": [{"id": item.id, "content": item.content, "remind_on": item.remind_on} for item in reminders],
        "reminder_alerts": due_reminders(db, row),
        "records": [{"id": item.id, "teacher_id": item.teacher_id, "record_type": item.record_type, "title": item.title, "content": item.content, "record_date": item.record_date, "teacher_name": item.teacher.name if item.teacher else ""} for item in records],
    }


@router.post("/members/{member_id}/records")
def add_record(member_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_records_write)):
    member = _assert_member_scope(db, user, member_id)
    teacher = _teacher(db, user)
    teacher_id = teacher.id if teacher else int(payload.get("teacher_id") or 0) or None
    if teacher_id and not db.get(Teacher, teacher_id):
        raise HTTPException(400, "教练不存在")
    title = str(payload.get("title", "")).strip()
    if not title:
        raise HTTPException(400, "记录标题不能为空")
    row = MemberRecord(member_id=member.id, teacher_id=teacher_id, record_type=str(payload.get("record_type", "note")), title=title, content=str(payload.get("content", "")), record_date=valid_date(str(payload.get("record_date") or today())))
    db.add(row)
    db.flush()
    audit(db, user, "member_record", "create", "member_record", row.id, {"member_id": member.id, "channel": "miniprogram"})
    db.commit()
    return {"id": row.id, "teacher_id": row.teacher_id, "record_type": row.record_type, "title": row.title, "content": row.content, "record_date": row.record_date, "teacher_name": row.teacher.name if row.teacher else ""}


@router.patch("/records/{record_id}")
def update_record(record_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_records_write)):
    row = db.get(MemberRecord, record_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "会员记录不存在")
    _assert_member_scope(db, user, row.member_id)
    teacher = _teacher(db, user)
    if teacher and row.teacher_id != teacher.id:
        raise HTTPException(403, "只能修改本人填写的记录")
    for key in {"title", "content", "record_type"}:
        if key in payload:
            setattr(row, key, str(payload.get(key, "")).strip() if key == "title" else str(payload.get(key, "")))
    if not row.title:
        raise HTTPException(400, "记录标题不能为空")
    if "record_date" in payload:
        row.record_date = valid_date(str(payload.get("record_date") or ""))
    audit(db, user, "member_record", "update", "member_record", row.id, {"member_id": row.member_id, "channel": "miniprogram"})
    db.commit()
    return {"id": row.id, "teacher_id": row.teacher_id, "record_type": row.record_type, "title": row.title, "content": row.content, "record_date": row.record_date, "teacher_name": row.teacher.name if row.teacher else ""}


@router.get("/orders/preview")
def order_preview(code: str = Query(...), db: Session = Depends(get_db), _: User = Depends(require_revenue)):
    normalized = code.strip().upper()
    row = db.query(Transaction).filter(Transaction.redemption_code == normalized, Transaction.deleted_at.is_(None)).first()
    if not row or not row.product_id or not row.member_id:
        raise HTTPException(404, "卡预约电子码不存在")
    return {"order": transaction_dict(row), "can_redeem": row.status == "pending"}


@router.post("/orders/redeem")
def mobile_redeem_order(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_revenue)):
    return redeem_order(payload, db, user)


@router.post("/bookings/{booking_id}/revenue")
def mobile_booking_revenue(booking_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_revenue)):
    return post_booking_revenue(booking_id, payload, db, user)
