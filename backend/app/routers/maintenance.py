import csv
import io
import shutil
import sqlite3
from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, Request, UploadFile
from fastapi.responses import FileResponse, StreamingResponse
from sqlalchemy.orm import Session

from ..config import BACKUP_DIR, DATABASE_URL, DATA_DIR
from ..category_service import load_cache as load_category_cache
from ..database import SessionLocal, engine, get_db
from ..deps import get_current_user, require_interactive_admin, require_settings_write, required_api_key_scope
from ..log_util import audit
from ..models import BackupPlanSettings, Booking, Member, Transaction, User
from ..payment_service import label as payment_label
from ..permissions import has_capability, load_overrides
from ..scheduler import pause_scheduler, resume_scheduler
from ..utils import dt, valid_phone
from ..wipe_service import WIPE_PHONE_MASKED, request_wipe_code, wipe_data

router = APIRouter(prefix="/api/admin/maintenance", tags=["maintenance"])

# 恢复数据库的二次确认口令：与「一键清除」同理，必须原样输入才会执行。
RESTORE_CONFIRM_TEXT = "恢复数据库"
MAX_BACKUPS_KEPT = 15


def _assert_restore_confirmed(confirm: str) -> None:
    if str(confirm or "").strip() != RESTORE_CONFIRM_TEXT:
        raise HTTPException(400, f"请原样输入确认口令「{RESTORE_CONFIRM_TEXT}」")

# 各类 CSV 导出所需的能力：会员名单、预约名单、财务流水各自对应一项读取能力。
EXPORT_CAPABILITIES = {"members": "members.view", "bookings": "bookings.view", "transactions": "finance.view"}


def require_export_capability(kind: str, request: Request, user: User = Depends(get_current_user)) -> User:
    """按导出类型判定能力：财务流水只有财务角色可导出，会员与预约名单按各自读取能力。"""
    capability = EXPORT_CAPABILITIES.get(kind, "settings.write")
    if not has_capability(user.role, capability):
        raise HTTPException(403, "当前角色无权导出该数据")
    if getattr(request.state, "auth_kind", "jwt") == "api_key":
        scope = required_api_key_scope(request)
        if not scope or scope not in getattr(request.state, "api_key_scopes", []):
            raise HTTPException(403, f"API Key 缺少所需权限范围：{scope or '不支持此接口'}")
    return user


def _database_path() -> Path:
    prefix = "sqlite:///"
    if not DATABASE_URL.startswith(prefix) or ":memory:" in DATABASE_URL:
        raise HTTPException(501, "当前备份工具仅支持 SQLite 文件数据库")
    return Path(DATABASE_URL[len(prefix):])


def create_backup() -> Path:
    source = _database_path()
    if not source.exists():
        raise HTTPException(500, "数据库文件不存在")
    target = BACKUP_DIR / f"wellness-backup-{datetime.now().strftime('%Y%m%d_%H%M%S_%f')}.db"
    source_connection = sqlite3.connect(str(source), timeout=30)
    target_connection = sqlite3.connect(str(target))
    try:
        source_connection.backup(target_connection)
    finally:
        target_connection.close()
        source_connection.close()
    return target


def _backup_plan(db: Session) -> BackupPlanSettings:
    row = db.get(BackupPlanSettings, 1)
    if not row:
        row = BackupPlanSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)
    keep_last = max(1, min(MAX_BACKUPS_KEPT, row.keep_last))
    if row.keep_last != keep_last:
        row.keep_last = keep_last
        db.commit()
        db.refresh(row)
    return row


def cleanup_backups(keep_last: int) -> None:
    files = sorted(BACKUP_DIR.glob("wellness-backup-*.db"), key=lambda path: path.stat().st_mtime, reverse=True)
    for path in files[max(1, min(keep_last, MAX_BACKUPS_KEPT)):]:
        path.unlink(missing_ok=True)


def enforce_backup_retention(db: Session) -> None:
    cleanup_backups(_backup_plan(db).keep_last)


