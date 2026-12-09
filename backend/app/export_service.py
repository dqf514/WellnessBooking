"""Excel 导出服务：会员列表（含照片嵌入）与通用报表工作簿。"""
from datetime import datetime
from io import BytesIO

from openpyxl import Workbook
from openpyxl.drawing.image import Image as ExcelImage
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session

from types import SimpleNamespace

from .card_state import ACTIVE, PENDING, card_display_status
from .category_service import resolve_label
from .models import CardProduct, Member, MemberCard
from .upload_service import photo_file

HEADER_FILL = PatternFill("solid", fgColor="F0A868")
HEADER_FONT = Font(name="微软雅黑", size=11, bold=True, color="3B2314")
BODY_FONT = Font(name="微软雅黑", size=10)
THIN = Side(style="thin", color="E0D5C8")
BORDER = Border(left=THIN, right=THIN, top=THIN, bottom=THIN)
MEMBER_HEADERS = ["会员姓名", "照片", "手机号码", "生日", "性别", "会员卡类别", "合同总金额", "购买时间", "到期时间", "会籍归属", "会员时长", "备注", "邮件地址"]
MEMBER_WIDTHS = [12, 10, 15, 12, 6, 26, 13, 12, 12, 10, 10, 28, 24]

# 卡种统计页的排序与中文名：年卡/组合套餐排最前，其次团课、私教、评估。
CATEGORY_ORDER = {"annual": 0, "package": 1, "group": 2, "private": 3, "assessment": 4, "workshop": 5, "training": 6}
CATEGORY_LABELS = {"group": "团课", "private": "私教", "assessment": "评估", "annual": "年卡/组合套餐", "package": "年卡/组合套餐", "workshop": "工作坊", "training": "培训课"}


def category_label(code: str) -> str:
    """卡种名称优先取「系统设置 → 类别词典」里的名字。"""
    return resolve_label(code, CATEGORY_LABELS)

# 会员列表按卡种排序时的档位：年卡/组合套餐 → 团课 → 私教/评估 → 未开卡。
CATEGORY_SORT_ORDER = {"annual": 0, "package": 0, "group": 1, "private": 2, "assessment": 2}


def _today() -> str:
    return datetime.now().strftime("%Y-%m-%d")


def _card_is_valid(card: MemberCard) -> bool:
    """卡是否仍然有效：与全系统统一的卡片状态口径一致，「正常」和「未激活」（开卡日期待定）算有效；
    已过期 / 已用完 / 已销卡 / 已升卡 / 请假停卡中一律不算。"""
    return card_display_status(card) in {ACTIVE, PENDING}


def _active_cards(member: Member) -> list[MemberCard]:
    return [card for card in member.cards if card.deleted_at is None and _card_is_valid(card)]


def _member_cards(member: Member) -> list[MemberCard]:
    """会员名下所有未删除的卡（含已过期），用于判断是否真的买过卡。"""
    return [card for card in member.cards if card.deleted_at is None]


# 卡种分组：私教含评估，年卡/组合套餐含旧 package 类别，与财务口径保持一致。
CATEGORY_FILTERS = {"group": {"group"}, "private": {"private", "assessment"}, "assessment": {"assessment"}, "annual": {"annual", "package"}, "package": {"annual", "package"}}


def _wanted_categories(values: list[str]) -> set[str]:
    wanted: set[str] = set()
    for item in values:
        wanted |= CATEGORY_FILTERS.get(item, {item})
    return wanted


