import random
import uuid
from datetime import date, datetime

from fastapi import APIRouter, Body, Depends, File, HTTPException, Query, Request, Response, UploadFile
from fastapi.security import HTTPAuthorizationCredentials
from sqlalchemy.orm import Session, joinedload, selectinload

from ..booking_notice import booking_notice
from ..booking_service import create_booking, transition_booking
from ..category_service import tax_rate as category_tax_rate
from ..database import get_db
from ..deps import _payload, bearer, get_current_member
from ..log_util import audit
from ..membership_service import voucher_dict
from ..models import AppSettings, Booking, CardProduct, ClassSession, Course, ExperienceVoucher, Member, MemberCard, MemberCardShare, Teacher, Transaction
from ..runtime_flags import demo_login_enabled
from ..security import create_access_token, create_wechat_ticket, read_wechat_ticket
from ..serializers import booking_dict, card_dict, course_dict, member_booking_dict, member_dict, product_dict, session_dict, teacher_dict, transaction_dict
from ..sms_service import notify_booking, send_otp, verify_otp
from ..upload_service import remove_upload, save_image
from ..wechat_service import WechatError, code_to_session, phone_by_code, phone_by_encrypted_data, wechat_enabled
from ..wechat_web_service import claim_web_login, confirm_web_login, start_web_login
from ..utils import add_days, as_int, clean_payload, session_datetime, today, valid_date, valid_phone

router = APIRouter(prefix="/api/public", tags=["public"])


def optional_member(credentials: HTTPAuthorizationCredentials | None = Depends(bearer), db: Session = Depends(get_db)) -> Member | None:
    """公开接口可选地识别会员令牌：带了会员令牌就回传“已预约”标记，没有也能匿名浏览。"""
    if credentials is None:
        return None
    try:
        payload = _payload(credentials)
    except HTTPException:
        return None
    subject = str(payload.get("sub", ""))
    if not subject.startswith("member:"):
        return None
    member = db.get(Member, int(subject.split(":", 1)[1]))
    if not member or not member.active or member.deleted_at is not None:
        return None
    return member


def _unique_redemption_code(db: Session) -> str:
    """电子码是唯一列，随机数撞码会直接导致 500，这里先做一次去重。"""
    for _ in range(20):
        code = f"YY{datetime.now().strftime('%y%m%d')}{random.randint(100000, 999999)}"
        if not db.query(Transaction.id).filter(Transaction.redemption_code == code).first():
            return code
    return f"YY{datetime.now().strftime('%y%m%d')}{uuid.uuid4().hex[:10].upper()}"


@router.get("/bootstrap")
def bootstrap(db: Session = Depends(get_db)):
    settings = db.get(AppSettings, 1)
    courses = db.query(Course).filter(Course.active.is_(True)).order_by(Course.id).all()
    teachers = db.query(Teacher).filter(Teacher.active.is_(True), Teacher.visible.is_(True)).order_by(Teacher.sort_order, Teacher.id).all()
    products = db.query(CardProduct).filter(CardProduct.active.is_(True)).order_by(CardProduct.price).all()
    return {
        "venue": {"name": settings.venue_name, "name_en": settings.venue_name_en, "address": settings.address, "address_en": settings.address_en, "phone": settings.phone, "venue_latitude": float(settings.venue_latitude or 0), "venue_longitude": float(settings.venue_longitude or 0), "logo_url": settings.logo_url, "favicon_url": settings.favicon_url, "booking_cutoff_minutes": settings.booking_cutoff_minutes},
        "courses": [course_dict(row) for row in courses],
        "teachers": [teacher_dict(row) for row in teachers],
        "products": [product_dict(row) for row in products],
    }


@router.get("/branding")
def branding(db: Session = Depends(get_db)):
    """品牌与场馆信息：Logo、favicon、场馆名、地址、电话与坐标。

    后台每个页面都要用 Logo 与 favicon，但 bootstrap 还带着课程、教练与产品（几百 KB），
    所以单独拆一个极小的接口，避免每次打开后台都拖一整包回来。
    小程序「设置」页也用它取场馆地址与电话（地址点开可导航、电话点开可拨号）。
    """
    settings = db.get(AppSettings, 1)
    return {"venue": {"name": settings.venue_name, "name_en": settings.venue_name_en, "address": settings.address, "address_en": settings.address_en, "phone": settings.phone, "venue_latitude": float(settings.venue_latitude or 0), "venue_longitude": float(settings.venue_longitude or 0), "logo_url": settings.logo_url, "favicon_url": settings.favicon_url}}


