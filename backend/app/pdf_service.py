import re
from datetime import datetime
from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape

from fastapi import HTTPException
from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT, TA_RIGHT
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.lib.utils import ImageReader
from reportlab.platypus import BaseDocTemplate, Flowable, Frame, HRFlowable, Image, PageBreak, PageTemplate, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from .category_service import resolve_label, tax_label, tax_split
from .category_service import tax_rate as category_tax_rate
from .config import UPLOAD_DIR
from .models import AppSettings, CardProduct, ClassSession, Course, Member, RetailSaleItem, Room, RoomReservation, Transaction
from .payment_service import label as payment_label
from .pdf_fonts import register_cjk_font
from .receipt_service import receipt_settings

# 用可嵌入的中文 TTF 出小票，避免热敏打印机缺字。
FONT = register_cjk_font()
PINE = colors.HexColor("#173f35")
PINE_LIGHT = colors.HexColor("#e8efe9")
GOLD = colors.HexColor("#b89b5e")
CREAM = colors.HexColor("#f7f5ef")
INK = colors.HexColor("#243b33")
MUTED = colors.HexColor("#66776f")
LINE = colors.HexColor("#d9e1da")
WHITE = colors.white
CATEGORY_LABELS = {"group": "团课", "private": "私教/评估", "assessment": "私教/评估", "annual": "年卡/组合套餐", "package": "年卡/组合套餐", "workshop": "工作坊", "training": "培训课", "enterprise": "企业课", "5d": "5D 课程", "misc": "杂项"}


def category_label(code: str) -> str:
    """类别名优先取「系统设置 → 类别词典」里的名字。"""
    return resolve_label(code, CATEGORY_LABELS)

PAYMENT_LABELS = {"cash": "现金", "pos": "POS 通", "company_qr": "公司二维码", "alipay": "支付宝", "wechat": "微信", "ar": "AR account", "ent": "ENT", "youzan": "有赞", "dianping": "大众点评", "voucher": "券", "stored_card": "储值卡", "fitness_member": "健身会员", "offline_verify": "到店核销", "on_account": "挂账"}
KIND_LABELS = {"purchase": "购卡", "upgrade": "升卡", "manual": "手动入账", "refund": "退款", "consumption": "消课营收", "consumption_reversal": "营收冲销"}
STATUS_LABELS = {"paid": "已入账", "pending": "待核销", "cancelled": "已取消", "refunded": "已退款"}


def transaction_payment_label(row: Transaction) -> str:
    details = getattr(row, "payment_details", [])
    if not details:
        return payment_label(row.payment_method)
    return "；".join(f"{payment_label(item.payment_method)} ¥{item.amount:,.2f}" for item in details)


class BrandMark(Flowable):
    def __init__(self, size: float):
        super().__init__()
        self.width = size
        self.height = size
        self.hAlign = "CENTER"

    def draw(self):
        size = self.width
        canvas = self.canv
        canvas.setFillColor(PINE)
        canvas.circle(size / 2, size / 2, size / 2, fill=1, stroke=0)
        canvas.setStrokeColor(WHITE)
        canvas.setLineWidth(max(0.8, size * 0.035))
        canvas.line(size * 0.32, size * 0.27, size * 0.68, size * 0.73)
        canvas.arc(size * 0.22, size * 0.17, size * 0.80, size * 0.85, 25, 120)


def _style(size: float = 9, leading: float | None = None, color=INK, align: int = TA_LEFT) -> ParagraphStyle:
    return ParagraphStyle(name=f"wellness-{size}-{leading}-{align}-{color}", fontName=FONT, fontSize=size, leading=leading or size * 1.45, textColor=color, alignment=align, wordWrap="CJK", splitLongWords=True)


def _p(value, size: float = 8.5, color=INK, align: int = TA_LEFT) -> Paragraph:
    text = "—" if value is None or str(value).strip() == "" else str(value)
    return Paragraph(escape(text).replace("\n", "<br/>"), _style(size, color=color, align=align))


def _money(value: float) -> str:
    return f"¥{value:,.2f}"


def _logo_image(settings: AppSettings | None, width: float, height: float) -> Image | None:
    if not settings or not settings.logo_url:
        return None
    relative = settings.logo_url.split("?", 1)[0].removeprefix("/uploads/").strip("/")
    path = (UPLOAD_DIR / relative).resolve()
    try:
        path.relative_to(UPLOAD_DIR.resolve())
    except ValueError:
        return None
    if not path.is_file():
        return None
    try:
        return Image(path, width=width, height=height)
    except Exception:
        return None


