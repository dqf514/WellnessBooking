from datetime import datetime

from sqlalchemy import Boolean, DateTime, Float, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base
from .booking_notice import DEFAULT_BOOKING_NOTICE_EN, DEFAULT_BOOKING_NOTICE_ZH


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, onupdate=datetime.now)


class SoftDeleteMixin:
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    deleted_by: Mapped[str] = mapped_column(String(80), default="")
    deleted_state_json: Mapped[str] = mapped_column(Text, default="{}")


class User(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "users"
    id: Mapped[int] = mapped_column(primary_key=True)
    username: Mapped[str] = mapped_column(String(80), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(120), default="")
    phone: Mapped[str | None] = mapped_column(String(32), unique=True, nullable=True)
    role: Mapped[str] = mapped_column(String(24), default="viewer", index=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # 后台主题色：跟随登录账号保存，换电脑登录仍是同一套配色。
    theme: Mapped[str] = mapped_column(String(24), default="pine")
    # 教室总览的坐标轴方向：rooms（教室名在横轴，默认）/ swapped（教室名在纵轴）。
    # 跟随登录账号保存，换电脑登录仍是同一套看法。
    board_axes: Mapped[str] = mapped_column(String(16), default="rooms")


class Member(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "members"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120), index=True)
    name_en: Mapped[str] = mapped_column(String(120), default="")
    phone: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    gender: Mapped[str] = mapped_column(String(16), default="")
    id_number: Mapped[str] = mapped_column(String(64), default="")
    birth_date: Mapped[str] = mapped_column(String(10), default="")
    source: Mapped[str] = mapped_column(String(80), default="")
    advisor_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    emergency_phone: Mapped[str] = mapped_column(String(32), default="")
    wechat: Mapped[str] = mapped_column(String(80), default="")
    # 微信小程序登录：openid 是微信用户在本小程序下的唯一标识，unionid 是开放平台下的唯一标识。
    wx_openid: Mapped[str] = mapped_column(String(64), default="", index=True)
    wx_unionid: Mapped[str] = mapped_column(String(64), default="", index=True)
    email: Mapped[str] = mapped_column(String(160), default="")
    photo_url: Mapped[str] = mapped_column(String(600), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    no_show_blocked_until: Mapped[str] = mapped_column(String(10), default="")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # 外部系统主键：勤鸟历史数据导入时保留原始 ID，重复导入按它幂等去重。
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 勤鸟原系统的分类与客户级别，本系统暂无对应字段，原样保留备查。
    legacy_category: Mapped[str] = mapped_column(String(80), default="")
    legacy_customer_level: Mapped[str] = mapped_column(String(24), default="")

    advisor: Mapped[User | None] = relationship()
    cards: Mapped[list["MemberCard"]] = relationship(back_populates="member")


class Teacher(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "teachers"
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)
    name: Mapped[str] = mapped_column(String(120))
    name_en: Mapped[str] = mapped_column(String(120), default="")
    phone: Mapped[str] = mapped_column(String(32), default="")
    gender: Mapped[str] = mapped_column(String(16), default="")
    specialties: Mapped[str] = mapped_column(String(300), default="")
    specialties_en: Mapped[str] = mapped_column(String(300), default="")
    bio: Mapped[str] = mapped_column(Text, default="")
    bio_en: Mapped[str] = mapped_column(Text, default="")
    image_url: Mapped[str] = mapped_column(String(600), default="")
    visible: Mapped[bool] = mapped_column(Boolean, default=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # 排序编号：数字小的排在前面，主打教练可以放在最上面。
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 勤鸟原系统的教练类型与职位，本系统暂无对应字段，原样保留备查。
    legacy_position: Mapped[str] = mapped_column(String(120), default="")
    legacy_teacher_type: Mapped[str] = mapped_column(String(40), default="")


class Room(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "rooms"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    name_en: Mapped[str] = mapped_column(String(120), default="")
    capacity: Mapped[int] = mapped_column(Integer, default=10)
    floor: Mapped[str] = mapped_column(String(30), default="1F", index=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    color: Mapped[str] = mapped_column(String(20), default="#2f6b5b")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)


class CourseCategory(Base, TimestampMixin):
    __tablename__ = "course_categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    name_en: Mapped[str] = mapped_column(String(80), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Course(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "courses"
    id: Mapped[int] = mapped_column(primary_key=True)
    course_type: Mapped[str] = mapped_column(String(24), index=True)
    name: Mapped[str] = mapped_column(String(160))
    name_en: Mapped[str] = mapped_column(String(160), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    description_en: Mapped[str] = mapped_column(Text, default="")
    duration_minutes: Mapped[int] = mapped_column(Integer, default=60)
    price: Mapped[float] = mapped_column(Float, default=0)
    color: Mapped[str] = mapped_column(String(20), default="#2f6b5b")
    image_url: Mapped[str] = mapped_column(String(600), default="")
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 这门课对应哪个卡课产品：排课 / 预约这门课时，签到优先扣「指定了这个产品」的专属权益。
    product_id: Mapped[int | None] = mapped_column(ForeignKey("card_products.id"), nullable=True)


class ClassSession(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "class_sessions"
    id: Mapped[int] = mapped_column(primary_key=True)
    course_id: Mapped[int] = mapped_column(ForeignKey("courses.id"), index=True)
    teacher_id: Mapped[int] = mapped_column(ForeignKey("teachers.id"), index=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"), index=True)
    session_date: Mapped[str] = mapped_column(String(10), index=True)
    start_time: Mapped[str] = mapped_column(String(5))
    end_time: Mapped[str] = mapped_column(String(5))
    capacity: Mapped[int] = mapped_column(Integer, default=1)
    status: Mapped[str] = mapped_column(String(20), default="scheduled", index=True)
    notes: Mapped[str] = mapped_column(Text, default="")
    reserved_count: Mapped[int] = mapped_column(Integer, default=0)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)

    course: Mapped[Course] = relationship()
    teacher: Mapped[Teacher] = relationship()
    room: Mapped[Room] = relationship()
    bookings: Mapped[list["Booking"]] = relationship(back_populates="session")


class TransactionCategory(Base, TimestampMixin, SoftDeleteMixin):
    """入账类别词典：类别名称、英文名、税率与说明由管理员在系统设置里维护。

    code 是稳定键，产品与流水都存它；税率是价内税率（小票上的含税金额 ÷ (1 + 税率) 得去税金额）。
    """

    __tablename__ = "transaction_categories"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    name_en: Mapped[str] = mapped_column(String(80), default="")
    tax_rate: Mapped[float] = mapped_column(Float, default=6.0)
    description: Mapped[str] = mapped_column(Text, default="")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class PaymentMethod(Base, TimestampMixin, SoftDeleteMixin):
    """结账方式词典：现金、POS、微信……以及新增的「挂账」，由管理员在系统设置里维护。

    code 是稳定键，流水与会员卡都存它；名称与顺序可以随时改，历史数据按 code 找回名字。
    """

    __tablename__ = "payment_methods"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(24), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80))
    name_en: Mapped[str] = mapped_column(String(80), default="")
    description: Mapped[str] = mapped_column(Text, default="")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class CardProduct(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "card_products"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(160))
    name_en: Mapped[str] = mapped_column(String(160), default="")
    category: Mapped[str] = mapped_column(String(24), index=True)
    price: Mapped[float] = mapped_column(Float, default=0)
    original_price: Mapped[float] = mapped_column(Float, default=0)
    validity_days: Mapped[int] = mapped_column(Integer, default=30)
    total_sessions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    benefits_json: Mapped[str] = mapped_column(Text, default="[]")
    description: Mapped[str] = mapped_column(Text, default="")
    description_en: Mapped[str] = mapped_column(Text, default="")
    online_sale: Mapped[bool] = mapped_column(Boolean, default=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    # 排序编号：数字小的排在前面，便于把团课、私教评估、年卡分别归拢到一起。
    sort_order: Mapped[int] = mapped_column(Integer, default=0)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 勤鸟原系统的卡类型（期限卡 / 次卡 / 私教课 / 储值卡），本系统以 category 表达。
    legacy_card_type: Mapped[str] = mapped_column(String(24), default="")


class MemberCard(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "member_cards"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("card_products.id"))
    card_no: Mapped[str] = mapped_column(String(40), unique=True)
    purchase_price: Mapped[float] = mapped_column(Float, default=0)
    purchased_at: Mapped[str] = mapped_column(String(10), index=True)
    starts_on: Mapped[str] = mapped_column(String(10), default="")
    expires_on: Mapped[str] = mapped_column(String(10), index=True)
    total_sessions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    remaining_sessions: Mapped[int | None] = mapped_column(Integer, nullable=True)
    benefits_json: Mapped[str] = mapped_column(Text, default="[]")
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    frozen_from: Mapped[str] = mapped_column(String(10), default="")
    frozen_until: Mapped[str] = mapped_column(String(10), default="")
    is_renewal: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    # 开卡日期待定：首次签到时按签到当天自动开卡并顺延有效期。
    start_pending: Mapped[bool] = mapped_column(Boolean, default=False)
    opened_booking_id: Mapped[int] = mapped_column(Integer, default=0)
    note: Mapped[str] = mapped_column(Text, default="")
    version: Mapped[int] = mapped_column(Integer, default=0)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 勤鸟原字段：卡类型、原始状态文案、来源，以及「30天 / 10次」这类原始计量。
    legacy_card_type: Mapped[str] = mapped_column(String(24), default="")
    legacy_status: Mapped[str] = mapped_column(String(24), default="")
    legacy_source: Mapped[str] = mapped_column(String(80), default="")
    legacy_total: Mapped[str] = mapped_column(String(40), default="")
    legacy_remaining: Mapped[str] = mapped_column(String(40), default="")

    member: Mapped[Member] = relationship(back_populates="cards")
    product: Mapped[CardProduct] = relationship()


class Booking(Base, SoftDeleteMixin):
    __tablename__ = "bookings"
    id: Mapped[int] = mapped_column(primary_key=True)
    session_id: Mapped[int] = mapped_column(ForeignKey("class_sessions.id"), index=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    member_card_id: Mapped[int | None] = mapped_column(ForeignKey("member_cards.id"), nullable=True)
    experience_voucher_id: Mapped[int | None] = mapped_column(ForeignKey("experience_vouchers.id"), nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="booked", index=True)
    source: Mapped[str] = mapped_column(String(20), default="admin")
    booked_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    cancelled_by: Mapped[str] = mapped_column(String(80), default="")
    checked_in_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    consumed: Mapped[bool] = mapped_column(Boolean, default=False)
    # 本次核销的权益类型：card（扣卡的总次数）/ benefit:<类别>（扣分项权益）/ voucher（体验券）。
    # 撤销签到时按这里记录的类别精确返还，不会扣错地方。
    consumed_type: Mapped[str] = mapped_column(String(24), default="")
    notes: Mapped[str] = mapped_column(Text, default="")
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 勤鸟原字段：签到来源方式（0 前台 / 2 会员端 / 3 教练端）。
    legacy_source: Mapped[str] = mapped_column(String(24), default="")

    session: Mapped[ClassSession] = relationship(back_populates="bookings")
    member: Mapped[Member] = relationship()
    member_card: Mapped[MemberCard | None] = relationship()
    experience_voucher: Mapped["ExperienceVoucher | None"] = relationship()


class MemberCardShare(Base, SoftDeleteMixin):
    __tablename__ = "member_card_shares"
    id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[int] = mapped_column(ForeignKey("member_cards.id"), index=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    created_by: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    card: Mapped[MemberCard] = relationship(backref="shares")
    member: Mapped[Member] = relationship()


class ExperienceVoucher(Base, SoftDeleteMixin):
    __tablename__ = "experience_vouchers"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    course_type: Mapped[str] = mapped_column(String(24), default="group")
    total_sessions: Mapped[int] = mapped_column(Integer, default=1)
    remaining_sessions: Mapped[int] = mapped_column(Integer, default=1)
    expires_on: Mapped[str] = mapped_column(String(10), index=True)
    status: Mapped[str] = mapped_column(String(20), default="active")
    note: Mapped[str] = mapped_column(Text, default="")
    issued_by: Mapped[str] = mapped_column(String(80), default="")
    version: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    member: Mapped[Member] = relationship()


class MemberNotice(Base):
    """会员群发通知：可预约发送日期，到点由计划任务自动群发短信。"""
    __tablename__ = "member_notices"
    id: Mapped[int] = mapped_column(primary_key=True)
    title: Mapped[str] = mapped_column(String(160))
    content: Mapped[str] = mapped_column(Text)
    # 发送日期（YYYY-MM-DD）；范围 all=全部会员 / card_holders=已购卡客户 / selected=指定会员。
    send_on: Mapped[str] = mapped_column(String(10), default="", index=True)
    scope: Mapped[str] = mapped_column(String(24), default="all")
    member_ids: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default="scheduled")
    sent_count: Mapped[int] = mapped_column(Integer, default=0)
    failed_count: Mapped[int] = mapped_column(Integer, default=0)
    created_by: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    sent_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class MemberWechatSubscription(Base):
    """会员一次订阅授权对应一次发送额度；client_key 防止客户端重试重复累计。"""
    __tablename__ = "member_wechat_subscriptions"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    kind: Mapped[str] = mapped_column(String(24), index=True)
    template_id: Mapped[str] = mapped_column(String(80), default="")
    client_key: Mapped[str] = mapped_column(String(80), default="", index=True)
    status: Mapped[str] = mapped_column(String(20), default="active", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    member: Mapped[Member] = relationship()


class WechatMessageLog(Base):
    __tablename__ = "wechat_message_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id"), nullable=True, index=True)
    card_id: Mapped[int | None] = mapped_column(ForeignKey("member_cards.id"), nullable=True, index=True)
    kind: Mapped[str] = mapped_column(String(24), index=True)
    template_id: Mapped[str] = mapped_column(String(80), default="")
    status: Mapped[str] = mapped_column(String(20), index=True)
    reason: Mapped[str] = mapped_column(String(300), default="")
    provider_json: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)

    member: Mapped[Member] = relationship()


class MemberReminder(Base, SoftDeleteMixin):
    __tablename__ = "member_reminders"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    content: Mapped[str] = mapped_column(Text)
    remind_on: Mapped[str] = mapped_column(String(10), default="", index=True)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_by: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    member: Mapped[Member] = relationship()


class RoomReservation(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "room_reservations"
    id: Mapped[int] = mapped_column(primary_key=True)
    room_id: Mapped[int] = mapped_column(ForeignKey("rooms.id"), index=True)
    title: Mapped[str] = mapped_column(String(160))
    reservation_date: Mapped[str] = mapped_column(String(10), index=True)
    start_time: Mapped[str] = mapped_column(String(5))
    end_time: Mapped[str] = mapped_column(String(5))
    usage_type: Mapped[str] = mapped_column(String(24), default="internal")
    notes: Mapped[str] = mapped_column(Text, default="")
    # 从 Outlook 会议室日历导入的占用：external_uid 用于去重，source 标记来源。
    external_uid: Mapped[str] = mapped_column(String(160), default="", index=True)
    source: Mapped[str] = mapped_column(String(24), default="")
    status: Mapped[str] = mapped_column(String(20), default="active")
    created_by: Mapped[str] = mapped_column(String(80), default="")
    room: Mapped[Room] = relationship()


class MemberRecord(Base, SoftDeleteMixin):
    __tablename__ = "member_records"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    teacher_id: Mapped[int | None] = mapped_column(ForeignKey("teachers.id"), nullable=True)
    record_type: Mapped[str] = mapped_column(String(24), index=True)
    title: Mapped[str] = mapped_column(String(160))
    content: Mapped[str] = mapped_column(Text, default="")
    record_date: Mapped[str] = mapped_column(String(10), index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    teacher: Mapped[Teacher | None] = relationship()


class MemberDocument(Base, SoftDeleteMixin):
    __tablename__ = "member_documents"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("members.id"), index=True)
    category: Mapped[str] = mapped_column(String(24), default="contract", index=True)
    original_name: Mapped[str] = mapped_column(String(255))
    stored_name: Mapped[str] = mapped_column(String(255), unique=True)
    content_type: Mapped[str] = mapped_column(String(100), default="application/octet-stream")
    size_bytes: Mapped[int] = mapped_column(Integer, default=0)
    uploaded_by: Mapped[str] = mapped_column(String(80), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now)


class RetailProduct(Base, TimestampMixin, SoftDeleteMixin):
    """零售商品：场馆自售的实物商品（精油、瑜伽垫、饮品……），与卡课产品无关。

    `code` 是财务用来区分供应商的「商品编号」，未删除范围内唯一，至少三位数字。
    `ownership` 区分自有商品与寄售商品（供应商的货），财务要分开看，结算时可以一起结。
    `stock` 由出入库单据驱动：入库加、出库 / 报损 / 赠送减。
    """

    __tablename__ = "retail_products"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(24), index=True)
    name: Mapped[str] = mapped_column(String(160))
    name_en: Mapped[str] = mapped_column(String(160), default="")
    ownership: Mapped[str] = mapped_column(String(16), default="own", index=True)
    unit: Mapped[str] = mapped_column(String(16), default="件")
    image_url: Mapped[str] = mapped_column(String(600), default="")
    price: Mapped[float] = mapped_column(Float, default=0)
    # 成本 / 结算价：非必填，出入库单据上的「总成本/结算价」按它算默认值。
    cost_price: Mapped[float] = mapped_column(Float, default=0)
    supplier: Mapped[str] = mapped_column(String(120), default="")
    initial_stock: Mapped[int] = mapped_column(Integer, default=0)
    stock: Mapped[int] = mapped_column(Integer, default=0)
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0)


class RetailStockMove(Base, TimestampMixin):
    """零售商品的出入库单据：入库 / 出库 / 报损 / 赠送，以及建商品时的期初库存。

    `total_cost` 是按商品成本自动算出的「总成本/结算价」，允许手改成实际发生额。
    """

    __tablename__ = "retail_stock_moves"
    id: Mapped[int] = mapped_column(primary_key=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("retail_products.id"), index=True)
    kind: Mapped[str] = mapped_column(String(16), index=True)
    quantity: Mapped[int] = mapped_column(Integer, default=0)
    total_cost: Mapped[float] = mapped_column(Float, default=0)
    note: Mapped[str] = mapped_column(Text, default="")
    created_by: Mapped[str] = mapped_column(String(80), default="")
    occurred_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)

    product: Mapped["RetailProduct"] = relationship()


class RetailSale(Base, TimestampMixin, SoftDeleteMixin):
    """一次零售结算（订单头）：商品明细在 `RetailSaleItem`，入账流水在 `Transaction`。"""

    __tablename__ = "retail_sales"
    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(30), unique=True)
    member_id: Mapped[int | None] = mapped_column(ForeignKey("members.id"), nullable=True, index=True)
    payment_method: Mapped[str] = mapped_column(String(40), default="cash")
    gross_amount: Mapped[float] = mapped_column(Float, default=0)
    discount_amount: Mapped[float] = mapped_column(Float, default=0)
    amount: Mapped[float] = mapped_column(Float, default=0)
    tax_rate: Mapped[float] = mapped_column(Float, default=13.0)
    note: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), default="paid", index=True)
    created_by: Mapped[str] = mapped_column(String(80), default="")
    occurred_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    cancelled_by: Mapped[str] = mapped_column(String(80), default="")
    transaction_ids_json: Mapped[str] = mapped_column(Text, default="[]")

    member: Mapped["Member | None"] = relationship()
    items: Mapped[list["RetailSaleItem"]] = relationship()


