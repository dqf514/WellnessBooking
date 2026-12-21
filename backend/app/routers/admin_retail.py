"""零售商品板块的 HTTP 层：商品、出入库、结算与三个导出。

业务逻辑在 `retail_service.py`，这里只做参数校验 + 调用 + 返回，与仓库既有分工一致。
"""
from __future__ import annotations

from datetime import datetime

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, Response, UploadFile
from sqlalchemy.orm import Session

from ..category_service import tax_rate as category_tax_rate
from ..database import get_db
from ..deps import require_retail_view, require_retail_write
from ..export_service import build_table_workbook
from ..log_util import audit
from ..recycle_service import move_to_recycle
from ..models import Member, RetailProduct, RetailSale, RetailSaleItem, RetailStockMove, User
from ..retail_service import FIVE_D_CATEGORY, RETAIL_CATEGORY, RETAIL_UNITS, STOCK_DECREASE_KINDS, STOCK_KIND_LABELS, STOCK_MOVE_KINDS, add_stock, cancel_sale, checkout, code_exists, move_total_cost, nonnegative_money, normalize_code, normalize_name, normalize_ownership, normalize_unit, take_stock
from ..serializers import retail_product_dict, retail_sale_dict, retail_stock_move_dict
from ..upload_service import image_size, remove_upload, save_image
from ..utils import as_bool, as_int, clean_payload, valid_date

router = APIRouter(prefix="/api/admin/retail", tags=["admin-retail"])

PRODUCT_FIELDS = {"name", "name_en", "ownership", "unit", "price", "cost_price", "supplier", "sort_order", "active"}
# 商品图片：与勤鸟一致的建议值，超过 100KB 也照样收（系统只校验格式与体积上限）。
IMAGE_HINT = "建议 200×200、小于 100KB、jpg 或 png"

OWNERSHIP_LABELS = {"own": "自有商品", "consign": "寄售商品"}


def product_or_404(db: Session, product_id: int) -> RetailProduct:
    row = db.get(RetailProduct, product_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "商品不存在")
    return row


def quantity_of(payload: dict, field: str = "数量") -> int:
    value = as_int(payload.get("quantity"), field, default=0)
    if value <= 0:
        raise HTTPException(400, f"{field}要大于 0")
    return value


