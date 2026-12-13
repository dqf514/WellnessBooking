import json
import random
import uuid
from datetime import datetime

from fastapi import HTTPException
from sqlalchemy.orm import Session

from .category_service import tax_rate as category_tax_rate
from .finance_service import default_revenue_mode
from .models import CardProduct, Member, MemberCard, Transaction
from .utils import add_days, json_loads, today, valid_benefits


def resolve_benefits(db: Session, value) -> list[dict]:
    """校验分项权益，并按产品库回填「指定卡课产品」的名称与类别。

    权益里存的是产品名称快照：消课时靠它与课程名称对上号，所以不能信前端传来的名字。
    """
    benefits = valid_benefits(value)
    for benefit in benefits:
        product_id = benefit.get("product_id")
        if not product_id:
            continue
        product = db.get(CardProduct, product_id)
        if not product or product.deleted_at is not None:
            raise HTTPException(400, f"权益指定的产品 #{product_id} 不存在，请重新选择")
        benefit["product_name"] = product.name
        benefit["course_type"] = product.category
    return benefits


def sync_benefit_product_names(db: Session, product: CardProduct) -> None:
    """产品改名后，把所有引用它的分项权益里的名称一并改掉，否则专属权益会消不到课。"""
    rows = db.query(CardProduct).filter(CardProduct.id != product.id, CardProduct.benefits_json.like(f'%"product_id": {product.id}%')).all()
    rows += db.query(MemberCard).filter(MemberCard.benefits_json.like(f'%"product_id": {product.id}%')).all()
    for row in rows:
        benefits = json_loads(row.benefits_json, [])
        if not isinstance(benefits, list):
            continue
        changed = False
        for benefit in benefits:
            if isinstance(benefit, dict) and str(benefit.get("product_id", "")) == str(product.id) and benefit.get("product_name") != product.name:
                benefit["product_name"] = product.name
                changed = True
        if changed:
            row.benefits_json = json.dumps(benefits, ensure_ascii=False)


def _unique_card_no(db: Session) -> str:
    """卡号是唯一列，随机数撞码会直接导致 500，这里先做一次去重。"""
    for _ in range(20):
        code = f"MC{datetime.now().strftime('%y%m%d')}{random.randint(10000, 99999)}"
        if not db.query(MemberCard.id).filter(MemberCard.card_no == code).first():
            return code
    return f"MC{datetime.now().strftime('%y%m%d')}{uuid.uuid4().hex[:10].upper()}"


def _product_benefits(product: CardProduct) -> list[dict]:
    """读取产品分项权益；历史脏数据跳过，避免开卡时整单失败。"""
    raw = json_loads(product.benefits_json, [])
    if not isinstance(raw, list):
        return []
    benefits = []
    for item in raw:
        if not isinstance(item, dict):
            continue
        try:
            quantity = int(item.get("remaining", item.get("quantity", 0)))
        except (TypeError, ValueError):
            continue
        # 不限次权益的次数只是展示用的占位值，消费时不扣减。
        if item.get("unlimited"):
            quantity = int(item.get("quantity", 0) or 0)
        benefits.append({**item, "remaining": quantity})
    return benefits


def issue_card(db: Session, *, member: Member, product: CardProduct, price: float, payment_method: str, starts_on: str = "", note: str = "", record_transaction: bool = True, record_cash: bool = True, revenue_mode: str = "legacy", created_by: str = "", is_renewal: bool = False, start_pending: bool = False) -> MemberCard:
    if not product.active:
        raise HTTPException(400, "该卡课产品已停用")
    validity = max(1, product.validity_days)
    start = starts_on or today()
    card = MemberCard(
        member_id=member.id,
        product_id=product.id,
        card_no=_unique_card_no(db),
        purchase_price=price,
        purchased_at=today(),
        starts_on="" if start_pending else start,
        expires_on="" if start_pending else add_days(start, validity - 1),
        total_sessions=product.total_sessions,
        remaining_sessions=product.total_sessions,
        benefits_json=json.dumps(_product_benefits(product), ensure_ascii=False),
        is_renewal=is_renewal,
        start_pending=start_pending,
        note=note,
    )
    db.add(card)
    db.flush()
    if record_transaction:
        mode = revenue_mode or default_revenue_mode(product)
        db.add(Transaction(
            member_id=member.id,
            member_card_id=card.id,
            product_id=product.id,
            category=product.category,
            tax_rate=category_tax_rate(product.category),
            kind="purchase",
            amount=price,
            payment_method=payment_method,
            status="paid",
            cash_basis=record_cash,
            revenue_mode=mode,
            revenue_start_on="" if start_pending else (start if mode == "amortized" else ""),
            revenue_days=validity if mode == "amortized" else 0,
            created_by=created_by,
            is_renewal=is_renewal,
            note=note or product.name,
        ))
    return card
