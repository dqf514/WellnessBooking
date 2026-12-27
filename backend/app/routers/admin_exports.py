import json
from types import SimpleNamespace

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session, joinedload, selectinload

from ..database import get_db
from ..deps import require_capability_any, require_catalog_view, require_finance_view, require_members_view, require_settings_view
from ..export_service import build_member_workbook, build_table_workbook, member_product_options
from ..member_card_report_service import build_member_card_report, collect_member_card_report
from ..member_export_service import build_member_profile_workbook
from ..models import AppSettings, Member, MemberCard, Transaction, User
from ..payment_service import label as payment_label
from ..pdf_service import receipt_pdf, room_overview_pdf, sample_receipt_transaction, transactions_pdf
from ..receipt_service import normalize_options, normalize_template
from ..room_overview_service import TABLE_HEADERS, collect, room_overview_image, table_rows
from ..utils import today, valid_date
from .admin_finance import finance_totals, query_transactions, split_payment_methods

router = APIRouter(prefix="/api/admin", tags=["admin-exports"])


def _pdf(content: bytes, filename: str) -> Response:
    return Response(content=content, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


@router.get("/rooms/overview.pdf")
def export_room_overview(date: str = Query(""), floor: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    """教室安排 PDF：一页纸版式（不画汇总条、字号自动收小），方便直接打印贴公告栏。"""
    day = valid_date(date or today(), "查看日期")
    content = room_overview_pdf(db, day, floor, db.get(AppSettings, 1), compact=True)
    return _pdf(content, f"wellness-rooms-{day}.pdf")


def _image(content: bytes, filename: str, media_type: str) -> Response:
    return Response(content=content, media_type=media_type, headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


@router.get("/rooms/overview.png")
def export_room_overview_png(date: str = Query(""), floor: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    """教室安排长图（PNG）：不分页，教室一行、时间横排，可直接发微信群。"""
    day = valid_date(date or today(), "查看日期")
    content = room_overview_image(db, day, floor, db.get(AppSettings, 1), "png")
    return _image(content, f"wellness-rooms-{day}.png", "image/png")


@router.get("/rooms/overview.jpg")
def export_room_overview_jpg(date: str = Query(""), floor: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    """教室安排长图（JPG）：体积更小，适合手机上看。"""
    day = valid_date(date or today(), "查看日期")
    content = room_overview_image(db, day, floor, db.get(AppSettings, 1), "jpg")
    return _image(content, f"wellness-rooms-{day}.jpg", "image/jpeg")


@router.get("/rooms/overview.xlsx")
def export_room_overview_xlsx(date: str = Query(""), floor: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_catalog_view)):
    """教室安排 Excel：表头带自动筛选，可以自己再按教室、类型筛一遍。"""
    day = valid_date(date or today(), "查看日期")
    data = collect(db, day, floor)
    content = build_table_workbook("教室安排", TABLE_HEADERS, table_rows(data["blocks"]), [30, 12, 14, 12, 20, 10, 40])
    filename = f"wellness-rooms-{day}.xlsx"
    return Response(content=content, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


@router.get("/transactions.pdf")
def export_transactions(date_from: str = Query(""), date_to: str = Query(""), category: str = Query(""), payment_method: str = Query(""), member_id: int = Query(0), db: Session = Depends(get_db), _: User = Depends(require_finance_view)):
    start = valid_date(date_from, "开始日期") if date_from else ""
    end = valid_date(date_to, "结束日期") if date_to else ""
    if start and end and end < start:
        raise HTTPException(400, "开始日期不能晚于结束日期")
    rows = query_transactions(db, start, end, category, member_id, payment_method)
    totals = finance_totals(db, rows, date_from=start, date_to=end, category=category, member_id=member_id, payment_method=payment_method)
    totals["payment_label"] = "、".join(payment_label(item) for item in split_payment_methods(payment_method)) or "全部"
    content = transactions_pdf(rows, start, end, category, db.get(AppSettings, 1), totals)
    return _pdf(content, f"wellness-transactions-{start or 'all'}-{end or today()}.pdf")


@router.get("/export/members/options")
def export_member_options(db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    """导出对话框用的卡课产品清单：每个产品有多少位会员持有（有效卡 / 含已失效）。"""
    return {"items": member_product_options(db)}


@router.get("/export/members.xlsx")
def export_members_xlsx(scope: str = Query("all"), month: str = Query(""), categories: str = Query(""), products: str = Query(""), only_cards: bool = Query(True), with_photos: bool = Query(True), active_only: bool = Query(True), db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    """会员列表 Excel 导出：中文表头并嵌入会员照片；scope = all / new / renew_pending。

    categories 支持多选卡种（团课 / 私教 / 年卡-组合套餐），products 进一步细化到具体卡课产品
    （逗号分隔的产品 id），两者同时传时取交集；only_cards 只导出真正买过卡的客户，
    active_only（默认开）把已失效的卡从卡种、金额与统计里剔除，
    with_photos 控制是否嵌入照片（外链照片会自动下载并缓存，文件会大一些）。
    """
    if scope not in {"all", "new", "renew_pending"}:
        raise HTTPException(400, "不支持的导出范围")
    wanted = [item for item in categories.split(",") if item]
    product_ids = [int(item) for item in products.split(",") if item.strip().isdigit()]
    content = build_member_workbook(db, scope, month, wanted, only_cards, with_photos, product_ids, active_only)
    filename = f"wellness-members-{scope}-{month or today()}.xlsx"
    return Response(content=content, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


def _member_card_period(date_from: str, date_to: str) -> tuple[str, str]:
    start = valid_date(date_from, "开始日期")
    end = valid_date(date_to, "统计截止日期")
    if end < start:
        raise HTTPException(400, "开始日期不能晚于结束日期")
    return start, end


@router.get("/export/member-cards")
def preview_member_cards(date_from: str = Query(...), date_to: str = Query(...), db: Session = Depends(get_db), _: User = Depends(require_capability_any("members.view", "finance.view", "reports.view"))):
    start, end = _member_card_period(date_from, date_to)
    rows = collect_member_card_report(db, start, end)
    return {"items": rows, "total": len(rows)}


@router.get("/export/member-cards.xlsx")
def export_member_cards_xlsx(date_from: str = Query(...), date_to: str = Query(...), db: Session = Depends(get_db), _: User = Depends(require_capability_any("members.view", "finance.view", "reports.view"))):
    start, end = _member_card_period(date_from, date_to)
    content = build_member_card_report(db, start, end)
    return Response(content=content, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="wellness-member-cards-{start}-{end}.xlsx"', "Cache-Control": "no-store"})


@router.get("/members/{member_id}/export.xlsx")
def export_member_profile_xlsx(member_id: int, db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    """客户档案整包导出：一张 Excel、多张 Sheet，含该会员的全部上课记录。

    档案页的上课记录是分页懒加载的，一屏看不全；这里一次性导出资料、会员卡、
    团课/私教/其它预约记录、私教跟进、体测评估、消费流水、体验券、提醒与合同资料。
    """
    row = db.query(Member).options(
        joinedload(Member.advisor),
        selectinload(Member.cards).joinedload(MemberCard.product),
        selectinload(Member.cards).selectinload(MemberCard.shares),
    ).filter(Member.id == member_id).first()
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    content = build_member_profile_workbook(db, row)
    filename = f"wellness-member-{member_id}-{today()}.xlsx"
    return Response(content=content, media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", headers={"Content-Disposition": f'attachment; filename="{filename}"', "Cache-Control": "no-store"})


@router.get("/transactions/{transaction_id}/receipt.pdf")
def export_receipt(transaction_id: int, db: Session = Depends(get_db), _: User = Depends(require_finance_view)):
    row = db.get(Transaction, transaction_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "入账记录不存在")
    if row.status not in {"paid", "refunded"}:
        raise HTTPException(400, "待核销或已取消记录不能打印账单")
    # 小票用 inline：浏览器直接内嵌显示 PDF，而不是当成附件下载。
    return Response(content=receipt_pdf(row, db.get(AppSettings, 1), db), media_type="application/pdf", headers={"Content-Disposition": f'inline; filename="wellness-receipt-{row.id}.pdf"', "Cache-Control": "no-store"})


@router.get("/settings/receipt-preview.pdf")
def preview_receipt(template: str = Query(""), options: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_settings_view)):
    """小票排版预览：用样例流水按选中的模板出图，不影响正式小票。"""
    base = db.get(AppSettings, 1)
    overrides: dict = {}
    if options:
        try:
            parsed = json.loads(options)
        except (TypeError, ValueError):
            parsed = {}
        if isinstance(parsed, dict):
            overrides = parsed
    preview = SimpleNamespace(
        venue_name=base.venue_name if base else "音昱 Wellness",
        venue_name_en=base.venue_name_en if base else "YINYU Wellness",
        address=base.address if base else "",
        phone=base.phone if base else "",
        logo_url=base.logo_url if base else "",
        receipt_template=normalize_template(template or (base.receipt_template if base else "")),
        receipt_options=json.dumps(normalize_options(overrides), ensure_ascii=False) if overrides else (base.receipt_options if base else ""),
    )
    content = receipt_pdf(sample_receipt_transaction(), preview)
    return Response(content=content, media_type="application/pdf", headers={"Content-Disposition": 'inline; filename="wellness-receipt-preview.pdf"', "Cache-Control": "no-store"})