def _brand_header(canvas, doc, settings: AppSettings | None, document_title: str) -> None:
    width, height = landscape(A4)
    canvas.saveState()
    logo_path = None
    if settings and settings.logo_url:
        relative = settings.logo_url.split("?", 1)[0].removeprefix("/uploads/").strip("/")
        candidate = (UPLOAD_DIR / relative).resolve()
        try:
            candidate.relative_to(UPLOAD_DIR.resolve())
            if candidate.is_file():
                logo_path = candidate
        except ValueError:
            pass
    if logo_path:
        canvas.drawImage(ImageReader(str(logo_path)), 14 * mm, height - 18 * mm, 11 * mm, 11 * mm, mask="auto", preserveAspectRatio=True)
    else:
        canvas.setFillColor(PINE)
        canvas.circle(19.5 * mm, height - 12.5 * mm, 5.5 * mm, fill=1, stroke=0)
        canvas.setStrokeColor(WHITE)
        canvas.setLineWidth(1.2)
        canvas.line(17 * mm, height - 15 * mm, 22 * mm, height - 10 * mm)
        canvas.arc(16 * mm, height - 17 * mm, 24 * mm, height - 8 * mm, 25, 120)
    canvas.setFillColor(PINE)
    canvas.setFont(FONT, 13)
    venue = settings.venue_name if settings else "音昱 Wellness"
    canvas.drawString(28 * mm, height - 11.5 * mm, venue)
    canvas.setFillColor(MUTED)
    canvas.setFont(FONT, 6.8)
    canvas.drawString(28 * mm, height - 16 * mm, "OCTAVE · WELLNESS OPERATIONS")
    canvas.setFillColor(PINE)
    canvas.setFont(FONT, 8.5)
    canvas.drawRightString(width - 14 * mm, height - 12 * mm, document_title)
    canvas.setStrokeColor(GOLD)
    canvas.setLineWidth(1)
    canvas.line(14 * mm, height - 22 * mm, width - 14 * mm, height - 22 * mm)
    canvas.setStrokeColor(LINE)
    canvas.setLineWidth(0.5)
    canvas.line(14 * mm, 13 * mm, width - 14 * mm, 13 * mm)
    canvas.setFillColor(MUTED)
    canvas.setFont(FONT, 6.8)
    footer = settings.address if settings else "上海市徐汇区建国西路 357 号"
    phone = settings.phone if settings else ""
    canvas.drawString(14 * mm, 8 * mm, f"{footer} · {phone}")
    canvas.drawRightString(width - 14 * mm, 8 * mm, f"第 {doc.page} 页 · {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    canvas.restoreState()


def _summary_flowable(items: list[tuple[str, str]], available_width: float) -> Table:
    cells = []
    for label, value in items:
        cells.append([_p(label, 7.5, MUTED), _p(value, 14, PINE)])
    inner = [Table([[cell[0]], [cell[1]]], style=TableStyle([("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 1)])) for cell in cells]
    table = Table([inner], colWidths=[available_width / max(1, len(inner))] * len(inner))
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PINE_LIGHT),
        ("BOX", (0, 0), (-1, -1), 0.5, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.5, WHITE),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("RIGHTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 8),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
    ]))
    return table


def _data_table(headers: list[str], rows: list[list], available_width: float, widths: list[float] | None = None, font_size: float = 8, padding: float = 6) -> Table:
    col_widths = [value * mm for value in widths] if widths else [available_width / len(headers)] * len(headers)
    data = [[_p(value, font_size, WHITE) for value in headers]]
    data.extend([_p(value, font_size) for value in row] for row in rows)
    if len(data) == 1:
        data.append([_p("当前筛选范围暂无数据", font_size + 0.5, MUTED)] + [_p("") for _ in headers[1:]])
    table = Table(data, colWidths=col_widths, repeatRows=1, hAlign="LEFT")
    style = [
        ("BACKGROUND", (0, 0), (-1, 0), PINE),
        ("TEXTCOLOR", (0, 0), (-1, 0), WHITE),
        ("GRID", (0, 0), (-1, -1), 0.35, LINE),
        ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), padding),
        ("BOTTOMPADDING", (0, 0), (-1, -1), padding),
    ]
    for index in range(1, len(data)):
        if index % 2 == 0:
            style.append(("BACKGROUND", (0, index), (-1, index), CREAM))
    table.setStyle(TableStyle(style))
    return table


def branded_table_pdf(*, title: str, subtitle: str, settings: AppSettings | None, summary: list[tuple[str, str]] | None = None, sections: list[dict], compact: bool = False) -> bytes:
    """品牌表头 + 分节表格的通用版式。

    compact=True 是「一页纸」版：去掉汇总条、标题与表格字号整体缩小，并且自动试几档字号，
    尽量把内容压在一页里（教室安排导出要贴在公告栏上，多一页就得重排）。
    """
    page_size = landscape(A4)
    width, _ = page_size
    left = right = 14 * mm
    available_width = width - left - right
    # (表格字号, 单元格上下留白)：紧凑版从大到小试，试到不翻页为止。
    attempts = ((7.5, 4), (7, 3.5), (6.5, 3), (6, 2.5), (5.5, 2)) if compact else ((8, 6),)
    content = None
    for font_size, padding in attempts:
        output = BytesIO()
        doc = SimpleDocTemplate(output, pagesize=page_size, leftMargin=left, rightMargin=right, topMargin=(26 if compact else 29) * mm, bottomMargin=18 * mm, title=title, author="音昱 Wellness", subject=subtitle)
        story = [_p(title, 14 if compact else 20, PINE), Spacer(1, 2 * mm), _p(subtitle, 8 if compact else 9, MUTED), Spacer(1, (2 if compact else 5) * mm)]
        if summary and not compact:
            story.extend([_summary_flowable(summary, available_width), Spacer(1, 6 * mm)])
        for section_index, section in enumerate(sections):
            if section_index and section.get("new_page"):
                story.append(PageBreak())
            heading = [_p(section["title"], 10.5 if compact else 13, PINE), Spacer(1, 1.5 * mm), HRFlowable(width="100%", thickness=0.7, color=GOLD), Spacer(1, (1.5 if compact else 3) * mm)]
            story.extend(heading)
            story.append(_data_table(section["headers"], section.get("rows", []), available_width, section.get("widths"), font_size, padding))
            story.append(Spacer(1, (3 if compact else 7) * mm))
        pages = {"count": 1}

        def on_later(canvas, current, _title=title):
            pages["count"] = canvas.getPageNumber()
            _brand_header(canvas, current, settings, _title)

        doc.build(story, onFirstPage=lambda canvas, current: _brand_header(canvas, current, settings, title), onLaterPages=on_later)
        content = output.getvalue()
        if pages["count"] <= 1:
            break
    return content or b""


def entry_type_label(row: Transaction) -> str:
    if row.kind == "consumption_reversal":
        return "营收冲销"
    mode = row.revenue_mode or "legacy"
    cash = bool(row.cash_basis)
    if mode == "legacy":
        product = row.product
        annual = bool(product and product.category in {"annual", "package", "group"} and product.validity_days == 365)
        if annual:
            return "流水+营收（每日均摊）" if cash else "营收（每日均摊）"
        if row.category == "private" and row.kind in {"purchase", "upgrade"}:
            return "流水" if cash else "—"
        return "流水+营收" if cash else "营收"
    if mode == "amortized":
        return "流水+营收（每日均摊）" if cash else "营收（每日均摊）"
    if mode == "immediate":
        return "流水+营收" if cash else "营收"
    return "流水" if cash else "—"


# —— 账单小票排版 ——
# 75mm 宽的热敏纸；页高按内容实测自适应，打印完不会多出一大截空白。
RECEIPT_WIDTH = 75 * mm
RECEIPT_MARGIN_X = 4 * mm
RECEIPT_TOP_MARGIN = 1.5 * mm
RECEIPT_BOTTOM_MARGIN = 3 * mm
RECEIPT_CONTENT_WIDTH = RECEIPT_WIDTH - RECEIPT_MARGIN_X * 2


def _fit_text(text: str, font: str, size: float, max_width: float) -> str:
    """按可用宽度截断文本并加省略号，避免长名字压到右侧金额上。"""
    if max_width <= 0:
        return ""
    if pdfmetrics.stringWidth(text, font, size) <= max_width:
        return text
    low, high = 0, len(text)
    while low < high:
        mid = (low + high + 1) // 2
        if pdfmetrics.stringWidth(text[:mid] + "…", font, size) <= max_width:
            low = mid
        else:
            high = mid - 1
    return f"{text[:low]}…" if low else ""


_TOKEN = re.compile(r"[A-Za-z0-9][A-Za-z0-9.,/#:%()&-]*|\s+|.", re.S)


def _wrap_text(text: str, font: str, size: float, max_width: float) -> list[str]:
    """按宽度折行：中文逐字断行，英文单词尽量不拆开。"""
    lines: list[str] = []
    current = ""
    for token in _TOKEN.findall(text):
        if not current and token.isspace():
            continue
        if pdfmetrics.stringWidth(current + token, font, size) <= max_width:
            current += token
            continue
        if current.strip():
            lines.append(current.rstrip())
            current = ""
        if pdfmetrics.stringWidth(token, font, size) <= max_width:
            current = token.lstrip()
            continue
        for char in token:  # 单个词都放不下，只能逐字切
            if pdfmetrics.stringWidth(current + char, font, size) <= max_width:
                current += char
            else:
                lines.append(current)
                current = char
    if current.strip():
        lines.append(current.rstrip())
    return lines or [""]


class LabeledAmount(Flowable):
    """一行「标签 …… 金额」：标签靠左，中间点线连接，金额靠右。

    一行放不下时自动改成上下两行（标签在上、内容折行在下），绝不出现文字重叠。
    """

    def __init__(self, label, value, *, size: float = 9, label_color=MUTED, value_color=INK, strong: bool = False, rule: bool = True):
        super().__init__()
        self.label = str(label)
        self.value = str(value)
        self.size = size
        self.label_color = label_color
        self.value_color = value_color
        self.strong = strong
        self.rule = rule
        self.value_size = size * (1.25 if strong else 1)
        self.stacked = False
        self.lines: list[str] = []

    def _plan(self, avail_width: float) -> None:
        label_width = pdfmetrics.stringWidth(self.label, FONT, self.size)
        value_width = pdfmetrics.stringWidth(self.value, FONT, self.value_size)
        # 标签与内容之间至少留 6pt 空隙；放不下就换行排，绝不压字。
        self.stacked = label_width + value_width + 6 > avail_width
        self.lines = _wrap_text(self.value, FONT, self.value_size, avail_width) if self.stacked else [self.value]

    def wrap(self, avail_width, avail_height):
        self.width = avail_width
        self._plan(avail_width)
        if self.stacked:
            self.height = self.size * 1.5 + len(self.lines) * self.value_size * 1.35
        else:
            self.height = self.size * 1.8
        return self.width, self.height

    def draw(self):
        canvas = self.canv
        if self.stacked:
            label = _fit_text(self.label, FONT, self.size, self.width)
            canvas.setFont(FONT, self.size)
            canvas.setFillColor(self.label_color)
            canvas.drawString(0, self.height - self.size * 0.9, label)
            canvas.setFont(FONT, self.value_size)
            canvas.setFillColor(self.value_color)
            baseline = self.height - self.size * 1.5 - self.value_size * 0.85
            for line in self.lines:
                canvas.drawString(0, baseline, line)
                baseline -= self.value_size * 1.35
            return
        baseline = self.size * 0.6
        value_width = pdfmetrics.stringWidth(self.value, FONT, self.value_size)
        label = _fit_text(self.label, FONT, self.size, self.width - value_width - 6)
        canvas.setFont(FONT, self.size)
        canvas.setFillColor(self.label_color)
        canvas.drawString(0, baseline, label)
        canvas.setFont(FONT, self.value_size)
        canvas.setFillColor(self.value_color)
        canvas.drawRightString(self.width, baseline, self.value)
        if self.rule:
            left = pdfmetrics.stringWidth(label, FONT, self.size) + 3
            right = self.width - value_width - 3
            if right > left:
                canvas.saveState()
                canvas.setStrokeColor(LINE)
                canvas.setLineWidth(0.4)
                canvas.setDash(1, 2)
                canvas.line(left, baseline + self.size * 0.3, right, baseline + self.size * 0.3)
                canvas.restoreState()


def _measure_height(story: list, width: float) -> float:
    """量出整张小票的高度，页面高度按它来定。"""
    total = 0.0
    for flowable in story:
        try:
            _, height = flowable.wrap(width, 100000)
        except Exception:
            continue
        total += height + getattr(flowable, "getSpaceBefore", lambda: 0)() + getattr(flowable, "getSpaceAfter", lambda: 0)()
    return total


def _receipt_section(title: str, *, size: float = 8) -> Table:
    """小节标题：浅底色条加一道金色下划线，把内容分区。"""
    table = Table([[Paragraph(escape(title), _style(size, color=PINE))]], colWidths=[RECEIPT_CONTENT_WIDTH])
    table.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PINE_LIGHT), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), 2), ("BOTTOMPADDING", (0, 0), (-1, -1), 2), ("LINEBELOW", (0, 0), (-1, -1), 0.8, GOLD)]))
    return table


