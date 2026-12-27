import json
from collections import defaultdict
from datetime import datetime

from fastapi import APIRouter, Body, Depends, HTTPException, Query
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from ..card_service import issue_card, resolve_benefits, sync_benefit_product_names
from ..category_service import tax_rate as category_tax_rate
from ..database import get_db
from ..deps import require_capability_any, require_finance, require_finance_view, require_products_view, require_products_write, require_reports, require_revenue
from ..finance_service import PRODUCT_GROUP_ORDER, create_consumption_revenue, normalized_category, recognized_revenue, resolve_entry_options, resolve_purchase_revenue_mode, resolve_revenue_details, revenue_breakdown, system_revenue_mode
from ..log_util import audit
from ..models import Booking, CardProduct, ClassSession, Course, Member, Room, RoomReservation, Transaction, TransactionCategory, TransactionPayment, User
from ..payment_service import resolve as resolve_payment_method
from ..recycle_service import move_to_recycle
from ..serializers import product_dict, transaction_dict
from ..utils import as_float, as_int, clean_payload, minutes, today, valid_date

router = APIRouter(prefix="/api/admin", tags=["admin-finance"])
PRODUCT_FIELDS = {"name", "name_en", "category", "price", "original_price", "validity_days", "total_sessions", "description", "description_en", "online_sale", "active", "sort_order"}
MANUAL_FIELDS = {"member_id", "category", "amount", "payment_method", "payments", "note", "record_cash", "revenue_mode", "revenue_start_on", "revenue_days", "tax_rate"}
# 词典为空时仍认这些历史内置类别，保证老数据与老客户端不受影响。
LEGACY_CATEGORY_CODES = {"group", "private", "annual", "workshop", "training", "enterprise", "misc"}


def resolve_category(db: Session, value: str, field: str = "入账类别") -> str:
    """类别必须是「系统设置 → 类别词典」里已存在的类别。"""
    category = normalized_category(str(value or "").strip())
    if not category:
        raise HTTPException(400, f"{field}不能为空")
    known = db.query(TransactionCategory).filter(TransactionCategory.code == category, TransactionCategory.deleted_at.is_(None)).first()
    if known or category in LEGACY_CATEGORY_CODES:
        return category
    raise HTTPException(400, f"{field}不合法，请先在「系统设置 → 类别词典」中新增该类别")


def split_payment_methods(value: str) -> list[str]:
    """结账方式筛选支持多选，传逗号分隔。"""
    return [item for item in (part.strip() for part in (value or "").split(",")) if item]


def resolve_transaction_payments(db: Session, payload: dict, amount: float, fallback_method: str = "cash") -> tuple[str, list[dict]]:
    raw = payload.get("payments")
    if raw is None:
        method = resolve_payment_method(db, str(payload.get("payment_method", fallback_method)))
        return method, [{"payment_method": method, "amount": amount}]
    if not isinstance(raw, list) or not raw:
        raise HTTPException(400, "请至少添加一条支付明细")
    details: list[dict] = []
    methods: set[str] = set()
    for item in raw:
        if not isinstance(item, dict):
            raise HTTPException(400, "支付明细格式不正确")
        method = resolve_payment_method(db, str(item.get("payment_method", "")))
        if method in methods:
            raise HTTPException(400, "同一结账方式不能重复添加")
        methods.add(method)
        value = round(as_float(item.get("amount", 0), "支付金额"), 2)
        if value == 0 or (len(raw) > 1 and value < 0):
            raise HTTPException(400, "组合支付的每笔金额必须大于 0")
        details.append({"payment_method": method, "amount": value})
    if (len(details) > 1 and amount <= 0) or round(sum(item["amount"] for item in details) - amount, 2) != 0:
        raise HTTPException(400, "支付明细合计必须等于入账金额")
    return (details[0]["payment_method"] if len(details) == 1 else "split"), details


