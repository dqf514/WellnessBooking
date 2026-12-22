from __future__ import annotations

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from .models import AppSettings

DEFAULT_BOOKING_NOTICE_ZH = "请按时到现场签到（开课前 30 分钟起可签到）。\n可在「我的预约」中查看，开课前可随时取消。"
DEFAULT_BOOKING_NOTICE_EN = "Please check in at the venue (check-in opens 30 minutes before the class).\nYou can find it under “Me · Bookings”; cancel any time before the class starts."
MAX_BOOKING_NOTICE_LENGTH = 500


def booking_notice(row: AppSettings | None) -> dict[str, str]:
    return {
        "booking_notice_zh": str(getattr(row, "booking_notice_zh", "") or DEFAULT_BOOKING_NOTICE_ZH),
        "booking_notice_en": str(getattr(row, "booking_notice_en", "") or DEFAULT_BOOKING_NOTICE_EN),
    }