def filter_members_by_cards(rows: list[Member], categories: list[str] | None, only_card_holders: bool, product_ids: list[int] | None = None, active_only: bool = False) -> list[Member]:
    """按卡种/具体卡课产品/是否购卡过滤会员：导出与列表共用同一套口径。

    product_ids 是「更细化的一层」：勾了具体产品就只导出持有这些产品的会员；
    active_only 为真时，已失效（已过期 / 已用完 / 已销卡 / 已升卡 / 请假停卡中）的卡不参与任何判断。
    """
    wanted = _wanted_categories([item for item in (categories or []) if item])
    wanted_products = {int(item) for item in (product_ids or []) if str(item).strip()}
    if not wanted and not wanted_products and not only_card_holders:
        return rows
    result = []
    for row in rows:
        cards = _member_cards(row)
        if active_only:
            cards = [card for card in cards if _card_is_valid(card)]
        if only_card_holders and not cards:
            continue
        if wanted and not any(card.product and card.product.category in wanted for card in cards):
            continue
        if wanted_products and not any(card.product_id in wanted_products for card in cards):
            continue
        result.append(row)
    return result


def member_product_options(db: Session) -> list[dict]:
    """导出对话框用的卡课产品清单：每个产品各有多少位会员持有（有效卡 / 含已失效）。

    细化到具体产品后，导出的人可以直接勾「会员年卡」「团课月卡」这类具体卡，
    不再受「年卡/组合套餐」这种粗分类限制；产品已停用或已删除但会员仍持有的也列出来。
    """
    products = db.query(CardProduct).order_by(CardProduct.sort_order, CardProduct.id).all()
    rows = db.query(MemberCard.member_id, MemberCard.product_id, MemberCard.status, MemberCard.expires_on, MemberCard.start_pending, MemberCard.total_sessions, MemberCard.remaining_sessions, MemberCard.frozen_from, MemberCard.frozen_until, MemberCard.deleted_at).join(Member, Member.id == MemberCard.member_id).filter(Member.deleted_at.is_(None)).all()
    valid: dict[int, set[int]] = {}
    total: dict[int, set[int]] = {}
    for member_id, product_id, status, expires_on, start_pending, total_sessions, remaining_sessions, frozen_from, frozen_until, deleted_at in rows:
        if deleted_at is not None:
            continue
        total.setdefault(product_id, set()).add(member_id)
        card = SimpleNamespace(status=status, expires_on=expires_on, start_pending=start_pending, total_sessions=total_sessions, remaining_sessions=remaining_sessions, frozen_from=frozen_from, frozen_until=frozen_until)
        if _card_is_valid(card):
            valid.setdefault(product_id, set()).add(member_id)
    result = []
    for product in products:
        result.append({
            "id": product.id,
            "name": product.name,
            "name_en": product.name_en or "",
            "category": product.category,
            "category_label": category_label(product.category),
            "active": bool(product.active) and product.deleted_at is None,
            "sort_order": product.sort_order or 0,
            "valid_members": len(valid.get(product.id, ())),
            "all_members": len(total.get(product.id, ())),
        })
    return sorted(result, key=lambda item: (CATEGORY_ORDER.get(item["category"], 9), item["sort_order"], item["name"]))


def _card_names(cards: list[MemberCard]) -> str:
    """导出用的卡种清单：正常卡优先、同名卡不重复，已失效的标注出来。"""
    current = datetime.now().strftime("%Y-%m-%d")
    seen: set[int] = set()
    names: list[str] = []
    for card in sorted(cards, key=lambda item: (item.status != "active", -(item.purchase_price or 0), item.id)):
        if not card.product or card.product.id in seen:
            continue
        seen.add(card.product.id)
        expired = card.status != "active" or (not card.start_pending and (card.expires_on or "") < current)
        names.append(f"{card.product.name}（已失效）" if expired else card.product.name)
    return "、".join(names)


def primary_card(member: Member) -> MemberCard | None:
    """主卡：优先正常有效卡，其次购卡金额最高的卡；用于排序与卡种统计。"""
    current = datetime.now().strftime("%Y-%m-%d")
    cards = [card for card in _member_cards(member) if card.product]
    if not cards:
        return None
    def key(card: MemberCard):
        active = card.status == "active" and (card.start_pending or (card.expires_on or "") >= current)
        return (0 if active else 1, -(card.purchase_price or 0), card.expires_on or "", card.id)
    return sorted(cards, key=key)[0]


