"""零售商品板块：商品、出入库、结算入账。

零售商品与卡课产品是两回事：这里是场馆自售的实物商品（精油、瑜伽垫、饮品……），
有库存、有出入库单据、有一次性销售。结算时按「是否来自 5D 课程」分成两笔流水
（类别分别是 `retail` 与 `5d`），这样报表能单独查出 5D 课程里卖掉了多少零售。

库存变更一律走条件 UPDATE（`stock >= n`），影响行数不为 1 就抛 400，避免并发超卖。
"""
from __future__ import annotations

import json
import uuid
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .category_service import tax_rate as category_tax_rate
from .models import RetailProduct, RetailSale, RetailSaleItem, RetailStockMove, Transaction, User

# 商品单位（勤鸟那一套），后台下拉直接用它，不另建词典。
RETAIL_UNITS = ("瓶", "件", "个", "听", "盒", "箱", "条", "份", "杯")

# 自有商品 / 寄售商品（供应商的货）。
OWNERSHIP_VALUES = ("own", "consign")

RETAIL_CATEGORY = "retail"
FIVE_D_CATEGORY = "5d"
# 出入库单据类型：入库加库存，出库 / 报损 / 赠送减库存，期初只记账不改库存。
STOCK_MOVE_KINDS = ("inbound", "outbound", "loss", "gift", "initial")
STOCK_DECREASE_KINDS = ("outbound", "loss", "gift")

STOCK_KIND_LABELS = {"inbound": "入库", "outbound": "出库", "loss": "报损", "gift": "赠送", "initial": "期初库存"}


def normalize_code(value: str) -> str:
    """商品编号：去掉空白，至少三位。财务用它区分不同供应商的产品。"""
    code = str(value or "").strip()
    if not code:
        raise HTTPException(400, "请填写商品编号")
    if len(code) < 3:
        raise HTTPException(400, "商品编号至少 3 位")
    if len(code) > 24:
        raise HTTPException(400, "商品编号不能超过 24 位")
    return code


def normalize_name(value: str) -> str:
    name = str(value or "").strip()
    if not name:
        raise HTTPException(400, "请填写商品名称")
    if len(name) > 160:
        raise HTTPException(400, "商品名称不能超过 160 个字")
    return name


def normalize_ownership(value: str) -> str:
    ownership = str(value or "own").strip()
    return ownership if ownership in OWNERSHIP_VALUES else "own"


def normalize_unit(value: str) -> str:
    unit = str(value or "").strip()
    return unit if unit in RETAIL_UNITS else (unit[:16] if unit else "件")


def code_exists(db: Session, code: str, exclude_id: int = 0) -> bool:
    query = db.query(RetailProduct.id).filter(RetailProduct.code == code, RetailProduct.deleted_at.is_(None))
    if exclude_id:
        query = query.filter(RetailProduct.id != exclude_id)
    return query.first() is not None


def take_stock(db: Session, product: RetailProduct, quantity: int) -> None:
    """扣库存：条件 UPDATE，扣不动就说明库存不够（或并发被别人先扣了）。"""
    changed = db.query(RetailProduct).filter(RetailProduct.id == product.id, RetailProduct.stock >= quantity).update({RetailProduct.stock: RetailProduct.stock - quantity}, synchronize_session=False)
    if changed != 1:
        raise HTTPException(400, f"「{product.name}」库存不足，当前库存 {product.stock}")


def add_stock(db: Session, product: RetailProduct, quantity: int) -> None:
    db.query(RetailProduct).filter(RetailProduct.id == product.id).update({RetailProduct.stock: RetailProduct.stock + quantity}, synchronize_session=False)


def sale_code() -> str:
    """销售单号：RS + 日期 + 4 位随机，肉眼可读且不重复。"""
    return f"RS{datetime.now().strftime('%Y%m%d')}{uuid.uuid4().hex[:4].upper()}"


