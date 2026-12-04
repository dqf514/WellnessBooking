import uuid
from pathlib import Path

from fastapi import APIRouter, Body, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session

from ..config import DOCUMENT_DIR
from ..database import get_db
from ..document_service import document_path
from ..deps import require_members_view, require_members_write
from ..log_util import audit
from ..models import Member, MemberDocument, User
from ..recycle_service import move_to_recycle
from ..utils import dt

router = APIRouter(prefix="/api/admin", tags=["member-documents"])
ALLOWED_EXTENSIONS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".doc", ".docx", ".xls", ".xlsx", ".csv"}
# 扩展名 → 固定 MIME：不信客户端传来的 content_type。
# 否则把 HTML 塞进 .png 里上传，再以 inline 返回，就能在后台同源执行脚本、偷走员工令牌。
EXTENSION_MIME = {
    ".pdf": "application/pdf",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".csv": "text/csv",
}
# 只有这些类型允许在浏览器里直接预览，其余一律强制下载。
INLINE_MIME = {"application/pdf", "image/png", "image/jpeg", "image/webp"}
# 允许预览的类型必须同时通过魔数校验，防止「扩展名是图片、内容是网页」。
MAGIC_PREFIXES = {
    ".pdf": (b"%PDF",),
    ".png": (b"\x89PNG\r\n\x1a\n",),
    ".jpg": (b"\xff\xd8\xff",),
    ".jpeg": (b"\xff\xd8\xff",),
    ".webp": (b"RIFF",),
}


def _validate_content(extension: str, raw: bytes) -> None:
    """内容与扩展名是否相符：可预览类型查魔数，其余类型至少不能是网页或脚本。"""
    prefixes = MAGIC_PREFIXES.get(extension)
    if prefixes:
        if not raw.startswith(prefixes) or (extension == ".webp" and b"WEBP" not in raw[:16]):
            raise HTTPException(400, "文件内容与扩展名不符")
        return
    head = raw[:2048].lstrip().lower()
    if head.startswith((b"<!doctype html", b"<html", b"<script", b"<?xml")) or b"<script" in head:
        raise HTTPException(400, "文件内容与扩展名不符")


def _safe_mime(row: MemberDocument) -> str:
    """按存储文件名（而不是入库时客户端给的内容类型）决定 MIME，历史数据同样受保护。"""
    return EXTENSION_MIME.get(Path(row.stored_name).suffix.lower(), "application/octet-stream")


def document_dict(row: MemberDocument) -> dict:
    return {"id": row.id, "category": row.category, "original_name": row.original_name, "content_type": row.content_type, "size_bytes": row.size_bytes, "uploaded_by": row.uploaded_by, "created_at": dt(row.created_at)}


@router.get("/members/{member_id}/documents")
def list_documents(member_id: int, category: str = "", db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    member = db.get(Member, member_id)
    if not member or member.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    query = db.query(MemberDocument).filter(MemberDocument.member_id == member_id, MemberDocument.deleted_at.is_(None))
    if category:
        query = query.filter(MemberDocument.category == category)
    rows = query.order_by(MemberDocument.id.desc()).all()
    return {"items": [document_dict(row) for row in rows]}


@router.post("/members/{member_id}/documents")
def upload_document(member_id: int, file: UploadFile = File(...), category: str = Form("contract"), db: Session = Depends(get_db), user: User = Depends(require_members_write)):
    if not (member := db.get(Member, member_id)) or member.deleted_at is not None:
        raise HTTPException(404, "会员不存在")
    if category not in {"contract", "assessment"}:
        raise HTTPException(400, "资料类别不合法")
    original_name = Path(file.filename or "").name
    extension = Path(original_name).suffix.lower()
    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(400, "支持 PDF、图片、Word、Excel 或 CSV 文件")
    raw = file.file.read(12 * 1024 * 1024 + 1)
    if len(raw) > 12 * 1024 * 1024:
        raise HTTPException(400, "单个文件不能超过 12MB")
    if not raw:
        raise HTTPException(400, "文件不能为空")
    _validate_content(extension, raw)
    stored_name = f"member-{member_id}-{uuid.uuid4().hex}{extension}"
    (DOCUMENT_DIR / stored_name).write_bytes(raw)
    row = MemberDocument(member_id=member_id, category=category, original_name=original_name, stored_name=stored_name, content_type=EXTENSION_MIME[extension], size_bytes=len(raw), uploaded_by=user.username)
    db.add(row)
    db.flush()
    audit(db, user, "member_document", "upload", "member_document", row.id, {"member_id": member_id, "category": category, "original_name": original_name, "size_bytes": len(raw)})
    db.commit()
    return document_dict(row)


@router.get("/documents/{document_id}")
def get_document(document_id: int, db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    row = db.get(MemberDocument, document_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "文件不存在")
    return document_dict(row)


@router.patch("/documents/{document_id}")
def update_document(document_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_members_write)):
    row = db.get(MemberDocument, document_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "文件不存在")
    if "category" in payload:
        if payload["category"] not in {"contract", "assessment"}:
            raise HTTPException(400, "资料类别不合法")
        row.category = payload["category"]
    if "original_name" in payload:
        name = Path(str(payload["original_name"])).name.strip()
        if not name or Path(name).suffix.lower() not in ALLOWED_EXTENSIONS:
            raise HTTPException(400, "文件名称或扩展名不合法")
        row.original_name = name
    audit(db, user, "member_document", "update", "member_document", document_id, {"category": row.category, "original_name": row.original_name})
    db.commit()
    return document_dict(row)


@router.delete("/documents/{document_id}")
def delete_document(document_id: int, db: Session = Depends(get_db), user: User = Depends(require_members_write)):
    return move_to_recycle(db, "documents", document_id, user)


@router.get("/documents/{document_id}/view")
def view_document(document_id: int, db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    row = db.get(MemberDocument, document_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "文件不存在")
    path = document_path(row.stored_name)
    if not path.exists():
        raise HTTPException(404, "文件已被移除")
    media_type = _safe_mime(row)
    disposition = "inline" if media_type in INLINE_MIME else "attachment"
    return FileResponse(path, media_type=media_type, filename=row.original_name, content_disposition_type=disposition)


@router.get("/documents/{document_id}/download")
def download_document(document_id: int, db: Session = Depends(get_db), _: User = Depends(require_members_view)):
    row = db.get(MemberDocument, document_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "文件不存在")
    path = document_path(row.stored_name)
    if not path.exists():
        raise HTTPException(404, "文件已被移除")
    return FileResponse(path, media_type=_safe_mime(row), filename=row.original_name)