def _receipt_kv(pairs: list[tuple[str, str]]) -> Table:
    """两列信息网格：标签浅灰，值深色，行间一条细线。

    过长的值（例如带说明的备注）独占一行并横跨整行，不会被挤成一条窄柱。
    """
    long_limit = 30 * mm
    rows: list[list] = []
    span_rows: list[int] = []
    short: list[tuple[str, str]] = []

    def flush_short() -> None:
        for index in range(0, len(short), 2):
            cells: list = []
            for label, value in short[index:index + 2]:
                cells.extend([_p(label, 7.5, MUTED), _p(value, 8.5, INK)])
            while len(cells) < 4:
                cells.append("")
            rows.append(cells)
        short.clear()

    for label, value in pairs:
        if pdfmetrics.stringWidth(str(value), FONT, 8.5) > long_limit:
            flush_short()
            rows.append([_p(label, 7.5, MUTED), _p(value, 8.5, INK), "", ""])
            span_rows.append(len(rows) - 1)
        else:
            short.append((label, value))
    flush_short()
    if not rows:
        rows = [["", "", "", ""]]
    table = Table(rows, colWidths=[16 * mm, 17.5 * mm, 16 * mm, 17.5 * mm])
    style = [("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3), ("LINEBELOW", (0, 0), (-1, -1), 0.3, LINE)]
    for row_index in span_rows:
        style.append(("SPAN", (1, row_index), (3, row_index)))
    table.setStyle(TableStyle(style))
    return table


def _receipt_tax(pairs: list[tuple[str, str]]) -> Table:
    """税额明细：标签在左、金额在右，整行对齐更整齐。"""
    rows = [[_p(label, 7.5, MUTED), _p(value, 8, INK, TA_RIGHT)] for label, value in pairs]
    table = Table(rows, colWidths=[45 * mm, 22 * mm])
    table.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 1.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 1.5)]))
    return table