def query_transactions(db: Session, date_from: str = "", date_to: str = "", category: str = "", member_id: int = 0, payment_method: str = "") -> list[Transaction]:
    query = db.query(Transaction).options(selectinload(Transaction.payment_details)).filter(Transaction.deleted_at.is_(None))
    if date_from:
        query = query.filter(Transaction.occurred_at >= datetime.fromisoformat(f"{valid_date(date_from)}T00:00:00"))
    if date_to:
        query = query.filter(Transaction.occurred_at <= datetime.fromisoformat(f"{valid_date(date_to)}T23:59:59"))
    selected_categories = split_payment_methods(category)
    if selected_categories:
        categories = {alias for item in selected_categories for alias in {"private": ["private", "assessment"], "annual": ["annual", "package"]}.get(item, [item])}
        query = query.filter(Transaction.category.in_(categories))
    if member_id:
        query = query.filter(Transaction.member_id == member_id)
    methods = split_payment_methods(payment_method)
    if methods:
        query = query.filter(or_(Transaction.payment_method.in_(methods), Transaction.payment_details.any(TransactionPayment.payment_method.in_(methods))))
    return query.order_by(Transaction.occurred_at.desc(), Transaction.id.desc()).limit(1000).all()


def finance_totals(db: Session, rows: list[Transaction], *, date_from: str = "", date_to: str = "", category: str = "", member_id: int = 0, payment_method: str = "") -> dict:
    """流水总额（已扣退款）、营收总额（已扣退款）与退款总额，口径与流水列表一致。"""
    start = valid_date(date_from, "开始日期") if date_from else "0001-01-01"
    end = valid_date(date_to, "结束日期") if date_to else "9999-12-31"
    methods = split_payment_methods(payment_method)
    breakdown = revenue_breakdown(db, start, end, category=category, member_id=member_id, payment_methods=set(methods) if methods else None)
    refund = 0.0
    for row in rows:
        if row.kind != "refund" or not row.cash_basis or row.status not in {"paid", "refunded"}:
            continue
        details = [item for item in row.payment_details if not methods or item.payment_method in methods]
        refund += sum(abs(item.amount) for item in details) if details else (abs(row.amount) if not methods else 0.0)
    refund = round(refund, 2)
    return {"cash_total": breakdown["cash_received"], "revenue_total": breakdown["recognized"], "refund_total": refund}


@router.get("/products")
def list_products(db: Session = Depends(get_db), _: User = Depends(require_products_view)):
    rows = db.query(CardProduct).filter(CardProduct.deleted_at.is_(None)).all()
    # 先按类别归拢（团课 / 私教评估 / 年卡套餐 / 其他），同类内按自定义排序编号。
    rows.sort(key=lambda row: (PRODUCT_GROUP_ORDER.get(row.category, 99), row.sort_order or 0, row.id))
    return {"items": [product_dict(row) for row in rows]}


@router.get("/products/options")
def product_options(db: Session = Depends(get_db), _: User = Depends(require_capability_any("products.view", "catalog.view"))):
    """卡课产品的精简清单：「添加权益 → 指定产品」与课程编辑里的「关联卡课产品」共用。

    产品页与课程库分属两个能力（`products.view` / `catalog.view`），任一能力即可读取，
    避免某个岗位被改权限后下拉变空。停用的产品也列出来（带 `active`），否则历史关联会显示成空。
    """
    rows = db.query(CardProduct).filter(CardProduct.deleted_at.is_(None)).order_by(CardProduct.category, CardProduct.sort_order, CardProduct.id).all()
    return {"items": [{"id": row.id, "name": row.name, "name_en": row.name_en, "category": row.category, "total_sessions": row.total_sessions, "validity_days": row.validity_days, "active": row.active} for row in rows]}


@router.get("/revenue-policy")
def revenue_policy(product_id: int = Query(0), db: Session = Depends(get_db), _: User = Depends(require_revenue)):
    """购卡营收口径由系统设置统一决定，这里把当前口径告诉前端，前台不再逐单勾选。"""
    system = system_revenue_mode(db)
    product = db.get(CardProduct, product_id) if product_id else None
    effective = resolve_purchase_revenue_mode(db, product) if product else ("immediate" if system == "auto" else system)
    return {"system": system, "effective": effective, "validity_days": product.validity_days if product else 0}


@router.post("/products")
def create_product(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_products_write)):
    data = clean_payload(payload, PRODUCT_FIELDS)
    if not str(data.get("name", "")).strip():
        raise HTTPException(400, "产品名称不能为空")
    if as_float(data.get("price", 0), "价格") < 0 or as_int(data.get("validity_days", 0), "有效天数") < 1:
        raise HTTPException(400, "价格或有效期不合法")
    if "original_price" in data and as_float(data["original_price"], "原价") < 0:
        raise HTTPException(400, "原价不能为负数")
    if data.get("total_sessions") is not None and as_int(data["total_sessions"], "总次数") < 0:
        raise HTTPException(400, "总次数不能为负数")
    data["category"] = resolve_category(db, str(data.get("category", "group")), "产品类别")
    data["sort_order"] = as_int(data.get("sort_order", db.query(CardProduct).filter(CardProduct.deleted_at.is_(None)).count()), "排序编号")
    row = CardProduct(**data, benefits_json=json.dumps(resolve_benefits(db, payload.get("benefits", [])), ensure_ascii=False))
    db.add(row)
    db.flush()
    audit(db, user, "product", "create", "card_product", row.id, payload)
    db.commit()
    return product_dict(row)


