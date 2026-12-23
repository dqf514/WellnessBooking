import threading
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException
from starlette.middleware.gzip import GZipMiddleware
from starlette.requests import Request
from starlette.responses import RedirectResponse
from starlette.types import Scope

from .api_key_service import record_api_key_usage
from .booking_service import reconcile_booking_inventory
from .category_service import backfill_tax_rates, load_cache as load_category_cache
from .config import CSP_POLICY, CSP_REPORT_ONLY, PUBLIC_UPLOAD_FOLDERS, UPLOAD_DIR
from .database import Base, SessionLocal, engine, ensure_constraints, ensure_schema
from .permissions import load_overrides
from .payment_service import load_cache as load_payment_cache
from .production_guard import assert_production_ready
from .routers import admin_api_keys, admin_core, admin_documents, admin_exports, admin_finance, admin_import, admin_membership, admin_notices, admin_recycle, admin_reports, admin_retail, admin_schedule, admin_settings, auth, checkin, maintenance, public, staff_mobile
from .scheduler import start_scheduler
from .seed import run_seed
from .data_fixes import apply_data_fixes


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    ensure_schema()
    run_seed()
    apply_data_fixes()
    with SessionLocal() as db:
        maintenance.enforce_backup_retention(db)
    with SessionLocal() as db:
        reconcile_booking_inventory(db)
    ensure_constraints()
    with SessionLocal() as db:
        load_overrides(db)
    with SessionLocal() as db:
        # 入账类别词典：先播种默认类别，再给历史流水补上当时该用的税率，最后载入内存缓存。
        load_category_cache(db)
        backfill_tax_rates(db)
    with SessionLocal() as db:
        # 结账方式词典：播种默认方式（含「挂账」）并载入缓存。
        load_payment_cache(db)
    with SessionLocal() as db:
        # 生产模式自检：开发短信、演示账号、演示数据、随机 JWT 密钥、初始口令只要有一项不合规就拒绝启动。
        assert_production_ready(db)
    stop_event = threading.Event()
    start_scheduler(stop_event)
    yield
    stop_event.set()


app = FastAPI(title="音昱 Wellness 预约管理 API", version="1.0.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["http://127.0.0.1:38733", "http://localhost:38733", "http://127.0.0.1:38735", "http://localhost:38735"], allow_credentials=False, allow_methods=["*"], allow_headers=["*"])
# 响应压缩：接口 JSON 与前端产物都走 gzip。弱网下同样的内容体积能降到四分之一左右，
# 这是后台「预约与签到」四个页面加载慢的最大单一原因（原来一次要传 1.4 MB JSON）。
# 已经压缩过的格式不再二次压缩：图片、音视频、字体、zip/xlsx 压不动却要白耗 CPU。
app.add_middleware(GZipMiddleware, minimum_size=1024, compresslevel=6, exclude_content_types=(
    "application/grpc", "application/gzip", "application/x-gzip", "application/zip",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "application/vnd.ms-excel", "application/vnd.ms-excel.sheet.macroEnabled.12",
    "audio/*", "font/woff", "font/woff2", "image/avif", "image/gif", "image/jpeg",
    "image/png", "image/webp", "text/event-stream", "video/*",
))


# 安全响应头：CSP 需要放行内联脚本（public/ 下的静态说明页与 Vite 开发服务器都用了内联脚本），
# 真正防住附件 XSS 的是 admin_documents 里的 MIME 强制映射 + nosniff，这里是纵深防御。
DEFAULT_CSP = (
    "default-src 'self'; "
    "img-src 'self' data: blob: https:; "
    "style-src 'self' 'unsafe-inline'; "
    "script-src 'self' 'unsafe-inline'; "
    "font-src 'self' data:; "
    "connect-src 'self'; "
    "worker-src 'self' blob:; "
    "object-src 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "frame-ancestors 'none'"
)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers.setdefault("X-Content-Type-Options", "nosniff")
    response.headers.setdefault("X-Frame-Options", "DENY")
    response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
    # 扫码签到要摄像头，其余一律不给。
    response.headers.setdefault("Permissions-Policy", "camera=(self), microphone=(), geolocation=()")
    if not request.url.path.startswith("/api/"):
        policy = CSP_POLICY or DEFAULT_CSP
        response.headers.setdefault("Content-Security-Policy-Report-Only" if CSP_REPORT_ONLY else "Content-Security-Policy", policy)
    # HSTS 只在 HTTPS 下有意义（浏览器会忽略明文 HTTP 上的 HSTS）；反向代理终止 TLS 时看 X-Forwarded-Proto。
    if request.url.scheme == "https" or request.headers.get("x-forwarded-proto", "").lower() == "https":
        response.headers.setdefault("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
    return response


@app.middleware("http")
async def api_key_usage_middleware(request: Request, call_next):
    if not request.headers.get("x-api-key", "").startswith("yyk_"):
        return await call_next(request)
    status_code = 500
    try:
        response = await call_next(request)
        status_code = response.status_code
        return response
    finally:
        record_api_key_usage(request, status_code)


for router in (auth.router, public.router, checkin.router, staff_mobile.router, admin_core.router, admin_documents.router, admin_membership.router, admin_notices.router, admin_finance.router, admin_retail.router, admin_reports.router, admin_schedule.router, admin_exports.router, admin_settings.router, admin_api_keys.router, admin_recycle.router, admin_import.router, maintenance.router):
    app.include_router(router)


@app.get("/api/health")
def health():
    return {"ok": True, "service": "wellness-booking"}


@app.get("/changelog-2026-11-18.html", include_in_schema=False)
def changelog_legacy_redirect():
    """旧版图文更新说明地址（文件名带日期）已并入 changelog-details.html，这里做一次跳转。"""
    return RedirectResponse("/changelog-details.html", status_code=301)


class SPAStaticFiles(StaticFiles):
    async def get_response(self, path: str, scope: Scope):
        try:
            return await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            normalized_path = path.replace("\\", "/").lstrip("/")
            is_api = normalized_path == "api" or normalized_path.startswith("api/")
            if exc.status_code != 404 or scope["method"] not in ("GET", "HEAD") or is_api or Path(normalized_path).suffix:
                raise
            return await super().get_response("index.html", scope)


for folder in PUBLIC_UPLOAD_FOLDERS:
    app.mount(f"/uploads/{folder}", StaticFiles(directory=str(UPLOAD_DIR / folder)), name=f"uploads-{folder}")
dist = Path(__file__).resolve().parent.parent.parent / "dist"
if dist.exists():
    app.mount("/", SPAStaticFiles(directory=str(dist), html=True), name="frontend")