def _receipt_retail_lines(items: list[dict], context: dict, *, strong: bool = False, value_color=INK) -> list:
    """零售小票的商品明细：每行「商品名称（编号）× 数量 …… 小计」。

    需求明确要求小票上**不能出现「自有商品 / 寄售商品」字样**（客人看了会奇怪），
    所以这里只渲染名称、编号、数量与金额。没有明细时退回原来的一行合计。
    """
    if not items:
        return [LabeledAmount(context["item"], context["amount"], size=10 if strong else 9.5, label_color=INK, value_color=value_color, strong=strong)]
    story: list = []
    for item in items:
        code = str(item.get("code") or "").strip()
        name = f"{item.get('name') or ''}（{code}）" if code else str(item.get("name") or "")
        quantity = int(item.get("quantity") or 0)
        unit_price = float(item.get("unit_price") or 0)
        detail = f"¥{unit_price:,.2f} × {quantity}"
        row = Table([[_p(name, 8.5, INK), _p(_money(float(item.get("amount") or 0)), 8.5, value_color, TA_RIGHT)]], colWidths=[42 * mm, 25 * mm])
        row.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 1), ("BOTTOMPADDING", (0, 0), (-1, -1), 1)]))
        story.append(row)
        story.append(_p(detail, 7.5, MUTED))
        story.append(Spacer(1, 1 * mm))
    adjustment = float(context.get("discount_amount") or 0)
    if adjustment > 0:
        story.append(LabeledAmount("折扣 / 调整", f"-{_money(adjustment)}", size=8))
    elif adjustment < 0:
        story.append(LabeledAmount("加价 / 调整", f"+{_money(abs(adjustment))}", size=8))
    return story


