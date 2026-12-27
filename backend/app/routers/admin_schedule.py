import logging
import uuid
from datetime import date as dt_date
from pathlib import Path

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

logger = logging.getLogger(__name__)

from ..booking_service import ACTIVE_BOOKING_STATUSES, create_booking, transition_booking
from ..config import UPLOAD_DIR
from ..course_category_service import active_codes as active_course_category_codes
from ..database import get_db
from ..deps import require_bookings_view, require_bookings_write, require_catalog_view, require_catalog_write
from ..finance_service import booking_revenue_status
from ..ics_service import parse_ics
from ..log_util import audit
from ..membership_service import due_reminders
from ..models import Booking, CardProduct, ClassSession, Course, Member, Room, RoomReservation, Teacher, User
from ..recycle_service import move_to_recycle
from ..schedule_service import SCHEDULE_WRITE_LOCK, schedule_write_locked
from ..serializers import booking_dict, course_dict, room_dict, session_dict, teacher_dict
from ..sms_service import notify_booking
from ..utils import add_days, as_bool, as_float, as_int, clean_payload, minutes, overlaps, today, valid_date, valid_time

router = APIRouter(prefix="/api/admin", tags=["admin-schedule"])
SESSION_FIELDS = {"course_id", "teacher_id", "room_id", "session_date", "start_time", "end_time", "capacity", "status", "notes"}
ROOM_FIELDS = {"name", "name_en", "capacity", "floor", "sort_order", "color", "active"}
# 单次导入的日程上限：前端按 VEVENT 边界把大文件分段提交，每段一次请求。
ICS_MAX_EVENTS_PER_REQUEST = 4000
# 响应里返回的跳过原因条数上限（另有 skipped_count 给出总数），避免几万条原因撑爆响应。
ICS_MAX_SKIPPED_REASONS = 500


def _clock(value: str) -> int:
    """把 "HH:MM" 换成分钟数，空值当 0；导入时一次算好，避免反复拆字符串。"""
    try:
        return minutes(str(value or "").strip())
    except ValueError:
        return 0


def _session_query(db: Session):
    return db.query(ClassSession).options(joinedload(ClassSession.course), joinedload(ClassSession.teacher), joinedload(ClassSession.room), joinedload(ClassSession.bookings).joinedload(Booking.member)).filter(ClassSession.deleted_at.is_(None))


def _validate_session(db: Session, data: dict, exclude_id: int | None = None) -> dict:
    """校验并就地归一化排课数据；返回的 data 可直接写库。"""
    data["session_date"] = valid_date(str(data.get("session_date", "")), "上课日期")
    data["start_time"] = valid_time(str(data.get("start_time", "")), "开始时间")
    data["end_time"] = valid_time(str(data.get("end_time", "")), "结束时间")
    if minutes(data["end_time"]) <= minutes(data["start_time"]):
        raise HTTPException(400, "结束时间必须晚于开始时间")
    data["capacity"] = as_int(data.get("capacity", 0), "可约人数")
    if data["capacity"] < 1:
        raise HTTPException(400, "可约人数至少为 1")
    if data.get("status") and data["status"] not in {"scheduled", "cancelled"}:
        raise HTTPException(400, "课程状态不合法")
    data["course_id"] = as_int(data.get("course_id", 0), "课程")
    data["teacher_id"] = as_int(data.get("teacher_id", 0), "教练")
    data["room_id"] = as_int(data.get("room_id", 0), "教室")
    course = db.get(Course, data["course_id"])
    teacher = db.get(Teacher, data["teacher_id"])
    room = db.get(Room, data["room_id"])
    if not course or not teacher or not room:
        raise HTTPException(400, "课程、教练或教室不存在")
    if not course.active or not teacher.active or not room.active or course.deleted_at or teacher.deleted_at or room.deleted_at:
        raise HTTPException(400, "课程、教练或教室已停用")
    if exclude_id:
        current = db.get(ClassSession, exclude_id)
        if current and data["capacity"] < current.reserved_count:
            raise HTTPException(400, f"容量不能低于已预约人数 {current.reserved_count}")
    conflicts = db.query(ClassSession).filter(ClassSession.session_date == data["session_date"], ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None), or_(ClassSession.room_id == data["room_id"], ClassSession.teacher_id == data["teacher_id"]))
    if exclude_id:
        conflicts = conflicts.filter(ClassSession.id != exclude_id)
    for row in conflicts.all():
        if overlaps(data["start_time"], data["end_time"], row.start_time, row.end_time):
            reason = "教室" if row.room_id == data["room_id"] else "教练"
            raise HTTPException(409, f"{reason}时间冲突：{row.course.name} {row.start_time}-{row.end_time}")
    room_bookings = db.query(RoomReservation).filter(RoomReservation.room_id == data["room_id"], RoomReservation.reservation_date == data["session_date"], RoomReservation.status == "active", RoomReservation.deleted_at.is_(None)).all()
    for row in room_bookings:
        if overlaps(data["start_time"], data["end_time"], row.start_time, row.end_time):
            raise HTTPException(409, f"教室已被“{row.title}”占用")
    return data


def _validate_room_reservation(db: Session, room: Room, day: str, start: str, end: str, exclude_id: int | None = None) -> None:
    for row in db.query(ClassSession).filter(ClassSession.room_id == room.id, ClassSession.session_date == day, ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).all():
        if overlaps(start, end, row.start_time, row.end_time):
            raise HTTPException(409, f"与课程 {row.course.name} 冲突")
    query = db.query(RoomReservation).filter(RoomReservation.room_id == room.id, RoomReservation.reservation_date == day, RoomReservation.status == "active", RoomReservation.deleted_at.is_(None))
    if exclude_id:
        query = query.filter(RoomReservation.id != exclude_id)
    for row in query.all():
        if overlaps(start, end, row.start_time, row.end_time):
            raise HTTPException(409, f"与预约 {row.title} 冲突")