class RetailSaleItem(Base, TimestampMixin):
    """零售结算里的每一行商品。商品名与编号做快照，商品改名或下架后小票与记录仍能还原。"""

    __tablename__ = "retail_sale_items"
    id: Mapped[int] = mapped_column(primary_key=True)
    sale_id: Mapped[int] = mapped_column(ForeignKey("retail_sales.id"), index=True)
    product_id: Mapped[int] = mapped_column(ForeignKey("retail_products.id"), index=True)
    product_name: Mapped[str] = mapped_column(String(160), default="")
    product_code: Mapped[str] = mapped_column(String(24), default="")
    ownership: Mapped[str] = mapped_column(String(16), default="own", index=True)
    is_5d: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    unit_price: Mapped[float] = mapped_column(Float, default=0)
    quantity: Mapped[int] = mapped_column(Integer, default=0)
    amount: Mapped[float] = mapped_column(Float, default=0)
    tax_rate: Mapped[float] = mapped_column(Float, default=13.0)

    sale: Mapped["RetailSale"] = relationship(back_populates="items")
    product: Mapped["RetailProduct"] = relationship()


class Transaction(Base, SoftDeleteMixin):
    __tablename__ = "transactions"
    id: Mapped[int] = mapped_column(primary_key=True)
    member_id: Mapped[int | None] = mapped_column(ForeignKey("members.id"), nullable=True, index=True)
    member_card_id: Mapped[int | None] = mapped_column(ForeignKey("member_cards.id"), nullable=True)
    product_id: Mapped[int | None] = mapped_column(ForeignKey("card_products.id"), nullable=True)
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id"), nullable=True, index=True)
    category: Mapped[str] = mapped_column(String(24), index=True)
    # 这笔流水从哪个业务模块来：零售结算写 "retail"，其余留空。
    source: Mapped[str] = mapped_column(String(24), default="", index=True)
    # 是否来自 5D 课程中售卖的零售商品：报表按它单独查 5D 的零售营收。
    is_5d: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    # 零售结算产生的流水指向销售单：小票按它找回卖掉的每件商品。
    retail_sale_id: Mapped[int | None] = mapped_column(ForeignKey("retail_sales.id"), nullable=True, index=True)
    # 入账当时的税率快照（价内税率 %）：-1 表示尚未设定，启动时按词典回填。
    # 快照后管理员改词典不会影响历史流水与已开出的小票。
    tax_rate: Mapped[float] = mapped_column(Float, default=-1.0)
    kind: Mapped[str] = mapped_column(String(24), default="purchase", index=True)
    amount: Mapped[float] = mapped_column(Float)
    payment_method: Mapped[str] = mapped_column(String(40), default="cash")
    status: Mapped[str] = mapped_column(String(20), default="paid", index=True)
    cash_basis: Mapped[bool] = mapped_column(Boolean, default=True)
    revenue_mode: Mapped[str] = mapped_column(String(24), default="legacy", index=True)
    revenue_start_on: Mapped[str] = mapped_column(String(10), default="")
    revenue_days: Mapped[int] = mapped_column(Integer, default=0)
    revenue_sequence: Mapped[int] = mapped_column(Integer, default=0)
    created_by: Mapped[str] = mapped_column(String(80), default="")
    occurred_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)
    note: Mapped[str] = mapped_column(Text, default="")
    redemption_code: Mapped[str | None] = mapped_column(String(30), unique=True, nullable=True)
    redeemed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    cancelled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    cancelled_by: Mapped[str] = mapped_column(String(80), default="")
    is_renewal: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)
    # 勤鸟原字段：流水号、业务类型与合同编号，便于与旧系统对账。
    legacy_flow_no: Mapped[str] = mapped_column(String(64), default="", index=True)
    legacy_business_type: Mapped[str] = mapped_column(String(40), default="")
    legacy_contract_no: Mapped[str] = mapped_column(String(64), default="")
    member: Mapped[Member | None] = relationship()
    product: Mapped[CardProduct | None] = relationship()
    payment_details: Mapped[list["TransactionPayment"]] = relationship(back_populates="transaction", cascade="all, delete-orphan")


