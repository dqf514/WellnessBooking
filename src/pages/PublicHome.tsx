import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { Empty, Icon, LogoutConfirm, Modal, Spinner } from "@/components/UI";
import { BrandLogo } from "@/components/BrandLogo";
import { MemberCheckInPanel } from "@/components/CheckInPanels";
import { MemberProfilePanel } from "@/components/MemberProfilePanel";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, downloadFile, getToken } from "@/lib/api";
import { addDays, isoDate, money, shortDate, today, weekday, weekStart } from "@/lib/date";
import { useSwipeNavigation } from "@/lib/useSwipeNavigation";
import type { Booking, Bootstrap, CourseType, MemberBooking, MemberMe, Product, Session, Teacher, Transaction } from "@/types";

type ScheduleView = "day" | "week" | "month";
type SeatStatus = "available" | "limited" | "full";
// 手机端把会员端拆成若干页面，底部导航按钮切换；桌面端仍是整页滚动。
type MobilePage = "home" | "schedule" | "guides" | "cards" | "me";
const PHONE_KEY = "wellness_member_phone";

function monthStart(value: string) { return `${value.slice(0, 7)}-01`; }
function monthEnd(value: string) {
  const date = new Date(`${monthStart(value)}T12:00:00`);
  date.setMonth(date.getMonth() + 1, 0);
  return isoDate(date);
}
function shiftMonth(value: string, amount: number) {
  const date = new Date(`${monthStart(value)}T12:00:00`);
  date.setMonth(date.getMonth() + amount);
  return isoDate(date);
}
function seatStatus(session: Session): SeatStatus {
  if (session.available <= 0) return "full";
  return session.available <= Math.max(1, Math.ceil(session.capacity * .25)) ? "limited" : "available";
}

