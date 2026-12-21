"""零售商品板块：商品、出入库、结算入账。"""
from __future__ import annotations

import json
import uuid
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .category_service import tax_rate as category_tax_rate
from .finance_service import resolve_entry_options, resolve_revenue_details
from .models import RetailProduct, RetailSale, RetailSaleItem, RetailStockMove, Transaction, User
from .payment_service import is_on_account, resolve as resolve_payment_method
from .utils import as_bool, as_float, as_int, today

RETAIL_UNITS = ("瓶", "件", "个", "听", "盒", "箱", "条", "份", "杯")
OWNERSHIP_VALUES = ("own", "consign")
RETAIL_CATEGORY = "retail"
FIVE_D_CATEGORY = "5d"
STOCK_MOVE_KINDS = ("inbound", "outbound", "loss", "gift", "initial")
STOCK_DECREASE_KINDS = ("outbound", "loss", "gift")
STOCK_KIND_LABELS = {"inbound": "入库", "outbound": "出库", "loss": "报损", "gift": "赠送", "initial": "期初库存"}


def normalize_code(value: str) -> str:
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


def nonnegative_money(value, field: str, default: float = 0) -> float:
    number = round(as_float(value, field, default=default), 2)
    if number < 0:
        raise HTTPException(400, f"{field}不能为负数")
    return number


def code_exists(db: Session, code: str, exclude_id: int = 0) -> bool:
    query = db.query(RetailProduct.id).filter(RetailProduct.code == code, RetailProduct.deleted_at.is_(None))
    if exclude_id:
        query = query.filter(RetailProduct.id != exclude_id)
    return query.first() is not None


def take_stock(db: Session, product: RetailProduct, quantity: int) -> None:
    changed = db.query(RetailProduct).filter(RetailProduct.id == product.id, RetailProduct.stock >= quantity).update({RetailProduct.stock: RetailProduct.stock - quantity}, synchronize_session=False)
    if changed != 1:
        raise HTTPException(400, f"「{product.name}」库存不足，当前库存 {product.stock}")


def add_stock(db: Session, product: RetailProduct, quantity: int) -> None:
    db.query(RetailProduct).filter(RetailProduct.id == product.id).update({RetailProduct.stock: RetailProduct.stock + quantity}, synchronize_session=False)


def sale_code() -> str:
    return f"RS{datetime.now().strftime('%Y%m%d')}{uuid.uuid4().hex[:12].upper()}"


def received_amounts(sale: RetailSale, items: list[RetailSaleItem] | None = None) -> dict[int, float]:
    rows = sorted(items if items is not None else list(sale.items), key=lambda item: item.id)
    gross = round(sum(float(item.amount or 0) for item in rows), 2)
    remaining = round(float(sale.amount or 0), 2)
    result: dict[int, float] = {}
    for index, item in enumerate(rows):
        if index == len(rows) - 1:
            value = remaining
        else:
            value = round(float(sale.amount or 0) * (float(item.amount or 0) / gross), 2) if gross > 0 else 0.0
        result[item.id] = value
        remaining = round(remaining - value, 2)
    return result