@router.patch("/products/{product_id}")
def update_product(product_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_products_write)):
    row = db.get(CardProduct, product_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "产品不存在")
    changes = clean_payload(payload, PRODUCT_FIELDS)
    if "category" in changes:
        changes["category"] = resolve_category(db, str(changes["category"]), "产品类别")
    if "name" in changes and not str(changes["name"]).strip():
        raise HTTPException(400, "产品名称不能为空")
    if "price" in changes and as_float(changes["price"], "价格") < 0:
        raise HTTPException(400, "价格不能为负数")
    if "original_price" in changes and changes["original_price"] is not None and as_float(changes["original_price"], "原价") < 0:
        raise HTTPException(400, "原价不能为负数")
    if "validity_days" in changes and as_int(changes["validity_days"], "有效天数") < 1:
        raise HTTPException(400, "有效天数至少为 1 天")
    if "total_sessions" in changes and changes["total_sessions"] is not None and as_int(changes["total_sessions"], "总次数") < 0:
        raise HTTPException(400, "总次数不能为负数")
    if "sort_order" in changes:
        changes["sort_order"] = as_int(changes["sort_order"], "排序编号")
    for key, value in changes.items():
        setattr(row, key, value)
    if "benefits" in payload:
        row.benefits_json = json.dumps(resolve_benefits(db, payload["benefits"]), ensure_ascii=False)
    if "name" in changes:
        # 别的产品与已发出的会员卡可能把这个产品写进了专属权益，改名后要把快照一起改掉。
        sync_benefit_product_names(db, row)
    audit(db, user, "product", "update", "card_product", product_id, payload)
    db.commit()
    return product_dict(row)


@router.post("/products/reorder")
def reorder_products(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_products_write)):
    """卡课产品排序：按提交的顺序重排排序编号，便于把同类产品归拢到一起。"""
    ids = [as_int(value, "产品编号") for value in payload.get("product_ids", [])]
    products = db.query(CardProduct).filter(CardProduct.id.in_(ids), CardProduct.deleted_at.is_(None)).all() if ids else []
    if len(products) != len(set(ids)) or len(ids) != db.query(CardProduct).filter(CardProduct.deleted_at.is_(None)).count():
        raise HTTPException(400, "请提交完整的产品排序")
    positions = {product_id: index for index, product_id in enumerate(ids)}
    for product in products:
        product.sort_order = positions[product.id]
    audit(db, user, "product", "reorder", "card_product", detail={"product_ids": ids})
    db.commit()
    return {"ok": True}


@router.get("/transactions")
def list_transactions(date_from: str = Query(""), date_to: str = Query(""), category: str = Query(""), payment_method: str = Query(""), member_id: int = Query(0), db: Session = Depends(get_db), _: User = Depends(require_finance_view)):
    """财务流水：支持按结账方式（可多选）与类别筛选，并返回流水/营收/退款三项合计。"""
    rows = query_transactions(db, date_from, date_to, category, member_id, payment_method)
    totals = finance_totals(db, rows, date_from=date_from, date_to=date_to, category=category, member_id=member_id, payment_method=payment_method)
    return {"items": [transaction_dict(row) for row in rows], "total_amount": totals["cash_total"], "revenue_amount": totals["revenue_total"], "refund_amount": totals["refund_total"]}


