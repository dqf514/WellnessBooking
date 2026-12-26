from fastapi import APIRouter, Body, Depends, HTTPException
from sqlalchemy.orm import Session

from ..card_service import issue_card
from ..category_service import tax_rate as category_tax_rate
from ..course_category_service import active_codes as active_course_category_codes
from ..database import get_db
from ..deps import require_cards_write, require_members_write, require_revenue
from ..log_util import audit
from ..membership_service import reminder_dict, voucher_dict
from ..models import Booking, CardProduct, ExperienceVoucher, Member, MemberCard, MemberCardShare, MemberReminder, Transaction, User
from ..payment_service import is_on_account
from ..payment_service import resolve as resolve_payment_method
from ..recycle_service import move_to_recycle
from ..serializers import card_dict
from ..utils import add_days, as_bool, as_float, as_int, today, valid_date

router = APIRouter(prefix="/api/admin", tags=["member-benefits"])


def _active_card(db: Session, card_id: int) -> MemberCard:
    card = db.get(MemberCard, card_id)
    if not card or card.status != "active" or card.deleted_at is not None:
        raise HTTPException(400, "仅正常会员卡可执行此操作")
    return card


@router.post("/cards/{card_id}/upgrade")
def upgrade_card(card_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_revenue)):
    from ..finance_service import REVENUE_MODES, resolve_entry_options, resolve_purchase_revenue_mode

    card = _active_card(db, card_id)
    product = db.get(CardProduct, as_int(payload.get("product_id", 0), "升级产品"))
    if not product or not product.active:
        raise HTTPException(404, "升级产品不存在或已停用")
    if product.id == card.product_id:
        raise HTTPException(400, "请选择不同的升级产品")
    difference = as_float(payload.get("price", max(0, product.price - card.purchase_price)), "补差金额")
    if difference < 0:
        raise HTTPException(400, "补差金额不能为负数")
    old_no = card.card_no
    card.status = "upgraded"
    card.note = f"已升级为 {product.name}；{payload.get('note', '')}".strip("；")
    card.version += 1

    starts_on = valid_date(str(payload.get("starts_on") or today()), "开卡日期")
    # 入账方式默认按系统设置判定，前台可逐单选择「入流水 / 入营收 / 营收每日均摊」。
    policy_mode = resolve_purchase_revenue_mode(db, product)
    requested_mode = str(payload.get("revenue_mode") or "").strip()
    record_cash, mode = resolve_entry_options(payload, product, revenue_mode=requested_mode if requested_mode in REVENUE_MODES else policy_mode)
    if mode == "amortized":
        revenue_days = as_int(payload.get("revenue_days") or product.validity_days, "营收均摊天数")
        if not 1 <= revenue_days <= 3650:
            raise HTTPException(400, "营收均摊天数需在 1 至 3650 天之间")
        revenue_start_on = valid_date(str(payload.get("revenue_start_on") or starts_on), "营收均摊开始日期")
    else:
        revenue_start_on, revenue_days = "", 0
    payment_method = resolve_payment_method(db, str(payload.get("payment_method", "wechat")))
    # 挂账的钱还没收到：一律不计入现金实收。
    if is_on_account(payment_method):
        record_cash = False
    new_card = issue_card(db, member=card.member, product=product, price=product.price, payment_method=payment_method, starts_on=starts_on, note=f"由原卡 {old_no} 补差升级", record_transaction=False)
    db.add(Transaction(member_id=card.member_id, member_card_id=new_card.id, product_id=product.id, category=product.category, tax_rate=category_tax_rate(product.category), kind="upgrade", amount=difference, payment_method=payment_method, status="paid", cash_basis=record_cash, revenue_mode=mode, revenue_start_on=revenue_start_on, revenue_days=revenue_days, created_by=user.full_name or user.username, note=f"原卡 {old_no} 升级为 {product.name}"))
    audit(db, user, "member_card", "upgrade", "member_card", card_id, {"new_card_id": new_card.id, "difference": difference, "record_cash": record_cash, "revenue_mode": mode})
    db.commit()
    return {"old_card": card_dict(card), "card": card_dict(new_card), "difference": difference}


@router.post("/cards/{card_id}/transfer")
def transfer_card(card_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_cards_write)):
    card = _active_card(db, card_id)
    target = db.get(Member, as_int(payload.get("target_member_id", 0), "接收会员"))
    if not target or not target.active or target.deleted_at is not None or target.id == card.member_id:
        raise HTTPException(400, "请选择有效的接收会员")
    pending = db.query(Booking).filter(Booking.member_card_id == card.id, Booking.consumed.is_(False), Booking.status.in_(["booked", "checked_in"]), Booking.deleted_at.is_(None)).count()
    if pending:
        raise HTTPException(400, "该卡仍关联未消课预约，请先取消或调整原会员预约")
    previous = card.member.name
    card.member_id = target.id
    card.note = f"由 {previous} 转入；{payload.get('note', '')}".strip("；")
    card.version += 1
    audit(db, user, "member_card", "transfer", "member_card", card_id, {"from_member": previous, "to_member_id": target.id})
    db.commit()
    return card_dict(card)