class TransactionPayment(Base):
    __tablename__ = "transaction_payments"
    id: Mapped[int] = mapped_column(primary_key=True)
    transaction_id: Mapped[int] = mapped_column(ForeignKey("transactions.id"), index=True)
    payment_method: Mapped[str] = mapped_column(String(40), index=True)
    amount: Mapped[float] = mapped_column(Float)

    transaction: Mapped[Transaction] = relationship(back_populates="payment_details")


class AppSettings(Base):
    __tablename__ = "app_settings"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    venue_name: Mapped[str] = mapped_column(String(120), default="音昱 Wellness")
    venue_name_en: Mapped[str] = mapped_column(String(120), default="YINYU Wellness")
    address: Mapped[str] = mapped_column(String(300), default="上海市徐汇区建国西路 357 号")
    address_en: Mapped[str] = mapped_column(String(300), default="357 West Jianguo Road, Shanghai")
    phone: Mapped[str] = mapped_column(String(32), default="021-5555-2026")
    # 场馆坐标：会员端小程序里点地址可跳转导航（微信 openLocation 必须有经纬度）。
    venue_latitude: Mapped[float] = mapped_column(Float, default=0.0)
    venue_longitude: Mapped[float] = mapped_column(Float, default=0.0)
    logo_url: Mapped[str] = mapped_column(String(600), default="")
    favicon_url: Mapped[str] = mapped_column(String(600), default="")
    booking_cutoff_minutes: Mapped[int] = mapped_column(Integer, default=120)
    # 课程取消规则：会员在开课前多少分钟内不能自助取消（员工后台不受限）。0 表示不限制。
    booking_cancel_cutoff_minutes: Mapped[int] = mapped_column(Integer, default=120)
    booking_notice_zh: Mapped[str] = mapped_column(Text, default=DEFAULT_BOOKING_NOTICE_ZH)
    booking_notice_en: Mapped[str] = mapped_column(Text, default=DEFAULT_BOOKING_NOTICE_EN)
    no_show_block_days: Mapped[int] = mapped_column(Integer, default=7)
    reminder_hours: Mapped[int] = mapped_column(Integer, default=24)
    # 营收确认口径：auto（按卡种自动）/ immediate（购卡即全额确认）/ amortized（按有效期均摊）。
    revenue_mode: Mapped[str] = mapped_column(String(20), default="auto")
    # 测试期便利：登录页自动填入演示账号，正式上线前应关闭。
    demo_login_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    # 登录安全：图片验证码与短信二次验证（MFA）。
    captcha_enabled: Mapped[bool] = mapped_column(Boolean, default=True)
    mfa_enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    # 执行过「一键清除」后置位：不再自动写入演示数据，重启后台也不会冒出示例会员。
    demo_data_disabled: Mapped[bool] = mapped_column(Boolean, default=False)
    # 账单小票：模板（classic / modern / minimal）与自定义排版选项（JSON 文本）。
    receipt_template: Mapped[str] = mapped_column(String(24), default="classic")
    receipt_options: Mapped[str] = mapped_column(Text, default="")
    # 小程序首页轮播图：JSON 数组，每项 {"id", "url", "caption"}，图片存在 uploads/carousel 下。
    carousel_json: Mapped[str] = mapped_column(Text, default="")
    # 微信订阅消息模板：留空表示对应通知只走短信。
    wechat_template_booking: Mapped[str] = mapped_column(String(80), default="")
    wechat_template_cancel: Mapped[str] = mapped_column(String(80), default="")
    wechat_template_reminder: Mapped[str] = mapped_column(String(80), default="")
    wechat_template_card_expiry: Mapped[str] = mapped_column(String(80), default="")