@router.get("/carousel")
def public_carousel(db: Session = Depends(get_db)):
    """小程序首页轮播图：后台在「系统设置 → 小程序轮播图」里维护。

    图片在服务器端已压缩成 1080×576，这里只回清单，客户端按需拉图。
    """
    from ..carousel_service import public_items

    row = db.get(AppSettings, 1)
    return {"items": public_items(row) if row else []}


@router.get("/app-config")
def app_config(db: Session = Depends(get_db)):
    """登录页需要的运行期开关（不含任何敏感数据）。"""
    settings = db.get(AppSettings, 1)
    return {**booking_notice(settings), "demo_login": demo_login_enabled(db), "captcha": True if settings is None else bool(settings.captcha_enabled), "wechat_login": wechat_enabled(), "cancel_cutoff_minutes": int(getattr(settings, "booking_cancel_cutoff_minutes", 0) or 0) if settings else 0}


@router.get("/member-guide.pdf")
def member_guide():
    """会员手机端操作指南 PDF：前台可直接下载后转发给会员。"""
    from ..member_guide_service import member_guide_pdf

    content = member_guide_pdf()
    return Response(content=content, media_type="application/pdf", headers={"Content-Disposition": 'inline; filename="yinyu-member-guide.pdf"', "Cache-Control": "no-store"})


@router.get("/sessions")
def public_sessions(date_from: str = Query(default=""), date_to: str = Query(default=""), course_type: str = Query(default=""), db: Session = Depends(get_db), member: Member | None = Depends(optional_member)):
    start = valid_date(date_from or today())
    end = valid_date(date_to or add_days(start, 6))
    if end < start or (datetime.fromisoformat(end) - datetime.fromisoformat(start)).days > 31:
        raise HTTPException(400, "查询范围不合法，单次最多 31 天")
    query = db.query(ClassSession).options(joinedload(ClassSession.course), joinedload(ClassSession.teacher), joinedload(ClassSession.room), joinedload(ClassSession.bookings)).filter(ClassSession.session_date >= start, ClassSession.session_date <= end, ClassSession.status == "scheduled", ClassSession.deleted_at.is_(None))
    if course_type:
        query = query.join(Course).filter(Course.course_type == course_type)
    rows = query.order_by(ClassSession.session_date, ClassSession.start_time).all()
    booked_ids: set[int] = set()
    if member is not None:
        booked_ids = {row[0] for row in db.query(Booking.session_id).filter(Booking.member_id == member.id, Booking.status == "booked", Booking.deleted_at.is_(None)).all()}
    return {"items": [{**session_dict(row), "booked": row.id in booked_ids} for row in rows]}


@router.post("/auth/send-code")
def member_send_code(payload: dict = Body(...), db: Session = Depends(get_db)):
    phone = valid_phone(str(payload.get("phone", "")))
    return send_otp(db, phone=phone, purpose="member_login")


@router.post("/auth/login")
def member_login(payload: dict = Body(...), db: Session = Depends(get_db)):
    phone = valid_phone(str(payload.get("phone", "")))
    verify_otp(db, phone=phone, purpose="member_login", code=str(payload.get("code", "")))
    member = db.query(Member).filter(Member.phone == phone).first()
    if not member:
        name = str(payload.get("name", "")).strip() or f"会员{phone[-4:]}"
        member = Member(name=name, phone=phone, source="线上注册")
        db.add(member)
        db.commit()
        db.refresh(member)
    if not member.active:
        raise HTTPException(403, "会员账号已停用，请联系前台")
    return {"access_token": create_access_token(f"member:{member.id}", "member"), "member": member_dict(member)}


def _wechat_log(db: Session, action: str, detail: dict) -> None:
    """微信登录的成败记进操作日志。

    小程序端的报错只有会员自己看得到，场馆要能在「系统设置 → 操作日志」里查到原始提示，
    所以这里单独提交，不跟后面的业务事务混在一起。
    """
    try:
        audit(db, None, "wechat", action, "member", "", detail)
        db.commit()
    except Exception:  # noqa: BLE001 - 写日志失败不能影响登录流程
        db.rollback()


