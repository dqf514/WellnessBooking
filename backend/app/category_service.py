"""入账类别词典：类别的名称、英文名、税率与说明由管理员在系统设置里维护。

类别的稳定键是 code（产品与流水都存它）。税率是**价内税率**：含税金额 ÷ (1 + 税率%)
得去税金额，差额即税额。管理员改完词典只影响之后入账的流水 —— 入账那一刻的税率会
快照进流水，历史小票金额不会变。

进程内缓存一份词典，仿照 permissions 的角色覆盖缓存：启动时载入，词典保存后刷新。
单进程部署够用；即便缓存是空的，各处也都有静态兜底映射，不会显示成裸 code。
"""

from sqlalchemy import or_
from sqlalchemy.orm import Session

from .models import Transaction, TransactionCategory

# 词典为空时的兜底：沿用改造前写死的那几类，税率一律 6%（与小票原来的口径一致）。
# 零售商品（retail）与 5D 课程（5d）是第 12 批新增的两类，税率 13%（零售）与 6%（课程）。
FALLBACK_CATEGORIES: dict[str, tuple[str, str, float]] = {
    "group": ("团课", "Group classes", 6.0),
    "private": ("私教/评估", "PT / Assessment", 6.0),
    "annual": ("年卡/组合套餐", "Annual / Package", 6.0),
    "workshop": ("工作坊", "Workshops", 6.0),
    "training": ("培训课", "Training", 6.0),
    "enterprise": ("企业课", "Corporate", 6.0),
    "5d": ("5D课程", "5D course", 6.0),
    "retail": ("零售商品", "Retail goods", 13.0),
    "misc": ("杂项", "Miscellaneous", 6.0),
}

# 历史别名：老数据里存的是 assessment / package，展示与计税都按 private / annual 走。
CATEGORY_ALIASES = {"assessment": "private", "package": "annual"}

# 保留字：这两个 code 已经被历史数据占用，新类别不能与之重名。
RESERVED_CODES = set(CATEGORY_ALIASES) | {"all"}

DEFAULT_TAX_RATE = 6.0

_ENTRIES: dict[str, dict] = {}


def canonical(code: str) -> str:
    """把历史别名归一到正式 code。"""
    text = str(code or "")
    return CATEGORY_ALIASES.get(text, text)


def _row_to_entry(row: TransactionCategory) -> dict:
    return {
        "id": row.id,
        "code": row.code,
        "name": row.name,
        "name_en": row.name_en or "",
        "tax_rate": round(float(row.tax_rate or 0), 4),
        "description": row.description or "",
        "sort_order": row.sort_order or 0,
        # 移入回收站的类别不算启用：名字仍留着给历史数据用，但不再出现在下拉里。
        "active": bool(row.active) and row.deleted_at is None,
    }


def refresh_cache(db: Session) -> None:
    """重新载入词典缓存。

    已移入回收站的类别也留在缓存里（active=False），这样历史产品与流水里引用的
    code 仍能显示原来的名字，而不是退化成裸 code。
    """
    global _ENTRIES
    rows = db.query(TransactionCategory).order_by(TransactionCategory.sort_order, TransactionCategory.id).all()
    _ENTRIES = {row.code: _row_to_entry(row) for row in rows}


def load_cache(db: Session) -> None:
    """启动时调用：词典表还没有内容时先写入种子，再载入缓存。"""
    ensure_seed(db)
    refresh_cache(db)


def ensure_seed(db: Session) -> None:
    """把默认类别补进词典：表为空时写全部，表非空时只补齐缺失的 code。

    老库的词典表已经有内容，`ensure_seed` 原来直接 return，导致新增的
    「5D课程」「零售商品」两类永远进不去；这里改成按 code 逐条补齐，
    已有的类别（哪怕管理员改过名字或税率）一律不动。
    """
    existing = {row.code for row in db.query(TransactionCategory).filter(TransactionCategory.deleted_at.is_(None)).all()}
    if not existing:
        # 回收站里可能还留着同 code 的行，先把它们恢复成启用状态，避免撞唯一键。
        for row in db.query(TransactionCategory).all():
            if row.code in FALLBACK_CATEGORIES:
                row.active = True
                row.deleted_at = None
                db.flush()
        existing = {row.code for row in db.query(TransactionCategory).filter(TransactionCategory.deleted_at.is_(None)).all()}
    added = 0
    for index, (code, (name, name_en, rate)) in enumerate(FALLBACK_CATEGORIES.items()):
        if code in existing:
            continue
        db.add(TransactionCategory(code=code, name=name, name_en=name_en, tax_rate=rate, description="", sort_order=index, active=True))
        added += 1
    if added:
        db.commit()