class SmsSettings(Base):
    __tablename__ = "sms_settings"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    sp_id: Mapped[str] = mapped_column(String(32), default="")
    password_md5: Mapped[str] = mapped_column(String(64), default="")
    send_url: Mapped[str] = mapped_column(String(500), default="https://sms.shxinxinyun.com/api/send-sms-batch")
    balance_url: Mapped[str] = mapped_column(String(500), default="https://sms.shxinxinyun.com/api/balance")
    signature_prefix: Mapped[str] = mapped_column(String(32), default="【音昱上海】")
    notify_booking: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_cancel: Mapped[bool] = mapped_column(Boolean, default=True)
    notify_reminder: Mapped[bool] = mapped_column(Boolean, default=True)
    template_booking: Mapped[str] = mapped_column(Text, default="")
    template_cancel: Mapped[str] = mapped_column(Text, default="")
    template_reminder: Mapped[str] = mapped_column(Text, default="")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, onupdate=datetime.now)


class SmsOtpCode(Base):
    __tablename__ = "sms_otp_codes"
    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(32), index=True)
    purpose: Mapped[str] = mapped_column(String(32), index=True)
    code_hash: Mapped[str] = mapped_column(String(64))
    expires_at: Mapped[datetime] = mapped_column(DateTime, index=True)
    used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)


