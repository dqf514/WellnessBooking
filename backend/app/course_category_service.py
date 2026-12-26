from sqlalchemy.orm import Session

from .models import CourseCategory

DEFAULT_COURSE_CATEGORIES = [
    ("group", "团课", "Group class"),
    ("private", "私教", "Personal training"),
    ("assessment", "评估", "Assessment"),
    ("workshop", "工作坊", "Workshop"),
    ("training", "培训课", "Training"),
    ("enterprise", "企业课", "Corporate class"),
    ("5d", "5D 课程", "5D course"),
]
LEGACY_CODES = {item[0] for item in DEFAULT_COURSE_CATEGORIES} | {"all"}


def ensure_seed(db: Session) -> None:
    existing = {row.code for row in db.query(CourseCategory).all()}
    changed = False
    for index, (code, name, name_en) in enumerate(DEFAULT_COURSE_CATEGORIES):
        if code in existing:
            continue
        db.add(CourseCategory(code=code, name=name, name_en=name_en, sort_order=index, active=True))
        changed = True
    if changed:
        db.commit()


def active_codes(db: Session) -> set[str]:
    ensure_seed(db)
    codes = {row.code for row in db.query(CourseCategory).filter(CourseCategory.active.is_(True)).all()}
    return codes or {item[0] for item in DEFAULT_COURSE_CATEGORIES}


def category_dict(row: CourseCategory) -> dict:
    return {"id": row.id, "code": row.code, "name": row.name, "name_en": row.name_en or "", "description": row.description or "", "sort_order": row.sort_order or 0, "active": bool(row.active)}