def _receipt_context(row: Transaction, settings: AppSettings | None, options: dict) -> dict:
    """把小票上要用的字段整理成一份，后台自定义的抬头与留言也在这里生效。"""
    venue_name = settings.venue_name if settings and settings.venue_name else "音昱 Wellness"
    venue_name_en = settings.venue_name_en if settings and settings.venue_name_en else "YINYU Wellness"
    item = row.product.name if row.product else KIND_LABELS.get(row.kind, row.kind)
    # 税率取入账那一刻的快照；老数据没有快照时按当前词典现查。
    rate = row.tax_rate if row.tax_rate is not None and row.tax_rate >= 0 else category_tax_rate(row.category)
    net, tax = tax_split(row.amount, rate)
    return {
        "title": options.get("header_title") or venue_name,
        "subtitle": options.get("header_subtitle") or venue_name_en,
        "footer_note": options.get("footer_note", ""),
        "item": item,
        "category": category_label(row.category),
        "tax_label": tax_label(rate),
        "entry_type": entry_type_label(row),
        "payment": transaction_payment_label(row),
        "member": row.member.name if row.member else "",
        # 摘要（备注）可以是可选项：关掉后小票上不出现这一行。
        "note": (row.note or "") if options.get("show_note", True) else "",
        "operator": row.created_by or "历史入账",
        "amount": _money(row.amount),
        "net": _money(net),
        "tax": _money(tax),
        "receipt_no": f"#{row.id}",
        "date": row.occurred_at.strftime("%Y-%m-%d"),
        "time": row.occurred_at.strftime("%H:%M"),
        "venue_name": venue_name,
        "address": settings.address if settings and settings.address else "上海市徐汇区建国西路 357 号",
        "phone": settings.phone if settings and settings.phone else "",
        # 零售结算的商品明细（名称 + 编号 + 数量 + 金额）；非零售流水为空列表。
        "items": [],
        "discount_amount": 0.0,
    }


def _receipt_footer(settings: AppSettings | None, options: dict, context: dict) -> list:
    """小票底部：门店信息与后台自定义留言。"""
    story: list = []
    if options.get("show_footer"):
        story.append(Spacer(1, 2 * mm))
        story.append(HRFlowable(width="100%", thickness=0.4, color=LINE))
        story.append(Spacer(1, 1.5 * mm))
        story.append(_p(context["venue_name"], 8, PINE, TA_CENTER))
        story.append(_p(context["address"], 7, MUTED, TA_CENTER))
        if context["phone"]:
            story.append(_p(context["phone"], 7.5, MUTED, TA_CENTER))
    if context["footer_note"]:
        story.append(Spacer(1, 1.5 * mm))
        story.append(_p(context["footer_note"], 7.5, MUTED, TA_CENTER))
    return story


class SignatureLine(Flowable):
    """签字栏：上方留出手写空间，签字线从标签右侧一直画到纸边。

    以前的写法是用一串下划线占位，线只有固定长度、右侧留一大截空白，
    签起来地方不够；这里改成一条画到版心右边缘的实线，并把上方
    的留白加到 5 mm，写名字更从容。
    """

    def __init__(self, label: str = "签字 Signature", size: float = 8, color=MUTED, blank: float = 5 * mm):
        super().__init__()
        self.label = label
        self.size = size
        self.color = color
        self.blank = blank
        self.width = 0
        self.height = blank + size * 1.5

    def wrap(self, avail_width: float, avail_height: float):
        self.width = avail_width
        return avail_width, self.height

    def draw(self):
        canvas = self.canv
        text = f"{self.label}："
        canvas.setFont(FONT, self.size)
        canvas.setFillColor(self.color)
        baseline = self.size * 0.45
        canvas.drawString(0, baseline, text)
        start = pdfmetrics.stringWidth(text, FONT, self.size) + 2
        canvas.setStrokeColor(self.color)
        canvas.setLineWidth(0.5)
        canvas.line(start, baseline - 1.2, self.width, baseline - 1.2)