def member_card_sort_key(member: Member) -> tuple:
    """按卡种分组、组内按卡值从高到低排序，最后按姓名。"""
    card = primary_card(member)
    if not card or not card.product:
        return (99, 0.0, member.name or "", member.id)
    return (CATEGORY_SORT_ORDER.get(card.product.category, 90), -(card.purchase_price or 0), member.name or "", member.id)


def member_card_stats(rows: list[Member]) -> list[dict]:
    """每种会员卡各有多少位会员（按人计，同一人同卡种只算一次）。"""
    counts: dict[int, dict] = {}
    for row in rows:
        seen: set[int] = set()
        for card in _member_cards(row):
            if not card.product or card.product.id in seen:
                continue
            seen.add(card.product.id)
            item = counts.setdefault(card.product.id, {"product_id": card.product.id, "name": card.product.name, "name_en": card.product.name_en, "category": card.product.category, "count": 0})
            item["count"] += 1
    return sorted(counts.values(), key=lambda item: (CATEGORY_SORT_ORDER.get(item["category"], 90), -item["count"], item["name"]))


def _member_years(member: Member) -> str:
    if not member.created_at:
        return ""
    days = max(0, (datetime.now() - member.created_at).days)
    if days < 365:
        return f"{days} 天"
    return f"{round(days / 365)} 年"


def _scope_members(db: Session, scope: str, month: str, categories: list[str] | None = None, only_card_holders: bool = False, product_ids: list[int] | None = None, active_only: bool = False) -> tuple[list[Member], str]:
    """按导出范围筛选会员，并返回中文范围说明。"""
    today = _today()
    rows = db.query(Member).filter(Member.deleted_at.is_(None)).order_by(Member.id).all()
    if scope == "new":
        month = month or today[:7]
        start, end = f"{month}-01", _month_end(month)
        rows = [row for row in rows if row.created_at and start <= row.created_at.strftime("%Y-%m-%d") <= end]
        return filter_members_by_cards(rows, categories, only_card_holders, product_ids, active_only), f"{month} 新进会员"
    if scope == "renew_pending":
        month = month or today[:7]
        start, end = f"{month}-01", _month_end(month)
        result = []
        for row in rows:
            cards = _active_cards(row)
            expiring = [card for card in cards if start <= (card.expires_on or "") <= end]
            renewed = any(start <= (card.purchased_at or "") <= end for card in row.cards if card.deleted_at is None)
            if expiring and not renewed:
                result.append(row)
        return filter_members_by_cards(result, categories, only_card_holders, product_ids, active_only), f"{month} 未续会会员"
    return filter_members_by_cards(rows, categories, only_card_holders, product_ids, active_only), "全部会员"


def _month_end(month: str) -> str:
    year, mon = (int(part) for part in month.split("-")[:2])
    return f"{year:04d}-{mon:02d}-31"


