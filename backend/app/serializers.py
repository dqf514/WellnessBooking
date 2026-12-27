from .card_state import card_display_status
from .category_service import label as category_label
from .category_service import name_en as category_name_en
from .category_service import tax_rate as category_tax_rate
from .models import Booking, CardProduct, ClassSession, Course, Member, MemberCard, PaymentMethod, RetailProduct, RetailSale, RetailSaleItem, RetailStockMove, Room, Teacher, Transaction, TransactionCategory, User
from .permissions import role_capabilities
from .utils import dt, json_loads, today
from .themes import resolve_theme


def user_dict(row: User) -> dict:
    return {"id": row.id, "username": row.username, "full_name": row.full_name, "phone": row.phone or "", "role": row.role, "active": row.active, "theme": resolve_theme(getattr(row, "theme", None)), "board_axes": getattr(row, "board_axes", None) or "rooms", "created_at": dt(row.created_at), "capabilities": role_capabilities(row.role)}


def member_dict(row: Member, include_cards: bool = False, cards_summary: bool = False) -> dict:
    data = {"id": row.id, "name": row.name, "name_en": row.name_en, "phone": row.phone, "gender": row.gender, "id_number": row.id_number, "birth_date": row.birth_date, "source": row.source, "advisor_id": row.advisor_id, "advisor_name": row.advisor.full_name if row.advisor else "", "emergency_phone": row.emergency_phone, "wechat": row.wechat, "wx_bound": bool(row.wx_openid), "email": row.email, "photo_url": row.photo_url, "notes": row.notes, "no_show_blocked_until": row.no_show_blocked_until, "active": row.active, "created_at": dt(row.created_at)}
    if include_cards:
        # 名单只显示卡片摘要，不带权益明细、共享名单与备注，体积小一个数量级。
        build = card_summary_dict if cards_summary else card_dict
        data["cards"] = [build(card) for card in sorted(row.cards, key=lambda item: item.id, reverse=True) if card.deleted_at is None]
    return data


def teacher_dict(row: Teacher) -> dict:
    return {"id": row.id, "user_id": row.user_id, "name": row.name, "name_en": row.name_en, "phone": row.phone, "gender": row.gender, "specialties": row.specialties, "specialties_en": row.specialties_en, "bio": row.bio, "bio_en": row.bio_en, "image_url": row.image_url, "visible": row.visible, "active": row.active, "sort_order": row.sort_order or 0}


def room_dict(row: Room) -> dict:
    return {"id": row.id, "name": row.name, "name_en": row.name_en, "capacity": row.capacity, "floor": row.floor, "sort_order": row.sort_order, "color": row.color, "active": row.active}


def course_dict(row: Course) -> dict:
    return {"id": row.id, "course_type": row.course_type, "name": row.name, "name_en": row.name_en, "description": row.description, "description_en": row.description_en, "duration_minutes": row.duration_minutes, "price": row.price, "color": row.color, "image_url": row.image_url, "active": row.active, "product_id": row.product_id or 0}


def product_dict(row: CardProduct) -> dict:
    return {"id": row.id, "name": row.name, "name_en": row.name_en, "category": row.category, "category_name": category_label(row.category), "category_name_en": category_name_en(row.category), "price": row.price, "original_price": row.original_price, "validity_days": row.validity_days, "total_sessions": row.total_sessions, "benefits": json_loads(row.benefits_json, []), "description": row.description, "description_en": row.description_en, "online_sale": row.online_sale, "active": row.active, "sort_order": row.sort_order or 0}