def _csv_cell(value):
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")):
        return f"'{value}"
    return value


def _csv(filename: str, fieldnames: list[str], rows: list[dict]) -> StreamingResponse:
    buffer = io.StringIO()
    writer = csv.DictWriter(buffer, fieldnames=fieldnames, extrasaction="ignore")
    writer.writeheader()
    writer.writerows({key: _csv_cell(value) for key, value in row.items()} for row in rows)
    data = buffer.getvalue().encode("utf-8-sig")
    return StreamingResponse(io.BytesIO(data), media_type="text/csv; charset=utf-8", headers={"Content-Disposition": f'attachment; filename="{filename}"'})


@router.post("/backup-db")
def backup_now(db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    path = create_backup()
    enforce_backup_retention(db)
    audit(db, user, "maintenance", "backup_db", "database", detail={"filename": path.name, "size": path.stat().st_size})
    db.commit()
    return {"ok": True, "filename": path.name, "size_bytes": path.stat().st_size, "message": "数据库已一致性备份"}


@router.get("/backups")
def list_backups(_: User = Depends(require_settings_write)):
    items = [{"filename": path.name, "size_bytes": path.stat().st_size, "modified_at": datetime.fromtimestamp(path.stat().st_mtime).strftime("%Y-%m-%d %H:%M:%S")} for path in BACKUP_DIR.glob("*.db") if path.is_file()]
    return {"items": sorted(items, key=lambda item: item["modified_at"], reverse=True)}


@router.get("/backups/download")
def download_backup(filename: str = Query(...), _: User = Depends(require_settings_write)):
    if Path(filename).name != filename or not filename.endswith(".db"):
        raise HTTPException(400, "文件名不合法")
    path = BACKUP_DIR / filename
    if not path.exists():
        raise HTTPException(404, "备份文件不存在")
    return FileResponse(path, media_type="application/octet-stream", filename=filename)


def _validate_sqlite(path: Path) -> None:
    if path.stat().st_size < 100:
        raise HTTPException(400, "数据库文件无效")
    with path.open("rb") as handle:
        if handle.read(16) != b"SQLite format 3\x00":
            raise HTTPException(400, "仅支持有效的 SQLite 数据库")
    connection = sqlite3.connect(str(path))
    try:
        result = connection.execute("PRAGMA integrity_check").fetchone()
        if not result or result[0] != "ok":
            raise HTTPException(400, "数据库完整性校验失败")
        if not connection.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='members'").fetchone():
            raise HTTPException(400, "这不是 Wellness 系统数据库")
    finally:
        connection.close()


def _restore(path: Path, actor: User) -> str:
    _validate_sqlite(path)
    before = create_backup()
    target = _database_path()
    # 换库期间停掉计划任务：调度线程继续跑会往正在被替换的库文件里写数据。
    pause_scheduler()
    try:
        engine.dispose()
        for suffix in ("-wal", "-shm"):
            Path(f"{target}{suffix}").unlink(missing_ok=True)
        shutil.copy2(path, target)
        db = SessionLocal()
        try:
            audit(db, actor, "maintenance", "restore_db", "database", detail={"source": path.name, "before_backup": before.name})
            db.commit()
            # 权限覆盖与类别词典是进程内缓存，换库后必须重载，否则会按旧库的权限继续放行。
            load_overrides(db)
            load_category_cache(db)
        finally:
            db.close()
    finally:
        resume_scheduler()
    cleanup_backups(MAX_BACKUPS_KEPT)
    return before.name


@router.post("/restore-db/from-backup")
def restore_backup(filename: str = Query(...), confirm: str = Query(""), db: Session = Depends(get_db), user: User = Depends(require_interactive_admin)):
    _assert_restore_confirmed(confirm)
    if Path(filename).name != filename or not filename.endswith(".db"):
        raise HTTPException(400, "文件名不合法")
    path = BACKUP_DIR / filename
    if not path.exists():
        raise HTTPException(404, "备份文件不存在")
    db.close()
    before = _restore(path, user)
    return {"ok": True, "before_backup": before, "message": "数据库已恢复，请重新登录并重启后端服务"}


@router.post("/restore-db/upload")
def restore_upload(file: UploadFile = File(...), confirm: str = Query(""), db: Session = Depends(get_db), user: User = Depends(require_interactive_admin)):
    _assert_restore_confirmed(confirm)
    if not file.filename or not file.filename.lower().endswith(".db"):
        raise HTTPException(400, "请上传 .db 文件")
    raw = file.file.read(101 * 1024 * 1024)
    if len(raw) > 100 * 1024 * 1024:
        raise HTTPException(400, "备份文件不能超过 100MB")
    path = BACKUP_DIR / f"restore-upload-{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
    path.write_bytes(raw)
    db.close()
    before = _restore(path, user)
    return {"ok": True, "before_backup": before, "message": "上传数据库已恢复，请重新登录并重启后端服务"}


@router.get("/backup-plan")
def get_backup_plan(db: Session = Depends(get_db), _: User = Depends(require_settings_write)):
    row = _backup_plan(db)
    return {"enabled": row.enabled, "daily_time_hm": row.daily_time_hm, "keep_last": row.keep_last, "last_run_date": row.last_run_date}


@router.put("/backup-plan")
def put_backup_plan(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    row = _backup_plan(db)
    hm = str(payload.get("daily_time_hm", row.daily_time_hm))
    try:
        parsed = datetime.strptime(hm, "%H:%M")
    except ValueError:
        raise HTTPException(400, "时间格式应为 HH:MM") from None
    row.enabled = bool(payload.get("enabled", row.enabled))
    row.daily_time_hm = parsed.strftime("%H:%M")
    row.keep_last = max(1, min(MAX_BACKUPS_KEPT, int(payload.get("keep_last", row.keep_last))))
    audit(db, user, "maintenance", "update_backup_plan", "backup_plan", 1, payload)
    db.commit()
    cleanup_backups(row.keep_last)
    return {"ok": True, "enabled": row.enabled, "daily_time_hm": row.daily_time_hm, "keep_last": row.keep_last, "last_run_date": row.last_run_date}


@router.post("/wipe/request-code")
def wipe_request_code(db: Session = Depends(get_db), user: User = Depends(require_interactive_admin)):
    """发送清除码：只通过短信发给内置手机号，接口不返回清除码本身。"""
    result = request_wipe_code(db, user)
    audit(db, user, "maintenance", "request_wipe_code", "database", detail={"phone": WIPE_PHONE_MASKED})
    db.commit()
    return result


@router.post("/wipe/execute")
def wipe_execute(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_interactive_admin)):
    """按清除码执行一键清除：业务数据清空，保留系统设置与当前管理员。"""
    return wipe_data(db, user, code=str(payload.get("code", "")), confirm=str(payload.get("confirm", "")))


@router.get("/export/{kind}.csv")
def export_csv(kind: str, db: Session = Depends(get_db), user: User = Depends(require_export_capability)):
    if kind == "members":
        rows = [{"id": row.id, "name": row.name, "name_en": row.name_en, "phone": row.phone, "gender": row.gender, "birth_date": row.birth_date, "source": row.source, "wechat": row.wechat, "email": row.email, "emergency_phone": row.emergency_phone, "notes": row.notes, "created_at": dt(row.created_at)} for row in db.query(Member).filter(Member.deleted_at.is_(None)).order_by(Member.id).all()]
        fields = ["id", "name", "name_en", "phone", "gender", "birth_date", "source", "wechat", "email", "emergency_phone", "notes", "created_at"]
    elif kind == "bookings":
        rows = [{"id": row.id, "member": row.member.name, "phone": row.member.phone, "course": row.session.course.name, "teacher": row.session.teacher.name, "room": row.session.room.name, "date": row.session.session_date, "start_time": row.session.start_time, "end_time": row.session.end_time, "status": row.status, "source": row.source, "booked_at": dt(row.booked_at), "cancelled_at": dt(row.cancelled_at), "cancelled_by": row.cancelled_by} for row in db.query(Booking).filter(Booking.deleted_at.is_(None)).order_by(Booking.id).all()]
        fields = ["id", "member", "phone", "course", "teacher", "room", "date", "start_time", "end_time", "status", "source", "booked_at", "cancelled_at", "cancelled_by"]
    elif kind == "transactions":
        rows = [{"id": row.id, "member": row.member.name if row.member else "", "category": row.category, "kind": row.kind, "amount": row.amount, "payment_method": "；".join(f"{payment_label(item.payment_method)} {item.amount:.2f}" for item in row.payment_details) if row.payment_details else row.payment_method, "status": row.status, "occurred_at": dt(row.occurred_at), "note": row.note, "redemption_code": row.redemption_code} for row in db.query(Transaction).filter(Transaction.deleted_at.is_(None)).order_by(Transaction.id).all()]
        fields = ["id", "member", "category", "kind", "amount", "payment_method", "status", "occurred_at", "note", "redemption_code"]
    else:
        raise HTTPException(404, "不支持的导出类型")
    audit(db, user, "maintenance", "export_csv", kind, detail={"rows": len(rows)})
    db.commit()
    return _csv(f"wellness-{kind}-{datetime.now().strftime('%Y%m%d')}.csv", fields, rows)


@router.get("/members-template.csv")
def members_template(_: User = Depends(require_settings_write)):
    return _csv("members-import-template.csv", ["name", "name_en", "phone", "gender", "birth_date", "source", "wechat", "email", "emergency_phone", "notes"], [{"name": "张三", "name_en": "San Zhang", "phone": "13800000000", "gender": "女", "birth_date": "1990-01-01", "source": "朋友推荐", "wechat": "demo", "email": "zhangsan@example.com", "emergency_phone": "13900000000", "notes": "示例"}])


@router.post("/members/import.csv")
def import_members(duplicate_strategy: str = Query("skip", pattern="^(skip|update)$"), file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    raw = file.file.read(5 * 1024 * 1024 + 1)
    if len(raw) > 5 * 1024 * 1024:
        raise HTTPException(400, "CSV 文件不能超过 5MB")
    try:
        text = raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise HTTPException(400, "CSV 编码需为 UTF-8") from None
    reader = csv.DictReader(io.StringIO(text))
    created, updated, skipped, errors = 0, 0, 0, []
    pending: dict[str, Member] = {}
    allowed = {"name", "name_en", "phone", "gender", "birth_date", "source", "wechat", "email", "emergency_phone", "notes"}
    for line, values in enumerate(reader, start=2):
        data = {key: str(values.get(key, "") or "").strip() for key in allowed}
        try:
            if not data["name"]:
                raise ValueError("姓名不能为空")
            valid_phone(data["phone"])
        except HTTPException as exc:
            errors.append(f"第 {line} 行：{exc.detail}")
            continue
        except ValueError as exc:
            errors.append(f"第 {line} 行：{exc}")
            continue
        # 会话关闭了 autoflush，尚未落库的新会员在数据库查询里看不到，
        # 因此这里额外维护一份本次导入内的手机号索引，避免同一文件内重复手机号触发唯一约束报错。
        row = pending.get(data["phone"]) or db.query(Member).filter(Member.phone == data["phone"]).first()
        if row and duplicate_strategy == "skip":
            skipped += 1
            continue
        if row and row.deleted_at is not None:
            errors.append(f"第 {line} 行：该会员在回收站，请先由管理员恢复")
            continue
        if row:
            for key, value in data.items():
                setattr(row, key, value)
            updated += 1
        else:
            member = Member(**data)
            db.add(member)
            pending[data["phone"]] = member
            created += 1
    audit(db, user, "maintenance", "import_members", "member", detail={"created": created, "updated": updated, "skipped": skipped, "errors": errors})
    db.commit()
    return {"ok": True, "created": created, "updated": updated, "skipped": skipped, "error_count": len(errors), "errors": errors[:100]}