@router.post("/auth/wechat/login")
def wechat_login(payload: dict = Body(...), db: Session = Depends(get_db)):
    """微信一键登录：code 换 openid。

    已经绑过手机号的微信用户直接返回会员令牌；还没绑的返回一张 15 分钟有效的票据，
    由前端引导用户授权微信手机号后再调 /auth/wechat/bind-phone 绑定。
    """
    code = str(payload.get("code", "")).strip()
    try:
        session = code_to_session(code)
    except WechatError as exc:
        _wechat_log(db, "login_failed", {"reason": str(exc), "client_msg": str(payload.get("client_msg", ""))[:200]})
        raise HTTPException(400, str(exc))
    member = db.query(Member).filter(Member.wx_openid == session["openid"], Member.deleted_at.is_(None)).first()
    if member:
        if not member.active:
            raise HTTPException(403, "会员账号已停用，请联系前台")
        if member.phone:
            _wechat_log(db, "login", {"member_id": member.id, "phone_tail": member.phone[-4:]})
            return {"access_token": create_access_token(f"member:{member.id}", "member"), "member": member_dict(member), "need_phone": False}
    ticket = create_wechat_ticket(session["openid"], session.get("unionid") or "")
    _wechat_log(db, "need_phone", {"openid_tail": session["openid"][-6:]})
    return {"need_phone": True, "ticket": ticket}


@router.post("/auth/wechat/bind-phone")
def wechat_bind_phone(payload: dict = Body(...), db: Session = Depends(get_db)):
    """把微信授权到的手机号绑到会员档案上（首次微信登录时用）。

    手机号已经在档的，直接把微信绑到那位会员上；没有档案的按手机号新建一个会员档案。
    手机号有两种拿法：新版给 `code`（换手机号接口），老版给 `encrypted_data` + `iv`（服务端解密）。
    """
    ticket = str(payload.get("ticket", "")).strip()
    code = str(payload.get("code", "")).strip()
    encrypted_data = str(payload.get("encrypted_data", "")).strip()
    iv = str(payload.get("iv", "")).strip()
    client_msg = str(payload.get("client_msg", ""))[:200]
    if not ticket or not (code or encrypted_data):
        _wechat_log(db, "bind_failed", {"reason": "缺少微信授权信息", "client_msg": client_msg})
        raise HTTPException(400, "缺少微信授权信息，请重新登录")
    claims = read_wechat_ticket(ticket)
    if not claims:
        _wechat_log(db, "bind_failed", {"reason": "票据无效或已过期", "client_msg": client_msg})
        raise HTTPException(400, "微信登录凭证无效或已过期，请重新发起微信登录")
    openid = str(claims.get("sub", ""))[3:]
    unionid = str(claims.get("unionid") or "")
    try:
        if code:
            phone = phone_by_code(code)
        else:
            phone = phone_by_encrypted_data(openid, encrypted_data, iv)
    except WechatError as exc:
        _wechat_log(db, "bind_failed", {"reason": str(exc), "client_msg": client_msg})
        raise HTTPException(400, str(exc))
    member = db.query(Member).filter(Member.phone == phone, Member.deleted_at.is_(None)).first()
    if member is None:
        name = str(payload.get("name", "")).strip() or f"会员{phone[-4:]}"
        member = Member(name=name, phone=phone, source="微信小程序")
        db.add(member)
    elif member.wx_openid and member.wx_openid != openid:
        _wechat_log(db, "bind_failed", {"reason": "该手机号已绑定其他微信", "phone_tail": phone[-4:], "client_msg": client_msg})
        raise HTTPException(409, "该手机号已绑定其他微信，请改用手机号验证码登录")
    if member.active is False:
        db.rollback()
        _wechat_log(db, "bind_failed", {"reason": "会员账号已停用", "phone_tail": phone[-4:], "client_msg": client_msg})
        raise HTTPException(403, "会员账号已停用，请联系前台")
    member.wx_openid = openid
    if unionid:
        member.wx_unionid = unionid
    db.commit()
    db.refresh(member)
    _wechat_log(db, "bind", {"member_id": member.id, "phone_tail": phone[-4:]})
    return {"access_token": create_access_token(f"member:{member.id}", "member"), "member": member_dict(member), "need_phone": False}


@router.post("/auth/wechat/web/start")
def wechat_web_start(request: Request, response: Response):
    """手机网页发起微信验证，返回拉起小程序确认页的短期链接。"""
    response.headers["Cache-Control"] = "no-store"
    forwarded = request.headers.get("x-forwarded-for", "").split(",", 1)[0].strip()
    try:
        return start_web_login(forwarded or (request.client.host if request.client else ""))
    except WechatError as exc:
        raise HTTPException(400, str(exc))


