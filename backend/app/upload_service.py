"""图片上传统一处理：校验格式与体积、落盘到 uploads 目录、清理旧文件。"""
import hashlib
import io
import urllib.request
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile
from PIL import Image

from .config import DATA_DIR, UPLOAD_DIR

MAX_IMAGE_BYTES = 6 * 1024 * 1024
# 导出 Excel 时要用的照片缓存：远程照片只下载一次，之后直接读本地缩略图。
PHOTO_CACHE_DIR = DATA_DIR / "photo-cache"
REMOTE_PHOTO_TIMEOUT = 10
REMOTE_PHOTO_MAX_BYTES = 8 * 1024 * 1024


def save_image(file: UploadFile, folder: str, prefix: str, max_bytes: int = MAX_IMAGE_BYTES) -> str:
    """保存图片并返回可访问的相对地址；仅接受 PNG / JPG / WebP。"""
    raw = file.file.read(max_bytes + 1)
    if len(raw) > max_bytes:
        raise HTTPException(400, f"图片不能超过 {max_bytes // 1024 // 1024}MB")
    extension = Path(file.filename or "").suffix.lower()
    valid = (extension == ".png" and raw.startswith(b"\x89PNG\r\n\x1a\n")) or (extension in {".jpg", ".jpeg"} and raw.startswith(b"\xff\xd8")) or (extension == ".webp" and raw[:4] == b"RIFF" and raw[8:12] == b"WEBP")
    if not valid:
        raise HTTPException(400, "仅支持 PNG、JPG 或 WebP 图片")
    directory = UPLOAD_DIR / folder
    directory.mkdir(parents=True, exist_ok=True)
    stored_name = f"{prefix}-{uuid.uuid4().hex}{extension}"
    (directory / stored_name).write_bytes(raw)
    return f"/uploads/{folder}/{stored_name}"


def image_size(file: UploadFile) -> int:
    """取上传文件的字节数；上传流可能已被读完，这里按文件长度计算。"""
    try:
        file.file.seek(0, 2)
        size = file.file.tell()
        file.file.seek(0)
        return size
    except OSError:  # noqa: BLE001 - 取不到长度时按 0 处理
        return 0


def remove_upload(url: str, folder: str) -> None:
    """删除上传目录里的旧文件；只允许删除指定目录下的文件。"""
    if not url or not url.startswith(f"/uploads/{folder}/"):
        return
    name = Path(url.split("/")[-1]).name
    if not name:
        return
    target = UPLOAD_DIR / folder / name
    try:
        if target.is_file():
            target.unlink()
    except OSError:  # noqa: BLE001 - 清理旧图失败不应影响主流程
        pass


def upload_path(url: str, folder: str):
    """把 /uploads/xxx/yyy 形式的地址转成本地文件路径；不合法时返回 None。"""
    if not url or not url.startswith(f"/uploads/{folder}/"):
        return None
    name = Path(url.split("/")[-1]).name
    if not name:
        return None
    target = UPLOAD_DIR / folder / name
    return target if target.is_file() else None


def photo_file(url: str, folder: str = "members", max_side: int = 96):
    """取照片的本地文件：本地上传直接取，远程地址下载后转成缩略图缓存。

    历史数据里的照片多是外链地址，导出 Excel 时必须先把文件取回来才能嵌进表格；
    取不到或格式异常时返回 None，导出流程跳过这张照片即可。
    """
    if not url:
        return None
    key = hashlib.sha1(f"{url}|{max_side}".encode("utf-8")).hexdigest()
    cached = PHOTO_CACHE_DIR / f"{key}.jpg"
    if cached.is_file():
        return cached
    # 同一个外链地址会被很多会员共用，取不到就记下来，别每人都去重试一次。
    if (PHOTO_CACHE_DIR / f"{key}.bad").is_file():
        return None
    local = upload_path(url, folder)
    if local:
        try:
            raw = local.read_bytes()
        except OSError:  # noqa: BLE001 - 读不到就跳过这张照片
            return None
    elif url.startswith(("http://", "https://")):
        raw = _download_photo(url)
    else:
        return None
    if not raw:
        _mark_bad(key)
        return None
    return _photo_thumb(raw, key, max_side)


def _photo_thumb(raw: bytes, key: str, max_side: int):
    """把照片统一转成 Excel 认得的 JPEG 缩略图并缓存，避免每次导出都重新解码。"""
    cached = PHOTO_CACHE_DIR / f"{key}.jpg"
    if cached.is_file():
        return cached
    try:
        with Image.open(io.BytesIO(raw)) as image:
            if image.mode in {"RGBA", "LA", "P"}:
                rgba = image.convert("RGBA")
                background = Image.new("RGB", rgba.size, (255, 255, 255))
                background.paste(rgba, mask=rgba.split()[-1])
                image = background
            else:
                image = image.convert("RGB")
            image.thumbnail((max_side, max_side))
            PHOTO_CACHE_DIR.mkdir(parents=True, exist_ok=True)
            image.save(cached, "JPEG", quality=80)
    except Exception:  # noqa: BLE001 - 单张照片异常不应中断整份导出
        _mark_bad(key)
        return None
    return cached


def _mark_bad(key: str) -> None:
    """记下取不到的照片，避免下次导出再走一遍网络。"""
    try:
        PHOTO_CACHE_DIR.mkdir(parents=True, exist_ok=True)
        (PHOTO_CACHE_DIR / f"{key}.bad").write_bytes(b"")
    except OSError:  # noqa: BLE001 - 标记失败不影响本次导出
        pass


def _download_photo(url: str) -> bytes | None:
    try:
        request = urllib.request.Request(url, headers={"User-Agent": "WellnessBooking/1.0"})
        with urllib.request.urlopen(request, timeout=REMOTE_PHOTO_TIMEOUT) as response:
            return response.read(REMOTE_PHOTO_MAX_BYTES)
    except Exception:  # noqa: BLE001 - 取不到就跳过这张照片
        return None
