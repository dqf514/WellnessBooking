import hashlib
import json
import re
import struct
import time
from pathlib import Path

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import or_
from sqlalchemy.orm import Session

from ..booking_notice import MAX_BOOKING_NOTICE_LENGTH, booking_notice
from ..category_service import DEFAULT_TAX_RATE, RESERVED_CODES, refresh_cache
from ..carousel_service import MAX_ITEMS, MAX_UPLOAD_BYTES, load_items, public_items, remove_image, save_items, store_image
from ..config import UPLOAD_DIR
from ..course_category_service import category_dict as course_category_dict
from ..course_category_service import ensure_seed as ensure_course_category_seed
from ..database import get_db
from ..deps import require_capability_any, require_categories_view, require_payment_methods_view, require_settings_view, require_settings_write
from ..finance_service import SYSTEM_REVENUE_MODES
from ..log_util import audit, sms_log
from ..models import AppSettings, CourseCategory, OperationLog, PaymentMethod, RolePermission, SmsSendLog, SmsSettings, TransactionCategory, User
from ..payment_service import RESERVED_PAYMENT_CODES, refresh_cache as refresh_payment_cache
from ..phone_service import claim_phone
from ..permissions import CAPABILITIES, ROLE_LABELS, load_overrides, permission_matrix, role_capabilities
from ..recycle_service import move_to_recycle
from ..receipt_service import RECEIPT_TEMPLATES, TEMPLATE_IDS, normalize_options, normalize_template, receipt_settings
from ..runtime_flags import demo_login_locked
from ..security import hash_password
from ..serializers import payment_method_dict, transaction_category_dict, user_dict
from ..sms_gateway import query_balance, send_sms_batch
from ..sms_service import DEFAULT_BOOKING, DEFAULT_CANCEL, DEFAULT_REMINDER, gateway_note, get_settings, password_md5, provider_error, sp_id
from ..utils import as_bool, as_float, as_int, dt, mask_phone, mask_phones_in_text, valid_phone

router = APIRouter(prefix="/api/admin", tags=["admin-settings"])


def _settings_dict(row: AppSettings) -> dict:
    receipt = receipt_settings(row)
    return {**booking_notice(row), "venue_name": row.venue_name, "venue_name_en": row.venue_name_en, "address": row.address, "address_en": row.address_en, "phone": row.phone, "venue_latitude": float(row.venue_latitude or 0), "venue_longitude": float(row.venue_longitude or 0), "logo_url": row.logo_url, "favicon_url": row.favicon_url, "booking_cutoff_minutes": row.booking_cutoff_minutes, "booking_cancel_cutoff_minutes": int(row.booking_cancel_cutoff_minutes or 0), "no_show_block_days": row.no_show_block_days, "reminder_hours": row.reminder_hours, "revenue_mode": row.revenue_mode or "auto", "demo_login_enabled": bool(row.demo_login_enabled), "demo_login_locked": demo_login_locked(), "captcha_enabled": bool(row.captcha_enabled), "mfa_enabled": bool(row.mfa_enabled), "receipt_template": receipt["template"], "receipt_options": receipt["options"], "receipt_templates": RECEIPT_TEMPLATES, "carousel": public_items(row), "wechat_template_booking": row.wechat_template_booking or "", "wechat_template_cancel": row.wechat_template_cancel or "", "wechat_template_reminder": row.wechat_template_reminder or "", "wechat_template_card_expiry": row.wechat_template_card_expiry or ""}


@router.get("/settings")
def get_app_settings(db: Session = Depends(get_db), _: User = Depends(require_settings_view)):
    return _settings_dict(db.get(AppSettings, 1))


