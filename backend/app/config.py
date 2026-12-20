import os
import secrets
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
BACKUP_DIR = BASE_DIR / "backups"
UPLOAD_DIR = BASE_DIR / "uploads"
DOCUMENT_DIR = DATA_DIR / "member-documents"
PUBLIC_UPLOAD_FOLDERS = ("branding", "carousel", "courses", "members", "teachers", "retail")
for directory in (DATA_DIR, BACKUP_DIR, UPLOAD_DIR, DOCUMENT_DIR):
    directory.mkdir(parents=True, exist_ok=True)
for folder in PUBLIC_UPLOAD_FOLDERS:
    (UPLOAD_DIR / folder).mkdir(parents=True, exist_ok=True)

# 运行环境：development（默认）/ production。生产模式会在启动时做一次配置自检，
# 把只在测试期方便的开关（开发短信、演示账号、演示数据、随机 JWT 密钥）强制关掉。
WELLNESS_ENV = os.environ.get("WELLNESS_ENV", "development").strip().lower()
IS_PRODUCTION = WELLNESS_ENV in {"production", "prod"}

DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{(DATA_DIR / 'wellness.db').as_posix()}")

JWT_SECRET_FILE = DATA_DIR / ".jwt_secret"


def _load_or_create_jwt_secret() -> str:
    """JWT 密钥：优先用环境变量；没配就生成一个随机密钥并存在 data/.jwt_secret。

    绝不使用固定默认值——固定密钥等于把签发管理员令牌的能力随源码一起公开，
    拿到仓库的人可以直接伪造 staff:1 的令牌。随机密钥落在本地（backend/data 已 gitignore），
    重启不会让所有人掉线，但换机器部署时必须显式设置 JWT_SECRET。
    """
    explicit = os.environ.get("JWT_SECRET", "").strip()
    if explicit:
        return explicit
    if JWT_SECRET_FILE.exists():
        existing = JWT_SECRET_FILE.read_text(encoding="utf-8").strip()
        if len(existing) >= 32:
            return existing
    generated = secrets.token_urlsafe(48)
    JWT_SECRET_FILE.write_text(generated, encoding="utf-8")
    try:
        JWT_SECRET_FILE.chmod(0o600)
    except OSError:
        pass  # Windows 上改权限可能失败，不影响可用性
    return generated


JWT_SECRET = _load_or_create_jwt_secret()
JWT_SECRET_IS_GENERATED = not os.environ.get("JWT_SECRET", "").strip()
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
# 演示数据默认关闭：生产库不该自动长出示例会员与课程。dev-start.sh 会显式打开。
SEED_DEMO_DATA = os.environ.get("SEED_DEMO_DATA", "false").lower() in {"1", "true", "yes"}
# 开发短信模式默认关闭：没接短信网关时验证码固定为 SMS_DEV_CODE 并写进本地日志，
# 一旦在生产上误开，任何人都能用任意手机号登进任意会员账号。dev-start.sh 会显式打开。
SMS_DEV_MODE = os.environ.get("SMS_DEV_MODE", "false").lower() in {"1", "true", "yes"}
SMS_DEV_CODE = os.environ.get("SMS_DEV_CODE", "246810")
# 开发短信验证码的落地位置：只在本地文件里，不进接口响应。
SMS_DEV_LOG = DATA_DIR / "dev-sms.log"
# 微信小程序登录：AppID 与 AppSecret；两个都配了才开放微信登录。
WX_APPID = os.environ.get("WX_APPID", "").strip()
WX_SECRET = os.environ.get("WX_SECRET", "").strip()
# 微信接口地址：正式环境用官方域名，联调时可以指向本地 mock（仅测试用）。
WX_API_BASE = os.environ.get("WX_API_BASE", "https://api.weixin.qq.com").strip().rstrip("/")
# 登录页演示账号开关：默认强制关闭（0）；设为 1/true/yes 时才跟随后台设置。
LOGIN_DEMO_CREDENTIALS = os.environ.get("LOGIN_DEMO_CREDENTIALS", "0").strip().lower()
# 安全响应头里的 CSP；需要放行第三方资源时用环境变量覆盖（例如改成 report-only 排查）。
CSP_POLICY = os.environ.get("CSP_POLICY", "").strip()
CSP_REPORT_ONLY = os.environ.get("CSP_REPORT_ONLY", "").strip().lower() in {"1", "true", "yes"}
