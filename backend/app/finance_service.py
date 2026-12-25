from collections import defaultdict
from datetime import datetime, timedelta

from fastapi import HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session

from .category_service import sort_order as category_sort_order
from .category_service import tax_rate as category_tax_rate
from .models import AppSettings, Booking, CardProduct, ClassSession, Course, Member, MemberCard, Transaction, User
from .utils import valid_date

REVENUE_MODES = {"none", "immediate", "amortized"}
SYSTEM_REVENUE_MODES = {"auto", "immediate", "amortized"}
CATEGORY_ORDER = {"group": 0, "private": 1, "annual": 2, "workshop": 3, "training": 4, "enterprise": 5, "misc": 6}
# 卡课产品的归拢顺序：团课产品、私教评估产品、年卡与组合套餐、工作坊与培训课。
PRODUCT_GROUP_ORDER = {"group": 0, "private": 1, "assessment": 1, "annual": 2, "package": 2, "workshop": 3, "training": 4, "enterprise": 5}


def normalized_category(value: str) -> str:
    return {"assessment": "private", "package": "annual"}.get(value, value)


def default_revenue_mode(product: CardProduct) -> str:
    if product.category in {"private", "assessment"}:
        return "none"
    if product.category in {"annual", "package"} or product.validity_days == 365:
        return "amortized"
    return "immediate"


def system_revenue_mode(db: Session) -> str:
    """系统设置里的营收口径；auto 表示按卡种自动判断。"""
    row = db.get(AppSettings, 1)
    mode = str(getattr(row, "revenue_mode", "") or "auto")
    return mode if mode in SYSTEM_REVENUE_MODES else "auto"


def resolve_purchase_revenue_mode(db: Session, product: CardProduct) -> str:
    """购卡营收口径以系统设置为准；私教/评估永远只在实际消课后确认营收。"""
    mode = system_revenue_mode(db)
    if product.category in {"private", "assessment"}:
        return "none"
    if mode == "auto":
        return default_revenue_mode(product)
    return mode


def resolve_entry_options(payload: dict, product: CardProduct | None = None, revenue_mode: str | None = None) -> tuple[bool, str]:
    raw_cash = payload.get("record_cash", True)
    record_cash = raw_cash if isinstance(raw_cash, bool) else str(raw_cash).lower() not in {"0", "false", "no", "off"}
    mode = str(revenue_mode or payload.get("revenue_mode") or (default_revenue_mode(product) if product else "immediate"))
    if mode not in REVENUE_MODES:
        raise HTTPException(400, "请选择有效的营收方式")
    if product and product.category in {"private", "assessment"} and mode != "none":
        raise HTTPException(400, "私教/评估购卡仅入流水，营收请在实际消课后入账")
    if not record_cash and mode == "none":
        raise HTTPException(400, "入流水和入营收至少需要选择一项")
    return record_cash, mode


def resolve_revenue_details(payload: dict, revenue_mode: str, starts_on: str = "", days: int = 0) -> tuple[str, int]:
    if revenue_mode != "amortized":
        return "", 0
    start = valid_date(str(payload.get("revenue_start_on") or starts_on), "营收均摊开始日期")
    validity = int(payload.get("revenue_days") or days or 0)
    if not 1 <= validity <= 3650:
        raise HTTPException(400, "营收均摊天数需在 1 至 3650 天之间")
    return start, validity


def _in_range(value: datetime, start: str, end: str) -> bool:
    return datetime.fromisoformat(f"{start}T00:00:00") <= value <= datetime.fromisoformat(f"{end}T23:59:59")


CATEGORY_ALIASES = {"private": {"private", "assessment"}, "annual": {"annual", "package"}}


def category_matches(category: str, wanted: str) -> bool:
    """类别筛选：私教/评估同属一大类，年卡/组合套餐同理。"""
    if not wanted:
        return True
    return normalized_category(category) in CATEGORY_ALIASES.get(wanted, {wanted})


def category_matches_any(category: str, wanted_list: list[str]) -> bool:
    """多选卡种筛选：命中任意一项即算匹配。"""
    return any(category_matches(category, item) for item in wanted_list if item)


def _amortized_amount(row: Transaction, card: MemberCard | None, product: CardProduct | None, start: str, end: str) -> float:
    if card is not None and card.start_pending:
        # 开卡日期待定：尚未开卡，不确认营收，开卡后再按实际开始日均摊。
        return 0.0
    start_value = row.revenue_start_on or (card.starts_on if card and card.starts_on else row.occurred_at.date().isoformat())
    validity = row.revenue_days or (product.validity_days if product else 0)
    if validity < 1:
        return 0.0
    range_start = datetime.fromisoformat(start).date()
    range_end = datetime.fromisoformat(end).date()
    amortization_start = datetime.fromisoformat(start_value).date()
    overlap_start = max(range_start, amortization_start)
    overlap_end = min(range_end, amortization_start + timedelta(days=validity - 1))
    days = max(0, (overlap_end - overlap_start).days + 1)
    return row.amount / validity * days


