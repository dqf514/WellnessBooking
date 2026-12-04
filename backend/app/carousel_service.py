"""小程序首页轮播图。

后台传原图（可能好几 MB），这里在服务器端统一裁切、压缩成 1080×576 的 JPEG，
再存进 uploads/carousel。小程序只按需拉这几张压缩图，既省流量也省小程序包体。

图片清单存在 app_settings.carousel_json（JSON 数组，每项 {"id", "url", "caption"}）。
"""
import io
import json
import time
import uuid
from pathlib import Path

from PIL import Image, ImageOps

from .config import UPLOAD_DIR

CAROUSEL_DIR = UPLOAD_DIR / "carousel"
# 小程序首页横幅的成品尺寸：750rpx 宽 × 400rpx 高，按 3 倍屏留余量。
TARGET_SIZE = (1080, 576)
JPEG_QUALITY = 82
MAX_ITEMS = 8
MAX_UPLOAD_BYTES = 12 * 1024 * 1024
ALLOWED_SUFFIXES = {".jpg", ".jpeg", ".png", ".webp"}


def carousel_dir() -> Path:
    CAROUSEL_DIR.mkdir(parents=True, exist_ok=True)
    return CAROUSEL_DIR


def load_items(row) -> list[dict]:
    """从 app_settings 读出轮播图清单；坏了就当空列表，不影响其它功能。"""
    try:
        items = json.loads(row.carousel_json or "[]")
    except (TypeError, ValueError):
        return []
    if not isinstance(items, list):
        return []
    result = []
    for item in items:
        if isinstance(item, dict) and item.get("url"):
            result.append({"id": str(item.get("id") or ""), "url": str(item["url"]), "caption": str(item.get("caption") or "")})
    return result


def save_items(row, items: list[dict]) -> None:
    row.carousel_json = json.dumps(items, ensure_ascii=False)


def public_items(row) -> list[dict]:
    """给小程序用的清单：只保留真正还存在的图片，避免前台出现坏图。"""
    items = []
    for item in load_items(row):
        path = file_path(item["url"])
        if path and path.is_file():
            items.append(item)
    return items


def file_path(url: str) -> Path | None:
    """把 /uploads/carousel/xxx.jpg 还原成磁盘路径；越界的路径直接拒绝。"""
    if not url:
        return None
    name = url.split("/")[-1]
    if not name or "/" in name or "\\" in name or name.startswith("."):
        return None
    path = (carousel_dir() / name).resolve()
    try:
        path.relative_to(carousel_dir().resolve())
    except ValueError:
        return None
    return path


def compress(raw: bytes) -> bytes:
    """把原图裁成横幅并压成 JPEG。

    居中裁切（cover）后缩放到目标尺寸；过窄的图不裁、直接缩放，避免把人裁掉。
    """
    with Image.open(io.BytesIO(raw)) as image:
        image = ImageOps.exif_transpose(image)
        if image.mode in {"RGBA", "LA", "P"}:
            rgba = image.convert("RGBA")
            background = Image.new("RGB", rgba.size, (255, 255, 255))
            background.paste(rgba, mask=rgba.split()[-1])
            image = background
        else:
            image = image.convert("RGB")
        source_ratio = image.width / image.height
        target_ratio = TARGET_SIZE[0] / TARGET_SIZE[1]
        if abs(source_ratio - target_ratio) > 0.02:
            if source_ratio > target_ratio:
                # 太宽：按高度裁成横幅比例
                new_width = int(image.height * target_ratio)
                left = max(0, (image.width - new_width) // 2)
                image = image.crop((left, 0, left + new_width, image.height))
            else:
                # 太高：按宽度裁成横幅比例
                new_height = int(image.width / target_ratio)
                top = max(0, (image.height - new_height) // 2)
                image = image.crop((0, top, image.width, top + new_height))
        image = image.resize(TARGET_SIZE, Image.LANCZOS)
        buffer = io.BytesIO()
        image.save(buffer, "JPEG", quality=JPEG_QUALITY, optimize=True, progressive=True)
        return buffer.getvalue()


def store_image(raw: bytes) -> dict:
    """存一张新的轮播图，返回清单项。"""
    data = compress(raw)
    name = f"{uuid.uuid4().hex}.jpg"
    carousel_dir().joinpath(name).write_bytes(data)
    return {"id": name[:-4], "url": f"/uploads/carousel/{name}", "caption": ""}


def remove_image(url: str) -> None:
    """删掉磁盘上的图片文件（清单由调用方更新）。"""
    path = file_path(url)
    if path and path.is_file():
        try:
            path.unlink()
        except OSError:
            pass


def touch(url: str) -> str:
    """换图后给 URL 加个时间戳，避免浏览器与小程序继续用旧缓存。"""
    return f"{url}?v={int(time.time())}"