@router.post("/transactions/manual")
def manual_transaction(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_finance)):
    amount = round(as_float(payload.get("amount", 0), "入账金额"), 2)
    if amount == 0:
        raise HTTPException(400, "入账金额不能为 0")
    member_id = payload.get("member_id") or None
    if member_id and not db.get(Member, int(member_id)):
        raise HTTPException(404, "会员不存在")
    category = resolve_category(db, str(payload.get("category", "misc")))
    record_cash, revenue_mode = resolve_entry_options(payload, exclusive=True)
    revenue_start_on, revenue_days = resolve_revenue_details(payload, revenue_mode, today(), 365)
    # 税率默认取该类别的税率（价内 %），前台可以逐单改。
    tax_rate = category_tax_rate(category) if "tax_rate" not in payload else as_float(payload.get("tax_rate"), "税率", default=category_tax_rate(category))
    if not 0 <= tax_rate <= 100:
        raise HTTPException(400, "税率需在 0 到 100 之间")
    payment_method, payments = resolve_transaction_payments(db, payload, amount)
    row = Transaction(member_id=member_id, category=category, tax_rate=round(tax_rate, 4), kind="manual", amount=amount, payment_method=payment_method, status="paid", cash_basis=record_cash, revenue_mode=revenue_mode, revenue_start_on=revenue_start_on, revenue_days=revenue_days, created_by=user.full_name or user.username, note=str(payload.get("note", "")))
    row.payment_details = [TransactionPayment(**item) for item in payments]
    db.add(row)
    db.flush()
    audit(db, user, "finance", "manual_entry", "transaction", row.id, payload)
    db.commit()
    return transaction_dict(row)


@router.patch("/transactions/{transaction_id}")
def update_manual_transaction(transaction_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_finance)):
    row = db.get(Transaction, transaction_id)
    if not row or row.kind != "manual" or row.status != "paid" or row.deleted_at is not None:
        raise HTTPException(404, "手工入账不存在或已不可编辑")
    changes = clean_payload(payload, MANUAL_FIELDS)
    if "amount" in changes:
        changes["amount"] = round(as_float(changes["amount"], "入账金额"), 2)
        if changes["amount"] == 0:
            raise HTTPException(400, "入账金额不能为 0")
    member_id = changes.get("member_id", row.member_id) or None
    if member_id:
        member = db.get(Member, int(member_id))
        if not member or member.deleted_at is not None:
            raise HTTPException(404, "会员不存在")
    changes["member_id"] = member_id
    if "category" in changes:
        changes["category"] = resolve_category(db, str(changes["category"]))
    if "tax_rate" in changes:
        rate = as_float(changes["tax_rate"], "税率", default=category_tax_rate(changes.get("category", row.category)))
        if not 0 <= rate <= 100:
            raise HTTPException(400, "税率需在 0 到 100 之间")
        changes["tax_rate"] = round(rate, 4)
    elif "category" in changes and changes["category"] != row.category:
        # 换了类别就跟着换成新类别的税率（除非前台另外指定了税率）。
        changes["tax_rate"] = category_tax_rate(changes["category"])
    options = {"record_cash": changes.get("record_cash", row.cash_basis), "revenue_mode": changes.get("revenue_mode", row.revenue_mode)}
    if row.cash_basis and row.revenue_mode != "none" and not {"record_cash", "revenue_mode"} & set(changes):
        options["record_cash"] = False
    record_cash, revenue_mode = resolve_entry_options(options, exclusive=True)
    revenue_start_on, revenue_days = resolve_revenue_details({"revenue_start_on": changes.get("revenue_start_on", row.revenue_start_on), "revenue_days": changes.get("revenue_days", row.revenue_days)}, revenue_mode, today(), 365)
    if {"amount", "payment_method", "payments"} & set(changes):
        payment_payload = dict(changes)
        if "payments" not in payment_payload and len(row.payment_details) > 1:
            payment_payload["payments"] = [{"payment_method": item.payment_method, "amount": item.amount} for item in row.payment_details]
        payment_method, payments = resolve_transaction_payments(db, payment_payload, changes.get("amount", row.amount), row.payment_method)
        changes["payment_method"] = payment_method
        row.payment_details = [TransactionPayment(**item) for item in payments]
    changes.pop("record_cash", None)
    changes.pop("payments", None)
    changes.update({"cash_basis": record_cash, "revenue_mode": revenue_mode, "revenue_start_on": revenue_start_on, "revenue_days": revenue_days})
    for key, value in changes.items():
        setattr(row, key, value)
    audit(db, user, "finance", "update_manual_entry", "transaction", transaction_id, changes)
    db.commit()
    return transaction_dict(row)


@router.delete("/transactions/{transaction_id}")
def delete_manual_transaction(transaction_id: int, db: Session = Depends(get_db), user: User = Depends(require_finance)):
    return move_to_recycle(db, "transactions", transaction_id, user)