def _receipt_signature(options: dict) -> list:
    if not options.get("show_signature"):
        return []
    return [SignatureLine()]


def _receipt_classic(row: Transaction, settings: AppSettings | None, context: dict) -> list:
    """经典明细：居中抬头、明细表、税额拆分。"""
    options = receipt_settings(settings)["options"]
    story: list = []
    if options.get("show_logo"):
        logo = _logo_image(settings, 12 * mm, 12 * mm)
        story.append(logo if logo else BrandMark(10 * mm))
        story.append(Spacer(1, 1.5 * mm))
    story.append(_p(context["title"], 12, PINE, TA_CENTER))
    if context["subtitle"]:
        story.append(_p(context["subtitle"], 7.5, MUTED, TA_CENTER))
    story.append(Spacer(1, 1.5 * mm))
    story.append(HRFlowable(width="100%", thickness=0.9, color=PINE))
    story.append(Spacer(1, 2 * mm))
    if options.get("show_receipt_no"):
        meta = Table([[_p(f"账单编号  {context['receipt_no']}", 7.5, MUTED), _p(f"{context['date']}  {context['time']}", 7.5, MUTED, TA_RIGHT)]], colWidths=[30 * mm, 37 * mm])
        meta.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "TOP"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
        story.append(meta)
        story.append(Spacer(1, 2.5 * mm))
    story.append(_receipt_section("入账明细"))
    story.append(Spacer(1, 1.5 * mm))
    story.extend(_receipt_retail_lines(context["items"], context, strong=True, value_color=PINE))
    story.append(_p(f"{context['category']} · {context['entry_type']}", 7.5, MUTED))
    story.append(Spacer(1, 1 * mm))
    story.append(HRFlowable(width="100%", thickness=0.4, color=LINE))
    story.append(Spacer(1, 1.5 * mm))
    if options.get("show_member") and context["member"]:
        story.append(LabeledAmount("客户姓名", context["member"], size=8.5))
    story.append(LabeledAmount("结账方式", context["payment"], size=8.5))
    if context["note"]:
        story.append(LabeledAmount("备注", context["note"], size=8))
    story.append(LabeledAmount("入账人", context["operator"], size=8.5))
    story.append(Spacer(1, 1 * mm))
    story.append(HRFlowable(width="100%", thickness=0.4, color=LINE))
    story.append(Spacer(1, 1.5 * mm))
    story.append(LabeledAmount("合计（已含税）", context["amount"], size=10, label_color=INK, value_color=PINE, strong=True, rule=False))
    if options.get("show_tax"):
        story.append(LabeledAmount("去税金额", context["net"], size=8))
        story.append(LabeledAmount(context["tax_label"], context["tax"], size=8))
    story.extend(_receipt_signature(options))
    story.extend(_receipt_footer(settings, options, context))
    return story


def _receipt_modern(row: Transaction, settings: AppSettings | None, context: dict) -> list:
    """现代分层：色块抬头、分区小标题、金额高亮。"""
    options = receipt_settings(settings)["options"]
    story: list = []
    if options.get("show_logo"):
        logo = _logo_image(settings, 11 * mm, 11 * mm)
        story.append(logo if logo else BrandMark(9 * mm))
        story.append(Spacer(1, 1.5 * mm))
    head = Table([[_p(context["title"], 13, PINE), _p(context["subtitle"], 7.5, MUTED, TA_RIGHT)]], colWidths=[40 * mm, 27 * mm])
    head.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "BOTTOM"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
    story.append(head)
    story.append(Spacer(1, 1 * mm))
    story.append(HRFlowable(width="100%", thickness=1.4, color=PINE))
    story.append(Spacer(1, 2 * mm))
    if options.get("show_receipt_no"):
        band = Table([[_p("账单  BILL", 8.5, PINE), _p(context["receipt_no"], 8.5, PINE, TA_CENTER), _p(f"{context['date']} {context['time']}", 7.5, MUTED, TA_RIGHT)]], colWidths=[24 * mm, 14 * mm, 29 * mm])
        band.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PINE_LIGHT), ("LINEBEFORE", (0, 0), (0, -1), 1.4, GOLD), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 3), ("RIGHTPADDING", (0, 0), (-1, -1), 3), ("TOPPADDING", (0, 0), (-1, -1), 2.5), ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5)]))
        story.append(band)
        story.append(Spacer(1, 2.5 * mm))
    story.append(_receipt_section("入账明细"))
    story.append(Spacer(1, 1.5 * mm))
    story.extend(_receipt_retail_lines(context["items"], context, strong=True, value_color=PINE))
    story.append(_p(f"{context['category']} · {context['entry_type']}", 7.5, MUTED))
    story.append(Spacer(1, 1.5 * mm))
    pairs: list[tuple[str, str]] = []
    if options.get("show_member") and context["member"]:
        pairs.append(("客户姓名", context["member"]))
    pairs.append(("结账方式", context["payment"]))
    if context["note"]:
        pairs.append(("备注", context["note"]))
    pairs.append(("入账人", context["operator"]))
    story.append(_receipt_kv(pairs))
    story.append(Spacer(1, 2 * mm))
    total = Table([[_p("合计（已含税）", 9, WHITE), _p(context["amount"], 13, WHITE, TA_RIGHT)]], colWidths=[38 * mm, 29 * mm])
    total.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PINE), ("VALIGN", (0, 0), (-1, -1), "MIDDLE"), ("LEFTPADDING", (0, 0), (-1, -1), 4), ("RIGHTPADDING", (0, 0), (-1, -1), 4), ("TOPPADDING", (0, 0), (-1, -1), 3), ("BOTTOMPADDING", (0, 0), (-1, -1), 3)]))
    story.append(total)
    if options.get("show_tax"):
        story.append(Spacer(1, 1 * mm))
        story.append(_receipt_tax([("去税金额", context["net"]), (context["tax_label"], context["tax"])]))
    story.extend(_receipt_signature(options))
    story.extend(_receipt_footer(settings, options, context))
    return story