@router.get("/products")
def list_products(ownership: str = Query(""), keyword: str = Query(""), active: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    """零售商品列表：可按自有 / 寄售、名称与编号、上架状态筛选。"""
    query = db.query(RetailProduct).filter(RetailProduct.deleted_at.is_(None))
    if ownership:
        query = query.filter(RetailProduct.ownership == ownership)
    if active in {"1", "0"}:
        query = query.filter(RetailProduct.active == (active == "1"))
    if keyword.strip():
        term = f"%{keyword.strip()}%"
        query = query.filter((RetailProduct.name.like(term)) | (RetailProduct.name_en.like(term)) | (RetailProduct.code.like(term)) | (RetailProduct.supplier.like(term)))
    rows = query.order_by(RetailProduct.sort_order, RetailProduct.id).all()
    return {"items": [retail_product_dict(row) for row in rows], "units": list(RETAIL_UNITS), "total_stock_value": round(sum(float(row.stock) * float(row.cost_price or 0) for row in rows), 2)}


@router.post("/products")
def create_product(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """新建零售商品。商品编号至少 3 位、未删除范围内唯一；期初库存会写成一张期初单据。"""
    code = normalize_code(payload.get("code"))
    if code_exists(db, code):
        raise HTTPException(400, "该商品编号已存在，请换一个")
    initial = as_int(payload.get("initial_stock"), "期初库存", default=0)
    if initial < 0:
        raise HTTPException(400, "期初库存不能为负数")
    row = RetailProduct(
        code=code,
        name=normalize_name(payload.get("name")),
        name_en=str(payload.get("name_en", "")).strip()[:160],
        ownership=normalize_ownership(payload.get("ownership")),
        unit=normalize_unit(payload.get("unit")),
        price=nonnegative_money(payload.get("price"), "单价"),
        cost_price=nonnegative_money(payload.get("cost_price"), "成本/结算价"),
        supplier=str(payload.get("supplier", "")).strip()[:120],
        initial_stock=initial,
        stock=initial,
        active=as_bool(payload.get("active"), "上架状态") if "active" in payload else True,
        sort_order=as_int(payload.get("sort_order"), "排序编号", default=0),
    )
    db.add(row)
    db.flush()
    if initial:
        db.add(RetailStockMove(product_id=row.id, kind="initial", quantity=initial, total_cost=round(row.cost_price * initial, 2), note="期初库存", created_by=user.full_name or user.username))
    audit(db, user, "retail", "create", "retail_product", row.id, {"code": code, "name": row.name, "initial_stock": initial})
    db.commit()
    return retail_product_dict(row)


@router.patch("/products/{product_id}")
def update_product(product_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """编辑商品：名称、单位、图片、单价、成本/结算价、供应商名称、自有/寄售、排序与上架状态。"""
    row = product_or_404(db, product_id)
    changes = clean_payload(payload, PRODUCT_FIELDS)
    if "name" in changes:
        changes["name"] = normalize_name(changes["name"])
    if "name_en" in changes:
        changes["name_en"] = str(changes["name_en"]).strip()[:160]
    if "ownership" in changes:
        changes["ownership"] = normalize_ownership(changes["ownership"])
    if "unit" in changes:
        changes["unit"] = normalize_unit(changes["unit"])
    if "price" in changes:
        changes["price"] = nonnegative_money(changes["price"], "单价")
    if "cost_price" in changes:
        changes["cost_price"] = nonnegative_money(changes["cost_price"], "成本/结算价")
    if "supplier" in changes:
        changes["supplier"] = str(changes["supplier"]).strip()[:120]
    if "sort_order" in changes:
        changes["sort_order"] = as_int(changes["sort_order"], "排序编号", default=0)
    if "active" in changes:
        changes["active"] = as_bool(changes["active"], "上架状态")
    for key, value in changes.items():
        setattr(row, key, value)
    audit(db, user, "retail", "update", "retail_product", row.id, changes)
    db.commit()
    return retail_product_dict(row)


@router.post("/products/{product_id}/toggle")
def toggle_product(product_id: int, db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """上架 / 下架：下架后不能再结算，但历史消费记录不受影响。"""
    row = product_or_404(db, product_id)
    row.active = not row.active
    audit(db, user, "retail", "toggle", "retail_product", row.id, {"active": row.active})
    db.commit()
    return retail_product_dict(row)


@router.post("/products/{product_id}/stock-moves")
def stock_move(product_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """入库 / 出库 / 报损 / 赠送：数量 + 备注，总成本/结算价默认按商品成本算、可手改。"""
    row = product_or_404(db, product_id)
    kind = str(payload.get("kind") or "").strip()
    if kind not in STOCK_MOVE_KINDS or kind == "initial":
        raise HTTPException(400, "请选择有效的出入库类型")
    quantity = quantity_of(payload)
    stock_after = int(row.stock or 0) + (-quantity if kind in STOCK_DECREASE_KINDS else quantity)
    if kind in STOCK_DECREASE_KINDS:
        take_stock(db, row, quantity)
    else:
        add_stock(db, row, quantity)
    total_cost = move_total_cost(row, quantity, payload.get("total_cost"))
    move = RetailStockMove(product_id=row.id, kind=kind, quantity=quantity, total_cost=total_cost, note=str(payload.get("note", "")).strip(), created_by=user.full_name or user.username)
    db.add(move)
    audit(db, user, "retail", kind, "retail_product", row.id, {"quantity": quantity, "total_cost": total_cost, "stock": stock_after})
    db.commit()
    db.refresh(row)
    return {"ok": True, "product": retail_product_dict(row), "move": retail_stock_move_dict(move)}


@router.get("/products/{product_id}/moves")
def product_moves(product_id: int, db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    """单个商品的明细：出入库单据 + 销售明细（含赠送与报损）。"""
    row = product_or_404(db, product_id)
    moves = db.query(RetailStockMove).filter(RetailStockMove.product_id == row.id).order_by(RetailStockMove.occurred_at.desc(), RetailStockMove.id.desc()).all()
    items = db.query(RetailSaleItem).filter(RetailSaleItem.product_id == row.id).all()
    sales = {item.sale_id for item in items}
    sale_rows = db.query(RetailSale).filter(RetailSale.id.in_(sales)).order_by(RetailSale.occurred_at.desc()).all() if sales else []
    sale_map = {sale.id: sale for sale in sale_rows}
    sale_payloads = {sale_id: retail_sale_dict(sale) for sale_id, sale in sale_map.items()}
    allocated_items = {(sale_id, item["id"]): item for sale_id, payload in sale_payloads.items() for item in payload["items"]}
    sales_detail = [{"sale_code": sale_map[item.sale_id].code, "occurred_at": sale_map[item.sale_id].occurred_at.strftime("%Y-%m-%d %H:%M"), "quantity": item.quantity, "amount": allocated_items[(item.sale_id, item.id)]["received_amount"], "is_5d": bool(item.is_5d), "status": sale_map[item.sale_id].status} for item in items if item.sale_id in sale_map]
    return {"product": retail_product_dict(row), "moves": [retail_stock_move_dict(move) for move in moves], "sales": sales_detail}


@router.get("/stock-moves")
def list_stock_moves(kind: str = Query(""), keyword: str = Query(""), date_from: str = Query(""), date_to: str = Query(""), ownership: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    """出入库记录：显示商品名与商品编号（代替原来的单据编号），不显示「查看明细」。"""
    query = db.query(RetailStockMove).join(RetailProduct, RetailStockMove.product_id == RetailProduct.id).filter(RetailProduct.deleted_at.is_(None))
    if kind:
        query = query.filter(RetailStockMove.kind == kind)
    if ownership:
        query = query.filter(RetailProduct.ownership == ownership)
    if keyword.strip():
        term = f"%{keyword.strip()}%"
        query = query.filter((RetailProduct.name.like(term)) | (RetailProduct.code.like(term)))
    if date_from:
        query = query.filter(RetailStockMove.occurred_at >= datetime.fromisoformat(f"{valid_date(date_from)}T00:00:00"))
    if date_to:
        query = query.filter(RetailStockMove.occurred_at <= datetime.fromisoformat(f"{valid_date(date_to)}T23:59:59"))
    rows = query.order_by(RetailStockMove.occurred_at.desc(), RetailStockMove.id.desc()).limit(1000).all()
    return {"items": [retail_stock_move_dict(row) for row in rows], "kinds": list(STOCK_MOVE_KINDS), "kind_labels": dict(STOCK_KIND_LABELS)}


@router.get("/sales")
def list_sales(keyword: str = Query(""), date_from: str = Query(""), date_to: str = Query(""), ownership: str = Query(""), five_d: str = Query(""), payment_method: str = Query(""), status: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    """消费记录：商品名后带商品编号，可区分自有 / 寄售与 5D，导出报表也按同样口径筛。"""
    query = db.query(RetailSale).filter(RetailSale.deleted_at.is_(None))
    if status:
        query = query.filter(RetailSale.status == status)
    if payment_method:
        query = query.filter(RetailSale.payment_method == payment_method)
    if date_from:
        query = query.filter(RetailSale.occurred_at >= datetime.fromisoformat(f"{valid_date(date_from)}T00:00:00"))
    if date_to:
        query = query.filter(RetailSale.occurred_at <= datetime.fromisoformat(f"{valid_date(date_to)}T23:59:59"))
    if ownership or five_d in {"1", "0"} or keyword.strip():
        query = query.join(RetailSaleItem, RetailSaleItem.sale_id == RetailSale.id)
    if ownership:
        query = query.filter(RetailSaleItem.ownership == ownership)
    if five_d in {"1", "0"}:
        query = query.filter(RetailSaleItem.is_5d == (five_d == "1"))
    if keyword.strip():
        term = f"%{keyword.strip()}%"
        query = query.filter((RetailSaleItem.product_name.like(term)) | (RetailSaleItem.product_code.like(term)) | (RetailSale.code.like(term)))
    rows = query.distinct().order_by(RetailSale.occurred_at.desc(), RetailSale.id.desc()).limit(500).all()
    items = []
    for sale in rows:
        data = retail_sale_dict(sale)
        if ownership or five_d in {"1", "0"}:
            data["items"] = [item for item in data["items"] if (not ownership or item["ownership"] == ownership) and (five_d not in {"1", "0"} or bool(item["is_5d"]) == (five_d == "1"))]
            if not data["items"]:
                continue
            data["amount"] = round(sum(float(item["received_amount"]) for item in data["items"]), 2)
        items.append(data)
    return {"items": items, "total_amount": round(sum(float(row["amount"]) for row in items if row["status"] == "paid"), 2)}


@router.get("/sales/{sale_id}")
def sale_detail(sale_id: int, db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    row = db.get(RetailSale, sale_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "消费记录不存在")
    return retail_sale_dict(row)


@router.post("/checkout")
def retail_checkout(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """零售结算：一次结算可以混着自有与寄售商品，每行单独标 5D，扣库存并分成两笔流水入账。"""
    raw_items = payload.get("items") or []
    if not isinstance(raw_items, list):
        raise HTTPException(400, "结算明细格式不正确")
    items = [{"product_id": item.get("product_id"), "quantity": item.get("quantity"), "unit_price": item.get("unit_price"), "is_5d": item.get("is_5d", False)} for item in raw_items if isinstance(item, dict)]
    member_id = payload.get("member_id") or None
    if member_id:
        member = db.get(Member, as_int(member_id, "会员 ID"))
        if not member or member.deleted_at is not None:
            raise HTTPException(404, "会员不存在")
    sale = checkout(db, items, payload, user)
    audit(db, user, "retail", "checkout", "retail_sale", sale.id, {"code": sale.code, "amount": sale.amount, "items": len(items)})
    db.commit()
    db.refresh(sale)
    return retail_sale_dict(sale)


@router.post("/sales/{sale_id}/cancel")
def retail_sale_cancel(sale_id: int, db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """撤销一笔零售结算：退回库存，流水置为已取消（不再计入现金实收）。"""
    row = db.get(RetailSale, sale_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "消费记录不存在")
    cancel_sale(db, row, user)
    audit(db, user, "retail", "cancel_sale", "retail_sale", row.id, {"code": row.code})
    db.commit()
    db.refresh(row)
    return retail_sale_dict(row)


@router.delete("/sales/{sale_id}")
def retail_sale_delete(sale_id: int, db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    row = db.get(RetailSale, sale_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "消费记录不存在")
    return move_to_recycle(db, "retail-sales", sale_id, user)


@router.post("/products/{product_id}/photo")
def upload_product_photo(product_id: int, file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """商品图片：建议 200×200、小于 100KB、jpg 或 png（系统只校验格式与体积上限）。"""
    row = product_or_404(db, product_id)
    previous = row.image_url
    row.image_url = save_image(file, "retail", f"retail-{product_id}")
    audit(db, user, "retail", "upload_photo", "retail_product", product_id, {"size_bytes": image_size(file)})
    db.commit()
    remove_upload(previous, "retail")
    return retail_product_dict(row)


@router.delete("/products/{product_id}")
def delete_product(product_id: int, db: Session = Depends(get_db), user: User = Depends(require_retail_write)):
    """删除商品：还有库存时不允许删，先出库或报损清零；删除走回收站，需要时能恢复。"""
    row = product_or_404(db, product_id)
    if int(row.stock or 0) != 0:
        raise HTTPException(400, f"「{row.name}」还有 {row.stock} {row.unit}库存，不能删除；请先出库或报损清零")
    move_to_recycle(db, "retail-products", product_id, user)
    return {"ok": True}


@router.get("/products.xlsx")
def export_products(db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    rows = db.query(RetailProduct).filter(RetailProduct.deleted_at.is_(None)).order_by(RetailProduct.sort_order, RetailProduct.id).all()
    data = [[row.code, row.name, OWNERSHIP_LABELS.get(row.ownership, row.ownership), row.unit, int(row.stock), round(float(row.price), 2), round(float(row.cost_price), 2), round(float(row.stock) * float(row.cost_price), 2), row.supplier, "已上架" if row.active else "已下架"] for row in rows]
    return Response(content=build_table_workbook("零售商品", ["商品编号", "商品名称", "自有/寄售", "单位", "库存", "单价", "成本/结算价", "库存成本", "供应商名称", "状态"], data, [16, 28, 14, 8, 10, 12, 14, 14, 20, 12]), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Cache-Control": "no-store"})


@router.get("/stock-moves.xlsx")
def export_stock_moves(db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    rows = db.query(RetailStockMove).join(RetailProduct, RetailStockMove.product_id == RetailProduct.id).filter(RetailProduct.deleted_at.is_(None)).order_by(RetailStockMove.occurred_at.desc()).limit(5000).all()
    data = [[move.product.code if move.product else "", move.product.name if move.product else "", STOCK_KIND_LABELS.get(move.kind, move.kind), int(move.quantity), round(float(move.total_cost), 2), move.note, move.created_by, move.occurred_at.strftime("%Y-%m-%d %H:%M")] for move in rows]
    return Response(content=build_table_workbook("出入库记录", ["商品编号", "商品名称", "类型", "数量", "总成本/结算价", "备注", "操作账号", "时间"], data, [16, 28, 12, 10, 16, 30, 16, 20]), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Cache-Control": "no-store"})


@router.get("/sales.xlsx")
def export_sales(ownership: str = Query(""), five_d: str = Query(""), date_from: str = Query(""), date_to: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_retail_view)):
    """消费记录导出：可选择「自有商品 / 寄售商品」与是否只看 5D。"""
    query = db.query(RetailSale).filter(RetailSale.deleted_at.is_(None), RetailSale.status == "paid")
    if date_from:
        query = query.filter(RetailSale.occurred_at >= datetime.fromisoformat(f"{valid_date(date_from)}T00:00:00"))
    if date_to:
        query = query.filter(RetailSale.occurred_at <= datetime.fromisoformat(f"{valid_date(date_to)}T23:59:59"))
    sales = query.order_by(RetailSale.occurred_at.desc()).limit(2000).all()
    data: list[list] = []
    for sale in sales:
        payload = retail_sale_dict(sale)
        for item in payload["items"]:
            if ownership and item["ownership"] != ownership:
                continue
            if five_d in {"1", "0"} and bool(item["is_5d"]) != (five_d == "1"):
                continue
            data.append([sale.occurred_at.strftime("%Y-%m-%d %H:%M"), item["product_name"], item["product_code"], OWNERSHIP_LABELS.get(item["ownership"], item["ownership"]), "5D" if item["is_5d"] else "", item["unit_price"], item["quantity"], item["received_amount"], sale.payment_method, sale.member.name if sale.member else "", sale.code])
    return Response(content=build_table_workbook("消费记录", ["购买时间", "商品名称", "商品编号", "自有/寄售", "5D", "单价", "数量", "实收", "结账方式", "会员姓名", "销售单号"], data, [20, 28, 16, 14, 8, 12, 10, 12, 16, 16, 20]), media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Cache-Control": "no-store"})


@router.get("/categories/retail-tax")
def retail_tax_rate(_: User = Depends(require_retail_view)):
    """零售税率（价内 %）：结算弹层显示用，取自类别词典里的「零售商品」。"""
    return {"category": RETAIL_CATEGORY, "tax_rate": category_tax_rate(RETAIL_CATEGORY), "category_5d": FIVE_D_CATEGORY, "tax_rate_5d": category_tax_rate(FIVE_D_CATEGORY)}