"""重置员工口令：生产环境忘记初始口令时的逃生通道。

生产模式下 seed 写入的是随机初始口令（只打印一次），如果日志找不到了，用这个脚本重置。

用法（在 backend 目录下执行）::

    backend/.venv/Scripts/python scripts/reset_admin_password.py --username admin
    backend/.venv/Scripts/python scripts/reset_admin_password.py --username admin --password '新口令'

不带 ``--password`` 时随机生成一个并打印出来。操作会写一条操作日志。
"""

import argparse
import secrets
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.database import SessionLocal  # noqa: E402
from app.log_util import audit  # noqa: E402
from app.models import User  # noqa: E402
from app.security import hash_password  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="重置员工口令")
    parser.add_argument("--username", required=True, help="员工账号名，例如 admin")
    parser.add_argument("--password", default="", help="新口令；留空则随机生成")
    args = parser.parse_args()

    password = args.password.strip() or secrets.token_urlsafe(12)
    if len(password) < 8:
        print("口令至少 8 位", file=sys.stderr)
        return 2

    db = SessionLocal()
    try:
        user = db.query(User).filter(User.username == args.username, User.deleted_at.is_(None)).first()
        if not user:
            print(f"找不到账号：{args.username}", file=sys.stderr)
            return 1
        user.password_hash = hash_password(password)
        audit(db, user, "user", "reset_password_cli", "user", user.id, {"source": "scripts/reset_admin_password.py"})
        db.commit()
    finally:
        db.close()

    print(f"账号 {args.username} 的口令已重置：{password}")
    print("请立即登录并修改口令。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
