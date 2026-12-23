import logging
import threading
from datetime import datetime

from .database import SessionLocal
from .models import BackupPlanSettings
from .notice_service import send_due_notices
from .sms_service import send_due_reminders
from .wechat_message_service import send_due_card_expiry

logger = logging.getLogger(__name__)

# 恢复数据库期间暂停：调度线程在换库过程中继续跑，会往正在被替换的库文件里写东西。
_paused = threading.Event()


def pause_scheduler() -> None:
    """暂停计划任务（恢复数据库前调用）。"""
    _paused.set()


def resume_scheduler() -> None:
    """恢复计划任务（恢复数据库完成后调用）。"""
    _paused.clear()


def start_scheduler(stop_event: threading.Event) -> threading.Thread:
    def loop():
        while not stop_event.is_set():
            if _paused.is_set():
                stop_event.wait(5)
                continue
            db = SessionLocal()
            try:
                plan = db.get(BackupPlanSettings, 1)
                if plan and plan.enabled:
                    now = datetime.now()
                    if now.strftime("%H:%M") == plan.daily_time_hm and plan.last_run_date != now.date().isoformat():
                        from .routers.maintenance import cleanup_backups, create_backup
                        path = create_backup()
                        plan.last_run_date = now.date().isoformat()
                        db.commit()
                        cleanup_backups(plan.keep_last)
                        logger.info("自动备份完成：%s", path.name)
                send_due_reminders(db)
                send_due_notices(db)
                send_due_card_expiry(db)
            except Exception as exc:
                db.rollback()
                logger.warning("后台计划任务异常：%s", exc)
            finally:
                db.close()
            stop_event.wait(20)

    thread = threading.Thread(target=loop, name="wellness-scheduler", daemon=True)
    thread.start()
    return thread
