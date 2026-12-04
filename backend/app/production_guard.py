"""生产环境启动自检。

只在 ``WELLNESS_ENV=production`` 时生效：把几个「测试期方便、上线即裸奔」的开关
强制关掉，配置不对就拒绝启动，而不是带着隐患跑起来。

开发环境（默认）不做任何检查，行为与以前一致。
"""

import logging

from sqlalchemy.orm import Session

from .config import IS_PRODUCTION, JWT_SECRET_IS_GENERATED, LOGIN_DEMO_CREDENTIALS, SEED_DEMO_DATA, SMS_DEV_MODE
from .models import User
from .security import verify_password

logger = logging.getLogger(__name__)

FORCED_OFF = {"0", "false", "no", "off"}
# seed.py 写入的初始口令；生产上不允许任何账号还停在这个口令上。
SEED_PASSWORDS = {
    "admin": "admin123",
    "frontdesk": "frontdesk123",
    "finance": "finance123",
    "teacher": "teacher123",
    "viewer": "viewer123",
}


def weak_seed_accounts(db: Session) -> list[str]:
    """仍然使用初始口令的账号名。"""
    weak: list[str] = []
    for user in db.query(User).filter(User.deleted_at.is_(None)).all():
        seed_password = SEED_PASSWORDS.get(user.username)
        if seed_password and verify_password(seed_password, user.password_hash):
            weak.append(user.username)
    return weak


def assert_production_ready(db: Session) -> None:
    """配置不合规就抛 RuntimeError，让服务起不来。"""
    if not IS_PRODUCTION:
        return
    problems: list[str] = []
    if JWT_SECRET_IS_GENERATED:
        problems.append("未设置 JWT_SECRET（现在用的是自动生成的本地密钥，换机器或重装后所有人令牌失效）")
    if SMS_DEV_MODE:
        problems.append("SMS_DEV_MODE 必须为 false（否则没接短信网关时验证码固定，任何人都能登录任意会员账号）")
    if LOGIN_DEMO_CREDENTIALS not in FORCED_OFF:
        problems.append("LOGIN_DEMO_CREDENTIALS 必须设为 0（否则登录页会预填演示账号）")
    if SEED_DEMO_DATA:
        problems.append("SEED_DEMO_DATA 必须为 false（否则空库会自动写入示例会员与课程）")
    weak = weak_seed_accounts(db)
    if weak:
        problems.append(
            f"账号 {', '.join(weak)} 仍在使用初始密码，请先登录修改密码；"
            "忘记密码时用 backend/scripts/reset_admin_password.py 重置"
        )
    if problems:
        raise RuntimeError("生产环境配置自检未通过：" + "；".join(problems))
    logger.info("生产环境配置自检通过")