def checkout(db: Session, items: list[dict], payload: dict, user: User) -> RetailSale:
    if not items:
        raise HTTPException(400, "请先选择要结算的商品")
    payment_method = resolve_payment_method(db, str(payload.get("payment_method") or "cash").strip())
    member_id = payload.get("member_id") or None
    note = str(payload.get("note") or "").strip()
    retail_tax = nonnegative_money(payload.get("tax_rate"), "零售税率", category_tax_rate(RETAIL_CATEGORY))
    five_d_tax = nonnegative_money(payload.get("tax_rate_5d"), "5D 税率", category_tax_rate(FIVE_D_CATEGORY))
    for rate in (retail_tax, five_d_tax):
        if rate > 100:
            raise HTTPException(400, "税率需在 0 到 100 之间")
    record_cash, revenue_mode = resolve_entry_options(payload)
    revenue_start_on, revenue_days = resolve_revenue_details(payload, revenue_mode, today(), 365)
    if is_on_account(payment_method):
        record_cash = False
    if not record_cash and revenue_mode == "none":
        raise HTTPException(400, "入流水和入营收至少需要选择一项")

    sale = RetailSale(code=sale_code(), member_id=member_id, payment_method=payment_method, tax_rate=retail_tax, note=note, status="paid", created_by=user.full_name or user.username)
    db.add(sale)
    db.flush()

    gross = 0.0
    buckets: dict[bool, list[tuple[RetailSaleItem, float]]] = {False: [], True: []}
    for item in items:
        product = db.get(RetailProduct, as_int(item.get("product_id"), "商品 ID", default=0))
        if not product or product.deleted_at is not None:
            raise HTTPException(404, "商品不存在")
        quantity = as_int(item.get("quantity"), "购买数量", default=0)
        if quantity <= 0:
            raise HTTPException(400, f"「{product.name}」的购买数量要大于 0")
        if not product.active:
            raise HTTPException(400, f"「{product.name}」已下架，不能结算")
        unit_price = nonnegative_money(item.get("unit_price"), f"「{product.name}」单价", float(product.price or 0)) if item.get("unit_price") is not None else round(float(product.price or 0), 2)
        take_stock(db, product, quantity)
        amount = round(unit_price * quantity, 2)
        is_5d = as_bool(item.get("is_5d"), "5D 标记") if "is_5d" in item else False
        row = RetailSaleItem(sale_id=sale.id, product_id=product.id, product_name=product.name, product_code=product.code, ownership=product.ownership, is_5d=is_5d, unit_price=unit_price, quantity=quantity, amount=amount, tax_rate=five_d_tax if is_5d else retail_tax)
        db.add(row)
        db.flush()
        gross += amount
        buckets[is_5d].append((row, amount))

    gross = round(gross, 2)
    discount = nonnegative_money(payload.get("discount_amount"), "折扣金额")
    if discount > gross:
        raise HTTPException(400, "折扣金额不能大于商品合计")
    raw_amount = payload.get("amount")
    amount = nonnegative_money(raw_amount, "实收金额") if raw_amount not in (None, "") else round(gross - discount, 2)
    if gross <= 0 and amount > 0:
        raise HTTPException(400, "零元商品订单的实收金额必须为 0")

    sale.gross_amount = gross
    sale.discount_amount = discount
    sale.amount = amount

    transaction_ids: list[int] = []
    active_buckets = [(is_5d, rows) for is_5d, rows in buckets.items() if rows]
    remaining = amount
    for index, (is_5d, rows) in enumerate(active_buckets):
        bucket_total = round(sum(total for _row, total in rows), 2)
        entry_amount = remaining if index == len(active_buckets) - 1 else round(amount * (bucket_total / gross), 2)
        remaining = round(remaining - entry_amount, 2)
        if entry_amount == 0:
            continue
        transaction = Transaction(
            member_id=member_id,
            category=FIVE_D_CATEGORY if is_5d else RETAIL_CATEGORY,
            tax_rate=five_d_tax if is_5d else retail_tax,
            kind="purchase",
            amount=entry_amount,
            payment_method=payment_method,
            status="paid",
            cash_basis=record_cash,
            revenue_mode=revenue_mode,
            revenue_start_on=revenue_start_on,
            revenue_days=revenue_days,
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
    if sale.status != "paid":
        raise HTTPException(400, "这笔结算已经取消过了")
    ids = json.loads(sale.transaction_ids_json or "[]")
    if ids and db.query(Transaction.id).filter(Transaction.id.in_(ids), Transaction.status == "refunded").first():
        raise HTTPException(400, "这笔结算已有历史退款流水，请由财务核对后再处理")
    now = datetime.now()
    actor = user.full_name or user.username
    claimed = db.query(RetailSale).filter(RetailSale.id == sale.id, RetailSale.status == "paid").update({RetailSale.status: "cancelled", RetailSale.cancelled_at: now, RetailSale.cancelled_by: actor}, synchronize_session=False)
    if claimed != 1:
        raise HTTPException(400, "这笔结算已经取消过了")
    for item in db.query(RetailSaleItem).filter(RetailSaleItem.sale_id == sale.id).all():
        product = db.get(RetailProduct, item.product_id)
        if product:
            add_stock(db, product, item.quantity)
    if ids:
        db.query(Transaction).filter(Transaction.id.in_(ids), Transaction.status == "paid").update({Transaction.status: "cancelled", Transaction.cancelled_at: now, Transaction.cancelled_by: actor}, synchronize_session=False)
    sale.status = "cancelled"
    sale.cancelled_at = now
    sale.cancelled_by = actor
    db.flush()


def move_total_cost(product: RetailProduct, quantity: int, raw) -> float:
    if raw in (None, ""):
        return round(float(product.cost_price or 0) * quantity, 2)
    return nonnegative_money(raw, "总成本/结算价")