@router.put("/settings")
def put_app_settings(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    row = db.get(AppSettings, 1)
    allowed = {"venue_name", "venue_name_en", "address", "address_en", "phone", "venue_latitude", "venue_longitude", "booking_cutoff_minutes", "booking_cancel_cutoff_minutes", "no_show_block_days", "reminder_hours", "revenue_mode", "demo_login_enabled", "captcha_enabled", "mfa_enabled", "wechat_template_booking", "wechat_template_cancel", "wechat_template_reminder", "wechat_template_card_expiry"}
    for key, value in payload.items():
        if key in allowed:
            setattr(row, key, value)
    for key in {"wechat_template_booking", "wechat_template_cancel", "wechat_template_reminder", "wechat_template_card_expiry"}:
        if key in payload:
            setattr(row, key, str(payload.get(key) or "").strip()[:80])
    # 场馆坐标：小程序点地址要跳转导航，经纬度必须合法；留空表示还没登记坐标。
    latitude = as_float(row.venue_latitude, "场馆纬度", default=0.0)
    longitude = as_float(row.venue_longitude, "场馆经度", default=0.0)
    if not -90 <= latitude <= 90 or not -180 <= longitude <= 180:
        raise HTTPException(400, "场馆坐标超出允许范围")
    row.venue_latitude = latitude
    row.venue_longitude = longitude
    row.demo_login_enabled = True if row.demo_login_enabled is None else as_bool(row.demo_login_enabled, "登录页演示账号开关")
    row.captcha_enabled = True if row.captcha_enabled is None else as_bool(row.captcha_enabled, "图片验证码开关")
    row.mfa_enabled = False if row.mfa_enabled is None else as_bool(row.mfa_enabled, "短信二次验证开关")
    row.booking_cancel_cutoff_minutes = as_int(row.booking_cancel_cutoff_minutes, "客户端取消截止（分钟）", default=120)
    if not 0 <= row.booking_cancel_cutoff_minutes <= 10080:
        raise HTTPException(400, "客户端取消截止需在 0 到 10080 分钟之间")
    if row.revenue_mode not in SYSTEM_REVENUE_MODES:
        raise HTTPException(400, "营收口径不合法")
    # 小票模板与排版选项：模板 id 必须合法，选项统一整理成完整字典再存 JSON。
    if "receipt_template" in payload:
        template = str(payload.get("receipt_template") or "").strip()
        if template not in TEMPLATE_IDS:
            raise HTTPException(400, "不支持的小票模板")
        row.receipt_template = template
    if "receipt_options" in payload:
        options = payload.get("receipt_options")
        if not isinstance(options, dict):
            raise HTTPException(400, "小票排版选项格式不正确")
        row.receipt_options = json.dumps(normalize_options(options), ensure_ascii=False)
    # 先做类型与范围校验，避免把非法数值写进数据库后触发 500。
    cutoff = as_int(row.booking_cutoff_minutes, "自助预约截止（分钟）")
    block_days = as_int(row.no_show_block_days, "爽约禁止预约天数")
    reminder = as_int(row.reminder_hours, "课前短信提醒（小时）")
    if not 0 <= cutoff <= 10080 or not 0 <= block_days <= 365 or not 1 <= reminder <= 168:
        raise HTTPException(400, "预约或提醒参数超出允许范围")
    row.booking_cutoff_minutes = cutoff
    row.no_show_block_days = block_days
    row.reminder_hours = reminder
    if "booking_notice_zh" in payload or "booking_notice_en" in payload:
        current_notice = booking_notice(row)
        notice_zh = str(payload.get("booking_notice_zh", current_notice["booking_notice_zh"])).strip()
        notice_en = str(payload.get("booking_notice_en", current_notice["booking_notice_en"])).strip()
        if not notice_zh or not notice_en:
            raise HTTPException(400, "中英文预约提示都不能为空")
        if len(notice_zh) > MAX_BOOKING_NOTICE_LENGTH or len(notice_en) > MAX_BOOKING_NOTICE_LENGTH:
            raise HTTPException(400, f"预约提示每种语言不能超过 {MAX_BOOKING_NOTICE_LENGTH} 字")
        row.booking_notice_zh = notice_zh
        row.booking_notice_en = notice_en
    audit(db, user, "settings", "update", "app_settings", 1, payload)
    db.commit()
    return _settings_dict(row)


@router.post("/settings/branding/{kind}")
def upload_branding_image(kind: str, file: UploadFile = File(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    if kind not in {"logo", "favicon"}:
        raise HTTPException(404, "不支持的品牌图片类型")
    raw = file.file.read(2 * 1024 * 1024 + 1)
    if len(raw) > 2 * 1024 * 1024:
        raise HTTPException(400, "图片不能超过 2MB")
    if len(raw) < 33 or raw[:8] != b"\x89PNG\r\n\x1a\n" or raw[12:16] != b"IHDR":
        raise HTTPException(400, "仅支持 PNG 图片")
    width, height = struct.unpack(">II", raw[16:24])
    expected = (256, 256) if kind == "logo" else (64, 64)
    if (width, height) != expected:
        label = "Logo" if kind == "logo" else "favicon"
        raise HTTPException(400, f"{label} 尺寸必须为 {expected[0]}×{expected[1]} 像素")
    directory = UPLOAD_DIR / "branding"
    directory.mkdir(parents=True, exist_ok=True)
    (directory / f"{kind}.png").write_bytes(raw)
    row = db.get(AppSettings, 1)
    url = f"/uploads/branding/{kind}.png?v={int(time.time())}"
    setattr(row, f"{kind}_url", url)
    audit(db, user, "settings", "update_branding", "app_settings", 1, {"kind": kind, "width": width, "height": height, "size_bytes": len(raw)})
    db.commit()
    return _settings_dict(row)


@router.delete("/settings/branding/{kind}")
def reset_branding_image(kind: str, db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    if kind not in {"logo", "favicon"}:
        raise HTTPException(404, "不支持的品牌图片类型")
    row = db.get(AppSettings, 1)
    setattr(row, f"{kind}_url", "")
    audit(db, user, "settings", "reset_branding", "app_settings", 1, {"kind": kind})
    db.commit()
    return _settings_dict(row)


@router.post("/settings/carousel")
def upload_carousel_image(file: UploadFile = File(...), caption: str = Query(default=""), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """上传一张小程序首页轮播图。

    原图在服务器端裁成 1080×576 的 JPEG 再存盘，避免把几 MB 的原图直接推给会员端。
    """
    row = db.get(AppSettings, 1)
    items = load_items(row)
    if len(items) >= MAX_ITEMS:
        raise HTTPException(400, f"轮播图最多 {MAX_ITEMS} 张，请先删掉一张再上传")
    raw = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(raw) > MAX_UPLOAD_BYTES:
        raise HTTPException(400, "图片不能超过 12MB")
    if not raw:
        raise HTTPException(400, "没有读到图片内容")
    try:
        item = store_image(raw)
    except Exception:  # noqa: BLE001 - 图片损坏或格式不支持都回一句人话
        raise HTTPException(400, "图片无法读取，请换一张 JPG 或 PNG")
    item["caption"] = str(caption or "").strip()[:40]
    items.append(item)
    save_items(row, items)
    audit(db, user, "settings", "upload_carousel", "app_settings", 1, {"url": item["url"], "caption": item["caption"]})
    db.commit()
    return {"items": public_items(row)}


@router.put("/settings/carousel")
def update_carousel_images(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """保存轮播图的顺序与说明文字。

    payload.items 按显示顺序排列，每项 {"id", "caption"}；只带 id 的项保持原图。
    """
    row = db.get(AppSettings, 1)
    current = {item["id"]: item for item in load_items(row)}
    incoming = payload.get("items")
    if not isinstance(incoming, list):
        raise HTTPException(400, "轮播图清单格式不正确")
    items: list[dict] = []
    for entry in incoming[:MAX_ITEMS]:
        if not isinstance(entry, dict):
            continue
        item = current.get(str(entry.get("id") or ""))
        if not item:
            continue
        items.append({"id": item["id"], "url": item["url"], "caption": str(entry.get("caption") or item.get("caption") or "")[:40]})
    # 没在提交清单里的旧图直接清掉，避免删了图还留在清单里。
    for item in current.values():
        if item["id"] not in {row_item["id"] for row_item in items}:
            remove_image(item["url"])
    save_items(row, items)
    audit(db, user, "settings", "update_carousel", "app_settings", 1, {"count": len(items)})
    db.commit()
    return {"items": public_items(row)}


@router.delete("/settings/carousel/{item_id}")
def delete_carousel_image(item_id: str, db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """删掉一张轮播图（文件一并清掉）。"""
    row = db.get(AppSettings, 1)
    items = load_items(row)
    target = next((item for item in items if item["id"] == item_id), None)
    if not target:
        raise HTTPException(404, "这张轮播图不存在")
    save_items(row, [item for item in items if item["id"] != item_id])
    remove_image(target["url"])
    audit(db, user, "settings", "delete_carousel", "app_settings", 1, {"url": target["url"]})
    db.commit()
    return {"items": public_items(row)}


@router.get("/role-permissions")
def role_permissions(_: User = Depends(require_settings_view)):
    """角色 → 能力矩阵，供后台展示当前权限模型（与 permissions.py 同源）。"""
    return {
        "roles": [{"role": role, "label": label, "capabilities": role_capabilities(role), "editable": role != "admin"} for role, label in ROLE_LABELS.items()],
        "matrix": permission_matrix(),
    }


@router.put("/role-permissions")
def update_role_permissions(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """保存可编辑的权限矩阵；管理员角色权限固定，避免把自己锁在系统外。"""
    permissions = payload.get("permissions")
    if not isinstance(permissions, dict):
        raise HTTPException(400, "权限矩阵格式不合法")
    changes: dict[str, set[str]] = {}
    for role, capabilities in permissions.items():
        if role not in ROLE_LABELS or role == "admin":
            continue
        if not isinstance(capabilities, list):
            raise HTTPException(400, f"角色 {ROLE_LABELS.get(role, role)} 的能力列表不合法")
        wanted = {str(item) for item in capabilities}
        unknown = wanted - set(CAPABILITIES)
        if unknown:
            raise HTTPException(400, f"存在未知的能力：{'、'.join(sorted(unknown))}")
        changes[role] = wanted
    db.query(RolePermission).delete(synchronize_session=False)
    for role, wanted in changes.items():
        for capability in CAPABILITIES:
            db.add(RolePermission(role=role, capability=capability, allowed=capability in wanted))
    audit(db, user, "settings", "update_permissions", "role_permission", detail={role: sorted(items) for role, items in changes.items()})
    db.commit()
    load_overrides(db)
    return {
        "roles": [{"role": role, "label": label, "capabilities": role_capabilities(role), "editable": role != "admin"} for role, label in ROLE_LABELS.items()],
        "matrix": permission_matrix(),
    }


@router.get("/users")
def list_users(db: Session = Depends(get_db), _: User = Depends(require_settings_view)):
    return {"items": [user_dict(row) for row in db.query(User).filter(User.deleted_at.is_(None)).order_by(User.id).all()]}


@router.post("/users")
def create_user(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    username = str(payload.get("username", "")).strip().lower()
    password = str(payload.get("password", ""))
    role = str(payload.get("role", "viewer"))
    if not re.fullmatch(r"[a-z0-9_]{3,30}", username) or len(password) < 8:
        raise HTTPException(400, "用户名需为 3-30 位字母数字下划线，密码至少 8 位")
    if role not in {"admin", "finance", "frontdesk", "teacher", "viewer"}:
        raise HTTPException(400, "角色不合法")
    if db.query(User).filter(User.username == username).first():
        raise HTTPException(400, "用户名已存在")
    phone = str(payload.get("phone", "")).strip()
    # 冲突处理见 phone_service：正常账号 -> 400 提示；回收站账号 -> 自动释放（号码转移）
    claim_phone(db, phone)
    row = User(username=username, password_hash=hash_password(password), full_name=str(payload.get("full_name", "")).strip(), phone=phone or None, role=role, active=True)
    db.add(row)
    db.flush()
    audit(db, user, "account", "create", "user", row.id, {"username": username, "role": role})
    db.commit()
    return user_dict(row)


@router.patch("/users/{user_id}")
def update_user(user_id: int, payload: dict = Body(...), db: Session = Depends(get_db), actor: User = Depends(require_settings_write)):
    row = db.get(User, user_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "账号不存在")
    next_role = str(payload["role"]) if "role" in payload else row.role
    if "role" in payload and next_role not in {"admin", "finance", "frontdesk", "teacher", "viewer"}:
        raise HTTPException(400, "角色不合法")
    next_active = as_bool(payload["active"], "启用状态") if "active" in payload else row.active
    if row.id == actor.id and not next_active:
        raise HTTPException(400, "不能停用当前登录账号")
    loses_admin = row.role == "admin" and row.active and (next_role != "admin" or not next_active)
    if loses_admin:
        others = db.query(User).filter(User.id != row.id, User.role == "admin", User.active.is_(True), User.deleted_at.is_(None)).count()
        if not others:
            raise HTTPException(400, "至少需要保留一个启用状态的管理员账号")
    if "role" in payload:
        row.role = next_role
    if "full_name" in payload:
        row.full_name = str(payload["full_name"]).strip()
    if "phone" in payload:
        phone = str(payload["phone"]).strip()
        # 冲突处理见 phone_service：正常账号 -> 400 提示；回收站账号 -> 自动释放（号码转移）
        claim_phone(db, phone, exclude_id=row.id)
        row.phone = phone or None
    if "active" in payload:
        row.active = next_active
    if str(payload.get("password", "")):
        if len(str(payload["password"])) < 8:
            raise HTTPException(400, "密码至少 8 位")
        row.password_hash = hash_password(str(payload["password"]))
    audit(db, actor, "account", "update", "user", user_id, {key: value for key, value in payload.items() if key != "password"})
    db.commit()
    return user_dict(row)


@router.delete("/users/{user_id}")
def delete_user(user_id: int, db: Session = Depends(get_db), actor: User = Depends(require_settings_write)):
    return move_to_recycle(db, "users", user_id, actor)


def _sms_public(row: SmsSettings) -> dict:
    return {"enabled": row.enabled, "sp_id": row.sp_id, "password_set": bool(row.password_md5), "send_url": row.send_url, "balance_url": row.balance_url, "signature_prefix": row.signature_prefix, "notify_booking": row.notify_booking, "notify_cancel": row.notify_cancel, "notify_reminder": row.notify_reminder, "template_booking": row.template_booking, "template_cancel": row.template_cancel, "template_reminder": row.template_reminder}


@router.get("/sms-settings")
def get_sms_settings(db: Session = Depends(get_db), _: User = Depends(require_settings_view)):
    return _sms_public(get_settings(db))


@router.put("/sms-settings")
def put_sms_settings(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    row = get_settings(db)
    for key in {"enabled", "sp_id", "send_url", "balance_url", "notify_booking", "notify_cancel", "notify_reminder", "template_booking", "template_cancel", "template_reminder"}:
        if key in payload:
            setattr(row, key, payload[key])
    password = str(payload.get("password", "")).strip()
    if password:
        row.password_md5 = password.lower() if re.fullmatch(r"[a-fA-F0-9]{32}", password) else hashlib.md5(password.encode("utf-8")).hexdigest()
    for key in ("template_booking", "template_cancel", "template_reminder"):
        value = getattr(row, key) or ""
        if re.match(r"^\s*【[^】]+】", value):
            raise HTTPException(400, "短信模板无需重复填写签名，系统会自动添加")
    audit(db, user, "settings", "update_sms", "sms_settings", 1, {key: value for key, value in payload.items() if key != "password"})
    db.commit()
    return _sms_public(row)


@router.post("/sms-settings/test")
def test_sms(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    row = get_settings(db)
    phone = valid_phone(str(payload.get("phone", "")))
    if not sp_id(row) or not password_md5(row):
        raise HTTPException(400, "请先填写 sp_id 和接口密码")
    content = f"{row.signature_prefix}这是一条 Wellness 预约系统连通性测试消息，若非本人操作请忽略。"
    try:
        result = send_sms_batch(sp_id=sp_id(row), password_md5=password_md5(row), mobiles=phone, content=content, send_url=row.send_url)
    except Exception as exc:
        sms_log(db, purpose="connectivity_test", phone=phone, content=content, status="failed", reason="exception", provider={"error": str(exc)})
        db.commit()
        return {"ok": False, "message": "短信网关调用异常", "error": str(exc)}
    error = provider_error(result)
    sms_log(db, purpose="connectivity_test", phone=phone, content=content, status="failed" if error else "sent", reason=error or "ok", provider=result)
    audit(db, user, "settings", "test_sms", "sms_settings", 1, {"ok": not error})
    db.commit()
    return {"ok": not error, "message": "测试短信已提交" if not error else "运营商返回失败", "provider": result, "content": content}


@router.get("/sms-settings/balance")
def sms_balance(db: Session = Depends(get_db), _: User = Depends(require_settings_view)):
    row = get_settings(db)
    if not sp_id(row) or not password_md5(row):
        raise HTTPException(400, "请先填写 sp_id 和接口密码")
    try:
        return {"ok": True, "provider": query_balance(sp_id=sp_id(row), password_md5=password_md5(row), balance_url=row.balance_url)}
    except Exception as exc:
        raise HTTPException(502, f"余额查询失败：{exc}") from exc


@router.get("/transaction-categories")
def list_transaction_categories(db: Session = Depends(get_db), _: User = Depends(require_categories_view)):
    """入账类别词典：产品页、财务页的下拉都取这里。"""
    rows = db.query(TransactionCategory).filter(TransactionCategory.deleted_at.is_(None)).order_by(TransactionCategory.sort_order, TransactionCategory.id).all()
    return {"items": [transaction_category_dict(row) for row in rows], "reserved_codes": sorted(RESERVED_CODES)}


def _category_code(value) -> str:
    code = str(value or "").strip().lower()
    if not re.fullmatch(r"[a-z][a-z0-9_]{0,23}", code):
        raise HTTPException(400, "类别代码需为 1-24 位小写字母、数字或下划线，且以字母开头")
    if code in RESERVED_CODES:
        raise HTTPException(400, "该类别代码是系统保留字，请换一个")
    return code


def _category_rate(value) -> float:
    rate = as_float(value, "税率", default=DEFAULT_TAX_RATE)
    if not 0 <= rate <= 100:
        raise HTTPException(400, "税率需在 0 到 100 之间")
    return round(rate, 4)


@router.post("/transaction-categories")
def create_transaction_category(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """新建入账类别；税率是价内税率，入账时按它算税。"""
    code = _category_code(payload.get("code"))
    name = str(payload.get("name", "")).strip()
    if not name:
        raise HTTPException(400, "请填写入账类别名称")
    if len(name) > 80:
        raise HTTPException(400, "入账类别名称不能超过 80 个字")
    # code 在产品与流水里是稳定键，创建后不能改；回收站里的同名 code 也不允许重复占用。
    if db.query(TransactionCategory).filter(TransactionCategory.code == code).first():
        raise HTTPException(400, "该类别代码已存在（可能已移入回收站，请先恢复或换一个代码）")
    rate = _category_rate(payload.get("tax_rate"))
    sort_order = as_int(payload.get("sort_order"), "排序", default=0)
    row = TransactionCategory(code=code, name=name, name_en=str(payload.get("name_en", "")).strip()[:80], tax_rate=rate, description=str(payload.get("description", "")).strip(), sort_order=sort_order, active=as_bool(payload.get("active"), "启用状态") if "active" in payload else True)
    db.add(row)
    db.flush()
    audit(db, user, "settings", "create", "transaction_category", row.id, {"code": code, "name": name, "tax_rate": rate})
    db.commit()
    refresh_cache(db)
    return transaction_category_dict(row)


@router.patch("/transaction-categories/{category_id}")
def update_transaction_category(category_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """修改入账类别；代码是稳定键，创建后不可改。"""
    row = db.get(TransactionCategory, category_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "入账类别不存在")
    if "code" in payload and _category_code(payload.get("code")) != row.code:
        raise HTTPException(400, "类别代码创建后不能修改")
    if "name" in payload:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise HTTPException(400, "请填写入账类别名称")
        row.name = name[:80]
    if "name_en" in payload:
        row.name_en = str(payload.get("name_en", "")).strip()[:80]
    if "description" in payload:
        row.description = str(payload.get("description", "")).strip()
    if "tax_rate" in payload:
        row.tax_rate = _category_rate(payload.get("tax_rate"))
    if "sort_order" in payload:
        row.sort_order = as_int(payload.get("sort_order"), "排序", default=row.sort_order or 0)
    if "active" in payload:
        row.active = as_bool(payload.get("active"), "启用状态")
    audit(db, user, "settings", "update", "transaction_category", row.id, {"code": row.code, "name": row.name, "tax_rate": row.tax_rate})
    db.commit()
    refresh_cache(db)
    return transaction_category_dict(row)


@router.delete("/transaction-categories/{category_id}")
def delete_transaction_category(category_id: int, db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """移入回收站；被产品或流水引用的类别不允许删除，只能停用。"""
    result = move_to_recycle(db, "transaction-categories", category_id, user)
    refresh_cache(db)
    return result


@router.get("/course-categories")
def list_course_categories(db: Session = Depends(get_db), _: User = Depends(require_capability_any("categories.view", "catalog.view"))):
    ensure_course_category_seed(db)
    rows = db.query(CourseCategory).order_by(CourseCategory.sort_order, CourseCategory.id).all()
    return {"items": [course_category_dict(row) for row in rows]}


@router.post("/course-categories")
def create_course_category(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    code = _category_code(payload.get("code"))
    if code == "all":
        raise HTTPException(400, "该类别代码是系统保留字，请换一个")
    name = str(payload.get("name", "")).strip()
    if not name:
        raise HTTPException(400, "请填写课程类别名称")
    if db.query(CourseCategory).filter(CourseCategory.code == code).first():
        raise HTTPException(400, "该类别代码已存在")
    row = CourseCategory(code=code, name=name[:80], name_en=str(payload.get("name_en", "")).strip()[:80], description=str(payload.get("description", "")).strip(), sort_order=as_int(payload.get("sort_order"), "排序", default=0), active=as_bool(payload.get("active"), "启用状态") if "active" in payload else True)
    db.add(row)
    db.flush()
    audit(db, user, "settings", "create", "course_category", row.id, {"code": code, "name": name})
    db.commit()
    return course_category_dict(row)


@router.patch("/course-categories/{category_id}")
def update_course_category(category_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    row = db.get(CourseCategory, category_id)
    if not row:
        raise HTTPException(404, "课程类别不存在")
    if "code" in payload and _category_code(payload.get("code")) != row.code:
        raise HTTPException(400, "类别代码创建后不能修改")
    if "name" in payload:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise HTTPException(400, "请填写课程类别名称")
        row.name = name[:80]
    if "name_en" in payload:
        row.name_en = str(payload.get("name_en", "")).strip()[:80]
    if "description" in payload:
        row.description = str(payload.get("description", "")).strip()
    if "sort_order" in payload:
        row.sort_order = as_int(payload.get("sort_order"), "排序", default=row.sort_order or 0)
    if "active" in payload:
        row.active = as_bool(payload.get("active"), "启用状态")
    audit(db, user, "settings", "update", "course_category", row.id, {"code": row.code, "name": row.name})
    db.commit()
    return course_category_dict(row)


@router.get("/payment-methods")
def list_payment_methods(db: Session = Depends(get_db), _: User = Depends(require_payment_methods_view)):
    """结账方式词典：购卡、消课入账、财务入账与报表的下拉都取这里。"""
    rows = db.query(PaymentMethod).filter(PaymentMethod.deleted_at.is_(None)).order_by(PaymentMethod.sort_order, PaymentMethod.id).all()
    return {"items": [payment_method_dict(row) for row in rows], "reserved_codes": sorted(RESERVED_PAYMENT_CODES)}


def _payment_code(value) -> str:
    code = str(value or "").strip().lower()
    if not re.fullmatch(r"[a-z][a-z0-9_]{0,23}", code):
        raise HTTPException(400, "结账方式代码需为 1-24 位小写字母、数字或下划线，且以字母开头")
    if code in RESERVED_PAYMENT_CODES:
        raise HTTPException(400, "该结账方式代码是系统保留字，请换一个")
    return code


@router.post("/payment-methods")
def create_payment_method(payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """新建结账方式。"""
    code = _payment_code(payload.get("code"))
    name = str(payload.get("name", "")).strip()
    if not name:
        raise HTTPException(400, "请填写结账方式名称")
    if len(name) > 80:
        raise HTTPException(400, "结账方式名称不能超过 80 个字")
    if db.query(PaymentMethod).filter(PaymentMethod.code == code).first():
        raise HTTPException(400, "该结账方式代码已存在（可能已移入回收站，请先恢复或换一个代码）")
    row = PaymentMethod(code=code, name=name, name_en=str(payload.get("name_en", "")).strip()[:80], description=str(payload.get("description", "")).strip(), sort_order=as_int(payload.get("sort_order"), "排序", default=0), active=as_bool(payload.get("active"), "启用状态") if "active" in payload else True)
    db.add(row)
    db.flush()
    audit(db, user, "settings", "create", "payment_method", row.id, {"code": code, "name": name})
    db.commit()
    refresh_payment_cache(db)
    return payment_method_dict(row)


@router.patch("/payment-methods/{method_id}")
def update_payment_method(method_id: int, payload: dict = Body(...), db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """修改结账方式；代码是稳定键，创建后不可改。"""
    row = db.get(PaymentMethod, method_id)
    if not row or row.deleted_at is not None:
        raise HTTPException(404, "结账方式不存在")
    if "code" in payload and _payment_code(payload.get("code")) != row.code:
        raise HTTPException(400, "结账方式代码创建后不能修改")
    if "name" in payload:
        name = str(payload.get("name", "")).strip()
        if not name:
            raise HTTPException(400, "请填写结账方式名称")
        row.name = name[:80]
    if "name_en" in payload:
        row.name_en = str(payload.get("name_en", "")).strip()[:80]
    if "description" in payload:
        row.description = str(payload.get("description", "")).strip()
    if "sort_order" in payload:
        row.sort_order = as_int(payload.get("sort_order"), "排序", default=row.sort_order or 0)
    if "active" in payload:
        row.active = as_bool(payload.get("active"), "启用状态")
    audit(db, user, "settings", "update", "payment_method", row.id, {"code": row.code, "name": row.name})
    db.commit()
    refresh_payment_cache(db)
    return payment_method_dict(row)


@router.delete("/payment-methods/{method_id}")
def delete_payment_method(method_id: int, db: Session = Depends(get_db), user: User = Depends(require_settings_write)):
    """移入回收站；已被流水引用的结账方式不允许删除，只能停用。"""
    result = move_to_recycle(db, "payment-methods", method_id, user)
    refresh_payment_cache(db)
    return result


@router.get("/logs")
def operation_logs(kind: str = Query("operation"), page: int = Query(1, ge=1), page_size: int = Query(50, ge=10, le=200), q: str = Query(""), db: Session = Depends(get_db), _: User = Depends(require_settings_view)):
    model = SmsSendLog if kind == "sms" else OperationLog
    query = db.query(model)
    if q:
        query = query.filter(SmsSendLog.phone.like(f"%{q}%")) if kind == "sms" else query.filter(or_(
            OperationLog.actor_username.like(f"%{q}%"),
            OperationLog.entity_id.like(f"%{q}%"),
            OperationLog.detail_json.like(f"%{q}%"),
        ))
    total = query.count()
    rows = query.order_by(model.id.desc()).offset((page - 1) * page_size).limit(page_size).all()
    if kind == "sms":
        # 手机号与网关回包里的号码一律脱敏：日志页会被截图、会导出发群，不能带着明文号码。
        items = [{"id": row.id, "created_at": dt(row.created_at), "purpose": row.purpose, "phone": mask_phone(row.phone), "booking_id": row.booking_id, "content": mask_phones_in_text(row.content), "status": row.status, "reason": row.reason, "provider_note": gateway_note(row.provider_json), "provider_json": mask_phones_in_text(row.provider_json)} for row in rows]
    else:
        items = [{"id": row.id, "created_at": dt(row.created_at), "actor_username": row.actor_username, "actor_role": row.actor_role, "category": row.category, "action": row.action, "entity": row.entity, "entity_id": row.entity_id, "detail_json": row.detail_json} for row in rows]
    return {"items": items, "total": total, "page": page, "page_size": page_size}
