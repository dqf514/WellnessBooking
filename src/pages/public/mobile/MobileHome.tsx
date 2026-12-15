import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/UI";
import { dateLabel, today as todayIso } from "@/lib/date";
import type { MemberBooking, Session } from "@/types";
import { mobileApi, type CarouselItem } from "./api";
import { useMobile } from "./MobileContext";
import { CourseIntroSheet } from "./MobileSheets";
import { SessionRow, useBookingActions } from "./MobileSessionRow";
import { canCancelBooking, upcomingBookings } from "./shared";

/** 首页轮播：自动播放 + 圆点 + 左右滑动，纯展示不跳转。 */
function Carousel({ items }: { items: CarouselItem[] }) {
  const [index, setIndex] = useState(0);
  const touch = useRef<number | null>(null);
  useEffect(() => {
    if (items.length < 2) return;
    const timer = window.setInterval(() => setIndex((value) => (value + 1) % items.length), 4500);
    return () => window.clearInterval(timer);
  }, [items.length]);
  if (!items.length) return null;
  const current = items[index % items.length];
  return <div className="m-carousel" onTouchStart={(event) => { touch.current = event.touches[0].clientX; }} onTouchEnd={(event) => {
    if (touch.current === null) return;
    const delta = event.changedTouches[0].clientX - touch.current;
    touch.current = null;
    if (Math.abs(delta) < 40) return;
    setIndex((value) => (delta < 0 ? (value + 1) % items.length : (value - 1 + items.length) % items.length));
  }}>
    <img className="m-carousel-image" src={current.url} alt={current.caption || ""}/>
    {current.caption && <span className="m-carousel-caption">{current.caption}</span>}
    {items.length > 1 && <div className="m-carousel-dots">{items.map((item, position) => <button key={item.id} type="button" className={position === index % items.length ? "is-on" : ""} aria-label={item.caption || String(position + 1)} onClick={() => setIndex(position)}/>)}</div>}
  </div>;
}

export function MobileHome() {
  const { mt, mpick, lang, carousel, me, signedIn, cutoff, sessionsVersion, goTab, push, setMeSection, requireLogin, toast } = useMobile();
  const [sessions, setSessions] = useState<Session[]>([]);
  const [loading, setLoading] = useState(true);
  const [course, setCourse] = useState<Session | null>(null);
  const { requestBook, requestCancel, dialogs } = useBookingActions();
  const today = todayIso();
  const upcoming = useMemo(() => upcomingBookings(me?.bookings ?? []).slice(0, 3), [me]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void mobileApi.sessions(today, today)
      .then((result) => { if (active) { setSessions(result.items); setLoading(false); } })
      .catch(() => { if (active) { setSessions([]); setLoading(false); } });
    return () => { active = false; };
  }, [today, sessionsVersion]);

  function openCode() { if (requireLogin({ kind: "page", page: "code" })) push("code"); }

  async function addCalendar(booking: MemberBooking) {
    try { await mobileApi.calendar(booking.id); }
    catch (error) { toast(error instanceof Error && error.message ? error.message : mt("errRequest"), "error"); }
  }

  return <div className="m-home">
    <Carousel items={carousel}/>
    <div className="m-wrap m-wrap-tab">
      <section className="m-card m-quick-card">
        <div className="m-quick-grid">
          <button type="button" className="m-quick-item" onClick={openCode}><span className="m-quick-icon"><Icon name="scan" size={23}/></span><span className="m-quick-label">{mt("homeCheckIn")}</span></button>
          <button type="button" className="m-quick-item" onClick={() => goTab("schedule")}><span className="m-quick-icon"><Icon name="calendar" size={23}/></span><span className="m-quick-label">{mt("homeReserve")}</span></button>
          <button type="button" className="m-quick-item" onClick={() => push("guides")}><span className="m-quick-icon"><Icon name="compass" size={23}/></span><span className="m-quick-label">{mt("homeGuides")}</span></button>
          <button type="button" className="m-quick-item" onClick={() => goTab("me")}><span className="m-quick-icon"><Icon name="user" size={23}/></span><span className="m-quick-label">{signedIn ? mt("homeMe") : mt("homeLogin")}</span></button>
        </div>
      </section>

      <section className="m-card">
        <div className="m-card-head"><strong className="m-card-title">{mt("homeToday")}</strong><span className="m-card-sub">{dateLabel(today, lang === "en")}</span></div>
        {loading ? <p className="m-loading">{mt("loading")}</p> : !sessions.length ? <p className="m-empty">{mt("homeNoSession")}</p> : <>
          {sessions.map((session) => <SessionRow key={session.id} session={session} onBook={requestBook} onCancel={requestCancel} onCourse={setCourse}/>)}
          <button className="m-btn m-btn-outline m-btn-block m-more-btn" type="button" onClick={() => goTab("schedule")}>{mt("homeViewSchedule")}</button>
        </>}
      </section>

      {signedIn && upcoming.length > 0 && <section className="m-card">
        <div className="m-card-head"><strong className="m-card-title">{mt("homeMyBookings")}</strong><button type="button" className="m-card-sub m-card-link" onClick={() => { setMeSection("bookings"); goTab("me"); }}>{mt("all")}</button></div>
        {upcoming.map((booking) => {
          const cancellable = canCancelBooking(booking, cutoff);
          return <div className="m-list-item" key={booking.id}>
            <div className="m-list-item-main">
              <span className="m-list-item-title">{mpick(booking.course_name, booking.course_name_en)}</span>
              <span className="m-list-item-meta">{booking.session_date} {booking.start_time}–{booking.end_time}</span>
              <span className="m-list-item-meta">{mpick(booking.teacher_name, booking.teacher_name_en)} · {mpick(booking.room_name, booking.room_name_en)}</span>
            </div>
            <div className="m-list-item-side">
              <button type="button" className={`m-btn m-btn-sm ${cancellable ? "m-btn-danger" : "m-btn-outline"}`} disabled={!cancellable} onClick={() => requestCancel(booking)}>{cancellable ? mt("cancel") : mt("schCancelNotAllowed")}</button>
              <button type="button" className="m-btn m-btn-ghost m-btn-sm m-side-secondary" onClick={() => void addCalendar(booking)}>{mt("addCalendar")}</button>
            </div>
          </div>;
        })}
      </section>}
    </div>
    <CourseIntroSheet session={course} onClose={() => setCourse(null)}/>
    {dialogs}
  </div>;
}