def checkout(db: Session, items: list[dict], payload: dict, user: User) -> RetailSale:
    """一次零售结算：扣库存 → 建销售单与明细 → 按 5D 与否分两笔流水入账。

    整单在一个事务里，任何一步失败都回滚，不会出现「扣了库存没入账」。
    """
    if not items:
        raise HTTPException(400, "请先选择要结算的商品")
    payment_method = str(payload.get("payment_method") or "cash").strip()
    member_id = payload.get("member_id") or None
    note = str(payload.get("note") or "").strip()
    tax = float(payload.get("tax_rate") or category_tax_rate(RETAIL_CATEGORY))
    if not 0 <= tax <= 100:
        raise HTTPException(400, "税率需在 0 到 100 之间")

    sale = RetailSale(code=sale_code(), member_id=member_id, payment_method=payment_method, tax_rate=round(tax, 4), note=note, status="paid", created_by=user.full_name or user.username)
    db.add(sale)
    db.flush()

    gross = 0.0
    transaction_ids: list[int] = []
    # 按「是否 5D」把明细分组入账：5D 课程里卖掉的零售要能单独查出来。
    buckets: dict[bool, list[tuple[RetailSaleItem, float]]] = {True: [], False: []}
    for item in items:
        product = db.get(RetailProduct, int(item.get("product_id") or 0))
        if not product or product.deleted_at is not None:
            raise HTTPException(404, "商品不存在")
        quantity = int(item.get("quantity") or 0)
        if quantity <= 0:
            raise HTTPException(400, f"「{product.name}」的购买数量要大于 0")
        if not product.active:
            raise HTTPException(400, f"「{product.name}」已下架，不能结算")
        take_stock(db, product, quantity)
        unit_price = round(float(item.get("unit_price") if item.get("unit_price") is not None else product.price), 2)
        amount = round(unit_price * quantity, 2)
        is_5d = bool(item.get("is_5d"))
        row = RetailSaleItem(sale_id=sale.id, product_id=product.id, product_name=product.name, product_code=product.code, ownership=product.ownership, is_5d=is_5d, unit_price=unit_price, quantity=quantity, amount=amount, tax_rate=round(tax, 4))
        db.add(row)
        db.flush()
        gross += amount
        buckets[is_5d].append((row, amount))

    gross = round(gross, 2)
    discount = round(float(payload.get("discount_amount") or 0), 2)
    if discount < 0:
        raise HTTPException(400, "折扣金额不能为负数")
    if discount > gross:
        raise HTTPException(400, "折扣金额不能大于商品合计")
    # 实收：前台没填就按「合计 − 折扣」自动算；填了就用填的（允许再抹零）。
    raw_amount = payload.get("amount")
    amount = round(float(raw_amount), 2) if raw_amount not in (None, "") else round(gross - discount, 2)
    if amount < 0:
        raise HTTPException(400, "实收金额不能为负数")

    sale.gross_amount = gross
    sale.discount_amount = discount
    sale.amount = amount

    # 折扣按金额比例摊到两笔流水上，保证两笔加起来正好等于实收。
    share = (amount / gross) if gross > 0 else 0.0
    for is_5d, rows in buckets.items():
        if not rows:
            continue
        bucket_total = round(sum(total for _row, total in rows), 2)
        entry_amount = round(amount * (bucket_total / gross), 2) if gross > 0 else 0.0
        if entry_amount == 0:
            continue
        transaction = Transaction(
            member_id=member_id,
            category=FIVE_D_CATEGORY if is_5d else RETAIL_CATEGORY,
            tax_rate=round(tax, 4),
            kind="purchase",
            amount=entry_amount,
            payment_method=payment_method,
            status="paid",
            cash_basis=True,
            revenue_mode="immediate",
            created_by=user.full_name or user.username,
            occurred_at=datetime.now(),
            note=note or f"零售结算 {sale.code}",
            source="retail",
            is_5d=is_5d,
            retail_sale_id=sale.id,
        )
        db.add(transaction)
        db.flush()
        transaction_ids.append(transaction.id)

    sale.transaction_ids_json = json.dumps(transaction_ids)
    db.flush()
    return sale


def cancel_sale(db: Session, sale: RetailSale, user: User) -> None:
    """撤销一笔零售结算：退回库存、把流水置为已取消。"""
    if sale.status != "paid":
        raise HTTPException(400, "这笔结算已经取消过了")
    for item in db.query(RetailSaleItem).filter(RetailSaleItem.sale_id == sale.id).all():
        product = db.get(RetailProduct, item.product_id)
        if product:
            add_stock(db, product, item.quantity)
    ids = json.loads(sale.transaction_ids_json or "[]")
    if ids:
        db.query(Transaction).filter(Transaction.id.in_(ids)).update({Transaction.status: "cancelled", Transaction.cancelled_at: datetime.now(), Transaction.cancelled_by: user.full_name or user.username}, synchronize_session=False)
    sale.status = "cancelled"
    sale.cancelled_at = datetime.now()
    sale.cancelled_by = user.full_name or user.username
    db.flush()


def move_total_cost(product: RetailProduct, quantity: int, raw) -> float:
    """出入库单据上的「总成本/结算价」：默认按商品成本算，允许手改。"""
    if raw in (None, ""):
        return round(float(product.cost_price or 0) * quantity, 2)
    return round(float(raw), 2)