def card_dict(row: MemberCard) -> dict:
    expired = bool(row.expires_on and row.expires_on < today())
    shares = [share for share in getattr(row, "shares", []) if share.deleted_at is None]
    return {"id": row.id, "member_id": row.member_id, "product_id": row.product_id, "product_name": row.product.name, "product_name_en": row.product.name_en, "category": row.product.category, "card_no": row.card_no, "purchase_price": row.purchase_price, "purchased_at": row.purchased_at, "starts_on": row.starts_on, "expires_on": row.expires_on, "total_sessions": row.total_sessions, "remaining_sessions": row.remaining_sessions, "benefits": json_loads(row.benefits_json, []), "status": "expired" if expired and row.status == "active" else row.status, "display_status": card_display_status(row), "frozen_from": row.frozen_from, "frozen_until": row.frozen_until, "is_renewal": bool(row.is_renewal), "start_pending": bool(row.start_pending), "note": row.note, "version": row.version, "shared_with": [{"id": share.member_id, "name": share.member.name, "phone": share.member.phone} for share in shares]}


def card_summary_dict(row: MemberCard) -> dict:
    """会员名单用的精简卡信息：不含权益明细、共享名单、卡号与备注。"""
    return {"id": row.id, "member_id": row.member_id, "product_id": row.product_id, "product_name": row.product.name, "product_name_en": row.product.name_en, "category": row.product.category, "status": row.status, "display_status": card_display_status(row), "purchase_price": row.purchase_price, "starts_on": row.starts_on, "expires_on": row.expires_on, "total_sessions": row.total_sessions, "remaining_sessions": row.remaining_sessions, "start_pending": bool(row.start_pending)}


def profile_booking_dict(row: Booking) -> dict:
    """会员档案里的上课记录：只保留表格要用的字段。

    完整 booking_dict 会把会员资料（含备注）与课程/教练资料在每条记录里重复一遍，
    一位有上千条记录的会员会让档案接口膨胀到几 MB，这里只取表格需要的字段。
    """
    session = row.session
    course = session.course if session else None
    teacher = session.teacher if session else None
    return {"id": row.id, "status": row.status, "booked_at": dt(row.booked_at), "checked_in_at": dt(row.checked_in_at), "cancelled_at": dt(row.cancelled_at), "consumed": bool(row.consumed), "card_name": row.member_card.product.name if row.member_card else "免费体验券" if row.experience_voucher_id else "", "session_date": session.session_date if session else "", "start_time": session.start_time if session else "", "end_time": session.end_time if session else "", "course_type": course.course_type if course else "", "course_name": course.name if course else "", "course_name_en": course.name_en if course else "", "teacher_name": teacher.name if teacher else "", "teacher_name_en": teacher.name_en if teacher else ""}


def member_booking_dict(row: Booking) -> dict:
    """会员端「我的预约」用的精简记录。

    完整 booking_dict 会带上课程简介、教练简介并重复一次会员资料，
    老会员上千条记录时会让 /api/public/me 膨胀到几 MB，这里只留列表要用的字段，
    并把课程、教练、房间摊平，避免嵌套对象把 JSON 键名重复上千遍。
    """
    session = row.session
    course = session.course if session else None
    teacher = session.teacher if session else None
    room = session.room if session else None
    return {"id": row.id, "session_id": row.session_id, "status": row.status, "card_name": row.member_card.product.name if row.member_card else "免费体验券" if row.experience_voucher_id else "", "booked_at": dt(row.booked_at), "cancelled_at": dt(row.cancelled_at), "checked_in_at": dt(row.checked_in_at), "consumed": bool(row.consumed), "session_date": session.session_date if session else "", "start_time": session.start_time if session else "", "end_time": session.end_time if session else "", "course_type": course.course_type if course else "", "course_name": course.name if course else "", "course_name_en": course.name_en if course else "", "teacher_name": teacher.name if teacher else "", "teacher_name_en": teacher.name_en if teacher else "", "room_name": room.name if room else "", "room_name_en": room.name_en if room else ""}