@router.get("/sessions")
def list_sessions(date_from: str = Query(""), date_to: str = Query(""), detailed: bool = Query(False), course_type: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_bookings_view)):
    start = valid_date(date_from or today())
    end = valid_date(date_to or add_days(start, 6))
    query = _session_query(db).filter(ClassSession.session_date >= start, ClassSession.session_date <= end)
    if course_type:
        query = query.join(Course).filter(Course.course_type.in_(course_type.split(",")))
    rows = query.order_by(ClassSession.session_date, ClassSession.start_time).all()
    booking_ids = [booking.id for row in rows for booking in row.bookings if booking.deleted_at is None]
    revenue_statuses = booking_revenue_status(db, booking_ids) if detailed else None
    return {"items": [session_dict(row, detailed=detailed, revenue_statuses=revenue_statuses) for row in rows]}


@router.get("/sessions/{session_id}/bookers")
def session_bookers(session_id: int, db: Session = Depends(get_db), _: User = Depends(require_bookings_view)):
    """这节课的预约者名单（不含已取消与回收站里的预约），供「编辑排课」直接显示是哪位客人。"""
    row = db.get(ClassSession, session_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "排课不存在")
    items = []
    for booking in sorted(row.bookings, key=lambda item: item.booked_at):
        if booking.deleted_at is not None or booking.status == "cancelled":
            continue
        items.append({"booking_id": booking.id, "member_id": booking.member_id, "name": booking.member.name, "name_en": booking.member.name_en, "phone": booking.member.phone, "status": booking.status})
    return {"items": items, "total": len(items)}