@router.post("/cards/{card_id}/share")
def share_card(card_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_cards_write)):
    card = _active_card(db, card_id)
    target = db.get(Member, as_int(payload.get("target_member_id", 0), "共享会员"))
    if not target or not target.active or target.deleted_at is not None or target.id == card.member_id:
        raise HTTPException(400, "请选择有效的共享会员")
    if db.query(MemberCardShare).filter(MemberCardShare.card_id == card.id, MemberCardShare.member_id == target.id, MemberCardShare.deleted_at.is_(None)).first():
        raise HTTPException(400, "该卡已共享给此会员")
    share = MemberCardShare(card_id=card.id, member_id=target.id, created_by=user.username)
    db.add(share)
    audit(db, user, "member_card", "share", "member_card", card_id, {"target_member_id": target.id})
    db.commit()
    return card_dict(card)


@router.delete("/cards/{card_id}/shares/{member_id}")
def unshare_card(card_id: int, member_id: int, db: Session = Depends(get_db), user: User = Depends(require_cards_write)):
    share = db.query(MemberCardShare).filter(MemberCardShare.card_id == card_id, MemberCardShare.member_id == member_id, MemberCardShare.deleted_at.is_(None)).first()
    if not share:
        raise HTTPException(404, "共享关系不存在")
    pending = db.query(Booking).filter(Booking.member_card_id == card_id, Booking.member_id == member_id, Booking.consumed.is_(False), Booking.status.in_(["booked", "checked_in"]), Booking.deleted_at.is_(None)).count()
    if pending:
        raise HTTPException(400, "共享会员仍有关联预约，请先取消后再移除共享")
    return move_to_recycle(db, "shares", share.id, user)


@router.post("/members/{member_id}/reminders")
def create_reminder(member_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_members_write)):
    if not (member := db.get(Member, member_id)) or member.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    content = str(payload.get("content", "")).strip()
    if not content:
        raise HTTPException(400, "提醒内容不能为空")
    raw_date = str(payload.get("remind_on", "")).strip()
    remind_on = valid_date(raw_date, "提醒日期") if raw_date else ""
    row = MemberReminder(member_id=member_id, content=content, remind_on=remind_on, created_by=user.username)
    db.add(row)
    db.flush()
    audit(db, user, "member", "create_reminder", "member_reminder", row.id, {"member_id": member_id})
    db.commit()
    return reminder_dict(row)


@router.patch("/reminders/{reminder_id}")
def update_reminder(reminder_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_members_write)):
    row = db.get(MemberReminder, reminder_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "提醒不存在")
    if "active" in payload:
        row.active = as_bool(payload["active"], "启用状态")
    if "content" in payload and str(payload["content"]).strip():
        row.content = str(payload["content"]).strip()
    audit(db, user, "member", "update_reminder", "member_reminder", reminder_id, payload)
    db.commit()
    return reminder_dict(row)


@router.post("/members/{member_id}/vouchers")
def create_voucher(member_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_cards_write)):
    if not (member := db.get(Member, member_id)) or member.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    course_type = str(payload.get("course_type", "group"))
    if course_type not in active_course_category_codes(db) | {"all"}:
        raise HTTPException(400, "体验券课程类别不合法")
    quantity = as_int(payload.get("quantity", 1), "体验次数")
    if not 1 <= quantity <= 100:
        raise HTTPException(400, "体验次数需在 1-100 之间")
    expires_on = valid_date(str(payload.get("expires_on") or add_days(today(), 30)), "有效期")
    if expires_on < today():
        raise HTTPException(400, "体验券有效期不能早于今天")
    row = ExperienceVoucher(member_id=member_id, course_type=course_type, total_sessions=quantity, remaining_sessions=quantity, expires_on=expires_on, note=str(payload.get("note", "")), issued_by=user.username)
    db.add(row)
    db.flush()
    audit(db, user, "member", "issue_voucher", "experience_voucher", row.id, {"member_id": member_id, "course_type": course_type, "quantity": quantity})
    db.commit()
    return voucher_dict(row)


@router.patch("/vouchers/{voucher_id}")
def update_voucher(voucher_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_cards_write)):
    row = db.get(ExperienceVoucher, voucher_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "体验券不存在")
    if "status" in payload:
        if payload["status"] not in {"active", "cancelled"}:
            raise HTTPException(400, "体验券状态不合法")
        row.status = payload["status"]
    audit(db, user, "member", "update_voucher", "experience_voucher", voucher_id, payload)
    db.commit()
    return voucher_dict(row)