def build_member_workbook(db: Session, scope: str = "all", month: str = "", categories: list[str] | None = None, only_card_holders: bool = False, with_photos: bool = True, product_ids: list[int] | None = None, active_only: bool = True) -> bytes:
    """生成会员列表工作簿：中文表头、会员照片直接嵌入单元格，并附卡种统计页。

    product_ids 细化到具体卡课产品；active_only（默认开）把已失效的卡从卡种、金额与
    统计里全部剔除，避免导出名单里混进一堆「（已失效）」。表头一律开自动筛选。
    「有效」与全系统统一的卡片状态口径一致：正常、未激活（开卡日期待定）算有效。
    """
    rows, _title = _scope_members(db, scope, month, categories, only_card_holders, product_ids, active_only)
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "会员列表"
    for index, header in enumerate(MEMBER_HEADERS, start=1):
        cell = sheet.cell(row=1, column=index, value=header)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = BORDER
        sheet.column_dimensions[get_column_letter(index)].width = MEMBER_WIDTHS[index - 1]
    sheet.row_dimensions[1].height = 26
    stats: dict[tuple[str, str], int] = {}
    embedded = 0
    has_photo = 0
    for offset, member in enumerate(rows):
        row_index = offset + 2
        cards = _member_cards(member)
        if active_only:
            cards = [card for card in cards if _card_is_valid(card)]
        # 卡种统计按人计：同一位会员同名卡买了两张也只算一次，和统计页的口径说明一致。
        seen_products: set[int] = set()
        for card in cards:
            if card.product and card.product.id not in seen_products:
                seen_products.add(card.product.id)
                key = (card.product.category, card.product.name)
                stats[key] = stats.get(key, 0) + 1
        card_names = _card_names(cards)
        total = sum(card.purchase_price for card in cards)
        purchased = min((card.purchased_at for card in cards if card.purchased_at), default="")
        expires = max((card.expires_on for card in cards if card.expires_on), default="")
        if not expires and any(card.start_pending for card in cards):
            expires = "待开卡"
        values = [member.name, "", member.phone, member.birth_date, member.gender, card_names or "未开卡", round(total, 2), purchased, expires, member.advisor.full_name if member.advisor else "", _member_years(member), member.notes, member.email or ""]
        for index, value in enumerate(values, start=1):
            cell = sheet.cell(row=row_index, column=index, value=value)
            cell.font = BODY_FONT
            cell.border = BORDER
            cell.alignment = Alignment(horizontal="center" if index in {2, 4, 5, 7, 8, 9, 11} else "left", vertical="center")
        sheet.cell(row=row_index, column=7).number_format = "#,##0.00"
        sheet.row_dimensions[row_index].height = 72
        path = photo_file(member.photo_url, "members", 96) if with_photos else None
        if member.photo_url:
            has_photo += 1
        if path:
            try:
                picture = ExcelImage(str(path))
                picture.width = 48
                picture.height = 48
                sheet.add_image(picture, f"B{row_index}")
                embedded += 1
            except Exception:  # noqa: BLE001 - 单张照片异常不应中断整表导出
                pass
    sheet.freeze_panes = "A2"
    # 表头自动筛选：导出的人可以自己在 Excel 里再按卡种、归属、到期时间筛一遍。
    sheet.auto_filter.ref = f"A1:{get_column_letter(len(MEMBER_HEADERS))}{max(len(rows) + 1, 1)}"
    _append_card_stats_sheet(workbook, stats, rows, embedded, has_photo if with_photos else 0, with_photos, active_only)
    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def _append_card_stats_sheet(workbook: Workbook, stats: dict[tuple[str, str], int], rows: list[Member], embedded: int = 0, missing: int = 0, with_photos: bool = True, active_only: bool = True) -> None:
    """附一页卡种统计：每种会员卡各有多少位会员，并说明统计口径与照片嵌入情况。"""
    sheet = workbook.create_sheet(title="卡种统计")
    headers = ["卡种", "会员卡名称", "会员人数"]
    for index, header in enumerate(headers, start=1):
        cell = sheet.cell(row=1, column=index, value=header)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = BORDER
        sheet.column_dimensions[get_column_letter(index)].width = [16, 28, 12][index - 1]
    sheet.row_dimensions[1].height = 26
    ordered = sorted(stats.items(), key=lambda item: (CATEGORY_ORDER.get(item[0][0], 9), -item[1], item[0][1]))
    for offset, ((category, name), count) in enumerate(ordered):
        row_index = offset + 2
        for index, value in enumerate([category_label(category), name, count], start=1):
            cell = sheet.cell(row=row_index, column=index, value=value)
            cell.font = BODY_FONT
            cell.border = BORDER
            cell.alignment = Alignment(horizontal="center" if index in {1, 3} else "left", vertical="center")
    total_row = len(ordered) + 2
    for index, value in enumerate(["合计", "", len(rows)], start=1):
        cell = sheet.cell(row=total_row, column=index, value=value)
        cell.font = Font(name="微软雅黑", size=10, bold=True)
        cell.border = BORDER
        cell.alignment = Alignment(horizontal="center" if index in {1, 3} else "left", vertical="center")
    sheet.auto_filter.ref = f"A1:C{max(len(ordered) + 1, 1)}"
    # 口径说明写在统计页末尾：数字按人计，所以「合计」是导出会员总数而不是各行相加。
    notes = [
        ("统计口径", "按人计：同一位会员持有多种卡时，在各卡种下各算一次；「合计」是本次导出的会员总数，不是各行相加。"),
        ("失效卡", "已排除已失效（已过期 / 已用完 / 已销卡 / 已升卡 / 请假停卡中）的卡。" if active_only else "含已失效（已过期 / 已用完 / 已销卡 / 已升卡 / 请假停卡中）的卡。"),
    ]
    if with_photos:
        note = f"照片：已嵌入 {embedded} 张"
        if missing > embedded:
            note += f"，{missing - embedded} 张未能取得"
    else:
        note = "照片：本次未附带"
    notes.append(("照片", note))
    for offset, (label, text) in enumerate(notes):
        note_row = total_row + 2 + offset
        for index, value in enumerate([label, text], start=1):
            cell = sheet.cell(row=note_row, column=index, value=value)
            cell.font = BODY_FONT
            cell.alignment = Alignment(horizontal="left", vertical="center")
    sheet.freeze_panes = "A2"