@router.post("/sessions")
def create_session(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    with SCHEDULE_WRITE_LOCK:
        data = clean_payload(payload, SESSION_FIELDS)
        _validate_session(db, data)
        row = ClassSession(**data)
        db.add(row)
        db.flush()
        audit(db, user, "schedule", "create", "class_session", row.id, data)
        db.commit()
        db.refresh(row)
    return session_dict(row, detailed=True)


@router.post("/private-bookings")
def create_private_booking(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    with SCHEDULE_WRITE_LOCK:
        member = db.get(Member, as_int(payload.get("member_id", 0), "会员"))
        course = db.get(Course, as_int(payload.get("course_id", 0), "课程"))
        if not member or not course or course.course_type not in {"private", "assessment"}:
            raise HTTPException(400, "请选择有效的会员和私教服务")
        data = clean_payload(payload, SESSION_FIELDS)
        data["capacity"] = 1
        data["status"] = "scheduled"
        _validate_session(db, data)
        session = ClassSession(**data)
        db.add(session)
        db.flush()
        booking = create_booking(db, session=session, member=member, source="admin")
        booking.notes = str(payload.get("notes", ""))
        audit(db, user, "booking", "create_private", "booking", booking.id, {"session_id": session.id, "member_id": member.id})
        db.commit()
    notify_booking(db, booking)
    return {"session": session_dict(session), "booking": booking_dict(booking)}


@router.patch("/sessions/{session_id}")
def update_session(session_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    with SCHEDULE_WRITE_LOCK:
        row = db.get(ClassSession, session_id)
        if not row or row.deleted_at is not None:
            raise HTTPException(404, "排课不存在")
        current = {key: getattr(row, key) for key in SESSION_FIELDS}
        current.update(clean_payload(payload, SESSION_FIELDS))
        _validate_session(db, current, exclude_id=session_id)
        for key in clean_payload(payload, SESSION_FIELDS):
            setattr(row, key, current[key])
        audit(db, user, "schedule", "update", "class_session", session_id, payload)
        db.commit()
    return session_dict(row, detailed=True)


@router.delete("/sessions/{session_id}")
def cancel_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    with SCHEDULE_WRITE_LOCK:
        row = db.get(ClassSession, session_id)
        if not row or row.deleted_at is not None:
            raise HTTPException(404, "排课不存在")
        row.status = "cancelled"
        affected = []
        for booking in row.bookings:
            if booking.status in {"booked", "checked_in"}:
                transition_booking(db, booking, "cancel", user.username)
                affected.append(booking)
        audit(db, user, "schedule", "cancel", "class_session", session_id, {"cancelled_bookings": len(affected)})
        db.commit()
    for booking in affected:
        notify_booking(db, booking, cancelled=True)
    return {"ok": True, "cancelled_bookings": len(affected)}


@router.delete("/sessions/{session_id}/permanent")
def delete_session(session_id: int, db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    row = db.get(ClassSession, session_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "排课不存在")
    if db.query(Booking).filter(Booking.session_id == session_id, Booking.deleted_at.is_(None)).count():
        raise HTTPException(400, "该排课已有预约记录，请使用“取消课程”保留业务与财务历史")
    return move_to_recycle(db, "sessions", session_id, user)


@router.post("/sessions/copy-week")
def copy_week(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    with SCHEDULE_WRITE_LOCK:
        target = valid_date(str(payload.get("week_start", "")), "目标周日期")
        source = add_days(target, -7)
        rows = db.query(ClassSession).filter(ClassSession.session_date >= source, ClassSession.session_date <= add_days(source, 6), ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).all()
        created, skipped = 0, []
        for source_row in rows:
            data = {key: getattr(source_row, key) for key in SESSION_FIELDS}
            data["session_date"] = add_days(source_row.session_date, 7)
            data["status"] = "scheduled"
            duplicate = db.query(ClassSession).filter(ClassSession.course_id == data["course_id"], ClassSession.teacher_id == data["teacher_id"], ClassSession.room_id == data["room_id"], ClassSession.session_date == data["session_date"], ClassSession.start_time == data["start_time"], ClassSession.deleted_at.is_(None)).first()
            if duplicate:
                skipped.append(f"{data['session_date']} {data['start_time']} 已存在")
                continue
            try:
                _validate_session(db, data)
            except HTTPException as exc:
                skipped.append(f"{data['session_date']} {data['start_time']}：{exc.detail}")
                continue
            db.add(ClassSession(**data))
            created += 1
        audit(db, user, "schedule", "copy_week", "class_session", detail={"source_week": source, "target_week": target, "created": created, "skipped": skipped})
        db.commit()
    return {"ok": True, "created": created, "skipped": skipped}


@router.post("/sessions/batch")
def batch_sessions(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    """批量处理排课：action=cancel 取消课程（保留预约与财务历史），action=recycle 移入回收站（仅限无预约的排课）。"""
    with SCHEDULE_WRITE_LOCK:
        ids = [as_int(value, "排课编号") for value in payload.get("session_ids", [])]
        if not ids:
            raise HTTPException(400, "请先选择要处理的排课")
        action = str(payload.get("action", "cancel")).strip()
        if action not in {"cancel", "recycle"}:
            raise HTTPException(400, "批量操作类型不合法")
        rows = db.query(ClassSession).filter(ClassSession.id.in_(ids), ClassSession.deleted_at.is_(None)).all()
        if not rows:
            raise HTTPException(404, "排课不存在")
        cancelled, recycled, skipped = 0, 0, []
        affected: list[Booking] = []
        for row in rows:
            label = f"{row.session_date} {row.start_time}"
            if action == "recycle":
                if db.query(Booking).filter(Booking.session_id == row.id, Booking.deleted_at.is_(None)).count():
                    skipped.append(f"{label}：已有预约记录，请改为取消课程")
                    continue
                try:
                    move_to_recycle(db, "sessions", row.id, user)
                except HTTPException as exc:
                    skipped.append(f"{label}：{exc.detail}")
                    continue
                recycled += 1
                continue
            row.status = "cancelled"
            for booking in row.bookings:
                if booking.deleted_at is None and booking.status in {"booked", "checked_in"}:
                    transition_booking(db, booking, "cancel", user.username)
                    affected.append(booking)
            cancelled += 1
        audit(db, user, "schedule", f"batch_{action}", "class_session", detail={"session_ids": ids, "cancelled": cancelled, "recycled": recycled, "skipped": skipped})
        db.commit()
    for booking in affected:
        notify_booking(db, booking, cancelled=True)
    return {"ok": True, "cancelled": cancelled, "recycled": recycled, "skipped": skipped}


@router.post("/sessions/copy-dates")
@schedule_write_locked
def copy_sessions_by_date(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    """按日期复制课表：把来源日期的课程复制到目标日期，来源与目标可多组一一对应。"""
    source_dates = [valid_date(str(item), "来源日期") for item in payload.get("source_dates", [])]
    target_dates = [valid_date(str(item), "目标日期") for item in payload.get("target_dates", [])]
    if payload.get("source_date"):
        source_dates.insert(0, valid_date(str(payload.get("source_date")), "来源日期"))
    if payload.get("target_date"):
        target_dates.insert(0, valid_date(str(payload.get("target_date")), "目标日期"))
    if not source_dates or not target_dates:
        raise HTTPException(400, "请填写来源日期与目标日期")
    if len(source_dates) != len(target_dates):
        raise HTTPException(400, "来源日期与目标日期必须一一对应")
    wanted_types = [item for item in str(payload.get("course_type", "")).split(",") if item]
    created, skipped = 0, []
    for source_date, target_date in zip(source_dates, target_dates):
        if source_date == target_date:
            skipped.append(f"{source_date}：来源与目标日期相同")
            continue
        rows = db.query(ClassSession).filter(ClassSession.session_date == source_date, ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).all()
        for source_row in rows:
            if wanted_types and (not source_row.course or source_row.course.course_type not in wanted_types):
                continue
            data = {key: getattr(source_row, key) for key in SESSION_FIELDS}
            data["session_date"] = target_date
            data["status"] = "scheduled"
            duplicate = db.query(ClassSession).filter(ClassSession.course_id == data["course_id"], ClassSession.teacher_id == data["teacher_id"], ClassSession.room_id == data["room_id"], ClassSession.session_date == target_date, ClassSession.start_time == data["start_time"], ClassSession.deleted_at.is_(None)).first()
            if duplicate:
                skipped.append(f"{target_date} {data['start_time']} 已存在")
                continue
            try:
                _validate_session(db, data)
            except HTTPException as exc:
                skipped.append(f"{target_date} {data['start_time']}：{exc.detail}")
                continue
            db.add(ClassSession(**data))
            created += 1
    audit(db, user, "schedule", "copy_dates", "class_session", detail={"source_dates": source_dates, "target_dates": target_dates, "created": created, "skipped": skipped})
    db.commit()
    return {"ok": True, "created": created, "skipped": skipped}


@router.post("/sessions/{session_id}/bookings")
def admin_create_booking(session_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    session = db.get(ClassSession, session_id)
    member = db.get(Member, as_int(payload.get("member_id", 0), "会员"))
    if not session or session.deleted_at is not None or not member or member.deleted_at is not None:
        raise HTTPException(404, "课程或会员不存在")
    booking = create_booking(db, session=session, member=member, source="admin")
    booking.notes = str(payload.get("notes", ""))
    audit(db, user, "booking", "create", "booking", booking.id, {"session_id": session_id, "member_id": member.id})
    db.commit()
    notify_booking(db, booking)
    return booking_dict(booking)


@router.post("/bookings/{booking_id}/cancel-with-session")
def cancel_booking_with_session(booking_id: int, db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    """1 对 1 私教 / 评估：取消预约的同时把排课移入回收站，教室随之释放。

    必须声明在通用的 `/bookings/{booking_id}/{action}` 之前，否则会被它抢先匹配。
    """
    booking = db.get(Booking, booking_id)
    if not booking or booking.deleted_at is not None:
        raise HTTPException(404, "预约不存在")
    session = booking.session
    if not session or session.deleted_at is not None:
        raise HTTPException(404, "排课不存在")
    if session.course.course_type not in {"private", "assessment"}:
        raise HTTPException(400, "只有 1 对 1 的私教 / 评估排课可以连同排课一起取消")
    if booking.status not in {"booked", "cancelled"}:
        raise HTTPException(400, "该预约已消课或已爽约，不能删除排课；请先取消签到")
    with SCHEDULE_WRITE_LOCK:
        if booking.status == "booked":
            transition_booking(db, booking, "cancel", user.username)
        others = db.query(Booking).filter(Booking.session_id == session.id, Booking.id != booking.id, Booking.status.in_(ACTIVE_BOOKING_STATUSES), Booking.deleted_at.is_(None)).count()
        if others:
            raise HTTPException(400, "这节课还有其它有效预约，不能删除排课")
        audit(db, user, "booking", "cancel_with_session", "booking", booking_id, {"member_id": booking.member_id, "session_id": session.id})
        db.commit()
        recycled = move_to_recycle(db, "sessions", session.id, user)
    notify_booking(db, booking, cancelled=True)
    return {"ok": True, "booking": booking_dict(booking), "session": recycled["item"], "message": "预约已取消，排课已移入回收站并释放教室"}


@router.post("/bookings/{booking_id}/{action}")
def booking_action(booking_id: int, action: str, db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    booking = db.get(Booking, booking_id)
    if not booking or booking.deleted_at is not None:
        raise HTTPException(404, "预约不存在")
    transition_booking(db, booking, action, user.username)
    audit(db, user, "booking", action, "booking", booking_id, {"member_id": booking.member_id, "session_id": booking.session_id})
    alerts = due_reminders(db, booking.member) if action == "check_in" else []
    db.commit()
    if action == "cancel":
        notify_booking(db, booking, cancelled=True)
    return {**booking_dict(booking), "member_reminders": alerts}


@router.get("/rooms/availability")
def room_availability(date: str = Query(...), start_time: str = Query(...), end_time: str = Query(...), exclude_session_id: int = Query(0), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    day = valid_date(date, "上课日期")
    start = valid_time(start_time, "开始时间")
    end = valid_time(end_time, "结束时间")
    if minutes(end) <= minutes(start):
        raise HTTPException(400, "结束时间必须晚于开始时间")
    rooms = db.query(Room).filter(Room.active.is_(True), Room.deleted_at.is_(None)).order_by(Room.floor, Room.sort_order, Room.id).all()
    sessions = db.query(ClassSession).filter(ClassSession.session_date == day, ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).order_by(ClassSession.start_time).all()
    reservations = db.query(RoomReservation).filter(RoomReservation.reservation_date == day, RoomReservation.status == "active", RoomReservation.deleted_at.is_(None)).order_by(RoomReservation.start_time).all()
    items = []
    for room in rooms:
        conflicts = []
        for row in sessions:
            if row.id != exclude_session_id and row.room_id == room.id and overlaps(start, end, row.start_time, row.end_time):
                conflicts.append({"kind": "class", "title": row.course.name, "title_en": row.course.name_en, "teacher_name": row.teacher.name, "teacher_name_en": row.teacher.name_en, "start_time": row.start_time, "end_time": row.end_time})
        for row in reservations:
            if row.room_id == room.id and overlaps(start, end, row.start_time, row.end_time):
                conflicts.append({"kind": "reservation", "title": row.title, "title_en": "", "teacher_name": "", "teacher_name_en": "", "start_time": row.start_time, "end_time": row.end_time})
        items.append({**room_dict(room), "available": not conflicts, "conflicts": conflicts})
    return {"date": day, "start_time": start, "end_time": end, "rooms": items}


@router.get("/rooms/overview")
def room_overview(date: str = Query(""), floor: str = Query(""), date_from: str = Query(""), date_to: str = Query(""), room_id: int = Query(0), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    """教室总览。

    默认只返回某一天的各教室占用；传入 date_from/date_to 可以取一段时间（周视图、月视图），
    传入 room_id 则只保留一间教室——单教室模式据此把某一间教室的日程摊开看清楚。
    """
    day = valid_date(date or today())
    start = valid_date(date_from) if date_from else day
    end = valid_date(date_to) if date_to else start
    if end < start:
        raise HTTPException(400, "结束日期不能早于开始日期")
    if (dt_date.fromisoformat(end) - dt_date.fromisoformat(start)).days > 62:
        raise HTTPException(400, "查询范围不合法，单次最多 62 天")
    query = db.query(Room).filter(Room.active.is_(True), Room.deleted_at.is_(None))
    if floor:
        query = query.filter(Room.floor == floor)
    if room_id:
        query = query.filter(Room.id == room_id)
    rooms = query.order_by(Room.floor, Room.sort_order, Room.id).all()
    room_ids = {room.id for room in rooms}
    sessions = [row for row in db.query(ClassSession).filter(ClassSession.session_date >= start, ClassSession.session_date <= end, ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).order_by(ClassSession.start_time, ClassSession.id).all() if row.room_id in room_ids]
    reservations = [row for row in db.query(RoomReservation).filter(RoomReservation.reservation_date >= start, RoomReservation.reservation_date <= end, RoomReservation.status == "active", RoomReservation.deleted_at.is_(None)).all() if row.room_id in room_ids]
    session_items = [session_dict(row) for row in sessions]
    reservation_items = [{"id": row.id, "room_id": row.room_id, "title": row.title, "reservation_date": row.reservation_date, "start_time": row.start_time, "end_time": row.end_time, "usage_type": row.usage_type, "notes": row.notes} for row in reservations]
    # 按日期分组，供周视图与月视图直接铺排，避免前端自己拆日期。
    days: list[dict] = []
    cursor = start
    while cursor <= end:
        days.append({"date": cursor, "sessions": [item for item in session_items if item["session_date"] == cursor], "reservations": [item for item in reservation_items if item["reservation_date"] == cursor]})
        cursor = add_days(cursor, 1)
    return {"date": day, "date_from": start, "date_to": end, "rooms": [{**room_dict(room), "sessions": [item for item in session_items if item["room_id"] == room.id], "reservations": [item for item in reservation_items if item["room_id"] == room.id]} for room in rooms], "days": days}


@router.post("/room-reservations")
@schedule_write_locked
def reserve_room(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    room = db.get(Room, as_int(payload.get("room_id", 0), "教室"))
    if not room or room.deleted_at is not None:
        raise HTTPException(404, "教室不存在")
    day = valid_date(str(payload.get("reservation_date", "")), "预约日期")
    start = valid_time(str(payload.get("start_time", "")), "开始时间")
    end = valid_time(str(payload.get("end_time", "")), "结束时间")
    if minutes(end) <= minutes(start):
        raise HTTPException(400, "结束时间必须晚于开始时间")
    repeat = max(1, min(52, as_int(payload.get("repeat_weeks", 1), "重复周数")))
    title = str(payload.get("title", "")).strip()
    if not title:
        raise HTTPException(400, "预约用途不能为空")
    created, skipped = 0, []
    for index in range(repeat):
        current_day = add_days(day, index * 7)
        try:
            _validate_room_reservation(db, room, current_day, start, end)
        except HTTPException as exc:
            skipped.append(f"{current_day} {exc.detail}")
            continue
        db.add(RoomReservation(room_id=room.id, title=title, reservation_date=current_day, start_time=start, end_time=end, usage_type=str(payload.get("usage_type", "internal")), notes=str(payload.get("notes", "")), created_by=user.username))
        created += 1
    audit(db, user, "room", "reserve", "room", room.id, {"created": created, "repeat_weeks": repeat, "skipped": skipped})
    db.commit()
    return {"ok": True, "created": created, "skipped": skipped}


@router.post("/room-reservations/import-ics")
@schedule_write_locked
def import_room_reservations_ics(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    """导入 Outlook 会议室日历：解析 ICS 文本并生成教室占用记录。

    指定 room_id 时全部归到该教室（一个教室一个 Outlook 日历的典型用法）；不指定时按日程里的地点自动匹配教室名称。
    大文件由前端按 VEVENT 边界分段提交；查重与冲突检测都按批处理，避免逐条查库。
    """
    text = str(payload.get("ics") or "")
    if not text.strip():
        raise HTTPException(400, "请上传 Outlook 导出的 .ics 日历文件")
    events = parse_ics(text)
    if not events:
        raise HTTPException(400, "没有解析到有效日程，请确认文件是日历导出（.ics）")
    if len(events) > ICS_MAX_EVENTS_PER_REQUEST:
        raise HTTPException(400, f"单次提交的日程有 {len(events)} 条，超过 {ICS_MAX_EVENTS_PER_REQUEST} 条，请分段导入")
    rooms = {row.id: row for row in db.query(Room).filter(Room.deleted_at.is_(None)).all()}
    default_room_id = as_int(payload.get("room_id", 0), "教室")
    if default_room_id and default_room_id not in rooms:
        raise HTTPException(400, "所选教室不存在，请重新选择")
    usage_type = str(payload.get("usage_type") or "outlook")
    skipped: list[str] = []
    # 1) 先把每条日程归到教室。
    assigned: list[tuple[dict, Room]] = []
    for event in events:
        room = rooms.get(default_room_id)
        if not room:
            for candidate in rooms.values():
                if candidate.name and event["location"] and candidate.name in event["location"]:
                    room = candidate
                    break
        if not room:
            skipped.append(f"{event['date']} {event['summary']}：未指定教室")
            continue
        assigned.append((event, room))
    # 2) 批量查重：一次问出这一段里所有已导入过的 UID，不再逐条查库。
    # 这里刻意不在 SQL 里加 deleted_at 条件：带上它 SQLite 会改用 deleted_at 索引，把整张表扫一遍；
    # 去掉之后走 external_uid 索引，几十条 UID 一次命中，回收站里的记录在内存里过滤掉即可。
    existing_uids: set[str] = set()
    uids = [event["uid"] for event, _ in assigned if event["uid"]]
    for index in range(0, len(uids), 400):
        rows = db.query(RoomReservation.external_uid, RoomReservation.deleted_at).filter(RoomReservation.external_uid.in_(uids[index:index + 400])).all()
        existing_uids.update(row[0] for row in rows if row[1] is None)
    # 3) 批量取冲突：只查本段涉及的日期，重叠判断放在内存里做。
    # busy 的键是 (教室, 日期)，值里的时间提前换算成分钟，整段导入不用反复拆字符串。
    busy: dict[tuple[int, str], list[tuple[int, int, str]]] = {}
    if assigned:
        dates = sorted({event["date"] for event, _ in assigned})
        room_ids = {room.id for _, room in assigned}
        for index in range(0, len(dates), 500):
            window = dates[index:index + 500]
            # 同样只按日期取数，教室、状态、回收站状态在内存里判断，走日期索引才不会全表扫。
            session_rows = db.query(ClassSession.room_id, ClassSession.session_date, ClassSession.start_time, ClassSession.end_time, ClassSession.status, ClassSession.deleted_at, Course.name).join(Course, ClassSession.course_id == Course.id).filter(
                ClassSession.session_date.in_(window)).all()
            for room_id, session_date, start_time, end_time, status, deleted_at, course_name in session_rows:
                if room_id not in room_ids or status != "scheduled" or deleted_at is not None:
                    continue
                busy.setdefault((room_id, session_date), []).append((_clock(start_time), _clock(end_time), f"与课程 {course_name} 冲突"))
            reservation_rows = db.query(RoomReservation.room_id, RoomReservation.reservation_date, RoomReservation.start_time, RoomReservation.end_time, RoomReservation.title, RoomReservation.status, RoomReservation.deleted_at).filter(
                RoomReservation.reservation_date.in_(window)).all()
            for room_id, reservation_date, start_time, end_time, title, status, deleted_at in reservation_rows:
                if room_id not in room_ids or status != "active" or deleted_at is not None:
                    continue
                busy.setdefault((room_id, reservation_date), []).append((_clock(start_time), _clock(end_time), f"与预约 {title} 冲突"))
    # 4) 逐条判定，命中的一律批量写入。
    # 本次导入内部的互相重叠检查也按 (教室, 日期) 分桶，只跟同一天同教室的日程比；
    # 否则一段几千条日程会退化成两两比较，条数一多就卡住。
    pending: dict[tuple[int, str], list[tuple[int, int]]] = {}
    rows_to_create: list[RoomReservation] = []
    for event, room in assigned:
        if event["uid"] and event["uid"] in existing_uids:
            skipped.append(f"{event['date']} {event['summary']}：已经导入过")
            continue
        start_min = _clock(event["start_time"])
        end_min = _clock(event["end_time"])
        conflict = next((label for begin, finish, label in busy.get((room.id, event["date"]), ()) if start_min < finish and begin < end_min), "")
        if not conflict and any(start_min < finish and begin < end_min for begin, finish in pending.get((room.id, event["date"]), ())):
            conflict = "与本次导入的其他日程重叠"
        if conflict:
            skipped.append(f"{event['date']} {event['start_time']}-{event['end_time']}：{conflict}")
            continue
        rows_to_create.append(RoomReservation(room_id=room.id, title=event["summary"][:160], reservation_date=event["date"], start_time=event["start_time"], end_time=event["end_time"], usage_type=usage_type, notes=event["description"][:500], external_uid=event["uid"][:160], source="outlook", created_by=user.username))
        pending.setdefault((room.id, event["date"]), []).append((start_min, end_min))
    db.add_all(rows_to_create)
    audit(db, user, "room", "import_ics", "room", default_room_id, {"created": len(rows_to_create), "skipped": len(skipped), "parsed": len(events)})
    db.commit()
    return {"ok": True, "created": len(rows_to_create), "skipped": skipped[:ICS_MAX_SKIPPED_REASONS], "skipped_count": len(skipped), "total": len(events)}


@router.patch("/room-reservations/{reservation_id}")
@schedule_write_locked
def update_room_reservation(reservation_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    row = db.get(RoomReservation, reservation_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "教室预约不存在")
    room = db.get(Room, as_int(payload.get("room_id", row.room_id), "教室"))
    if not room or room.deleted_at is not None:
        raise HTTPException(404, "教室不存在")
    day = valid_date(str(payload.get("reservation_date", row.reservation_date)), "预约日期")
    start = valid_time(str(payload.get("start_time", row.start_time)), "开始时间")
    end = valid_time(str(payload.get("end_time", row.end_time)), "结束时间")
    if minutes(end) <= minutes(start):
        raise HTTPException(400, "结束时间必须晚于开始时间")
    title = str(payload.get("title", row.title)).strip()
    if not title:
        raise HTTPException(400, "预约用途不能为空")
    _validate_room_reservation(db, room, day, start, end, reservation_id)
    row.room_id = room.id
    row.reservation_date = day
    row.start_time = start
    row.end_time = end
    row.title = title
    row.usage_type = str(payload.get("usage_type", row.usage_type))
    row.notes = str(payload.get("notes", row.notes))
    audit(db, user, "room", "update_reservation", "room_reservation", reservation_id, payload)
    db.commit()
    return {"ok": True}


@router.delete("/room-reservations/{reservation_id}")
@schedule_write_locked
def cancel_room_reservation(reservation_id: int, db: Session = Depends(get_db), user: User = Depends(require_bookings_write)):
    row = db.get(RoomReservation, reservation_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "教室预约不存在")
    row.status = "cancelled"
    audit(db, user, "room", "cancel_reservation", "room_reservation", reservation_id)
    db.commit()
    return {"ok": True}


@router.get("/courses")
def list_courses(course_type: str = Query(""), q: str = Query(""), active_only: bool = Query(False), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    """课程库列表：课程库页面与排课页共用同一份数据。"""
    query = db.query(Course).filter(Course.deleted_at.is_(None))
    if course_type:
        query = query.filter(Course.course_type.in_(course_type.split(",")))
    if active_only:
        query = query.filter(Course.active.is_(True))
    if q.strip():
        term = f"%{q.strip()}%"
        query = query.filter(or_(Course.name.like(term), Course.name_en.like(term)))
    rows = query.order_by(Course.course_type, Course.id).all()
    return {"items": [course_dict(row) for row in rows], "total": len(rows)}


def _course_product_id(db: Session, value) -> int | None:
    """课程关联的卡课产品：留空 / 0 表示不关联；产品不存在或已删除返回中文提示。"""
    product_id = as_int(value or 0, "关联卡课产品")
    if not product_id:
        return None
    product = db.get(CardProduct, product_id)
    if not product or product.deleted_at is not None:
        raise HTTPException(400, "关联的卡课产品不存在，请重新选择")
    return product_id


@router.post("/courses")
def create_course(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    allowed = {"course_type", "name", "name_en", "description", "description_en", "duration_minutes", "price", "color", "image_url", "active", "product_id"}
    data = clean_payload(payload, allowed)
    data["product_id"] = _course_product_id(db, data.get("product_id"))
    data["name"] = str(data.get("name", "")).strip()
    if not data["name"]:
        raise HTTPException(400, "课程名称不能为空")
    data["course_type"] = str(data.get("course_type", "")).strip()
    if data["course_type"] not in active_course_category_codes(db):
        raise HTTPException(400, "课程类别不合法")
    if "duration_minutes" in data:
        data["duration_minutes"] = as_int(data["duration_minutes"], "课程时长")
    if "price" in data:
        data["price"] = as_float(data["price"], "单节价格")
        if data["price"] < 0:
            raise HTTPException(400, "单节价格不能为负数")
    row = Course(**data)
    db.add(row)
    db.flush()
    audit(db, user, "catalog", "create", "course", row.id)
    db.commit()
    return course_dict(row)


@router.patch("/courses/{course_id}")
def update_course(course_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Course, course_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "课程不存在")
    allowed = {"course_type", "name", "name_en", "description", "description_en", "duration_minutes", "price", "color", "image_url", "active", "product_id"}
    changes = clean_payload(payload, allowed)
    if "product_id" in changes:
        changes["product_id"] = _course_product_id(db, changes["product_id"])
    if "name" in changes:
        changes["name"] = str(changes["name"]).strip()
        if not changes["name"]:
            raise HTTPException(400, "课程名称不能为空")
    if "course_type" in changes:
        changes["course_type"] = str(changes["course_type"]).strip()
        if changes["course_type"] not in active_course_category_codes(db):
            raise HTTPException(400, "课程类别不合法")
    if "duration_minutes" in changes:
        changes["duration_minutes"] = as_int(changes["duration_minutes"], "课程时长")
    if "price" in changes:
        changes["price"] = as_float(changes["price"], "单节价格")
        if changes["price"] < 0:
            raise HTTPException(400, "单节价格不能为负数")
    for key, value in changes.items():
        setattr(row, key, value)
    audit(db, user, "catalog", "update", "course", course_id, payload)
    db.commit()
    return course_dict(row)


@router.post("/courses/{course_id}/image")
def upload_course_image(course_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Course, course_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "课程不存在")
    raw = file.file.read(6 * 1024 * 1024 + 1)
    if len(raw) > 6 * 1024 * 1024:
        raise HTTPException(400, "课程图片不能超过 6MB")
    extension = Path(file.filename or "").suffix.lower()
    valid = (extension == ".png" and raw.startswith(b"\x89PNG\r\n\x1a\n")) or (extension in {".jpg", ".jpeg"} and raw.startswith(b"\xff\xd8")) or (extension == ".webp" and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP")
    if not valid:
        raise HTTPException(400, "仅支持 PNG、JPG 或 WebP 图片")
    directory = UPLOAD_DIR / "courses"
    directory.mkdir(parents=True, exist_ok=True)
    stored_name = f"course-{course_id}-{uuid.uuid4().hex}{extension}"
    (directory / stored_name).write_bytes(raw)
    previous = row.image_url
    row.image_url = f"/uploads/courses/{stored_name}"
    audit(db, user, "catalog", "upload_image", "course", course_id, {"size_bytes": len(raw)})
    db.commit()
    _remove_upload(previous, "courses")
    return course_dict(row)


@router.delete("/courses/{course_id}/image")
def delete_course_image(course_id: int, db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Course, course_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "课程不存在")
    previous = row.image_url
    row.image_url = ""
    audit(db, user, "catalog", "delete_image", "course", course_id)
    db.commit()
    _remove_upload(previous, "courses")
    return course_dict(row)


@router.post("/rooms")
def create_room(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    data = clean_payload(payload, ROOM_FIELDS)
    data["name"] = str(data.get("name", "")).strip()
    if not data["name"]:
        raise HTTPException(400, "教室名称不能为空")
    data["capacity"] = as_int(data.get("capacity", 10), "容纳人数")
    if data["capacity"] < 1:
        raise HTTPException(400, "容纳人数至少为 1")
    data["sort_order"] = as_int(data.get("sort_order", db.query(Room).filter(Room.deleted_at.is_(None)).count()), "排序")
    row = Room(**data)
    db.add(row)
    db.flush()
    audit(db, user, "catalog", "create", "room", row.id)
    db.commit()
    return room_dict(row)


@router.patch("/rooms/{room_id}")
def update_room(room_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Room, room_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "教室不存在")
    changes = clean_payload(payload, ROOM_FIELDS)
    if "name" in changes:
        changes["name"] = str(changes["name"]).strip()
        if not changes["name"]:
            raise HTTPException(400, "教室名称不能为空")
    if "capacity" in changes:
        changes["capacity"] = as_int(changes["capacity"], "容纳人数")
        if changes["capacity"] < 1:
            raise HTTPException(400, "容纳人数至少为 1")
    if "sort_order" in changes:
        changes["sort_order"] = as_int(changes["sort_order"], "排序")
    for key, value in changes.items():
        setattr(row, key, value)
    audit(db, user, "catalog", "update", "room", room_id, payload)
    db.commit()
    return room_dict(row)


@router.post("/rooms/reorder")
def reorder_rooms(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    ids = [as_int(value, "教室编号") for value in payload.get("room_ids", [])]
    rooms = db.query(Room).filter(Room.id.in_(ids), Room.deleted_at.is_(None)).all() if ids else []
    if len(rooms) != len(set(ids)) or len(ids) != db.query(Room).filter(Room.deleted_at.is_(None)).count():
        raise HTTPException(400, "请提交完整的教室排序")
    positions = {room_id: index for index, room_id in enumerate(ids)}
    for room in rooms:
        room.sort_order = positions[room.id]
    audit(db, user, "catalog", "reorder", "room", detail={"room_ids": ids})
    db.commit()
    return {"ok": True}


def _remove_upload(url: str, folder: str) -> None:
    """删除上传目录中已被替换或清空的旧文件，仅处理本系统自己上传的文件。"""
    if not url or not url.startswith(f"/uploads/{folder}/"):
        return
    path = UPLOAD_DIR / folder / Path(url).name
    try:
        path.unlink(missing_ok=True)
    except OSError:
        logger.warning("旧图片文件删除失败：%s", path)


def _validate_teacher_account(db: Session, user_id, exclude_teacher_id: int | None = None) -> User | None:
    """校验教练要关联的员工账号，返回账号对象；user_id 为空表示解除关联。"""
    if user_id in (None, "", 0, "0"):
        return None
    try:
        account_id = int(user_id)
    except (TypeError, ValueError):
        raise HTTPException(400, "关联的员工账号不合法") from None
    account = db.get(User, account_id)
    if not account or account.deleted_at is not None:
        raise HTTPException(400, "关联的员工账号不存在")
    if not account.active:
        raise HTTPException(400, "关联的员工账号已停用")
    if account.role != "teacher":
        raise HTTPException(400, "只能关联角色为“教练”的员工账号")
    query = db.query(Teacher).filter(Teacher.user_id == account_id, Teacher.deleted_at.is_(None))
    if exclude_teacher_id:
        query = query.filter(Teacher.id != exclude_teacher_id)
    if query.first():
        raise HTTPException(409, "该员工账号已关联其他教练")
    return account


@router.post("/teachers")
def create_teacher(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    allowed = {"user_id", "name", "name_en", "phone", "gender", "specialties", "specialties_en", "bio", "bio_en", "image_url", "visible", "active", "sort_order"}
    data = clean_payload(payload, allowed)
    linked_user = _validate_teacher_account(db, data.pop("user_id", None))
    if linked_user and not str(data.get("phone", "")).strip():
        data["phone"] = linked_user.phone or ""
    data["name"] = str(data.get("name", "")).strip()
    if not data["name"]:
        raise HTTPException(400, "教练姓名不能为空")
    data["sort_order"] = as_int(data.get("sort_order", db.query(Teacher).filter(Teacher.deleted_at.is_(None)).count()), "排序编号")
    row = Teacher(**data)
    if linked_user:
        row.user_id = linked_user.id
    db.add(row)
    db.flush()
    audit(db, user, "catalog", "create", "teacher", row.id, {"user_id": row.user_id})
    db.commit()
    return teacher_dict(row)


@router.patch("/teachers/{teacher_id}")
def update_teacher(teacher_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Teacher, teacher_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "教练不存在")
    allowed = {"user_id", "name", "name_en", "phone", "gender", "specialties", "specialties_en", "bio", "bio_en", "image_url", "visible", "active", "sort_order"}
    data = clean_payload(payload, allowed)
    if "user_id" in data:
        raw_account = data.pop("user_id")
        if raw_account in (None, "", 0, "0"):
            row.user_id = None
        elif str(raw_account) != str(row.user_id or ""):
            linked_user = _validate_teacher_account(db, raw_account, exclude_teacher_id=teacher_id)
            row.user_id = linked_user.id if linked_user else None
    if "name" in data:
        data["name"] = str(data["name"]).strip()
        if not data["name"]:
            raise HTTPException(400, "教练姓名不能为空")
    if "sort_order" in data:
        data["sort_order"] = as_int(data["sort_order"], "排序编号")
    for key, value in data.items():
        setattr(row, key, value)
    audit(db, user, "catalog", "update", "teacher", teacher_id, {"user_id": row.user_id})
    db.commit()
    return teacher_dict(row)


@router.post("/teachers/reorder")
def reorder_teachers(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    """教练排序：按提交的顺序重排排序编号，数字小的排前面。"""
    ids = [as_int(value, "教练编号") for value in payload.get("teacher_ids", [])]
    teachers = db.query(Teacher).filter(Teacher.id.in_(ids), Teacher.deleted_at.is_(None)).all() if ids else []
    if len(teachers) != len(set(ids)) or len(ids) != db.query(Teacher).filter(Teacher.deleted_at.is_(None)).count():
        raise HTTPException(400, "请提交完整的教练排序")
    positions = {teacher_id: index for index, teacher_id in enumerate(ids)}
    for teacher in teachers:
        teacher.sort_order = positions[teacher.id]
    audit(db, user, "catalog", "reorder", "teacher", detail={"teacher_ids": ids})
    db.commit()
    return {"ok": True}


@router.post("/teachers/{teacher_id}/photo")
def upload_teacher_photo(teacher_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Teacher, teacher_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "教练不存在")
    raw = file.file.read(4 * 1024 * 1024 + 1)
    if len(raw) > 4 * 1024 * 1024:
        raise HTTPException(400, "教练照片不能超过 4MB")
    extension = Path(file.filename or "").suffix.lower()
    valid = (extension == ".png" and raw.startswith(b"\x89PNG\r\n\x1a\n")) or (extension in {".jpg", ".jpeg"} and raw.startswith(b"\xff\xd8")) or (extension == ".webp" and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP")
    if not valid:
        raise HTTPException(400, "仅支持 PNG、JPG 或 WebP 照片")
    directory = UPLOAD_DIR / "teachers"
    directory.mkdir(parents=True, exist_ok=True)
    stored_name = f"teacher-{teacher_id}-{uuid.uuid4().hex}{extension}"
    (directory / stored_name).write_bytes(raw)
    previous = row.image_url
    row.image_url = f"/uploads/teachers/{stored_name}"
    audit(db, user, "catalog", "upload_photo", "teacher", teacher_id, {"size_bytes": len(raw)})
    db.commit()
    _remove_upload(previous, "teachers")
    return teacher_dict(row)


@router.delete("/teachers/{teacher_id}/photo")
def delete_teacher_photo(teacher_id: int, db: Session = Depends(get_db), user: User = Depends(require_catalog_write)):
    row = db.get(Teacher, teacher_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "教练不存在")
    previous = row.image_url
    row.image_url = ""
    audit(db, user, "catalog", "delete_photo", "teacher", teacher_id)
    db.commit()
    _remove_upload(previous, "teachers")
    return teacher_dict(row)