@router.post("/transactions/{transaction_id}/refund")
def refund_transaction(transaction_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_finance)):
    original = db.get(Transaction, transaction_id)
    if not original or original.status != "paid" or original.amount <= 0 or original.kind not in {"purchase", "upgrade", "manual"} or original.deleted_at is not None:
        raise HTTPException(400, "该流水不可退款")
    if original.source == "retail":
        raise HTTPException(400, "零售结算请到「零售商品 → 消费记录」撤销整单，以同步退回库存并取消全部关联流水")
    amount = as_float(payload.get("amount", original.amount), "退款金额")
    if amount <= 0 or amount > original.amount:
        raise HTTPException(400, "退款金额不合法")
    original.status = "refunded"
    refund = Transaction(member_id=original.member_id, member_card_id=original.member_card_id, product_id=original.product_id, category=original.category, tax_rate=original.tax_rate if original.tax_rate is not None and original.tax_rate >= 0 else category_tax_rate(original.category), kind="refund", amount=-amount, payment_method=original.payment_method, status="paid", cash_basis=original.cash_basis, revenue_mode=original.revenue_mode, revenue_start_on=original.revenue_start_on, revenue_days=original.revenue_days, created_by=user.full_name or user.username, note=f"退款原单 #{original.id}：{payload.get('note', '')}")
    if original.member_card_id and amount >= original.amount:
        from ..models import MemberCard
        member_card = db.get(MemberCard, original.member_card_id)
        if member_card:
            member_card.status = "cancelled"
    if original.payment_details:
        ratio = amount / original.amount
        allocated = [round(item.amount * ratio, 2) for item in original.payment_details]
        allocated[-1] = round(amount - sum(allocated[:-1]), 2)
        refund.payment_details = [TransactionPayment(payment_method=item.payment_method, amount=-value) for item, value in zip(original.payment_details, allocated)]
    db.add(refund)
    db.flush()
    audit(db, user, "finance", "refund", "transaction", transaction_id, {"refund_id": refund.id, "amount": amount})
    db.commit()
    return transaction_dict(refund)


@router.post("/orders/redeem")
def redeem_order(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_revenue)):
    code = str(payload.get("redemption_code", "")).strip().upper()
    order = db.query(Transaction).filter(Transaction.redemption_code == code, Transaction.deleted_at.is_(None)).first()
    if not order or order.status != "pending" or not order.product_id or not order.member_id:
        raise HTTPException(404, "待核销电子码不存在")
    claimed = db.query(Transaction).filter(Transaction.id == order.id, Transaction.status == "pending").update({"status": "paid"}, synchronize_session=False)
    if claimed != 1:
        raise HTTPException(404, "待核销电子码不存在")
    member = db.get(Member, order.member_id)
    product = db.get(CardProduct, order.product_id)
    if not member or not product:
        raise HTTPException(404, "会员或卡课产品不存在")
    card = issue_card(db, member=member, product=product, price=order.amount, payment_method=order.payment_method, note=f"电子码 {code} 核销", record_transaction=False)
    order.status = "paid"
    order.member_card_id = card.id
    order.note = f"电子码 {code} 核销"
    order.redeemed_at = datetime.now()
    order.created_by = user.full_name or user.username
    if order.revenue_mode == "amortized":
        order.revenue_start_on = card.starts_on
        order.revenue_days = product.validity_days
    audit(db, user, "finance", "redeem_order", "transaction", order.id, {"card_id": card.id})
    db.commit()
    return {"ok": True, "card_id": card.id, "order": transaction_dict(order)}


@router.post("/bookings/{booking_id}/revenue")
def post_booking_revenue(booking_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_revenue)):
    booking = db.get(Booking, booking_id)
    if not booking:
        raise HTTPException(404, "预约不存在")
    row = create_consumption_revenue(db, booking=booking, amount=as_float(payload.get("amount", 0), "入账金额"), payment_method=resolve_payment_method(db, str(payload.get("payment_method", "fitness_member"))), note=str(payload.get("note", "")), user=user)
    try:
        db.flush()
        audit(db, user, "finance", "consumption_revenue", "transaction", row.id, {"booking_id": booking_id, "amount": row.amount, "payment_method": row.payment_method})
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "该预约已入营收，请勿重复入账")
    return transaction_dict(row)


