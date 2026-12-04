#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p .dev
if [[ ! -x backend/.venv/Scripts/python.exe ]]; then
  python -m venv backend/.venv
  backend/.venv/Scripts/python -m pip install -r backend/requirements.txt
fi
if [[ ! -d node_modules ]]; then
  npm install
fi
# 测试期便利开关，仅本地开发用：
#   SMS_DEV_MODE           未接短信网关时用固定验证码，验证码写进 backend/data/dev-sms.log（接口不回显）
#   LOGIN_DEMO_CREDENTIALS 登录页预填 admin / admin123
#   SEED_DEMO_DATA         空库时写入示例会员、课程与排课
# 生产部署不要带这三项；WELLNESS_ENV=production 会在启动时直接拒绝它们。
export SMS_DEV_MODE=true
export LOGIN_DEMO_CREDENTIALS=1
export SEED_DEMO_DATA=true

backend/.venv/Scripts/python -m uvicorn app.main:app --reload --host 127.0.0.1 --port 38734 --app-dir backend > .dev/backend.log 2>&1 &
echo $! > .dev/backend.pid
npm run dev -- --host 127.0.0.1 > .dev/frontend.log 2>&1 &
echo $! > .dev/frontend.pid
echo "会员端：http://127.0.0.1:38733"
echo "员工端：http://127.0.0.1:38733/login"
echo "管理员：admin / admin123"
