import re

from fastapi import Depends, HTTPException
from fastapi.security import APIKeyHeader, HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session
from starlette.requests import Request

from .api_key_service import api_key_scopes, authenticate_api_key
from .database import get_db
from .models import Member, User
from .permissions import has_capability
from .security import decode_token

bearer = HTTPBearer(auto_error=False)
api_key_header = APIKeyHeader(name="X-API-Key", auto_error=False)


def _payload(creds: HTTPAuthorizationCredentials | None) -> dict:
    if creds is None or not creds.credentials:
        raise HTTPException(status_code=401, detail="未登录或登录已过期")
    payload = decode_token(creds.credentials)
    if not payload or "sub" not in payload:
        raise HTTPException(status_code=401, detail="未登录或登录已过期")
    return payload


def get_current_user(request: Request, creds: HTTPAuthorizationCredentials | None = Depends(bearer), raw_api_key: str | None = Depends(api_key_header), db: Session = Depends(get_db)) -> User:
    if raw_api_key and creds is not None:
        raise HTTPException(400, "Bearer Token 与 X-API-Key 不能同时使用")
    if raw_api_key:
        key = authenticate_api_key(db, raw_api_key)
        request.state.auth_kind = "api_key"
        request.state.api_key_id = key.id
        request.state.api_key_scopes = api_key_scopes(key)
        request.state.api_key_authenticated = True
        return key.creator
    payload = _payload(creds)
    subject = str(payload["sub"])
    if not subject.startswith("staff:"):
        raise HTTPException(status_code=403, detail="需要员工账号")
    user = db.get(User, int(subject.split(":", 1)[1]))
    if not user or not user.active or user.deleted_at is not None:
        raise HTTPException(status_code=401, detail="账号不存在或已停用")
    request.state.auth_kind = "jwt"
    return user