@router.post("/auth/wechat/web/confirm")
def wechat_web_confirm(payload: dict = Body(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    """小程序里的已登录会员确认授权；仅确认票据，不向小程序下发网页令牌。"""
    try:
        confirm_web_login(str(payload.get("ticket", "")), member.id)
    except WechatError as exc:
        _wechat_log(db, "web_confirm_failed", {"member_id": member.id, "reason": str(exc)})
        raise HTTPException(400, str(exc))
    _wechat_log(db, "web_confirm", {"member_id": member.id, "phone_tail": member.phone[-4:]})
    return {"ok": True, "member_name": member.name, "phone_tail": member.phone[-4:]}


@router.get("/auth/wechat/web/{ticket}")
def wechat_web_claim(ticket: str, response: Response, db: Session = Depends(get_db)):
    """手机网页轮询并一次性兑换会员令牌；小程序确认页不能调用此接口。"""
    response.headers["Cache-Control"] = "no-store"
    try:
        result = claim_web_login(ticket)
    except WechatError as exc:
        raise HTTPException(400, str(exc))
    if result["status"] == "pending":
        return {"status": "pending"}
    member = db.get(Member, result["member_id"])
    if not member or not member.active or member.deleted_at is not None:
        raise HTTPException(403, "会员账号已停用，请联系前台")
    _wechat_log(db, "web_login", {"member_id": member.id, "phone_tail": member.phone[-4:]})
    return {"status": "confirmed", "access_token": create_access_token(f"member:{member.id}", "member"), "member": member_dict(member)}


@router.post("/auth/wechat/report")
def wechat_report(payload: dict = Body(...), db: Session = Depends(get_db)):
    """小程序把微信授权失败的原始提示报上来，落到操作日志里方便场馆排查。"""
    stage = str(payload.get("stage", "")).strip()[:40] or "client_error"
    message = str(payload.get("message", "")).strip()[:200]
    if message:
        _wechat_log(db, stage, {"client_msg": message})
    return {"ok": True}


@router.get("/me")
def member_me(db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    # 上课记录用精简序列化 + joinedload：老会员上千条记录时，完整 booking_dict 会把会员资料与课程简介重复上千遍，
    # 还会触发上千次惰性加载查询。
    bookings = db.query(Booking).options(
        joinedload(Booking.session).joinedload(ClassSession.course),
        joinedload(Booking.session).joinedload(ClassSession.teacher),
        joinedload(Booking.session).joinedload(ClassSession.room),
        joinedload(Booking.member_card).joinedload(MemberCard.product),
    ).filter(Booking.member_id == member.id, Booking.deleted_at.is_(None)).order_by(Booking.booked_at.desc()).all()
    transactions = db.query(Transaction).filter(Transaction.member_id == member.id, Transaction.deleted_at.is_(None)).order_by(Transaction.occurred_at.desc()).all()
    shared = db.query(MemberCard).options(joinedload(MemberCard.product), selectinload(MemberCard.shares)).join(MemberCardShare, MemberCardShare.card_id == MemberCard.id).filter(MemberCardShare.member_id == member.id, MemberCardShare.deleted_at.is_(None), MemberCard.deleted_at.is_(None)).all()
    vouchers = db.query(ExperienceVoucher).filter(ExperienceVoucher.member_id == member.id, ExperienceVoucher.status == "active", ExperienceVoucher.deleted_at.is_(None)).all()
    own_cards = db.query(MemberCard).options(joinedload(MemberCard.product), selectinload(MemberCard.shares)).filter(MemberCard.member_id == member.id).all()
    return {"member": member_dict(member), "cards": [card_dict(card) for card in [*own_cards, *shared]], "vouchers": [voucher_dict(row) for row in vouchers], "bookings": [member_booking_dict(row) for row in bookings], "transactions": [transaction_dict(row) for row in transactions]}


@router.patch("/me/profile")
def member_update_profile(payload: dict = Body(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    """会员自助维护姓名与生日；手机号变更走原号 + 新号双验证码流程。"""
    data = clean_payload(payload, {"name", "birth_date"})
    changes: dict = {}
    if "name" in data:
        name = str(data["name"] or "").strip()
        if not name:
            raise HTTPException(400, "姓名不能为空")
        if len(name) > 40:
            raise HTTPException(400, "姓名不能超过 40 个字")
        changes["name"] = name
    if "birth_date" in data:
        value = str(data["birth_date"] or "").strip()
        if not value:
            changes["birth_date"] = ""
        else:
            valid_date(value, "出生日期")
            birth = date.fromisoformat(value)
            if birth > date.today():
                raise HTTPException(400, "出生日期不能晚于今天")
            if (date.today() - birth).days > 365 * 120:
                raise HTTPException(400, "出生日期超出合理范围")
            changes["birth_date"] = value
    if not changes:
        raise HTTPException(400, "没有需要更新的内容")
    for key, value in changes.items():
        setattr(member, key, value)
    audit(db, None, "member", "update_profile", "member", member.id, changes)
    db.commit()
    db.refresh(member)
    return member_dict(member)


@router.post("/me/photo")
def member_upload_photo(file: UploadFile = File(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    """会员自助上传照片（支持手机直接拍照）。"""
    previous = member.photo_url
    member.photo_url = save_image(file, "members", f"member-{member.id}")
    audit(db, None, "member", "upload_photo", "member", member.id, {"method": "member_self_service"})
    db.commit()
    remove_upload(previous, "members")
    return member_dict(member)


@router.delete("/me/photo")
def member_delete_photo(db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    previous = member.photo_url
    member.photo_url = ""
    audit(db, None, "member", "delete_photo", "member", member.id, {"method": "member_self_service"})
    db.commit()
    remove_upload(previous, "members")
    return member_dict(member)


@router.post("/me/phone/code")
def member_phone_code(payload: dict = Body(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    """换手机号要两步验证：先验证原手机号，再验证新手机号。"""
    purpose = str(payload.get("purpose", "")).strip()
    phone = valid_phone(str(payload.get("phone", "")))
    if purpose == "current":
        if phone != member.phone:
            raise HTTPException(400, "原手机号与当前绑定号码不一致")
        return send_otp(db, phone=phone, purpose="member_phone_current")
    if purpose == "new":
        if phone == member.phone:
            raise HTTPException(400, "新手机号不能与当前号码相同")
        if db.query(Member).filter(Member.phone == phone, Member.id != member.id, Member.deleted_at.is_(None)).first():
            raise HTTPException(400, "该手机号已被其他会员使用")
        return send_otp(db, phone=phone, purpose="member_phone_new")
    raise HTTPException(400, "不支持的验证码用途")


@router.post("/me/phone")
def member_change_phone(payload: dict = Body(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    """两段验证码都通过后才换号，避免只凭短信验证码被他人顶号。"""
    new_phone = valid_phone(str(payload.get("new_phone", "")))
    if new_phone == member.phone:
        raise HTTPException(400, "新手机号不能与当前号码相同")
    if db.query(Member).filter(Member.phone == new_phone, Member.id != member.id, Member.deleted_at.is_(None)).first():
        raise HTTPException(400, "该手机号已被其他会员使用")
    verify_otp(db, phone=member.phone, purpose="member_phone_current", code=str(payload.get("current_code", "")))
    verify_otp(db, phone=new_phone, purpose="member_phone_new", code=str(payload.get("new_code", "")))
    old_phone = member.phone
    member.phone = new_phone
    audit(db, None, "member", "change_phone", "member", member.id, {"old_phone": f"{old_phone[:3]}****{old_phone[-4:]}", "new_phone": f"{new_phone[:3]}****{new_phone[-4:]}"})
    db.commit()
    db.refresh(member)
    return member_dict(member)


@router.post("/bookings")
def member_create_booking(payload: dict = Body(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    session = db.get(ClassSession, as_int(payload.get("session_id", 0), "课程"))
    if not session:
        raise HTTPException(404, "课程不存在")
    booking = create_booking(db, session=session, member=member, source="public", public=True)
    db.commit()
    db.refresh(booking)
    notify_booking(db, booking)
    return booking_dict(booking)


@router.delete("/bookings/{booking_id}")
def member_cancel_booking(booking_id: int, db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.member_id == member.id, Booking.deleted_at.is_(None)).first()
    if not booking:
        raise HTTPException(404, "预约不存在")
    if booking.status not in {"booked", "checked_in"}:
        raise HTTPException(400, "当前预约不可取消")
    if session_datetime(booking.session.session_date, booking.session.start_time) <= datetime.now():
        raise HTTPException(400, "课程已开始，无法自主取消")
    # 课程取消规则：开课前一段时间内会员不能自助取消（员工后台不受此限制）。
    settings = db.get(AppSettings, 1)
    cutoff = int(getattr(settings, "booking_cancel_cutoff_minutes", 0) or 0) if settings else 0
    if cutoff > 0:
        starts_at = session_datetime(booking.session.session_date, booking.session.start_time)
        if (starts_at - datetime.now()).total_seconds() <= cutoff * 60:
            raise HTTPException(400, f"开课前 {cutoff} 分钟内不能取消，如需取消请联系前台")
    transition_booking(db, booking, "cancel", "会员自主取消")
    db.commit()
    notify_booking(db, booking, cancelled=True)
    return booking_dict(booking)


@router.get("/bookings/{booking_id}/calendar.ics")
def booking_calendar(booking_id: int, db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    booking = db.query(Booking).filter(Booking.id == booking_id, Booking.member_id == member.id, Booking.deleted_at.is_(None)).first()
    if not booking:
        raise HTTPException(404, "预约不存在")
    session = booking.session
    start = f"{session.session_date.replace('-', '')}T{session.start_time.replace(':', '')}00"
    end = f"{session.session_date.replace('-', '')}T{session.end_time.replace(':', '')}00"
    settings = db.get(AppSettings, 1)
    content = "\r\n".join(["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Yinyu Wellness//Booking//CN", "BEGIN:VEVENT", f"UID:booking-{booking.id}@yinyu.local", f"DTSTART:{start}", f"DTEND:{end}", f"SUMMARY:{session.course.name}", f"LOCATION:{settings.address}", f"DESCRIPTION:教练 {session.teacher.name} · {session.room.name}", "END:VEVENT", "END:VCALENDAR", ""])
    return Response(content=content.encode("utf-8"), media_type="text/calendar", headers={"Content-Disposition": f"attachment; filename=booking-{booking.id}.ics"})


@router.post("/orders")
def create_order(payload: dict = Body(...), db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    product = db.get(CardProduct, as_int(payload.get("product_id", 0), "卡课产品"))
    if not product or not product.active:
        raise HTTPException(404, "卡课产品不存在")
    if not product.online_sale or product.price > 5000:
        raise HTTPException(400, "该产品请联系前台预约")
    code = _unique_redemption_code(db)
    from ..finance_service import resolve_purchase_revenue_mode

    mode = resolve_purchase_revenue_mode(db, product)
    row = Transaction(member_id=member.id, product_id=product.id, category=product.category, tax_rate=category_tax_rate(product.category), kind="purchase", amount=product.price, payment_method="offline_verify", status="pending", revenue_mode=mode, revenue_start_on=today() if mode == "amortized" else "", revenue_days=product.validity_days if mode == "amortized" else 0, note=f"线上预约 {product.name}，到店现场支付后开卡", redemption_code=code)
    db.add(row)
    db.flush()
    audit(db, None, "finance", "create_order", "transaction", row.id, {"member_id": member.id, "product_id": product.id, "method": "member_self_service"})
    db.commit()
    db.refresh(row)
    return transaction_dict(row)


@router.delete("/orders/{order_id}")
def cancel_order(order_id: int, db: Session = Depends(get_db), member: Member = Depends(get_current_member)):
    order = db.query(Transaction).filter(Transaction.id == order_id, Transaction.member_id == member.id, Transaction.deleted_at.is_(None)).first()
    if not order:
        raise HTTPException(404, "卡预约不存在")
    if order.status != "pending":
        raise HTTPException(400, "仅待支付的卡预约可以取消")
    now = datetime.now()
    claimed = db.query(Transaction).filter(Transaction.id == order.id, Transaction.member_id == member.id, Transaction.status == "pending").update({"status": "cancelled", "cancelled_at": now, "cancelled_by": "会员自主取消"}, synchronize_session=False)
    if claimed != 1:
        raise HTTPException(409, "订单状态刚刚发生变化，请刷新后重试")
    order.status = "cancelled"
    order.cancelled_at = now
    order.cancelled_by = "会员自主取消"
    audit(db, None, "finance", "cancel_order", "transaction", order.id, {"member_id": member.id, "method": "member_self_service"})
    db.commit()
    return transaction_dict(order)
