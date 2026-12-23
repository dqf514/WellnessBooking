import logging

from sqlalchemy import create_engine, event, inspect, text
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from sqlalchemy.pool import StaticPool

from .config import DATABASE_URL

logger = logging.getLogger(__name__)


class Base(DeclarativeBase):
    pass


connect_args = {"check_same_thread": False, "timeout": 30}
if DATABASE_URL.startswith("sqlite"):
    engine = create_engine(
        DATABASE_URL,
        connect_args=connect_args,
        poolclass=StaticPool if ":memory:" in DATABASE_URL else None,
    )

    @event.listens_for(engine, "connect")
    def set_sqlite_pragma(dbapi_connection, _):
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.execute("PRAGMA journal_mode=WAL")
        cursor.close()
else:
    engine = create_engine(DATABASE_URL)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def ensure_schema():
    with engine.begin() as connection:
        additions = {
            "users": {"theme": "VARCHAR(24) DEFAULT 'pine'", "board_axes": "VARCHAR(16) DEFAULT 'rooms'"},
            "app_settings": {"logo_url": "VARCHAR(600) DEFAULT ''", "favicon_url": "VARCHAR(600) DEFAULT ''", "revenue_mode": "VARCHAR(20) DEFAULT 'auto'", "demo_login_enabled": "BOOLEAN DEFAULT 1", "captcha_enabled": "BOOLEAN DEFAULT 1", "mfa_enabled": "BOOLEAN DEFAULT 0", "demo_data_disabled": "BOOLEAN DEFAULT 0", "receipt_template": "VARCHAR(24) DEFAULT 'classic'", "receipt_options": "TEXT DEFAULT ''", "venue_latitude": "REAL DEFAULT 0", "venue_longitude": "REAL DEFAULT 0", "booking_cancel_cutoff_minutes": "INTEGER DEFAULT 120", "booking_notice_zh": "TEXT DEFAULT ''", "booking_notice_en": "TEXT DEFAULT ''", "carousel_json": "TEXT DEFAULT ''", "wechat_template_booking": "VARCHAR(80) DEFAULT ''", "wechat_template_cancel": "VARCHAR(80) DEFAULT ''", "wechat_template_reminder": "VARCHAR(80) DEFAULT ''", "wechat_template_card_expiry": "VARCHAR(80) DEFAULT ''"},
            "members": {"photo_url": "VARCHAR(600) DEFAULT ''", "email": "VARCHAR(160) DEFAULT ''", "external_id": "VARCHAR(64) DEFAULT ''", "legacy_category": "VARCHAR(80) DEFAULT ''", "legacy_customer_level": "VARCHAR(24) DEFAULT ''", "wx_openid": "VARCHAR(64) DEFAULT ''", "wx_unionid": "VARCHAR(64) DEFAULT ''"},
            "teachers": {"external_id": "VARCHAR(64) DEFAULT ''", "legacy_position": "VARCHAR(120) DEFAULT ''", "legacy_teacher_type": "VARCHAR(40) DEFAULT ''", "sort_order": "INTEGER DEFAULT 0"},
            "courses": {"external_id": "VARCHAR(64) DEFAULT ''", "product_id": "INTEGER REFERENCES card_products(id)"},
            "class_sessions": {"reserved_count": "INTEGER DEFAULT 0", "external_id": "VARCHAR(64) DEFAULT ''"},
            "card_products": {"external_id": "VARCHAR(64) DEFAULT ''", "legacy_card_type": "VARCHAR(24) DEFAULT ''", "sort_order": "INTEGER DEFAULT 0"},
            "member_cards": {"version": "INTEGER DEFAULT 0", "frozen_from": "VARCHAR(10) DEFAULT ''", "is_renewal": "BOOLEAN DEFAULT 0", "start_pending": "BOOLEAN DEFAULT 0", "opened_booking_id": "INTEGER DEFAULT 0", "external_id": "VARCHAR(64) DEFAULT ''", "legacy_card_type": "VARCHAR(24) DEFAULT ''", "legacy_status": "VARCHAR(24) DEFAULT ''", "legacy_source": "VARCHAR(80) DEFAULT ''", "legacy_total": "VARCHAR(40) DEFAULT ''", "legacy_remaining": "VARCHAR(40) DEFAULT ''"},
            "rooms": {"floor": "VARCHAR(30) DEFAULT '1F'", "sort_order": "INTEGER DEFAULT 0", "external_id": "VARCHAR(64) DEFAULT ''"},
            "bookings": {"experience_voucher_id": "INTEGER REFERENCES experience_vouchers(id)", "external_id": "VARCHAR(64) DEFAULT ''", "legacy_source": "VARCHAR(24) DEFAULT ''", "consumed_type": "VARCHAR(24) DEFAULT ''"},
            "member_documents": {"category": "VARCHAR(24) DEFAULT 'contract'"},
            "member_records": {"external_id": "VARCHAR(64) DEFAULT ''"},
            "experience_vouchers": {"external_id": "VARCHAR(64) DEFAULT ''"},
            "operation_logs": {"external_id": "VARCHAR(64) DEFAULT ''"},
            "room_reservations": {"external_uid": "VARCHAR(160) DEFAULT ''", "source": "VARCHAR(24) DEFAULT ''"},
            "transactions": {
                "cancelled_at": "DATETIME",
                "cancelled_by": "VARCHAR(80) DEFAULT ''",
                "booking_id": "INTEGER REFERENCES bookings(id)",
                "cash_basis": "BOOLEAN DEFAULT 1",
                "tax_rate": "REAL DEFAULT -1",
                "revenue_mode": "VARCHAR(24) DEFAULT 'legacy'",
                "revenue_start_on": "VARCHAR(10) DEFAULT ''",
                "revenue_days": "INTEGER DEFAULT 0",
                "revenue_sequence": "INTEGER DEFAULT 0",
                "created_by": "VARCHAR(80) DEFAULT ''",
                "is_renewal": "BOOLEAN DEFAULT 0",
                "external_id": "VARCHAR(64) DEFAULT ''",
                "legacy_flow_no": "VARCHAR(64) DEFAULT ''",
                "legacy_business_type": "VARCHAR(40) DEFAULT ''",
                "legacy_contract_no": "VARCHAR(64) DEFAULT ''",
                "source": "VARCHAR(24) DEFAULT ''",
                "is_5d": "BOOLEAN DEFAULT 0",
                "retail_sale_id": "INTEGER REFERENCES retail_sales(id)",
            },
        }
        soft_delete_tables = {"users", "members", "teachers", "rooms", "courses", "class_sessions", "card_products", "member_cards", "bookings", "member_card_shares", "experience_vouchers", "member_reminders", "room_reservations", "member_records", "member_documents", "transactions", "api_keys", "transaction_categories", "retail_products", "retail_sales"}
        for table in soft_delete_tables:
            additions.setdefault(table, {}).update({
                "deleted_at": "DATETIME",
                "deleted_by": "VARCHAR(80) DEFAULT ''",
                "deleted_state_json": "TEXT DEFAULT '{}'",
            })
        for table, columns_to_add in additions.items():
            existing = {column["name"] for column in inspect(connection).get_columns(table)}
            for name, definition in columns_to_add.items():
                if name not in existing:
                    connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {name} {definition}"))