def build_report(db: Session, start: str, end: str) -> dict:
    sessions = db.query(ClassSession).filter(ClassSession.session_date >= start, ClassSession.session_date <= end, ClassSession.deleted_at.is_(None)).all()
    session_ids = [row.id for row in sessions]
    bookings = db.query(Booking).filter(Booking.session_id.in_(session_ids), Booking.deleted_at.is_(None)).all() if session_ids else []
    revenue = recognized_revenue(db, start, end)
    course_stats = defaultdict(lambda: {"sessions": 0, "cancelled": 0, "attendees": 0, "bookings": 0})
    teacher_stats = defaultdict(lambda: {"sessions": 0, "minutes": 0, "attendees": 0, "cancelled": 0})
    course_names_en = {}
    teacher_names_en = {}
    weekday = defaultdict(int)
    hour = defaultdict(int)
    for session in sessions:
        course_name = session.course.name
        course_names_en[course_name] = session.course.name_en
        course_stats[course_name]["sessions"] += 1
        course_stats[course_name]["cancelled"] += int(session.status == "cancelled")
        teacher_name = session.teacher.name
        teacher_names_en[teacher_name] = session.teacher.name_en
        teacher_stats[teacher_name]["sessions"] += 1
        teacher_stats[teacher_name]["minutes"] += minutes(session.end_time) - minutes(session.start_time)
        teacher_stats[teacher_name]["cancelled"] += int(session.status == "cancelled")
        related = [row for row in bookings if row.session_id == session.id]
        attendees = len([row for row in related if row.status in {"checked_in", "completed"}])
        course_stats[course_name]["attendees"] += attendees
        course_stats[course_name]["bookings"] += len([row for row in related if row.status != "cancelled"])
        teacher_stats[teacher_name]["attendees"] += attendees
        weekday[datetime.fromisoformat(session.session_date).weekday()] += attendees
        hour[session.start_time[:2]] += attendees
    rooms = db.query(Room).filter(Room.deleted_at.is_(None)).order_by(Room.floor, Room.sort_order, Room.id).all()
    reservations = db.query(RoomReservation).filter(RoomReservation.reservation_date >= start, RoomReservation.reservation_date <= end, RoomReservation.status == "active", RoomReservation.deleted_at.is_(None)).all()
    days = (datetime.fromisoformat(end) - datetime.fromisoformat(start)).days + 1
    room_usage = []
    for room in rooms:
        used_sessions = [row for row in sessions if row.room_id == room.id and row.status == "scheduled"]
        used_reservations = [row for row in reservations if row.room_id == room.id]
        used_minutes = sum(minutes(row.end_time) - minutes(row.start_time) for row in used_sessions) + sum(minutes(row.end_time) - minutes(row.start_time) for row in used_reservations)
        internal_minutes = sum(minutes(row.end_time) - minutes(row.start_time) for row in used_reservations if row.usage_type == "internal")
        room_usage.append({"room_id": room.id, "room_name": room.name, "room_name_en": room.name_en, "used_hours": round(used_minutes / 60, 1), "internal_hours": round(internal_minutes / 60, 1), "utilization": round(used_minutes / max(1, days * 13 * 60) * 100, 1)})
    return {
        "range": {"from": start, "to": end},
        "summary": {"revenue": revenue["recognized"], "cash_received": revenue["cash_received"], "sessions": len(sessions), "cancelled_sessions": len([row for row in sessions if row.status == "cancelled"]), "attendees": len([row for row in bookings if row.status in {"checked_in", "completed"}]), "booking_count": len([row for row in bookings if row.status != "cancelled"]), "cancelled_bookings": len([row for row in bookings if row.status == "cancelled"])},
        "amortized_revenue": revenue["annual"],
        "private_recognized_revenue": revenue["private"],
        "revenue_by_category": revenue["by_category"],
        "cash_by_category": revenue["cash_by_category"],
        "course_stats": [{"label": key, "label_en": course_names_en.get(key, ""), **value} for key, value in sorted(course_stats.items(), key=lambda item: item[1]["attendees"], reverse=True)],
        "teacher_stats": [{"label": key, "label_en": teacher_names_en.get(key, ""), **value, "hours": round(value["minutes"] / 60, 1)} for key, value in sorted(teacher_stats.items(), key=lambda item: item[1]["minutes"], reverse=True)],
        "weekday": [{"label": key, "value": weekday.get(key, 0)} for key in range(7)],
        "hour": [{"label": key, "value": hour.get(key, 0)} for key in sorted(set(list(hour.keys()) + [f"{value:02d}" for value in range(7, 22)]))],
        "room_usage": room_usage,
    }


@router.get("/reports")
def reports(date_from: str = Query(""), date_to: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_reports)):
    start = valid_date(date_from or today()[:8] + "01", "开始日期")
    end = valid_date(date_to or today(), "结束日期")
    if end < start:
        raise HTTPException(400, "开始日期不能晚于结束日期")
    return build_report(db, start, end)
