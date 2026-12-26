"""教室安排总览的取数与长图导出：PDF、长图、Excel 三种导出共用同一份数据。

长图用 Pillow 画：教室一行、时间横着排（07:00–23:00），不分页也不留白，
适合直接发微信群、贴公告栏或在大屏上放一整天。颜色与后台教室总览的图例保持一致。
"""

from datetime import datetime
from io import BytesIO

from sqlalchemy.orm import Session

from .category_service import resolve_label
from .models import AppSettings, ClassSession, Course, Room, RoomReservation
from .pdf_fonts import _candidates

# 时间轴范围与后台教室总览一致：07:00–23:00，一天 16 小时。
START_MINUTES = 7 * 60
END_MINUTES = 23 * 60
HOURS = (END_MINUTES - START_MINUTES) // 60

USAGE_LABELS = {"internal": "内部使用", "company": "公司活动", "enterprise": "企业活动", "outlook": "Outlook 会议"}
COURSE_TYPE_LABELS = {"group": "团课", "private": "私教/评估", "assessment": "私教/评估", "workshop": "工作坊", "training": "培训课", "enterprise": "企业课", "5d": "5D 课程"}
# 图例颜色：课程用课程自己的颜色，其余三类与后台样式对应。
USAGE_COLORS = {"internal": "#8a9a93", "company": "#b89b5e", "enterprise": "#b89b5e", "outlook": "#4f7cac"}
DEFAULT_COURSE_COLOR = "#2f6b5b"

PINE = (23, 63, 53)
MUTED = (102, 119, 111)
LINE = (217, 225, 218)
CREAM = (247, 245, 239)
WHITE = (255, 255, 255)
INK = (36, 59, 51)

TABLE_HEADERS = ["课程 / 活动名称", "类型", "时间", "教练", "教室", "预约人数", "备注"]
TABLE_WIDTHS = [52, 23, 29, 28, 38, 22, 77]


def course_type_label(code: str) -> str:
    return resolve_label(code, COURSE_TYPE_LABELS)


def usage_label(code: str) -> str:
    return USAGE_LABELS.get(code, code or "")


def collect(db: Session, day: str, floor: str = "") -> dict:
    """取某一天各教室的占用：课程与教室预约统一成同一套区块结构。"""
    room_query = db.query(Room).filter(Room.active.is_(True), Room.deleted_at.is_(None))
    if floor:
        room_query = room_query.filter(Room.floor == floor)
    rooms = room_query.order_by(Room.floor, Room.sort_order, Room.id).all()
    room_ids = {room.id for room in rooms}
    sessions = db.query(ClassSession).join(Course).filter(ClassSession.session_date == day, ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None)).order_by(ClassSession.start_time, ClassSession.id).all()
    reservations = db.query(RoomReservation).filter(RoomReservation.reservation_date == day, RoomReservation.status == "active", RoomReservation.deleted_at.is_(None)).order_by(RoomReservation.start_time, RoomReservation.id).all()
    blocks: list[dict] = []
    for session in sessions:
        if session.room_id not in room_ids:
            continue
        teacher = session.teacher.name if session.teacher else "—"
        blocks.append({
            "kind": "course",
            "room_id": session.room_id,
            "room_name": session.room.name,
            "floor": session.room.floor,
            "title": session.course.name,
            "type_label": course_type_label(session.course.course_type),
            "start_time": session.start_time,
            "end_time": session.end_time,
            "teacher": teacher,
            "booking": f"{session.reserved_count}/{session.capacity}",
            "notes": session.notes or "",
            "color": session.course.color or DEFAULT_COURSE_COLOR,
        })
    for reservation in reservations:
        if reservation.room_id not in room_ids:
            continue
        blocks.append({
            "kind": "reservation",
            "usage_type": reservation.usage_type,
            "room_id": reservation.room_id,
            "room_name": reservation.room.name,
            "floor": reservation.room.floor,
            "title": reservation.title,
            "type_label": usage_label(reservation.usage_type),
            "start_time": reservation.start_time,
            "end_time": reservation.end_time,
            "teacher": "—",
            "booking": "—",
            "notes": reservation.notes or "",
            "color": USAGE_COLORS.get(reservation.usage_type, USAGE_COLORS["internal"]),
        })
    blocks.sort(key=lambda item: (item["start_time"], item["room_name"], item["title"]))
    return {"rooms": rooms, "blocks": blocks}


def table_rows(blocks: list[dict]) -> list[list[str]]:
    """表格用的行：PDF 与 Excel 共用。"""
    return [[item["title"], item["type_label"], f"{item['start_time']}–{item['end_time']}", item["teacher"], f"{item['room_name']} · {item['floor']}", item["booking"], item["notes"]] for item in blocks]


def subtitle(day: str, floor: str, count: int) -> str:
    return f"安排日期：{day}    楼层：{floor or '全部楼层'}    共 {count} 项课程 / 活动"


def _minutes(value: str) -> int:
    parts = str(value or "0:0").split(":")
    return int(parts[0] or 0) * 60 + int(parts[1] or 0) if len(parts) > 1 else 0


def _hex_color(value: str, fallback: str) -> tuple[int, int, int]:
    text = str(value or "").strip().lstrip("#")
    if len(text) == 3:
        text = "".join(char * 2 for char in text)
    if len(text) != 6:
        text = fallback.lstrip("#")
    try:
        return tuple(int(text[index:index + 2], 16) for index in (0, 2, 4))  # type: ignore[return-value]
    except ValueError:
        return (47, 107, 91)