def session_dict(row: ClassSession, detailed: bool = False, revenue_statuses: dict[int, dict] | None = None) -> dict:
    occupied = row.reserved_count
    data = {"id": row.id, "course_id": row.course_id, "teacher_id": row.teacher_id, "room_id": row.room_id, "session_date": row.session_date, "start_time": row.start_time, "end_time": row.end_time, "capacity": row.capacity, "status": row.status, "notes": row.notes, "booked_count": occupied, "available": max(0, row.capacity - occupied), "course": course_dict(row.course), "teacher": teacher_dict(row.teacher), "room": room_dict(row.room)}
    if detailed:
        data["bookings"] = [booking_dict(booking, include_session=False, revenue_status=(revenue_statuses.get(booking.id, {"revenue_posted": False, "revenue_amount": 0.0}) if revenue_statuses is not None else None)) for booking in sorted(row.bookings, key=lambda item: (item.status == "cancelled", item.booked_at), reverse=False) if booking.deleted_at is None]
    return data


def booking_dict(row: Booking, include_session: bool = True, revenue_status: dict | None = None) -> dict:
    consumption_amount = round(row.member_card.purchase_price / row.member_card.total_sessions, 2) if row.member_card and row.member_card.total_sessions else 0
    data = {"id": row.id, "session_id": row.session_id, "member_id": row.member_id, "member": member_dict(row.member), "member_card_id": row.member_card_id, "card_name": row.member_card.product.name if row.member_card else "免费体验券" if row.experience_voucher_id else "", "experience_voucher_id": row.experience_voucher_id, "consumption_amount": consumption_amount, "status": row.status, "source": row.source, "booked_at": dt(row.booked_at), "cancelled_at": dt(row.cancelled_at), "cancelled_by": row.cancelled_by, "checked_in_at": dt(row.checked_in_at), "completed_at": dt(row.completed_at), "consumed": row.consumed, "notes": row.notes}
    if revenue_status is not None:
        data["revenue_posted"] = bool(revenue_status.get("revenue_posted"))
        data["revenue_amount"] = round(float(revenue_status.get("revenue_amount", 0)), 2)
    if include_session:
        data["session"] = session_dict(row.session)
    return data


def no_show_dict(row: Booking) -> dict:
    """爽约列表用的精简结构：只保留表格要显示的字段，避免整包预约详情把列表撑大。"""
    session = row.session
    return {
        "id": row.id,
        "member_id": row.member_id,
        "status": row.status,
        "booked_at": dt(row.booked_at),
        "member": {
            "id": row.member.id,
            "name": row.member.name,
            "name_en": row.member.name_en,
            "phone": row.member.phone,
            "photo_url": row.member.photo_url,
            "no_show_blocked_until": row.member.no_show_blocked_until,
            "active": row.member.active,
        },
        "session": {
            "id": session.id,
            "session_date": session.session_date,
            "start_time": session.start_time,
            "end_time": session.end_time,
            "course": {"id": session.course.id, "name": session.course.name, "name_en": session.course.name_en},
        } if session else None,
    }


def transaction_dict(row: Transaction) -> dict:
    # 税率是入账那一刻的快照；老数据没有快照时按当前词典现查，保证小票上仍有税额。
    rate = row.tax_rate if row.tax_rate is not None and row.tax_rate >= 0 else category_tax_rate(row.category)
    return {"id": row.id, "member_id": row.member_id, "member_name": row.member.name if row.member else "", "member_card_id": row.member_card_id, "product_id": row.product_id, "booking_id": row.booking_id, "product_name": row.product.name if row.product else "", "product_name_en": row.product.name_en if row.product else "", "category": row.category, "category_name": category_label(row.category), "category_name_en": category_name_en(row.category), "tax_rate": round(float(rate), 4), "kind": row.kind, "amount": row.amount, "payment_method": row.payment_method, "payments": [{"payment_method": item.payment_method, "amount": round(float(item.amount), 2)} for item in getattr(row, "payment_details", [])], "status": row.status, "cash_basis": row.cash_basis, "revenue_mode": row.revenue_mode, "revenue_start_on": row.revenue_start_on, "revenue_days": row.revenue_days, "revenue_sequence": row.revenue_sequence, "created_by": row.created_by, "occurred_at": dt(row.occurred_at), "note": row.note, "redemption_code": row.redemption_code, "redeemed_at": dt(row.redeemed_at), "cancelled_at": dt(row.cancelled_at), "cancelled_by": row.cancelled_by, "is_renewal": bool(row.is_renewal), "source": row.source or "", "is_5d": bool(row.is_5d), "retail_sale_id": row.retail_sale_id}


