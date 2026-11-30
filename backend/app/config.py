import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent
DATA_DIR = BASE_DIR / "data"
BACKUP_DIR = BASE_DIR / "backups"
UPLOAD_DIR = BASE_DIR / "uploads"
DOCUMENT_DIR = DATA_DIR / "member-documents"
PUBLIC_UPLOAD_FOLDERS = ("branding", "courses", "members", "teachers")
for directory in (DATA_DIR, BACKUP_DIR, UPLOAD_DIR, DOCUMENT_DIR):
    directory.mkdir(parents=True, exist_ok=True)
for folder in PUBLIC_UPLOAD_FOLDERS:
    (UPLOAD_DIR / folder).mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.environ.get("DATABASE_URL", f"sqlite:///{(DATA_DIR / 'wellness.db').as_posix()}")
JWT_SECRET = os.environ.get("JWT_SECRET", "wellness-local-secret-change-before-production")
JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.environ.get("ACCESS_TOKEN_EXPIRE_MINUTES", "10080"))
SEED_DEMO_DATA = os.environ.get("SEED_DEMO_DATA", "true").lower() in {"1", "true", "yes"}
SMS_DEV_MODE = os.environ.get("SMS_DEV_MODE", "true").lower() in {"1", "true", "yes"}
SMS_DEV_CODE = os.environ.get("SMS_DEV_CODE", "246810")
# 登录页演示账号开关：留空表示跟随后台设置；设为 0/false/no/off 时强制关闭（生产环境建议显式关闭）。
LOGIN_DEMO_CREDENTIALS = os.environ.get("LOGIN_DEMO_CREDENTIALS", "").strip().lower()
