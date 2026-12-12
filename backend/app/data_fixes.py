"""启动时执行可重复的数据修正，只处理仍能准确识别的旧规则数据。"""

import json

from .database import SessionLocal
from .models import CardProduct, MemberCard, SmsSendLog
from .sms_service import provider_error
from .utils import add_days

# 旧额度 → 改成不限次时展示用的占位次数。
OLD_GROUP_QUANTITY = 365
PLACEHOLDER_QUANTITY = 999
PACKAGE_CATEGORIES = ("package", "annual")


def _upgrade_benefits(benefits: object) -> list[dict] | None:
    """把分项权益里的 365 次团课改成不限次；没有需要改的就返回 None。"""
    if not isinstance(benefits, list):
        return None
    changed = False
    result: list[dict] = []
    for item in benefits:
        if not isinstance(item, dict):
            result.append(item)
            continue
        entry = dict(item)
        course_type = str(entry.get("course_type", ""))
        try:
            quantity = int(entry.get("quantity", 0) or 0)
        except (TypeError, ValueError):
            quantity = 0
        if course_type == "group" and not entry.get("unlimited") and quantity == OLD_GROUP_QUANTITY:
            entry["quantity"] = PLACEHOLDER_QUANTITY
            entry["unlimited"] = True
            changed = True
        result.append(entry)
    return result if changed else None


def _fix_validity_dates(db) -> None:
    cards = db.query(MemberCard).filter(MemberCard.external_id == "", MemberCard.start_pending.is_(False), MemberCard.starts_on != "", MemberCard.expires_on != "").all()
    for card in cards:
        if not card.product:
            continue
        validity = max(1, card.product.validity_days)
        try:
            old_default = add_days(card.starts_on, validity)
            if card.expires_on == old_default:
                card.expires_on = add_days(card.starts_on, validity - 1)
        except ValueError:
            continue


def _fix_sms_logs(db) -> None:
    """把「网关已受理却因 failed_data 记成失败」的短信日志改回已发送。

    旧判定把回包里的 failed_data 直接当成失败；现场核对过这类短信会员都收到了，
    新判定只看 code 与 msg_id（见 sms_service.provider_error）。只改仍能准确识别的旧规则数据。
    """
    rows = db.query(SmsSendLog).filter(SmsSendLog.status == "failed", SmsSendLog.reason.in_(("failed_data", "provider_error"))).all()
    for row in rows:
        try:
            data = json.loads(row.provider_json or "{}")
        except (TypeError, ValueError):
            continue
        if not isinstance(data, dict) or provider_error(data) is not None:
            continue
        row.status = "sent"
        row.reason = "ok"


def apply_data_fixes() -> None:
    db = SessionLocal()
    try:
        _fix_validity_dates(db)
        _fix_sms_logs(db)
        products = db.query(CardProduct).filter(CardProduct.category.in_(PACKAGE_CATEGORIES)).all()
        target_ids: list[int] = []
        for product in products:
            try:
                raw = json.loads(product.benefits_json or "[]")
            except (TypeError, ValueError):
                continue
            upgraded = _upgrade_benefits(raw)
            if upgraded is None:
                continue
            product.benefits_json = json.dumps(upgraded, ensure_ascii=False)
            target_ids.append(product.id)
        if target_ids:
            db.flush()
            # 已开出的卡同步改：会员手上的年卡立刻变成团课不限次。
            for card in db.query(MemberCard).filter(MemberCard.product_id.in_(target_ids)).all():
                try:
                    raw = json.loads(card.benefits_json or "[]")
                except (TypeError, ValueError):
                    continue
                upgraded = _upgrade_benefits(raw)
                if upgraded is None:
                    continue
                card.benefits_json = json.dumps(upgraded, ensure_ascii=False)
        db.commit()
    except Exception:  # 数据修正失败不能阻断服务启动
        db.rollback()
    finally:
        db.close()