class SmsSendLog(Base):
    __tablename__ = "sms_send_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    purpose: Mapped[str] = mapped_column(String(40), index=True)
    phone: Mapped[str] = mapped_column(String(32), default="", index=True)
    booking_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    content: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(String(20), index=True)
    reason: Mapped[str] = mapped_column(String(80), default="")
    provider_json: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)


class OperationLog(Base):
    __tablename__ = "operation_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    actor_user_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    actor_username: Mapped[str] = mapped_column(String(80), default="", index=True)
    actor_role: Mapped[str] = mapped_column(String(24), default="")
    category: Mapped[str] = mapped_column(String(40), default="", index=True)
    action: Mapped[str] = mapped_column(String(60), default="", index=True)
    entity: Mapped[str] = mapped_column(String(40), default="")
    entity_id: Mapped[str] = mapped_column(String(60), default="")
    detail_json: Mapped[str] = mapped_column(Text, default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)
    external_id: Mapped[str] = mapped_column(String(64), default="", index=True)


class BackupPlanSettings(Base):
    __tablename__ = "backup_plan_settings"
    id: Mapped[int] = mapped_column(primary_key=True, default=1)
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    daily_time_hm: Mapped[str] = mapped_column(String(5), default="03:00")
    keep_last: Mapped[int] = mapped_column(Integer, default=15)
    last_run_date: Mapped[str] = mapped_column(String(10), default="")