def _amortization_date(row: Transaction, card: MemberCard | None, product: CardProduct | None, start: str, end: str) -> str:
    """均摊营收归属的日期：取摊销起始日与统计区间起点的较晚者。"""
    start_value = row.revenue_start_on or (card.starts_on if card and card.starts_on else row.occurred_at.date().isoformat())
    amortization_start = datetime.fromisoformat(start_value).date()
    return max(amortization_start, datetime.fromisoformat(start).date()).isoformat()


def revenue_breakdown(db: Session, start: str, end: str, *, category: str = "", member_id: int = 0, payment_methods: set[str] | None = None) -> dict:
    """把现金与营收拆到每一笔流水，另附私教消课隐含营收行。

    ledger_rows 按发生日期归属期间，revenue_rows 按确认日期归属期间（均摊取摊销起始日），
    报表中心据此按任意维度汇总时，与“确认营收 / 现金实收”口径保持一致。
    category / member_id / payment_methods 用于财务入账页面按条件筛选口径。
    """
    transactions = db.query(Transaction).filter(Transaction.status.in_(["paid", "refunded"]), Transaction.deleted_at.is_(None)).order_by(Transaction.occurred_at, Transaction.id).all()
    cards = {row.id: row for row in db.query(MemberCard).all()}
    members = {row.id: row for row in db.query(Member).all()}
    products = {row.id: row for row in db.query(CardProduct).all()}
    revenue = defaultdict(float)
    cash_revenue = defaultdict(float)
    annual_revenue = 0.0
    private_revenue = 0.0
    cash_received = 0.0
    ledger_rows: list[dict] = []
    revenue_rows: list[dict] = []

    def add_revenue(category: str, amount: float, amortized: bool = False) -> None:
        nonlocal annual_revenue, private_revenue
        normalized = normalized_category(category)
        revenue[normalized] += amount
        if normalized == "private":
            private_revenue += amount
        if amortized:
            annual_revenue += amount

    for row in transactions:
        if not category_matches(row.category, category):
            continue
        if member_id and (row.member_id or 0) != member_id:
            continue
        if payment_methods and row.payment_method not in payment_methods:
            continue
        card = cards.get(row.member_card_id) if row.member_card_id else None
        product = products.get(card.product_id) if card and card.product_id else (products.get(row.product_id) if row.product_id else None)
        member = members.get(row.member_id) if row.member_id else None
        occurred = row.occurred_at.date().isoformat()
        in_range = _in_range(row.occurred_at, start, end)
        cash_amount = 0.0
        if row.cash_basis and in_range:
            cash_amount = row.amount
            cash_received += row.amount
            cash_revenue[normalized_category(row.category)] += row.amount
        recognized = 0.0
        recognized_date = ""
        mode = row.revenue_mode or "legacy"
        if mode == "immediate":
            if in_range:
                recognized = row.amount
                add_revenue(row.category, recognized)
                recognized_date = occurred
        elif mode == "amortized":
            recognized = _amortized_amount(row, card, product, start, end)
            add_revenue(row.category, recognized, amortized=True)
            recognized_date = _amortization_date(row, card, product, start, end)
        elif mode == "none":
            recognized = 0.0
        else:
            annual = bool(product and product.category in {"annual", "package", "group"} and product.validity_days == 365)
            if annual:
                recognized = _amortized_amount(row, card, product, start, end)
                add_revenue(row.category, recognized, amortized=True)
                recognized_date = _amortization_date(row, card, product, start, end)
            elif row.category == "private" and row.product_id and row.kind in {"purchase", "upgrade"}:
                recognized = 0.0
            elif in_range:
                recognized = row.amount
                add_revenue(row.category, recognized)
                recognized_date = occurred
        base = {
            "date": occurred,
            "month": occurred[:7],
            "category": normalized_category(row.category),
            "product": product.name if product else "",
            "member": member.name if member else "",
            "member_id": row.member_id or 0,
            "advisor": member.advisor.full_name if member and member.advisor else "",
            "payment": row.payment_method,
            "kind": row.kind,
            "revenue_mode": mode,
            # 这笔流水是不是 5D 课程里卖掉的零售：报表中心按它单独筛。
            "is_5d": bool(getattr(row, "is_5d", False)),
        }
        if in_range:
            ledger_rows.append({
                **base,
                "amount": row.amount,
                "cash_amount": cash_amount,
                "recognized": 0.0,
                "sales_amount": row.amount if (row.kind in {"purchase", "upgrade"} and row.amount > 0) else 0.0,
                "refund_amount": abs(row.amount) if row.kind == "refund" else 0.0,
            })
        if recognized:
            revenue_rows.append({
                **base,
                "date": recognized_date or occurred,
                "month": (recognized_date or occurred)[:7],
                "amount": 0.0,
                "cash_amount": 0.0,
                "recognized": recognized,
                "sales_amount": 0.0,
                "refund_amount": 0.0,
            })

    revenue_booking_ids = {row[0] for row in db.query(Transaction.booking_id).filter(Transaction.booking_id.isnot(None), Transaction.deleted_at.is_(None)).all()}
    explicit_card_ids = {row[0] for row in db.query(Transaction.member_card_id).filter(Transaction.member_card_id.isnot(None), Transaction.kind.in_(["purchase", "upgrade"]), Transaction.revenue_mode != "legacy", Transaction.deleted_at.is_(None)).all()}
    consumed = db.query(Booking).join(ClassSession).join(Course).filter(
        ClassSession.session_date >= start,
        ClassSession.session_date <= end,
        ClassSession.deleted_at.is_(None),
        Course.course_type.in_(["private", "assessment"]),
        Booking.consumed.is_(True),
        Booking.status.in_(["checked_in", "completed"]),
        Booking.deleted_at.is_(None),
    ).all()
    for booking in consumed:
        if booking.id in revenue_booking_ids or booking.member_card_id in explicit_card_ids:
            continue
        card = booking.member_card
        if not card or card.product.category not in {"private", "assessment"} or not card.total_sessions:
            continue
        if category and not category_matches("private", category):
            continue
        if member_id and (booking.member_id or 0) != member_id:
            continue
        if payment_methods and "fitness_member" not in payment_methods:
            continue
        amount = card.purchase_price / card.total_sessions
        add_revenue("private", amount)
        member = booking.member
        revenue_rows.append({
            "date": booking.session.session_date,
            "month": booking.session.session_date[:7],
            "category": "private",
            "product": card.product.name if card.product else "",
            "member": member.name if member else "",
            "member_id": booking.member_id or 0,
            "advisor": member.advisor.full_name if member and member.advisor else "",
            "payment": "fitness_member",
            "kind": "consumption",
            "revenue_mode": "immediate",
            "amount": 0.0,
            "cash_amount": 0.0,
            "recognized": amount,
            "sales_amount": 0.0,
            "refund_amount": 0.0,
        })

    ordered = sorted(revenue.items(), key=lambda item: (category_sort_order(item[0]), item[0]))
    ordered_cash = sorted(cash_revenue.items(), key=lambda item: (category_sort_order(item[0]), item[0]))
    return {
        "cash_received": round(cash_received, 2),
        "recognized": round(sum(revenue.values()), 2),
        "annual": round(annual_revenue, 2),
        "private": round(private_revenue, 2),
        "by_category": [{"label": key, "value": round(value, 2)} for key, value in ordered],
        "cash_by_category": [{"label": key, "value": round(value, 2)} for key, value in ordered_cash],
        "ledger_rows": ledger_rows,
        "revenue_rows": revenue_rows,
    }