export function PublicHome() {
  const { language, setLanguage, t, local } = useLanguage();
  const [data, setData] = useState<Bootstrap | null>(null);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [view, setView] = useState<ScheduleView>("day");
  const [date, setDate] = useState(today());
  const [scheduleMotion, setScheduleMotion] = useState<"next" | "previous" | "none">("none");
  const [loadedScheduleKey, setLoadedScheduleKey] = useState("");
  // 课程取消规则：开课前 N 分钟内会员端不能自己取消（后台不受限）。
  const [cancelCutoff, setCancelCutoff] = useState(0);
  const siteRef = useRef<HTMLDivElement>(null);
  const scheduleRequest = useRef(0);
  const revealedElements = useRef(new WeakSet<HTMLElement>());
  const [selected, setSelected] = useState<Session | null>(null);
  // 引导者：点开某位教练看完整介绍。
  const [guideTeacher, setGuideTeacher] = useState<Teacher | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [meOpen, setMeOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [meTab, setMeTab] = useState<"profile" | "bookings" | "cards" | "orders" | "checkin">("profile");
  const [bookingLimit, setBookingLimit] = useState(30);
  const [me, setMe] = useState<MemberMe | null>(null);
  const [phone, setPhone] = useState(() => localStorage.getItem(PHONE_KEY) ?? "");
  const [code, setCode] = useState("");
  const [devHint, setDevHint] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [pendingSession, setPendingSession] = useState<number | null>(null);
  const [pendingProduct, setPendingProduct] = useState<number | null>(null);
  const [confirmProduct, setConfirmProduct] = useState<Product | null>(null);
  const [cancelOrderTarget, setCancelOrderTarget] = useState<Transaction | null>(null);
  const [mobilePage, setMobilePage] = useState<MobilePage>("home");
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 700px)").matches);
  const scheduleSwipe = useSwipeNavigation(() => navigatePeriod(-1), () => navigatePeriod(1));
  const codeSent = useRef("");
  const days = useMemo(() => {
    const start = weekStart(date);
    return Array.from({ length: 7 }, (_, index) => addDays(start, index));
  }, [date]);
  const range = useMemo(() => {
    if (view === "week") { const start = weekStart(date); return { start, end: addDays(start, 6) }; }
    if (view === "month") return { start: monthStart(date), end: monthEnd(date) };
    return { start: date, end: date };
  }, [date, view]);
  const scheduleKey = `${view}:${range.start}`;
  const orders = me?.transactions.filter((order) => order.kind === "purchase" && order.redemption_code) ?? [];
  const monthCells = useMemo(() => {
    const first = new Date(`${range.start}T12:00:00`);
    const offset = (first.getDay() + 6) % 7;
    const count = Number(range.end.slice(8));
    const length = Math.ceil((offset + count) / 7) * 7;
    return Array.from({ length }, (_, index) => index >= offset && index < offset + count ? addDays(range.start, index - offset) : null);
  }, [range]);
  const sessionsByDate = useMemo(() => {
    const grouped = new Map<string, Session[]>();
    sessions.forEach((session) => grouped.set(session.session_date, [...(grouped.get(session.session_date) ?? []), session]));
    return grouped;
  }, [sessions]);
  const rangeLabel = useMemo(() => {
    const locale = language === "zh" ? "zh-CN" : "en-US";
    if (view === "month") return new Intl.DateTimeFormat(locale, { year: "numeric", month: "long" }).format(new Date(`${range.start}T12:00:00`));
    if (view === "week") return `${shortDate(range.start)} – ${shortDate(range.end)} · ${range.end.slice(0, 4)}`;
    return new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", day: "numeric", weekday: "long" }).format(new Date(`${date}T12:00:00`));
  }, [date, language, range, view]);

  const loadSessions = useCallback(async () => {
    const request = ++scheduleRequest.current;
    setLoading(true);
    try {
      // 会员端课表目前只展示团课，私教与评估由前台人工安排。
      const query = new URLSearchParams({ date_from: range.start, date_to: range.end, course_type: "group" });
      const result = await apiFetch<{ items: Session[] }>(`/api/public/sessions?${query}`, { tokenKind: "member" });
      if (request !== scheduleRequest.current) return;
      setSessions(result.items);
      setLoadedScheduleKey(scheduleKey);
    } catch (err) {
      if (request === scheduleRequest.current) setError(err instanceof Error ? err.message : t("error"));
    } finally {
      if (request === scheduleRequest.current) setLoading(false);
    }
  }, [range, scheduleKey, t]);

  const loadMe = useCallback(async () => {
    if (!getToken("member")) return;
    try { setMe(await apiFetch<MemberMe>("/api/public/me", { tokenKind: "member" })); setBookingLimit(30); }
    catch (err) {
      const status = err instanceof Error ? (err as Error & { status?: number }).status : undefined;
      if (status === 401) { localStorage.removeItem("wellness_member_token"); setMe(null); }
      else setError(err instanceof Error ? err.message : t("error"));
    }
  }, [t]);

  useEffect(() => {
    // 课程取消规则：开课前 N 分钟内会员端不能自己取消。
    void apiFetch<{ cancel_cutoff_minutes?: number }>("/api/public/app-config").then((result) => setCancelCutoff(Number(result.cancel_cutoff_minutes || 0))).catch(() => setCancelCutoff(0));
  }, []);
  useEffect(() => {
    void apiFetch<Bootstrap>("/api/public/bootstrap").then(setData).catch((err) => setError(err instanceof Error ? err.message : t("error")));
    void loadMe();
  }, [loadMe, t]);
  useEffect(() => { void loadSessions(); }, [loadSessions]);
  useEffect(() => {
    const root = siteRef.current;
    if (!root || window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const element = entry.target as HTMLElement;
        observer.unobserve(element);
        if (revealedElements.current.has(element)) return;
        revealedElements.current.add(element);
        const delay = Math.min(Number(element.dataset.revealDelay ?? 0), 240);
        element.animate([
          { opacity: 0, transform: "translate3d(0, 24px, 0)" },
          { opacity: 1, transform: "translate3d(0, 0, 0)" },
        ], { duration: 680, delay, easing: "cubic-bezier(.22, 1, .36, 1)" });
      });
    }, { threshold: .12, rootMargin: "0px 0px -5% 0px" });
    root.querySelectorAll<HTMLElement>("[data-reveal]").forEach((element) => {
      if (!revealedElements.current.has(element)) observer.observe(element);
    });
    return () => observer.disconnect();
  }, [data]);
  useEffect(() => {
    if (!error && !message) return;
    const timer = window.setTimeout(() => { setError(""); setMessage(""); }, 5000);
    return () => window.clearTimeout(timer);
  }, [error, message]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);
  useEffect(() => {
    // 打开登录弹窗就自动发一次验证码，省去一次点击；换手机号后需要手动重发。
    if (!loginOpen || codeSent.current === phone || !/^1[0-9]{10}$/.test(phone)) return;
    void sendCode();
  }, [loginOpen, phone]);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 700px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  /** 手机端切换底部导航页面；桌面端不使用，仅回退到整页滚动。 */
  function goPage(page: MobilePage) {
    setMobilePage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  /** 打开“我的”：手机端切到独立页面，桌面端仍用弹窗。 */
  function openMe(tab?: typeof meTab) {
    if (tab) setMeTab(tab);
    if (compact) { setMobilePage("me"); setMeOpen(false); }
    else setMeOpen(true);
  }

  /** “我的”面板内容：桌面端放在弹窗里，手机端放在独立页面里，两边共用。 */
  function mePanel() {
    return <>
      <div className="me-tabs"><button className={meTab === "profile" ? "active" : ""} onClick={() => setMeTab("profile")} type="button"><Icon name="user" size={16}/>{local("个人信息", "Profile")}</button><button className={meTab === "bookings" ? "active" : ""} onClick={() => setMeTab("bookings")} type="button">{t("myBookings")}</button><button className={meTab === "cards" ? "active" : ""} onClick={() => setMeTab("cards")} type="button">{t("myCards")}</button><button className={meTab === "orders" ? "active" : ""} onClick={() => setMeTab("orders")} type="button">{t("myOrders")}</button><button className={meTab === "checkin" ? "active" : ""} onClick={() => setMeTab("checkin")} type="button"><Icon name="qr" size={16}/>{local("到店签到", "Check in")}</button><button className="logout-link" type="button" onClick={() => setLogoutOpen(true)}>{t("logout")}</button></div>
      {meTab === "bookings" && <div className="me-list">{!me?.bookings.length ? <Empty>{t("noBookings")}</Empty> : <>{me.bookings.slice(0, bookingLimit).map((booking) => <article key={booking.id} className={booking.status === "cancelled" ? "muted" : ""}><div><span className={`status-dot status-${booking.status}`}/><h3>{local(booking.course_name, booking.course_name_en)}</h3><p>{booking.session_date} · {booking.start_time}–{booking.end_time}</p><small>{local(booking.teacher_name, booking.teacher_name_en)} · {local(booking.room_name, booking.room_name_en)}</small></div><div><span className="booking-status">{statusLabel(booking.status)}</span>{booking.status === "booked" && <><button className="text-button" type="button" onClick={() => void downloadFile(`/api/public/bookings/${booking.id}/calendar.ics`, `booking-${booking.id}.ics`, "member")}>{t("addCalendar")}</button>{canCancelBooking(booking) ? <button className="text-button danger" type="button" onClick={() => void cancelBooking(booking)}>{t("cancel")}</button> : <span className="text-button is-disabled">{local("不可取消", "Cannot cancel")}</span>}</>}</div></article>)}<div className="me-list-more">{me.bookings.length > bookingLimit ? <button className="button button-outline" type="button" onClick={() => setBookingLimit((value) => value + 30)}>{local(`查看更多（还有 ${me.bookings.length - bookingLimit} 条）`, `Show more (${me.bookings.length - bookingLimit} left)`)}</button> : <small>{local(`共 ${me.bookings.length} 条记录`, `${me.bookings.length} records in total`)}</small>}</div></>}</div>}
      {meTab === "cards" && <div className="member-card-grid">{!me?.cards.length ? <Empty>{t("noCards")}</Empty> : me.cards.map((card) => <article className="member-pass" key={card.id}><span>{card.card_no}</span><h3>{local(card.product_name, card.product_name_en)}</h3><strong>{card.remaining_sessions ?? t("unlimited")}<small>{card.remaining_sessions !== null ? ` ${t("sessions")}` : ""}</small></strong><p>{card.start_pending ? local("开卡日期待定", "Starts on the first check-in") : `${t("expires")} ${card.expires_on}`}</p><div className="pass-benefits">{card.benefits.map((benefit) => <span key={benefit.product_id ? `product-${benefit.product_id}` : benefit.course_type}>{benefit.product_name || t(benefit.course_type as CourseType)} {benefit.remaining ?? benefit.quantity}</span>)}</div></article>)}</div>}
      {meTab === "orders" && <div className="me-list">{!orders.length ? <Empty>{local("暂无购卡申请", "No card requests yet")}</Empty> : orders.map((order) => <article key={order.id} className={order.status === "cancelled" ? "muted" : ""}><div><h3>{local(order.product_name || order.note, order.product_name_en)}</h3><p>{order.occurred_at} · {orderStatusLabel(order.status)}</p>{order.cancelled_at && <small>{local("取消于", "Cancelled at")} {order.cancelled_at}</small>}{order.redemption_code && <strong className="redeem-code">{order.redemption_code}</strong>}{order.status === "pending" && <small>{local("到店支付并出示此码核销；未核销前可取消。", "Pay in store and show this code. You can cancel before redemption.")}</small>}</div><div><strong>{money(order.amount)}</strong>{order.status === "pending" && <button className="text-button danger" type="button" disabled={busy} onClick={() => setCancelOrderTarget(order)}>{local("取消申请", "Cancel request")}</button>}</div></article>)}</div>}
      {meTab === "checkin" && <MemberCheckInPanel onChecked={loadMe}/>}
      {meTab === "profile" && me && <MemberProfilePanel member={me.member} onUpdated={loadMe}/>}
    </>;
  }

  async function completeBooking(sessionId: number) {
    setBusy(true); setError("");
    try {
      await apiFetch<Booking>("/api/public/bookings", { method: "POST", json: { session_id: sessionId }, tokenKind: "member" });
      setMessage(t("confirmedBooking")); setSelected(null); await Promise.all([loadSessions(), loadMe()]);
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); }
    finally { setBusy(false); }
  }

  function requestBooking(session: Session) {
    if (!getToken("member")) { setPendingSession(session.id); setLoginOpen(true); return; }
    void completeBooking(session.id);
  }

  /** 已约课程直接取消：从我的预约里找到这节课的预约记录，取消后回到“立即预约”。 */
  async function cancelSessionBooking(session: Session) {
    const booking = me?.bookings.find((item) => item.session_id === session.id && item.status === "booked");
    if (!booking) { setError(local("未找到可取消的预约，请刷新后重试", "Booking not found, please refresh")); return; }
    if (!window.confirm(language === "zh" ? "确认取消这节课的预约？" : "Cancel this booking?")) return;
    setError(""); setBusy(true);
    try {
      await apiFetch(`/api/public/bookings/${booking.id}`, { method: "DELETE", tokenKind: "member" });
      setMessage(t("cancelledBooking")); setSelected(null); await Promise.all([loadMe(), loadSessions()]);
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); }
    finally { setBusy(false); }
  }

  async function completeOrder(productId: number) {
    setBusy(true); setError("");
    try {
      const order = await apiFetch<{ redemption_code: string }>("/api/public/orders", { method: "POST", json: { product_id: productId }, tokenKind: "member" });
      setMessage(`${t("orderCreated")} ${order.redemption_code}`); setConfirmProduct(null); await loadMe(); openMe("orders");
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); }
    finally { setBusy(false); }
  }

  function requestOrder(product: Product) {
    if (!getToken("member")) { setPendingProduct(product.id); setLoginOpen(true); return; }
    setConfirmProduct(product);
  }

  async function sendCode() {
    setError(""); setBusy(true);
    try {
      const result = await apiFetch<{ dev_mode?: boolean }>("/api/public/auth/send-code", { method: "POST", json: { phone } });
      // 验证码不再由接口回显：开发模式下它写在后端本地日志里，这里只提示去哪看。
      setDevHint(result.dev_mode ? local("短信通道未启用，验证码已写入后端本地日志 backend/data/dev-sms.log", "SMS gateway is off; the code was written to backend/data/dev-sms.log") : "");
      setCooldown(60); codeSent.current = phone;
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); }
    finally { setBusy(false); }
  }

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await apiFetch<{ access_token: string }>("/api/public/auth/login", { method: "POST", json: { phone, code } });
      localStorage.setItem("wellness_member_token", result.access_token);
      localStorage.setItem(PHONE_KEY, phone);
      await Promise.all([loadMe(), loadSessions()]); setLoginOpen(false);
      const hadSession = Boolean(pendingSession);
      const hadProduct = Boolean(pendingProduct);
      if (pendingSession) { await completeBooking(pendingSession); setPendingSession(null); }
      if (pendingProduct) {
        const product = data?.products.find((item) => item.id === pendingProduct);
        if (product) setConfirmProduct(product);
        setPendingProduct(null);
      }
      // 手机端登录后直接进入“我的”页面，桌面端保持原样。
      if (!hadSession && !hadProduct && compact) openMe();
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); }
    finally { setBusy(false); }
  }

  function logout() {
    localStorage.removeItem("wellness_member_token");
    setMe(null);
    setMeOpen(false);
    setLogoutOpen(false);
  }

  /** 课程取消规则：开课前 N 分钟内会员端不能自己取消（后台不受限）。 */
  function canCancelBooking(booking: MemberBooking) {
    if (!cancelCutoff) return true;
    const start = new Date(`${booking.session_date}T${booking.start_time}:00`).getTime();
    return start - Date.now() > cancelCutoff * 60000;
  }

  async function cancelBooking(booking: MemberBooking) {
    if (!window.confirm(language === "zh" ? "确认取消这次预约？" : "Cancel this booking?")) return;
    setError("");
    try {
      await apiFetch(`/api/public/bookings/${booking.id}`, { method: "DELETE", tokenKind: "member" });
      setMessage(t("cancelledBooking")); await Promise.all([loadMe(), loadSessions()]);
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); }
  }

  async function cancelOrder() {
    if (!cancelOrderTarget) return;
    setBusy(true); setError("");
    try {
      await apiFetch<Transaction>(`/api/public/orders/${cancelOrderTarget.id}`, { method: "DELETE", tokenKind: "member" });
      setMessage(local("购卡申请已取消，电子码已失效", "Card request cancelled. The redemption code is no longer valid."));
      setCancelOrderTarget(null); await loadMe();
    } catch (err) { setError(err instanceof Error ? err.message : t("error")); setCancelOrderTarget(null); }
    finally { setBusy(false); }
  }

  function orderStatusLabel(status: string) {
    return status === "pending" ? local("待核销", "Pending redemption") : status === "paid" ? local("已核销", "Redeemed") : status === "cancelled" ? local("已取消", "Cancelled") : status === "refunded" ? local("已退款", "Refunded") : status;
  }

  function isPast(session: Session) {
    return new Date(`${session.session_date}T${session.start_time}:00`).getTime() <= Date.now();
  }

  function statusLabel(status: string) {
    return status === "booked" ? t("statusBooked") : status === "checked_in" ? t("statusChecked") : status === "completed" ? t("statusCompleted") : status === "no_show" ? t("statusNoShow") : t("statusCancelled");
  }

  function selectDate(value: string) {
    if (value === date) return;
    setScheduleMotion(value > date ? "next" : "previous");
    setDate(value);
  }
  function navigatePeriod(direction: number) {
    setScheduleMotion(direction > 0 ? "next" : "previous");
    setDate(view === "month" ? shiftMonth(date, direction) : addDays(date, direction * (view === "week" ? 7 : 1)));
  }
  function changeView(value: ScheduleView) {
    if (value === view) return;
    setScheduleMotion("none");
    setView(value);
  }
  function openDay(value: string) { setScheduleMotion("none"); setDate(value); setView("day"); }
  function seatText(session: Session) {
    const status = seatStatus(session);
    return status === "full" ? t("full") : status === "limited" ? local("席位紧张", "Few spots") : local("余位充足", "Available");
  }
  function calendarSession(session: Session, compact = false) {
    return <button type="button" key={session.id} className={`public-calendar-class capacity-${seatStatus(session)} ${isPast(session) ? "is-past" : ""} ${session.booked ? "is-booked" : ""}`} style={{ "--course-color": session.course.color } as React.CSSProperties} onClick={() => setSelected(session)} aria-label={`${session.start_time} ${local(session.course.name, session.course.name_en)}，${seatText(session)}，${local(`剩余 ${session.available} 席`, `${session.available} spots left`)}`}>
      <span className="calendar-class-main"><time>{session.start_time}</time><strong>{local(session.course.name, session.course.name_en)}</strong></span>
      {!compact && <small>{local(session.teacher.name, session.teacher.name_en)}</small>}
      <span className="calendar-seat">{session.booked ? local("已约", "Booked") : session.available === 0 ? t("full") : local(`余 ${session.available} 席`, `${session.available} left`)} · {session.booked_count}/{session.capacity}</span>
    </button>;
  }

  return <div className="public-site" ref={siteRef} data-mobile-page={mobilePage}>
    <header className="public-header">
      <a href="#top" className="brand" aria-label="Yinyu Wellness"><BrandLogo/><span><strong>{data ? local(data.venue.name, data.venue.name_en) : "音昱 Wellness"}</strong><small>MIND · BODY · EVERYDAY</small></span></a>
      <nav className="public-nav" aria-label="Main"><a href="#schedule">{t("schedule")}</a><a href="#teachers">{t("teachers")}</a><a href="#membership">{t("membership")}</a></nav>
      <div className="header-actions"><button className="text-button" type="button" onClick={() => setLanguage(language === "zh" ? "en" : "zh")}>{t("language")}</button><button className="account-button" type="button" aria-label={me?.member.name ?? t("login")} onClick={() => getToken("member") ? openMe() : setLoginOpen(true)}><Icon name="user" size={18}/><span>{me?.member.name ?? t("login")}</span></button></div>
    </header>

    <a className="skip-link" href="#main-content">{local("跳到主要内容", "Skip to main content")}</a>
    <main id="main-content">
      <section className="hero-section" id="top" data-page="home" data-active={mobilePage === "home" ? "true" : undefined}>
        <div className="hero-orbit" aria-hidden="true"><span/><span/><span/></div>
        <div className="hero-copy"><p className="hero-eyebrow">{t("heroEyebrow")}</p><h1>{t("heroTitle")}</h1><p className="hero-description">{t("heroText")}</p><div className="hero-buttons"><a className="button button-primary" href="#schedule" onClick={(event) => { if (!compact) return; event.preventDefault(); goPage("schedule"); }}>{t("viewSchedule")}<Icon name="arrow" size={18}/></a><a className="button button-ghost" href="#about" onClick={(event) => { if (!compact) return; event.preventDefault(); goPage("home"); }}>{t("explore")}</a></div></div>
        <div className="hero-visual" aria-label={local("安静练习的空间", "A quiet space for practice")}><img src="https://images.unsplash.com/photo-1545389336-cf090694435e?auto=format&fit=crop&w=1400&q=85" alt={local("自然光下的瑜伽练习", "Yoga practice in natural light")} /><div className="hero-note"><span>YINYU / 01</span><p>{local("呼吸 · 觉察 · 生长", "Breathe · Notice · Grow")}</p></div></div>
        <span className="hero-watermark" aria-hidden="true">息</span>
      </section>

      <section className="intro-section" id="about" data-page="home" data-active={mobilePage === "home" ? "true" : undefined}><p className="section-index" data-reveal>YINYU PHILOSOPHY</p><div><h2 data-reveal>{local("不追求更用力，\n而是更了解自己。", "Not more force.\nMore understanding.")}</h2><p data-reveal data-reveal-delay="90">{local("我们把传统养生、现代运动与正念练习放在同一个日常里。小班教学，诚实建议，让每一次练习都有来处，也有归处。", "Traditional wellness, modern movement and mindfulness belong in the same everyday life. Small classes, honest guidance, and practice with purpose.")}</p></div></section>

      <section className="schedule-section" id="schedule" data-page="schedule" data-active={mobilePage === "schedule" ? "true" : undefined} {...scheduleSwipe}>
        <div className="section-heading" data-reveal><div><span className="eyebrow">MOVE WITH US</span><h2>{t("schedule")}</h2></div><p>{local("日 / 周 / 月课表 · 实时名额 · 课前可自主取消", "Day, week and month views · Live availability · Cancel before class")}</p></div>
        <div className="filter-bar">
          <div className="schedule-view-switch" role="tablist" aria-label={local("课表视图", "Schedule view")}>{(["day", "week", "month"] as const).map((item) => <button key={item} type="button" role="tab" aria-selected={view === item} className={view === item ? "active" : ""} onClick={() => changeView(item)}>{item === "day" ? local("日", "Day") : item === "week" ? local("周", "Week") : local("月", "Month")}</button>)}</div>
        </div>
        <div className="schedule-navigation">
          <button className="icon-button" type="button" aria-label={view === "day" ? local("前一天", "Previous day") : view === "week" ? local("上一周", "Previous week") : local("上一月", "Previous month")} onClick={() => navigatePeriod(-1)}><span className="schedule-nav-prev"><Icon name="chevron" size={18}/></span></button>
          <div className="schedule-period-label" key={scheduleKey} aria-live="polite"><strong>{rangeLabel}</strong><span>{local(`${sessions.length} 节课程`, `${sessions.length} classes`)}</span></div>
          <button className="icon-button" type="button" aria-label={view === "day" ? local("后一天", "Next day") : view === "week" ? local("下一周", "Next week") : local("下一月", "Next month")} onClick={() => navigatePeriod(1)}><Icon name="chevron" size={18}/></button>
          <button className="schedule-today" type="button" onClick={() => selectDate(today())}>{local("回到今天", "Today")}</button>
          <div className="capacity-legend" aria-label={local("席位状态图例", "Availability legend")}><span className="capacity-available"><i/>{local("余位充足", "Available")}</span><span className="capacity-limited"><i/>{local("席位紧张", "Few spots")}</span><span className="capacity-full"><i/>{local("已约满", "Full")}</span></div>
        </div>
        {view === "day" && <div className="date-strip">{days.map((day) => <button type="button" key={day} className={date === day ? "active" : ""} onClick={() => selectDate(day)}><span>{weekday(day, language === "en")}</span><strong>{shortDate(day)}</strong>{day === today() && <small>{local("今天", "Today")}</small>}</button>)}</div>}
        {(error || message) && <div className={`public-notice ${error ? "error" : ""}`} role={error ? "alert" : "status"} aria-live={error ? "assertive" : "polite"} aria-atomic="true"><span className="toast-icon"><Icon name={error ? "bell" : "check"} size={19}/></span><div className="toast-copy"><strong>{error ? local("操作未完成", "Action failed") : local("操作成功", "Success")}</strong><p>{error || message}</p></div><button type="button" onClick={() => { setError(""); setMessage(""); }} aria-label={t("close")}><Icon name="close" size={17}/></button></div>}
        <div className="schedule-results-shell">
          <div key={loadedScheduleKey || "initial"} className={`schedule-results enter-${scheduleMotion} ${loading && loadedScheduleKey ? "is-refreshing" : ""}`} aria-busy={loading}>
            <div className="schedule-results-content" inert={loading && Boolean(loadedScheduleKey)}>
        {loading && !loadedScheduleKey ? <Spinner/> : view === "day" ? sessions.length === 0 ? <Empty>{local("这一天暂未排课，看看其他日期吧。", "No classes on this day. Try another date.")}</Empty> : <div className="class-list">{sessions.map((session) => <article className={`class-row capacity-${seatStatus(session)} ${session.available === 0 ? "sold-out" : ""}`} key={session.id} style={{ "--course-color": session.course.color } as React.CSSProperties}>
          <div className="class-time"><strong>{session.start_time}</strong><span>{session.end_time}</span></div>
          <button className="class-main" type="button" onClick={() => setSelected(session)}><span className="class-category">{t(session.course.course_type)}</span><h3>{local(session.course.name, session.course.name_en)}</h3><p>{local(session.teacher.name, session.teacher.name_en)} · {local(session.room.name, session.room.name_en)}</p></button>
          <div className="class-capacity"><span className="seat-status"><i/>{seatText(session)}</span><span className="seat-count"><strong>{session.available}</strong> {t("available")}</span><small>{session.booked_count}/{session.capacity} {t("booked")}</small></div>
          <button className={`button button-small ${session.booked ? "is-booked" : ""}`} disabled={isPast(session) || busy || (session.available === 0 && !session.booked)} type="button" onClick={() => session.booked ? void cancelSessionBooking(session) : requestBooking(session)}>{isPast(session) ? local("已结束", "Ended") : session.booked ? local("已约", "Booked") : session.available === 0 ? t("full") : t("bookNow")}<Icon name="chevron" size={16}/></button>
        </article>)}</div> : view === "week" ? <div className="public-week-scroll"><div className="public-week-grid">{days.map((day) => {
          const daySessions = sessionsByDate.get(day) ?? [];
          return <article className={`public-week-day ${day === today() ? "today" : ""}`} key={day}><header><button type="button" onClick={() => openDay(day)} aria-label={local(`查看 ${day} 日课表`, `View classes on ${day}`)}><span>{weekday(day, language === "en")}</span><strong>{shortDate(day)}</strong></button><small>{local(`${daySessions.length} 节`, `${daySessions.length}`)}</small></header><div className="public-week-classes">{daySessions.map((session) => calendarSession(session))}{daySessions.length === 0 && <p className="calendar-no-class">{local("暂无课程", "No classes")}</p>}</div></article>;
        })}</div></div> : <div className="public-month-scroll"><div className="public-month-calendar">{days.map((day) => <div className="month-weekday" key={`heading-${day}`}>{weekday(day, language === "en")}</div>)}{monthCells.map((day, index) => {
          if (!day) return <div className="public-month-cell outside" aria-hidden="true" key={`blank-${index}`}/>;
          const daySessions = sessionsByDate.get(day) ?? [];
          return <article className={`public-month-cell ${day === today() ? "today" : ""}`} key={day}><header><button className="month-day-number" type="button" onClick={() => openDay(day)} aria-label={local(`查看 ${day} 日课表`, `View classes on ${day}`)}>{Number(day.slice(8))}</button>{daySessions.length > 0 && <small>{local(`${daySessions.length} 节`, `${daySessions.length}`)}</small>}</header><div className="public-month-classes">{daySessions.slice(0, 3).map((session) => calendarSession(session, true))}{daySessions.length > 3 && <button className="month-more" type="button" onClick={() => openDay(day)}>{local(`查看其余 ${daySessions.length - 3} 节`, `+${daySessions.length - 3} more`)}</button>}</div></article>;
        })}</div></div>}
            </div>
          </div>
          {loading && loadedScheduleKey && <div className="schedule-loading-line" role="status"><span className="sr-only">{local("正在更新课表", "Updating schedule")}</span></div>}
        </div>
      </section>

      <section className="teachers-section" id="teachers" data-page="guides" data-active={mobilePage === "guides" ? "true" : undefined}><div className="section-heading" data-reveal><div><span className="eyebrow">PEOPLE MAKE PRACTICE</span><h2>{t("teachers")}</h2></div><p>{local("专业，而不距离感。", "Expertise, without distance.")}</p></div><div className="teacher-grid">{data?.teachers.map((teacher, index) => <article className="teacher-card" key={teacher.id} data-reveal data-reveal-delay={index * 65} role="button" tabIndex={0} aria-label={local(`查看 ${teacher.name} 的介绍`, `View ${teacher.name_en || teacher.name}`)} onClick={() => setGuideTeacher(teacher)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); setGuideTeacher(teacher); } }}><div className="teacher-photo"><img src={teacher.image_url} alt={local(teacher.name, teacher.name_en)} loading="lazy"/><span>0{index + 1}</span></div><h3>{local(teacher.name, teacher.name_en)}</h3><p className="teacher-specialty">{local(teacher.specialties, teacher.specialties_en)}</p><p className="teacher-more">{local("查看教练介绍", "View profile")}<Icon name="arrow" size={14}/></p></article>)}</div></section>

      <section className="membership-section" id="membership" data-page="cards" data-active={mobilePage === "cards" ? "true" : undefined}><div className="section-heading" data-reveal><div><span className="eyebrow">YOUR PRACTICE, YOUR PACE</span><h2>{t("membership")}</h2></div><p>{local("次卡、周期卡与私教套餐，按你的节奏选择。", "Class packs, passes and private programs for your own rhythm.")}</p></div><div className="product-grid">{data?.products.filter((product) => product.online_sale).slice(0, 6).map((product, index) => <article className="product-card" key={product.id} data-reveal data-reveal-delay={(index % 3) * 70}><span className="product-type">{product.category.toUpperCase()}</span><h3>{local(product.name, product.name_en)}</h3><div className="product-price"><strong>{money(product.price)}</strong><span>/ {product.total_sessions ? `${product.total_sessions} ${t("sessions")}` : t("unlimited")}</span></div><p>{product.validity_days} {t("validDays")}</p><button className="button button-outline" type="button" disabled={busy} onClick={() => requestOrder(product)}>{t("buy")}<Icon name="arrow" size={17}/></button></article>)}</div></section>

      <section className="me-page" data-page="me" data-active={mobilePage === "me" ? "true" : undefined}>
        <div className="section-heading"><div><span className="eyebrow">MY ACCOUNT</span><h2>{t("account")}</h2></div><p>{local("预约、会员卡与购卡记录都在这里。", "Bookings, membership cards and card orders live here.")}</p></div>
        {me ? mePanel() : <div className="me-signin"><p>{local("验证手机号后即可查看预约、会员卡与购卡记录。", "Verify your mobile number to see your bookings, cards and orders.")}</p><button className="button button-primary" type="button" onClick={() => setLoginOpen(true)}>{t("login")}<Icon name="arrow" size={17}/></button></div>}
      </section>
    </main>

    <footer className="public-footer"><div><span className="brand footer-brand"><BrandLogo/><strong>{data ? local(data.venue.name, data.venue.name_en) : "音昱 Wellness"}</strong></span><p>{data && local(data.venue.address, data.venue.address_en)}</p></div><div><a href={`tel:${data?.venue.phone}`}><Icon name="phone" size={17}/>{data?.venue.phone}</a><Link to="/admin"><Icon name="user" size={17}/>{t("staff")}</Link></div></footer>

    <nav className="mobile-bottom-nav" aria-label="Mobile">
      <button type="button" className={mobilePage === "home" ? "active" : ""} onClick={() => goPage("home")}><Icon name="home"/><span>{t("home")}</span></button>
      <button type="button" className={mobilePage === "schedule" ? "active" : ""} onClick={() => goPage("schedule")}><Icon name="calendar"/><span>{t("book")}</span></button>
      <button type="button" className={mobilePage === "guides" ? "active" : ""} onClick={() => goPage("guides")}><Icon name="users"/><span>{local("引导者", "Guides")}</span></button>
      <button type="button" className={mobilePage === "cards" ? "active" : ""} onClick={() => goPage("cards")}><Icon name="card"/><span>{local("卡课", "Cards")}</span></button>
      <button type="button" className={mobilePage === "me" ? "active" : ""} onClick={() => getToken("member") ? goPage("me") : setLoginOpen(true)}><Icon name="user"/><span>{t("account")}</span></button>
    </nav>

    {selected && <Modal title={t("details")} onClose={() => setSelected(null)}><div className="class-detail"><div className="class-detail-color" style={{ background: selected.course.color }}/><span className="class-category">{t(selected.course.course_type)}</span><h3>{local(selected.course.name, selected.course.name_en)}</h3><p>{local(selected.course.description, selected.course.description_en)}</p><dl><div><dt>{t("teacher")}</dt><dd>{local(selected.teacher.name, selected.teacher.name_en)}</dd></div><div><dt>{t("room")}</dt><dd>{local(selected.room.name, selected.room.name_en)}</dd></div><div><dt><Icon name="calendar" size={17}/></dt><dd>{selected.session_date} · {selected.start_time}–{selected.end_time}</dd></div><div><dt><Icon name="clock" size={17}/></dt><dd>{selected.course.duration_minutes} {t("minutes")}</dd></div></dl><div className="teacher-mini">{selected.teacher.image_url && <img src={selected.teacher.image_url} alt=""/>}<p>{local(selected.teacher.bio, selected.teacher.bio_en)}</p></div><button className={`button button-primary button-full ${selected.booked ? "is-booked" : ""}`} disabled={isPast(selected) || busy || (selected.available === 0 && !selected.booked)} type="button" onClick={() => selected.booked ? void cancelSessionBooking(selected) : requestBooking(selected)}>{isPast(selected) ? local("已结束", "Ended") : selected.booked ? local("已预约 · 点击取消", "Booked · tap to cancel") : selected.available === 0 ? t("full") : `${t("bookNow")} · ${selected.available} ${t("available")}`}</button></div></Modal>}

    {guideTeacher && <Modal title={local(guideTeacher.name, guideTeacher.name_en)} onClose={() => setGuideTeacher(null)}><div className="guide-detail">{guideTeacher.image_url && <img className="guide-detail-photo" src={guideTeacher.image_url} alt={local(guideTeacher.name, guideTeacher.name_en)}/>}<div className="guide-detail-body">{guideTeacher.specialties && <p className="teacher-specialty">{local(guideTeacher.specialties, guideTeacher.specialties_en)}</p>}<p>{local(guideTeacher.bio, guideTeacher.bio_en)}</p>{guideTeacher.name_en && <small>{guideTeacher.name_en}</small>}</div></div></Modal>}

    {loginOpen && <Modal title={t("login")} onClose={() => { setLoginOpen(false); setPendingSession(null); setPendingProduct(null); }}><form className="auth-form" onSubmit={login}><p>{local("首次登录会自动建立会员档案，验证码已自动发送。", "Your membership profile is created automatically on first sign-in. The verification code is sent automatically.")}</p><label>{t("phone")}<input required pattern="1[0-9]{10}" inputMode="numeric" value={phone} onChange={(event) => setPhone(event.target.value)}/></label><label>{t("code")}<div className="code-input"><input required inputMode="numeric" maxLength={6} value={code} onChange={(event) => setCode(event.target.value)}/><button className="button button-outline" type="button" disabled={busy || cooldown > 0} onClick={() => void sendCode()}>{cooldown > 0 ? `${cooldown}s` : t("sendCode")}</button></div></label>{devHint && <p className="dev-code">{devHint}</p>}<button className="button button-primary button-full" disabled={busy} type="submit">{busy ? t("loading") : t("submit")}</button></form></Modal>}

    {meOpen && <Modal title={`${local("你好", "Hello")}，${me?.member.name ?? ""}`} wide onClose={() => setMeOpen(false)}>{mePanel()}</Modal>}
    {confirmProduct && <Modal title={local("确认购卡申请", "Confirm card request")} onClose={() => { if (!busy) setConfirmProduct(null); }}><div className="logout-confirmation order-confirmation"><span className="logout-confirmation-icon"><Icon name="card" size={26}/></span><h3>{local(confirmProduct.name, confirmProduct.name_en)}</h3><div className="order-confirmation-details"><span>{money(confirmProduct.price)}</span><span>{confirmProduct.total_sessions ? local(`${confirmProduct.total_sessions} 次`, `${confirmProduct.total_sessions} sessions`) : local("不限次", "Unlimited")} · {local(`${confirmProduct.validity_days} 天有效`, `${confirmProduct.validity_days} days validity`)}</span></div><p>{local("提交后将生成待核销电子码。请到店支付并出示电子码，核销成功后会员卡才会开通；未核销前可取消申请。", "A pending redemption code will be generated. Pay in store and present the code; your card activates only after redemption. You may cancel before then.")}</p><div className="logout-confirmation-actions"><button className="button button-outline" type="button" disabled={busy} onClick={() => setConfirmProduct(null)}>{local("再想想", "Not now")}</button><button className="button button-primary" type="button" disabled={busy} onClick={() => void completeOrder(confirmProduct.id)}><Icon name="check" size={17}/>{busy ? local("提交中…", "Submitting…") : local("确认申请", "Confirm request")}</button></div></div></Modal>}
    {cancelOrderTarget && <Modal title={local("取消购卡申请", "Cancel card request")} onClose={() => { if (!busy) setCancelOrderTarget(null); }}><div className="logout-confirmation order-confirmation"><span className="logout-confirmation-icon"><Icon name="card" size={26}/></span><h3>{local(cancelOrderTarget.product_name || cancelOrderTarget.note, cancelOrderTarget.product_name_en)}</h3><p>{local(`取消后电子码 ${cancelOrderTarget.redemption_code || ""} 将立即失效，且不能恢复。确定取消这笔待核销申请吗？`, `Redemption code ${cancelOrderTarget.redemption_code || ""} will immediately become invalid and cannot be restored. Cancel this pending request?`)}</p><div className="logout-confirmation-actions"><button className="button button-outline" type="button" disabled={busy} onClick={() => setCancelOrderTarget(null)}>{local("保留申请", "Keep request")}</button><button className="button button-primary" type="button" disabled={busy} onClick={() => void cancelOrder()}>{busy ? local("取消中…", "Cancelling…") : local("确认取消", "Confirm cancellation")}</button></div></div></Modal>}
    {logoutOpen && <LogoutConfirm title={t("logout")} description={local("退出后需要重新验证手机号，才能查看预约、会员卡与购卡记录。", "Sign in with your mobile number again to view your bookings, membership and orders.")} cancelLabel={local("取消", "Cancel")} confirmLabel={local("确认退出", "Sign out")} onClose={() => setLogoutOpen(false)} onConfirm={logout}/>}
  </div>;
}