def _receipt_minimal(row: Transaction, settings: AppSettings | None, context: dict) -> list:
    """极简账目：无图无装饰，点线引导，字号偏大便于核对。"""
    options = receipt_settings(settings)["options"]
    story: list = []
    head = Table([[_p("收据  RECEIPT", 11, INK), _p(context["receipt_no"], 8, MUTED, TA_RIGHT)]], colWidths=[40 * mm, 27 * mm])
    head.setStyle(TableStyle([("VALIGN", (0, 0), (-1, -1), "BOTTOM"), ("LEFTPADDING", (0, 0), (-1, -1), 0), ("RIGHTPADDING", (0, 0), (-1, -1), 0), ("TOPPADDING", (0, 0), (-1, -1), 0), ("BOTTOMPADDING", (0, 0), (-1, -1), 0)]))
    story.append(head)
    story.append(_p(f"{context['date']}  {context['time']}", 7.5, MUTED))
    story.append(Spacer(1, 1 * mm))
    story.append(HRFlowable(width="100%", thickness=0.9, color=INK))
    story.append(Spacer(1, 2 * mm))
    story.extend(_receipt_retail_lines(context["items"], context, strong=True))
    story.append(_p(f"{context['category']} · {context['entry_type']}", 7.5, MUTED))
    story.append(Spacer(1, 1.5 * mm))
    story.append(HRFlowable(width="100%", thickness=0.3, color=LINE))
    story.append(Spacer(1, 1.5 * mm))
    if options.get("show_member") and context["member"]:
        story.append(LabeledAmount("客户", context["member"], size=8.5))
    story.append(LabeledAmount("支付", context["payment"], size=8.5))
    if context["note"]:
        story.append(LabeledAmount("备注", context["note"], size=8))
    story.append(LabeledAmount("经办", context["operator"], size=8.5))
    story.append(Spacer(1, 1 * mm))
    story.append(HRFlowable(width="100%", thickness=0.9, color=INK))
    story.append(Spacer(1, 1.5 * mm))
    story.append(LabeledAmount("合计", context["amount"], size=11, label_color=INK, value_color=INK, strong=True, rule=False))
    if options.get("show_tax"):
        story.append(LabeledAmount("去税金额", context["net"], size=8))
        story.append(LabeledAmount(context["tax_label"], context["tax"], size=8))
    story.extend(_receipt_signature(options))
    story.extend(_receipt_footer(settings, options, context))
    return story


def sample_receipt_transaction() -> Transaction:
    """样例流水：后台预览小票用，不落库。"""
    sample = Transaction(id=0, member_id=None, product_id=None, category="group", kind="purchase", amount=1280, payment_method="wechat", status="paid", cash_basis=True, revenue_mode="immediate", created_by="前台小王", occurred_at=datetime.now(), note="示例备注")
    sample.member = Member(id=0, name="示例会员", phone="13800000000")
    sample.product = CardProduct(id=0, name="团课十次卡", name_en="10 Group Sessions", category="group")
    return sample


