"""结账方式词典：现金、POS 通、微信……以及「挂账」，由管理员在系统设置里维护。

与入账类别词典同一套做法：code 是稳定键（流水与会员卡都存它），名称、英文名、顺序与
启用状态可以随时改；进程内缓存一份，启动时载入、保存后刷新。缓存为空或词典里查不到时
回退到下面的静态表，老数据不会显示成裸 code。

「挂账」是欠款口径：钱还没收到，所以这类流水一律不计入现金实收（cash_basis=False）。
"""

from sqlalchemy.orm import Session

from .models import PaymentMethod

# 词典为空时的兜底：改造前写死的那几种，加上新增的「挂账」。
FALLBACK_PAYMENTS: dict[str, tuple[str, str]] = {
    "cash": ("现金", "Cash"),
    "pos": ("POS 通", "POS"),
    "company_qr": ("公司二维码", "Company QR code"),
    "alipay": ("支付宝", "Alipay"),
    "wechat": ("微信", "WeChat Pay"),
    "ar": ("AR account", "AR account"),
    "ent": ("ENT", "ENT"),
    "youzan": ("有赞", "Youzan"),
    "dianping": ("大众点评", "Dianping"),
    "voucher": ("券", "Voucher"),
    "stored_card": ("储值卡", "Stored-value card"),
    "fitness_member": ("健身会员", "Fitness member"),
    "offline_verify": ("到店核销", "In-studio redemption"),
    "on_account": ("挂账", "On account"),
}

# 「挂账」不计入现金实收；这个 code 同时是系统内置的虚拟结账方式（私教消课未显式入账时的隐含营收）。
ON_ACCOUNT = "on_account"
FITNESS_MEMBER = "fitness_member"

# 保留字：系统按 code 做特殊处理，不允许管理员新建同名方式。
RESERVED_PAYMENT_CODES = {ON_ACCOUNT, FITNESS_MEMBER, "all"}

_ENTRIES: dict[str, dict] = {}


def _row_to_entry(row: PaymentMethod) -> dict:
    return {
        "id": row.id,
        "code": row.code,
        "name": row.name,
        "name_en": row.name_en or "",
        "description": row.description or "",
        "sort_order": row.sort_order or 0,
        # 移入回收站的方式不算启用：名字仍留给历史流水用，但不再出现在下拉里。
        "active": bool(row.active) and row.deleted_at is None,
    }


def refresh_cache(db: Session) -> None:
    """重新载入词典缓存（已移入回收站的也留着，active=False）。"""
    global _ENTRIES
    rows = db.query(PaymentMethod).order_by(PaymentMethod.sort_order, PaymentMethod.id).all()
    _ENTRIES = {row.code: _row_to_entry(row) for row in rows}


def load_cache(db: Session) -> None:
    """启动时调用：词典表还没有内容时先写入种子，再载入缓存。"""
    ensure_seed(db)
    refresh_cache(db)


def ensure_seed(db: Session) -> None:
    """词典表为空时写入默认结账方式（老库第一次启动也会走到这里）。"""
    if db.query(PaymentMethod.id).filter(PaymentMethod.deleted_at.is_(None)).first():
        return
    for index, (code, (name, name_en)) in enumerate(FALLBACK_PAYMENTS.items()):
        db.add(PaymentMethod(code=code, name=name, name_en=name_en, description="", sort_order=index, active=True))
    db.commit()


def entries(active_only: bool = False) -> list[dict]:
    """词典全量（含停用项），按排序编号。"""
    values = list(_ENTRIES.values())
    if active_only:
        values = [item for item in values if item["active"]]
    return sorted(values, key=lambda item: (item["sort_order"], item["code"]))


def entry(code: str) -> dict | None:
    return _ENTRIES.get(str(code or ""))


def label(code: str) -> str:
    """结账方式中文名；词典里没有就回退到静态表，再不行就显示原始值。"""
    item = entry(code)
    if item:
        return item["name"]
    fallback = FALLBACK_PAYMENTS.get(str(code or ""))
    return fallback[0] if fallback else str(code or "")


def name_en(code: str) -> str:
    item = entry(code)
    if item:
        return item["name_en"]
    fallback = FALLBACK_PAYMENTS.get(str(code or ""))
    return fallback[1] if fallback else str(code or "")


def sort_order(code: str) -> int:
    item = entry(code)
    if item:
        return int(item["sort_order"])
    fallback_order = {code: index for index, code in enumerate(FALLBACK_PAYMENTS)}
    return fallback_order.get(str(code or ""), 99)


def is_active(code: str) -> bool:
    item = entry(code)
    return bool(item["active"]) if item else True


def resolve_label(code: str, fallback: dict[str, str]) -> str:
    """先查词典，再回退到各模块自己的静态表（报表、导出、小票各有历史遗留的叫法）。"""
    item = entry(code)
    if item and item["name"]:
        return item["name"]
    return fallback.get(code, str(code or ""))


def dropdown_options() -> list[dict]:
    """下拉用的结账方式列表：词典启用项在前，词典里没有的历史方式补在后面。"""
    options = [{"value": item["code"], "label": item["name"], "name_en": item["name_en"], "active": item["active"]} for item in entries(active_only=True)]
    known = {item["value"] for item in options}
    for code, (name, name_en) in FALLBACK_PAYMENTS.items():
        if code not in known:
            options.append({"value": code, "label": name, "name_en": name_en, "active": True})
    return options


def resolve(db: Session, value: str, field: str = "结账方式") -> str:
    """写入前归一化结账方式；词典里没有的写法一律拒绝。"""
    from fastapi import HTTPException

    code = str(value or "").strip()
    if not code:
        raise HTTPException(400, f"{field}不能为空")
    if not is_known(db, code):
        raise HTTPException(400, f"{field}不合法，请先在「系统设置 → 支付方式」中新增该方式")
    return code


def is_on_account(value: str) -> bool:
    """挂账：钱还没收到，这类流水不计入现金实收。"""
    return str(value or "").strip() == ON_ACCOUNT


def is_known(db: Session, code: str) -> bool:
    """写入前校验用：词典里有、属于内置写法，或者历史流水里已经在用（勤鸟导入的中文原文）。

    最后一条是为了不误伤老数据：财务改一条导入进来的老流水时，不能因为词典里没有
    「现金」这种中文原文就拒绝保存。
    """
    from .models import Transaction

    value = str(code or "").strip()
    if not value:
        return False
    if entry(value) or value in FALLBACK_PAYMENTS:
        return True
    if db.query(PaymentMethod.id).filter(PaymentMethod.code == value).first():
        return True
    return db.query(Transaction.id).filter(Transaction.payment_method == value).first() is not None