def build_table_workbook(sheet_title: str, headers: list[str], rows: list[list], widths: list[int] | None = None) -> bytes:
    """生成通用报表工作簿：首行表头 + 数据行。"""
    return build_sheets_workbook([{"title": sheet_title, "headers": headers, "rows": rows, "widths": widths}])


def build_sheets_workbook(sheets: list[dict]) -> bytes:
    """生成多页工作簿：每页含表头与数据行，页签名称不超过 31 字。"""
    workbook = sheets_to_workbook(sheets)
    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def sheets_to_workbook(sheets: list[dict]) -> Workbook:
    """把多页数据拼成工作簿对象，供需要再加工的场景（如嵌入照片）继续使用。"""
    workbook = Workbook()
    workbook.remove(workbook.active)
    for index, sheet_data in enumerate(sheets):
        title = (sheet_data.get("title") or f"表{index + 1}")[:31]
        sheet = workbook.create_sheet(title=title)
        headers = sheet_data.get("headers") or []
        rows = sheet_data.get("rows") or []
        widths = sheet_data.get("widths")
        for column, header in enumerate(headers, start=1):
            cell = sheet.cell(row=1, column=column, value=header)
            cell.fill = HEADER_FILL
            cell.font = HEADER_FONT
            cell.alignment = Alignment(horizontal="center", vertical="center")
            cell.border = BORDER
            sheet.column_dimensions[get_column_letter(column)].width = (widths[column - 1] if widths and column <= len(widths) else 14)
        sheet.row_dimensions[1].height = 26
        for offset, row in enumerate(rows):
            for column, value in enumerate(row, start=1):
                cell = sheet.cell(row=offset + 2, column=column, value=value)
                cell.font = BODY_FONT
                cell.border = BORDER
                cell.alignment = Alignment(vertical="center", wrap_text=isinstance(value, str) and len(value) > 12)
                if isinstance(value, float):
                    cell.number_format = "#,##0.00"
        sheet.freeze_panes = "A2"
        # 表头自动筛选：所有报表导出都能直接在 Excel 里再筛一遍。
        if headers and rows:
            sheet.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(rows) + 1}"
    if not workbook.sheetnames:
        workbook.create_sheet("报表")
    return workbook