def backfill_tax_rates(db: Session) -> int:
    """给还没设税率的历史流水补上当时该用的税率。

    只处理 tax_rate < 0 的行，填过之后不再变动 —— 这样词典后改税率也不会动历史数据。
    """
    pending = db.query(Transaction).filter(or_(Transaction.tax_rate.is_(None), Transaction.tax_rate < 0)).all()
    changed = 0
    for row in pending:
        row.tax_rate = tax_rate(row.category)
        changed += 1
    if changed:
        db.commit()
    return changed


def entries(active_only: bool = False) -> list[dict]:
    """词典全量（含停用项），按排序编号。"""
    values = list(_ENTRIES.values())
    if active_only:
        values = [item for item in values if item["active"]]
    return sorted(values, key=lambda item: (item["sort_order"], item["code"]))


def entry(code: str) -> dict | None:
    """取某个类别的词典条目；历史别名会先归一。"""
    return _ENTRIES.get(canonical(code))


def label(code: str) -> str:
    """类别中文名；词典里没有就回退到静态表，再不行就显示原始 code。"""
    item = entry(code)
    if item:
        return item["name"]
    fallback = FALLBACK_CATEGORIES.get(canonical(code))
    return fallback[0] if fallback else str(code or "")


def name_en(code: str) -> str:
    item = entry(code)
    if item:
        return item["name_en"]
    fallback = FALLBACK_CATEGORIES.get(canonical(code))
    return fallback[1] if fallback else str(code or "")


def tax_rate(code: str) -> float:
    """该类别的当前税率（价内 %）。词典里没有就回退到静态表，再不行按默认 6%。"""
    item = entry(code)
    if item:
        return float(item["tax_rate"])
    fallback = FALLBACK_CATEGORIES.get(canonical(code))
    return float(fallback[2]) if fallback else DEFAULT_TAX_RATE


def sort_order(code: str) -> int:
    item = entry(code)
    if item:
        return int(item["sort_order"])
    fallback_order = {"group": 0, "private": 1, "annual": 2, "workshop": 3, "training": 4, "enterprise": 5, "5d": 6, "retail": 7, "misc": 8}
    return fallback_order.get(canonical(code), 99)


def is_active(code: str) -> bool:
    item = entry(code)
    return bool(item["active"]) if item else True


def resolve_label(code: str, fallback: dict[str, str]) -> str:
    """先查词典，再回退到各模块自己的静态表。

    报表、导出、小票等模块各有历史遗留的类别叫法，词典里查不到时用它们兜底，
    这样老数据不会因为词典被清空而显示成裸 code。
    """
    item = entry(code)
    if item and item["name"]:
        return item["name"]
    return fallback.get(code, str(code or ""))


def dropdown_options() -> list[dict]:
    """下拉用的类别列表：词典启用项在前，词典里没有的历史类别补在后面。"""
    options = [{"value": item["code"], "label": item["name"], "name_en": item["name_en"], "tax_rate": item["tax_rate"], "active": item["active"]} for item in entries(active_only=True)]
    known = {item["value"] for item in options}
    for code, (name, name_en, rate) in FALLBACK_CATEGORIES.items():
        if code not in known:
            options.append({"value": code, "label": name, "name_en": name_en, "tax_rate": rate, "active": True})
    return options


def tax_split(amount: float, rate: float) -> tuple[float, float]:
    """按价内税率拆出去税金额与税额。"""
    value = round(float(amount or 0), 2)
    divisor = 1 + float(rate or 0) / 100
    net = round(value / divisor, 2) if divisor > 0 else value
    return net, round(value - net, 2)


def tax_label(rate: float) -> str:
    """小票上的税额标签，例如「增值税（6%）」。"""
    return f"增值税（{float(rate or 0):g}%）"
