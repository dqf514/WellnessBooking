from datetime import datetime, timedelta
from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from sqlalchemy.orm import Session, joinedload

from .models import Booking, ClassSession, MemberCard

HEADERS = ["序号", "收款日期", "会员姓名", "会员卡类型", "总次数/天数", "已使用次数/天数", "剩余次数/天数", "开卡日期", "截止日期", "历史消费", "期间消费", "会员卡余额", "备注"]
WIDTHS = [13.66, 12.86, 12.86, 17.27, 16.46, 33.73, 30, 15.4, 11.53, 28.13, 31.4, 23.86, 22]
MONEY_FORMAT = '#,##0.00'
EXPLANATIONS = [
    "本表按统计截止日期汇总每张有效会员卡；次卡与期限卡分别按次数、天数计算。",
    "会员付款日期，即购卡日期",
    "会员姓名",
    "年卡、私教卡、团课卡等具体卡课产品名称",
    "次卡为总次数；年卡、团课月卡等期限卡为总有效天数",
    "截至统计日期已使用的次数或天数",
    "截至统计日期剩余的次数或天数",
    "会员卡开卡日期；尚未开卡时留空",
    "会员卡到期日期",
    "从开卡日期到统计截止日期的使用金额；期限卡按有效天数均摊",
    "所选开始日期至截止日期内的使用金额；期限卡按有效天数均摊",
    "截至统计日期，剩余次数或天数换算的金额",
    "卡号、停卡信息及会员卡备注",
]


def _date(value: str) -> datetime.date:
    return datetime.fromisoformat(value).date()


def _days(start: datetime.date, end: datetime.date) -> int:
    return max(0, (end - start).days + 1)


def _card_usage(card: MemberCard, bookings: list[Booking], start: str, end: str) -> dict | None:
    if card.deleted_at is not None or card.status in {"cancelled", "upgraded"} or not card.member or not card.product:
        return None
    if card.purchased_at and card.purchased_at > end:
        return None

    current_start = card.starts_on if not card.start_pending else ""
    pending_at_end = card.start_pending or bool(current_start and current_start > end)
    total_sessions = card.total_sessions
    card_bookings = [row for row in bookings if row.member_card_id == card.id and row.consumed and row.consumed_type in {"", "card"} and row.session]

    if total_sessions is not None:
        later_used = sum(row.session.session_date > end for row in card_bookings)
        remaining = min(total_sessions, max(0, (card.remaining_sessions or 0) + later_used))
        used = max(0, total_sessions - remaining)
        period_used = sum(start <= row.session.session_date <= end for row in card_bookings)
        total = total_sessions
        unit_price = card.purchase_price / total_sessions if total_sessions else 0.0
        history_amount = used * unit_price
        period_amount = period_used * unit_price
        balance = remaining * unit_price
    else:
        validity = int(card.product.validity_days or 0)
        if validity < 1 and current_start and card.expires_on:
            validity = _days(_date(current_start), _date(card.expires_on))
        if validity < 1:
            return None
        total = validity
        unit_price = card.purchase_price / validity
        if pending_at_end or not current_start:
            used = 0
            remaining = validity
            period_used = 0
        else:
            starts_on = _date(current_start)
            expires_on = _date(card.expires_on) if card.expires_on else starts_on + timedelta(days=validity - 1)
            used = _days(starts_on, min(_date(end), expires_on))
            used = min(validity, used)
            remaining = max(0, validity - used)
            period_used = _days(max(starts_on, _date(start)), min(expires_on, _date(end)))
        history_amount = used * unit_price
        period_amount = period_used * unit_price
        balance = remaining * unit_price

    if not pending_at_end and card.expires_on and card.expires_on < end:
        return None
    if remaining <= 0:
        return None

    notes = [f"卡号：{card.card_no}" if card.card_no else ""]
    if card.frozen_until and (not card.frozen_from or card.frozen_from <= end) and card.frozen_until >= end:
        notes.append(f"停卡至 {card.frozen_until}")
    if pending_at_end:
        notes.append("截止日尚未开卡")
    if card.note:
        notes.append(card.note)
    return {
        "purchased_at": card.purchased_at or "",
        "member_name": card.member.name or "",
        "product_name": card.product.name or "",
        "total": total,
        "used": used,
        "remaining": remaining,
        "starts_on": "" if pending_at_end else current_start,
        "expires_on": card.expires_on or "",
        "history_amount": round(history_amount, 2),
        "period_amount": round(period_amount, 2),
        "balance": round(balance, 2),
        "note": "；".join(item for item in notes if item),
    }