def ensure_constraints():
    if not DATABASE_URL.startswith("sqlite"):
        return
    with engine.begin() as connection:
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_bookings_active_member_session ON bookings(session_id, member_id) WHERE status IN ('booked', 'checked_in', 'completed', 'no_show')"))
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_transactions_booking_revenue_sequence ON transactions(booking_id, revenue_sequence, kind) WHERE booking_id IS NOT NULL AND kind IN ('consumption', 'consumption_reversal')"))
        # 同一个微信用户只能对应一个会员：openid 非空时唯一（空串不参与唯一性，保证老数据能建索引）。
        connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_members_wx_openid ON members(wx_openid) WHERE wx_openid IS NOT NULL AND wx_openid != '' AND deleted_at IS NULL"))
        # 教练与员工账号的关联必须唯一；历史数据可能存在重复，先清理再建索引，
        # 并且建索引失败不能阻断服务启动。
        linked = connection.execute(text("SELECT id, user_id FROM teachers WHERE user_id IS NOT NULL AND deleted_at IS NULL ORDER BY id")).fetchall()
        kept: set[int] = set()
        for teacher_id, user_id in linked:
            if user_id in kept:
                connection.execute(text("UPDATE teachers SET user_id = NULL WHERE id = :id"), {"id": teacher_id})
            else:
                kept.add(user_id)
        try:
            connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_teachers_user_id ON teachers(user_id) WHERE user_id IS NOT NULL AND deleted_at IS NULL"))
        except Exception:  # noqa: BLE001 - 索引失败不应让整个服务无法启动
            logger.warning("教练账号唯一索引创建失败，请检查 teachers.user_id 是否存在重复数据")
        # 零售商品编号在未删除范围内唯一（财务靠它区分供应商），回收站里的旧编号不占位。
        try:
            connection.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS ux_retail_products_code ON retail_products(code) WHERE deleted_at IS NULL"))
        except Exception:  # noqa: BLE001 - 索引失败不应让整个服务无法启动
            logger.warning("零售商品编号唯一索引创建失败，请检查 retail_products.code 是否存在重复数据")
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_retail_stock_moves_product ON retail_stock_moves(product_id, occurred_at)"))
        connection.execute(text("CREATE INDEX IF NOT EXISTS ix_retail_sale_items_sale ON retail_sale_items(sale_id)"))