def amortized_daily(db: Session, start: str, end: str) -> list[dict]:
    """把「按有效期均摊」的流水按天展开，每天一行：金额 = 流水金额 / 有效期天数。

    只包含会按摊销确认营收的流水（revenue_mode=amortized，或历史口径里的 365 天年卡/套餐/团课卡）；
    开卡日期待定、有效期缺失或金额为 0 的不参与。报表中心的「年卡每日摊销」数据源用它，
    合计口径与 revenue_breakdown 的确认营收一致（区间内每天之和 = 该区间的均摊确认营收）。
    """
    range_start = datetime.fromisoformat(start).date()
    range_end = datetime.fromisoformat(end).date()
    transactions = db.query(Transaction).filter(Transaction.status.in_(["paid", "refunded"]), Transaction.deleted_at.is_(None)).order_by(Transaction.occurred_at, Transaction.id).all()
    cards = {row.id: row for row in db.query(MemberCard).all()}
    members = {row.id: row for row in db.query(Member).all()}
    products = {row.id: row for row in db.query(CardProduct).all()}
    daily_rows: list[dict] = []
    for row in transactions:
        card = cards.get(row.member_card_id) if row.member_card_id else None
        product = products.get(card.product_id) if card and card.product_id else (products.get(row.product_id) if row.product_id else None)
        mode = row.revenue_mode or "legacy"
        amortized = mode == "amortized" or (mode == "legacy" and bool(product and product.category in {"annual", "package", "group"} and product.validity_days == 365))
        if not amortized:
            continue
        if card is not None and card.start_pending:
            continue
        start_value = row.revenue_start_on or (card.starts_on if card and card.starts_on else row.occurred_at.date().isoformat())
        validity = row.revenue_days or (product.validity_days if product else 0)
        if validity < 1 or not row.amount:
            continue
        amortization_start = datetime.fromisoformat(start_value).date()
        overlap_start = max(range_start, amortization_start)
        overlap_end = min(range_end, amortization_start + timedelta(days=validity - 1))
        if overlap_end < overlap_start:
            continue
        member = members.get(row.member_id) if row.member_id else None
        daily = row.amount / validity
        day = overlap_start
        while day <= overlap_end:
            daily_rows.append({
                "date": day.isoformat(),
                "month": day.isoformat()[:7],
                "category": normalized_category(row.category),
                "product": product.name if product else "",
                "member": member.name if member else "",
                "member_id": row.member_id or 0,
                "advisor": member.advisor.full_name if member and member.advisor else "",
                "kind": row.kind,
                "is_5d": bool(getattr(row, "is_5d", False)),
                "recognized": daily,
            })
            day += timedelta(days=1)
    return daily_rows