def transaction_category_dict(row: TransactionCategory) -> dict:
    """入账类别词典条目。"""
    return {"id": row.id, "code": row.code, "name": row.name, "name_en": row.name_en or "", "tax_rate": round(float(row.tax_rate or 0), 4), "description": row.description or "", "sort_order": row.sort_order or 0, "active": bool(row.active)}


def payment_method_dict(row: PaymentMethod) -> dict:
    """结账方式词典条目。"""
    return {"id": row.id, "code": row.code, "name": row.name, "name_en": row.name_en or "", "description": row.description or "", "sort_order": row.sort_order or 0, "active": bool(row.active)}


def retail_product_dict(row: RetailProduct) -> dict:
    """零售商品：库存、成本 / 结算价与供应商一并给出，商品列表与结算弹层共用。"""
    return {"id": row.id, "code": row.code, "name": row.name, "name_en": row.name_en or "", "ownership": row.ownership, "unit": row.unit, "image_url": row.image_url or "", "price": round(float(row.price or 0), 2), "cost_price": round(float(row.cost_price or 0), 2), "supplier": row.supplier or "", "initial_stock": int(row.initial_stock or 0), "stock": int(row.stock or 0), "active": bool(row.active), "sort_order": int(row.sort_order or 0), "created_at": dt(row.created_at), "updated_at": dt(row.updated_at)}


def retail_stock_move_dict(row: RetailStockMove) -> dict:
    """出入库单据：带商品名与编号，列表页不再显示无意义的单据编号。"""
    return {"id": row.id, "product_id": row.product_id, "product_name": row.product.name if row.product else "", "product_name_en": row.product.name_en if row.product else "", "product_code": row.product.code if row.product else "", "ownership": row.product.ownership if row.product else "", "unit": row.product.unit if row.product else "", "kind": row.kind, "quantity": int(row.quantity or 0), "total_cost": round(float(row.total_cost or 0), 2), "note": row.note or "", "created_by": row.created_by or "", "occurred_at": dt(row.occurred_at)}


def retail_sale_item_dict(row: RetailSaleItem, received_amount: float) -> dict:
    """商品名与编号是快照；amount 为折前小计，received_amount 为分摊实收。"""
    return {"id": row.id, "sale_id": row.sale_id, "product_id": row.product_id, "product_name": row.product_name, "product_code": row.product_code, "ownership": row.ownership, "is_5d": bool(row.is_5d), "unit_price": round(float(row.unit_price or 0), 2), "quantity": int(row.quantity or 0), "amount": round(float(row.amount or 0), 2), "received_amount": round(received_amount, 2), "tax_rate": round(float(row.tax_rate or 0), 4)}


def retail_sale_dict(row: RetailSale) -> dict:
    """零售结算单：带明细，消费记录列表与详情共用。"""
    from .retail_service import received_amounts

    allocated = received_amounts(row)
    items = sorted(row.items, key=lambda item: item.id)
    return {"id": row.id, "code": row.code, "member_id": row.member_id, "member_name": row.member.name if row.member else "", "payment_method": row.payment_method, "gross_amount": round(float(row.gross_amount or 0), 2), "discount_amount": round(float(row.discount_amount or 0), 2), "amount": round(float(row.amount or 0), 2), "tax_rate": round(float(row.tax_rate or 0), 4), "note": row.note or "", "status": row.status, "created_by": row.created_by or "", "occurred_at": dt(row.occurred_at), "cancelled_at": dt(row.cancelled_at), "cancelled_by": row.cancelled_by or "", "items": [retail_sale_item_dict(item, allocated.get(item.id, 0.0)) for item in items]}