def get_current_member(creds: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> Member:
    payload = _payload(creds)
    subject = str(payload["sub"])
    if not subject.startswith("member:"):
        raise HTTPException(status_code=403, detail="需要会员账号")
    member = db.get(Member, int(subject.split(":", 1)[1]))
    if not member or not member.active or member.deleted_at is not None:
        raise HTTPException(status_code=401, detail="会员账号不存在或已停用")
    return member


# 一次性吐出大量敏感数据或凭据的只读接口：不能只靠 read 范围，必须带对应的写范围。
# 以前所有 GET 一律算 read，于是只读密钥可以下载整库备份、会员合同附件与整包会员名单。
SENSITIVE_GET_SCOPES: tuple[tuple[str, str], ...] = (
    (r"/api/admin/maintenance/backups.*", "maintenance:write"),
    (r"/api/admin/maintenance/backup-plan", "maintenance:write"),
    (r"/api/admin/maintenance/export/.*", "maintenance:write"),
    (r"/api/admin/documents/\d+/(view|download)", "members:write"),
    (r"/api/admin/members/\d+/documents", "members:write"),
    (r"/api/admin/export/members\.xlsx", "members:write"),
    (r"/api/admin/export/members/options", "members:write"),
    (r"/api/admin/rooms/overview\.(pdf|png|jpg|xlsx)", "schedule:write"),
    (r"/api/admin/members/\d+/export\.xlsx", "members:write"),
    (r"/api/admin/export/transactions\.pdf", "finance:write"),
    (r"/api/admin/transactions/\d+/receipt\.pdf", "finance:write"),
    # 零售三个导出一次吐出整段时期的商品 / 单据 / 消费记录，按写范围放行。
    (r"/api/admin/retail/(products|stock-moves|sales)\.xlsx", "finance:write"),
    (r"/api/admin/settings/receipt-preview\.pdf", "settings:write"),
    (r"/api/admin/(settings|users|logs|api-keys|api-key-logs)", "settings:write"),
    (r"/api/admin/sms-settings(/balance)?", "settings:write"),
)


def required_api_key_scope(request: Request) -> str | None:
    path = request.url.path
    # 权限矩阵属于管理端内部信息，即使只读也不对外暴露。
    if path == "/api/admin/role-permissions":
        return "settings:write"
    if request.method in {"GET", "HEAD", "OPTIONS"}:
        for pattern, scope in SENSITIVE_GET_SCOPES:
            if re.fullmatch(pattern, path):
                return scope
        return "read"
    # 记收入账与会员卡升额属于财务动作，优先于通用的 bookings / members 前缀判断。
    if re.fullmatch(r"/api/admin/bookings/\d+/revenue", path) or re.fullmatch(r"/api/admin/cards/\d+/upgrade", path):
        return "finance:write"
    if "/bookings/" in path or path in {"/api/admin/private-bookings", "/api/admin/check-in/scan"} or re.fullmatch(r"/api/admin/sessions/\d+/bookings", path):
        return "bookings:write"
    if path.startswith(("/api/admin/members", "/api/admin/cards", "/api/admin/no-shows", "/api/admin/documents", "/api/admin/reminders", "/api/admin/vouchers", "/api/admin/records", "/api/admin/notices")):
        return "members:write"
    if path.startswith(("/api/admin/sessions", "/api/admin/room-reservations")):
        return "schedule:write"
    if path.startswith(("/api/admin/courses", "/api/admin/rooms", "/api/admin/teachers")):
        return "catalog:write"
    if path.startswith(("/api/admin/products", "/api/admin/transactions", "/api/admin/orders")):
        return "finance:write"
    # 零售商品、出入库与结算涉及库存与收钱，写操作一律走财务范围。
    if path.startswith("/api/admin/retail"):
        return "finance:write"
    # 入账类别词典与结账方式词典属于系统设置：写操作走 settings:write。
    if path.startswith(("/api/admin/transaction-categories", "/api/admin/payment-methods")):
        return "settings:write"
    if path.startswith(("/api/admin/settings", "/api/admin/users", "/api/admin/sms-settings", "/api/admin/import")):
        return "settings:write"
    if path.startswith("/api/admin/maintenance"):
        return "maintenance:write"
    return None


def require_capability(capability: str):
    """按“能力”而非“角色”校验权限；角色 → 能力的唯一映射在 permissions.py。"""

    def dependency(request: Request, user: User = Depends(get_current_user)) -> User:
        if not has_capability(user.role, capability):
            raise HTTPException(status_code=403, detail="当前角色无权执行此操作")
        if getattr(request.state, "auth_kind", "jwt") == "api_key":
            scope = required_api_key_scope(request)
            if not scope or scope not in getattr(request.state, "api_key_scopes", []):
                raise HTTPException(status_code=403, detail=f"API Key 缺少所需权限范围：{scope or '不支持此接口'}")
        return user

    return dependency


def require_capability_any(*capabilities: str):
    """满足其中任一能力即可通过；用于多个岗位都要用到的公共字典这类接口。"""

    def dependency(request: Request, user: User = Depends(get_current_user)) -> User:
        if not any(has_capability(user.role, capability) for capability in capabilities):
            raise HTTPException(status_code=403, detail="当前角色无权查看此内容")
        if getattr(request.state, "auth_kind", "jwt") == "api_key":
            scope = required_api_key_scope(request)
            if not scope or scope not in getattr(request.state, "api_key_scopes", []):
                raise HTTPException(status_code=403, detail=f"API Key 缺少所需权限范围：{scope or '不支持此接口'}")
        return user

    return dependency


def require_interactive_admin(request: Request, user: User = Depends(get_current_user)) -> User:
    if not has_capability(user.role, "settings.write"):
        raise HTTPException(status_code=403, detail="当前角色无权执行此操作")
    if getattr(request.state, "auth_kind", "jwt") != "jwt":
        raise HTTPException(status_code=403, detail="API Key 管理仅允许管理员登录会话操作")
    return user


# —— 以下依赖项是接口层的“能力门”，新增接口请直接复用对应能力 ——
require_dashboard = require_capability("dashboard.view")
require_bookings_view = require_capability("bookings.view")
require_bookings_write = require_capability("bookings.write")
require_checkin_write = require_capability_any("bookings.write", "checkin.write")
require_members_view = require_capability("members.view")
require_members_write = require_capability("members.write")
require_records_write = require_capability("records.write")
require_cards_write = require_capability("cards.write")
require_revenue = require_capability("revenue.write")
require_catalog_view = require_capability("catalog.view")
require_catalog_write = require_capability("catalog.write")
require_products_view = require_capability("products.view")
require_products_write = require_capability("products.write")
require_retail_view = require_capability("retail.view")
require_retail_write = require_capability("retail.write")
require_finance_view = require_capability("finance.view")
require_finance = require_capability("finance.write")
require_reports = require_capability("reports.view")
require_recycle_write = require_capability("recycle.write")
require_recycle_view = require_capability("recycle.view")
require_settings_view = require_capability("settings.view")
require_settings_write = require_capability("settings.write")
# 入账类别词典：所有岗位都要读（产品页、财务页的下拉），写仅管理员。
require_categories_view = require_capability_any("finance.view", "products.view", "settings.view", "members.view")
# 结账方式词典：购卡、消课入账、财务与报表都要读，写仅管理员。
require_payment_methods_view = require_capability_any("finance.view", "products.view", "settings.view", "members.view", "bookings.view", "reports.view")