def recognized_revenue(db: Session, start: str, end: str, **filters) -> dict:
    data = revenue_breakdown(db, start, end, **filters)
    return {key: data[key] for key in ("cash_received", "recognized", "annual", "private", "by_category", "cash_by_category")}


def create_consumption_revenue(db: Session, *, booking: Booking, amount: float, payment_method: str, note: str, user: User) -> Transaction:
    if booking.deleted_at is not None or booking.status not in {"checked_in", "completed"} or not booking.consumed:
        raise HTTPException(400, "仅已签到消课的私教/评估预约可入营收")
    if booking.session.course.course_type not in {"private", "assessment"}:
        raise HTTPException(400, "仅私教/评估预约支持消课营收")
    value = round(float(amount), 2)
    if value <= 0:
        raise HTTPException(400, "营收金额必须大于 0")
    existing = db.query(func.coalesce(func.sum(Transaction.amount), 0)).filter(Transaction.booking_id == booking.id, Transaction.kind.in_(["consumption", "consumption_reversal"]), Transaction.status == "paid", Transaction.deleted_at.is_(None)).scalar()
    if float(existing) > 0:
        raise HTTPException(409, "该预约已入营收，请勿重复入账")
    sequence = db.query(func.count(Transaction.id)).filter(Transaction.booking_id == booking.id, Transaction.kind == "consumption", Transaction.deleted_at.is_(None)).scalar() + 1
    card = booking.member_card
    row = Transaction(
        booking_id=booking.id,
        member_id=booking.member_id,
        member_card_id=booking.member_card_id,
        product_id=card.product_id if card else None,
        category="private",
        tax_rate=category_tax_rate("private"),
        kind="consumption",
        amount=value,
        payment_method=payment_method,
        status="paid",
        cash_basis=False,
        revenue_mode="immediate",
        revenue_sequence=sequence,
        created_by=user.full_name or user.username,
        note=note.strip() or f"{booking.session.course.name} · {booking.session.session_date} 消课营收",
    )
    db.add(row)
    return row


def reverse_booking_revenue(db: Session, booking: Booking, actor_name: str) -> Transaction | None:
    rows = db.query(Transaction).filter(Transaction.booking_id == booking.id, Transaction.kind.in_(["consumption", "consumption_reversal"]), Transaction.status == "paid", Transaction.deleted_at.is_(None)).all()
    amount = round(sum(row.amount for row in rows), 2)
    if amount <= 0:
        return None
    original = next((row for row in sorted(rows, key=lambda item: item.id, reverse=True) if row.kind == "consumption"), None)
    if not original:
        return None
    row = Transaction(
        booking_id=booking.id,
        member_id=booking.member_id,
        member_card_id=original.member_card_id,
        product_id=original.product_id,
        category="private",
        tax_rate=original.tax_rate if original.tax_rate is not None and original.tax_rate >= 0 else category_tax_rate("private"),
        kind="consumption_reversal",
        amount=-amount,
        payment_method=original.payment_method,
        status="paid",
        cash_basis=False,
        revenue_mode="immediate",
        revenue_sequence=original.revenue_sequence,
        created_by=actor_name,
        note=f"取消签到，冲销营收原单 #{original.id}",
    )
    db.add(row)
    return row