class ApiKey(Base, TimestampMixin, SoftDeleteMixin):
    __tablename__ = "api_keys"
    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(100))
    key_prefix: Mapped[str] = mapped_column(String(24), index=True)
    key_suffix: Mapped[str] = mapped_column(String(4))
    key_hash: Mapped[str] = mapped_column(String(64), unique=True, index=True)
    scopes_json: Mapped[str] = mapped_column(Text, default="[]")
    active: Mapped[bool] = mapped_column(Boolean, default=True, index=True)
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    last_used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    last_used_ip: Mapped[str] = mapped_column(String(64), default="")
    rotated_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    creator: Mapped[User] = relationship()


class RolePermission(Base, TimestampMixin):
    """角色 → 能力的可编辑矩阵；保存后台「账号权限」里的勾选结果。

    只记录与默认角色权限不同的差异项，未出现在表里的角色沿用 permissions.py 的默认矩阵。
    """
    __tablename__ = "role_permissions"
    id: Mapped[int] = mapped_column(primary_key=True)
    role: Mapped[str] = mapped_column(String(24), index=True)
    capability: Mapped[str] = mapped_column(String(48), index=True)
    allowed: Mapped[bool] = mapped_column(Boolean, default=True)


class ApiKeyUsageLog(Base):
    __tablename__ = "api_key_usage_logs"
    id: Mapped[int] = mapped_column(primary_key=True)
    api_key_id: Mapped[int | None] = mapped_column(Integer, nullable=True, index=True)
    key_name: Mapped[str] = mapped_column(String(100), default="")
    key_prefix: Mapped[str] = mapped_column(String(24), default="", index=True)
    actor_user_id: Mapped[int | None] = mapped_column(Integer, nullable=True)
    method: Mapped[str] = mapped_column(String(10))
    path: Mapped[str] = mapped_column(String(500))
    status_code: Mapped[int] = mapped_column(Integer, index=True)
    ip: Mapped[str] = mapped_column(String(64), default="")
    user_agent: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, index=True)