def _font(size: int, bold: bool = False):
    from PIL import ImageFont

    for path, index in _candidates():
        try:
            return ImageFont.truetype(path, size, index=index)
        except Exception:  # noqa: BLE001 - 这款字体 Pillow 读不了就换下一款
            continue
    return ImageFont.load_default()


def _fit(text: str, font, width: float) -> str:
    """按可用宽度截断文字，末尾补省略号。"""
    if font.getlength(text) <= width:
        return text
    result = text
    while result and font.getlength(f"{result}…") > width:
        result = result[:-1]
    return f"{result}…" if result else ""


def room_overview_image(db: Session, day: str, floor: str = "", settings: AppSettings | None = None, fmt: str = "png", scale: int = 2) -> bytes:
    """把一天的教室安排画成一张不分页的长图；fmt = png / jpg。"""
    from PIL import Image, ImageDraw

    data = collect(db, day, floor)
    rooms = data["rooms"]
    blocks = data["blocks"]
    venue = settings.venue_name if settings else "音昱 Wellness"
    left = 200 * scale
    hour_width = 78 * scale
    row_height = 58 * scale
    header_height = 92 * scale
    axis_height = 34 * scale
    footer_height = 64 * scale
    padding = 20 * scale
    width = left + hour_width * HOURS + padding
    height = header_height + axis_height + row_height * max(1, len(rooms)) + footer_height
    image = Image.new("RGB", (width, height), WHITE)
    draw = ImageDraw.Draw(image)
    title_font = _font(22 * scale, True)
    sub_font = _font(12 * scale)
    axis_font = _font(11 * scale)
    name_font = _font(13 * scale, True)
    small_font = _font(10 * scale)
    block_font = _font(11 * scale, True)
    block_small = _font(10 * scale)

    draw.text((padding, 18 * scale), "教室安排总览", font=title_font, fill=PINE)
    draw.text((padding, 54 * scale), subtitle(day, floor, len(blocks)), font=sub_font, fill=MUTED)
    stamp = f"{venue} · 导出于 {datetime.now().strftime('%Y-%m-%d %H:%M')}"
    draw.text((width - padding - sub_font.getlength(stamp), 54 * scale), stamp, font=sub_font, fill=MUTED)
    draw.line([(padding, header_height - 8 * scale), (width - padding, header_height - 8 * scale)], fill=(184, 155, 94), width=max(1, scale))

    top = header_height + axis_height
    for hour in range(HOURS + 1):
        x = left + hour * hour_width
        if hour < HOURS:
            draw.text((x + 4 * scale, header_height + 8 * scale), f"{START_MINUTES // 60 + hour:02d}:00", font=axis_font, fill=MUTED)
        draw.line([(x, top), (x, top + row_height * max(1, len(rooms)))], fill=LINE, width=1)

    for index, room in enumerate(rooms):
        y = top + index * row_height
        if index % 2 == 1:
            draw.rectangle([(0, y), (width, y + row_height)], fill=CREAM)
        draw.text((padding, y + 10 * scale), _fit(room.name, name_font, left - padding * 2), font=name_font, fill=INK)
        draw.text((padding, y + 32 * scale), _fit(f"{room.floor} · {room.capacity} 人", small_font, left - padding * 2), font=small_font, fill=MUTED)
        draw.line([(0, y + row_height), (width, y + row_height)], fill=LINE, width=1)

    room_index = {room.id: index for index, room in enumerate(rooms)}
    for block in blocks:
        row = room_index.get(block["room_id"])
        if row is None:
            continue
        start = max(START_MINUTES, _minutes(block["start_time"]))
        end = min(END_MINUTES, max(start + 30, _minutes(block["end_time"])))
        x0 = left + (start - START_MINUTES) / 60 * hour_width + 2
        x1 = left + (end - START_MINUTES) / 60 * hour_width - 2
        y0 = top + row * row_height + 6 * scale
        y1 = top + (row + 1) * row_height - 6 * scale
        color = _hex_color(block["color"], DEFAULT_COURSE_COLOR)
        draw.rounded_rectangle([(x0, y0), (x1, y1)], radius=6 * scale, fill=color)
        inner = x1 - x0 - 12 * scale
        draw.text((x0 + 6 * scale, y0 + 5 * scale), _fit(f"{block['start_time']}–{block['end_time']}", block_small, inner), font=block_small, fill=WHITE)
        draw.text((x0 + 6 * scale, y0 + 22 * scale), _fit(block["title"], block_font, inner), font=block_font, fill=WHITE)

    legend_y = top + row_height * max(1, len(rooms)) + 16 * scale
    cursor = padding
    for label, color in [("课程占用", DEFAULT_COURSE_COLOR), ("内部使用", USAGE_COLORS["internal"]), ("企业活动", USAGE_COLORS["enterprise"]), ("Outlook 会议", USAGE_COLORS["outlook"])]:
        draw.rounded_rectangle([(cursor, legend_y), (cursor + 14 * scale, legend_y + 14 * scale)], radius=3 * scale, fill=_hex_color(color, DEFAULT_COURSE_COLOR))
        draw.text((cursor + 20 * scale, legend_y - 1 * scale), label, font=small_font, fill=MUTED)
        cursor += 20 * scale + small_font.getlength(label) + 24 * scale
    if not rooms:
        draw.text((left, top + 12 * scale), "当前筛选范围没有教室", font=sub_font, fill=MUTED)

    buffer = BytesIO()
    if fmt == "jpg":
        image.save(buffer, format="JPEG", quality=92)
    else:
        image.save(buffer, format="PNG", optimize=True)
    return buffer.getvalue()