def receipt_pdf(row: Transaction, settings: AppSettings | None, db: Session | None = None) -> bytes:
    """账单小票：按后台选定的模板排版。

    卷轴热敏打印机纸张长度不限，所以页高完全由内容实测决定（不设上限），
    并且保证只占一页——内容多时自动加长纸张，而不是把内容挤到第二页造成重叠。
    零售结算的流水会把商品明细（名称 + 编号 + 数量）逐行列出。
    """
    config = receipt_settings(settings)
    options = config["options"]
    context = _receipt_context(row, settings, options)
    # 零售流水：按销售单号找回明细。一次结算会按「是否 5D」拆成两笔流水，
    # 所以每张只列属于自己这一笔的商品，行小计加起来正好等于这张的合计。
    if db is not None and row.retail_sale_id:
        from .models import RetailSale

        sale = db.get(RetailSale, row.retail_sale_id)
        if sale:
            items = [item for item in db.query(RetailSaleItem).filter(RetailSaleItem.sale_id == sale.id).all() if bool(item.is_5d) == bool(row.is_5d)]
            if items:
                context["items"] = [{"name": item.product_name, "code": item.product_code, "quantity": item.quantity, "unit_price": item.unit_price, "amount": item.amount} for item in items]
                # 用本笔商品小计与流水的差额呈现折扣或抹零，保证小票逐项能核对到合计。
                context["discount_amount"] = round(sum(float(item.amount or 0) for item in items) - float(row.amount or 0), 2)
                context["item"] = f"零售结算 {sale.code} · {len(items)} 件商品"
    builder = {"modern": _receipt_modern, "minimal": _receipt_minimal}.get(config["template"], _receipt_classic)
    page_height = 0.0
    output = BytesIO()
    for attempt in range(4):
        story = builder(row, settings, context)
        content_height = _measure_height(story, RECEIPT_CONTENT_WIDTH)
        page_height = max(30 * mm, content_height + RECEIPT_TOP_MARGIN + RECEIPT_BOTTOM_MARGIN + 6 * mm) if attempt == 0 else page_height * 1.3 + 10 * mm
        output = BytesIO()
        doc = BaseDocTemplate(output, pagesize=(RECEIPT_WIDTH, page_height), leftMargin=RECEIPT_MARGIN_X, rightMargin=RECEIPT_MARGIN_X, topMargin=RECEIPT_TOP_MARGIN, bottomMargin=RECEIPT_BOTTOM_MARGIN, title=f"Wellness 账单 #{row.id}", author="Yinyu Wellness")
        # 小票上方不要留白：用零内边距的 Frame，内容从纸边直接开始。
        doc.addPageTemplates([PageTemplate(id="receipt", frames=[Frame(doc.leftMargin, doc.bottomMargin, doc.width, doc.height, id="receipt", leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)])])
        doc.build(story)
        if doc.page <= 1:
            break
    return output.getvalue()


def room_overview_pdf(db: Session, day: str, floor: str, settings: AppSettings | None, compact: bool = False) -> bytes:
    """教室安排总览 PDF；compact=True 时去掉汇总条并自动缩字号，尽量压在一页里。"""
    from .room_overview_service import TABLE_HEADERS, TABLE_WIDTHS, collect, subtitle as overview_subtitle, table_rows

    data = collect(db, day, floor)
    rows = table_rows(data["blocks"])
    summary = [("课程 / 活动", str(len(rows))), ("教室数量", str(len(data["rooms"]))), ("首项开始", rows[0][2].split("–")[0] if rows else "—"), ("导出日期", datetime.now().strftime("%Y-%m-%d"))]
    return branded_table_pdf(title="教室安排总览", subtitle=overview_subtitle(day, floor, len(rows)), settings=settings, summary=summary, compact=compact, sections=[{"title": "课程与活动安排", "headers": TABLE_HEADERS, "rows": rows, "widths": TABLE_WIDTHS}])


def transactions_pdf(rows: list[Transaction], date_from: str, date_to: str, category: str, settings: AppSettings | None, totals: dict | None = None) -> bytes:
    data = []
    for row in rows:
        data.append([f"#{row.id}\n{row.occurred_at.strftime('%Y-%m-%d %H:%M')}", row.member.name if row.member else "非会员", category_label(row.category), KIND_LABELS.get(row.kind, row.kind), entry_type_label(row), transaction_payment_label(row), _money(row.amount), STATUS_LABELS.get(row.status, row.status), row.note])
    totals = totals or {}
    cash = round(float(totals.get("cash_total", sum(row.amount for row in rows if row.cash_basis and row.status in {"paid", "refunded"}))), 2)
    revenue = round(float(totals.get("revenue_total", 0)), 2)
    refund = round(float(totals.get("refund_total", sum(abs(row.amount) for row in rows if row.kind == "refund" and row.cash_basis))), 2)
    payment_filter = str(totals.get("payment_label") or "全部")
    category_filter = "、".join(category_label(item.strip()) for item in category.split(",") if item.strip()) if category else "全部"
    subtitle = f"统计范围：{date_from or '最早'} 至 {date_to or '当前'}    类别：{category_filter}    结账方式：{payment_filter}"
    return branded_table_pdf(title="财务流水明细", subtitle=subtitle, settings=settings, summary=[("记录数量", f"{len(rows)} 笔"), ("流水总额（已扣退款）", _money(cash)), ("营收总额（已扣退款）", _money(revenue)), ("退款总额", _money(refund))], sections=[{"title": "流水与营收入账记录", "headers": ["编号 / 时间", "会员", "类别", "业务", "入账类型", "结账方式", "金额", "状态", "备注"], "rows": data, "widths": [29, 22, 24, 20, 32, 24, 25, 20, 93]}])