def build_member_card_report(db: Session, start: str, end: str) -> bytes:
    cards = db.query(MemberCard).options(joinedload(MemberCard.member), joinedload(MemberCard.product)).order_by(MemberCard.id).all()
    card_ids = [card.id for card in cards]
    bookings = db.query(Booking).join(ClassSession).filter(Booking.member_card_id.in_(card_ids), Booking.deleted_at.is_(None), ClassSession.deleted_at.is_(None)).all() if card_ids else []
    rows = [row for card in cards if (row := _card_usage(card, bookings, start, end)) is not None]
    rows.sort(key=lambda row: (row["member_name"], row["purchased_at"], row["product_name"]))

    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Wellness会员卡"
    period_header = f"{int(start[5:7])}月消费" if start[:7] == end[:7] else f"{start} 至 {end} 消费"
    if start[:7] == end[:7]:
        period_header = f"{start[:4]}年{int(start[5:7])}月的消费"
    headers = HEADERS.copy()
    headers[10] = period_header

    header_fill = PatternFill("solid", fgColor="FFF2CB")
    total_fill = PatternFill("solid", fgColor="FFF2CB")
    note_fill = PatternFill("solid", fgColor="FFFF00")
    thin = Side(style="thin", color="D9D9D9")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    for index, header in enumerate(headers, start=1):
        cell = sheet.cell(row=1, column=index, value=header)
        cell.font = Font(name="微软雅黑", size=11, bold=True)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
        if index in {10, 11}:
            cell.fill = header_fill
        sheet.column_dimensions[get_column_letter(index)].width = WIDTHS[index - 1]
    sheet.row_dimensions[1].height = 30

    for index, explanation in enumerate(EXPLANATIONS, start=1):
        cell = sheet.cell(row=2, column=index, value=explanation)
        cell.font = Font(name="微软雅黑", size=10)
        cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        cell.border = border
        if index == 1:
            cell.fill = note_fill
    sheet.row_dimensions[2].height = 100.3

    for sequence, item in enumerate(rows, start=1):
        row_index = sequence + 2
        values = [sequence, item["purchased_at"], item["member_name"], item["product_name"], item["total"], item["used"], item["remaining"], item["starts_on"], item["expires_on"], item["history_amount"], item["period_amount"], item["balance"], item["note"]]
        for column, value in enumerate(values, start=1):
            cell = sheet.cell(row=row_index, column=column, value=value)
            cell.font = Font(name="微软雅黑", size=11)
            cell.alignment = Alignment(horizontal="left" if column in {3, 4, 13} else "center", vertical="center", wrap_text=True)
            cell.border = border
            if column in {10, 11, 12}:
                cell.number_format = MONEY_FORMAT
        sheet.row_dimensions[row_index].height = 28

    total_row = len(rows) + 3
    sheet.merge_cells(start_row=total_row, start_column=1, end_row=total_row, end_column=9)
    sheet.cell(row=total_row, column=1, value="合计")
    for column in range(1, 14):
        cell = sheet.cell(row=total_row, column=column)
        cell.fill = total_fill
        cell.font = Font(name="微软雅黑", size=11, bold=True)
        cell.border = border
        cell.alignment = Alignment(horizontal="center", vertical="center")
        if column in {10, 11, 12}:
            letter = get_column_letter(column)
            cell.value = f"=SUM({letter}3:{letter}{total_row - 1})" if rows else 0
            cell.number_format = MONEY_FORMAT
    sheet.row_dimensions[total_row].height = 24
    sheet.auto_filter.ref = f"A1:M{max(2, total_row - 1)}"
    sheet.freeze_panes = "A3"
    sheet.sheet_view.showGridLines = False

    buffer = BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()
