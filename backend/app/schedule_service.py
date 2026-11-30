from functools import wraps
from threading import RLock


SCHEDULE_WRITE_LOCK = RLock()


def schedule_write_locked(func):
    @wraps(func)
    def wrapper(*args, **kwargs):
        with SCHEDULE_WRITE_LOCK:
            return func(*args, **kwargs)
    return wrapper
