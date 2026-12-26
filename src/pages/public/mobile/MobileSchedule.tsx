import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/UI";
import { addDays, dateLabel, monthEnd, monthStart, today as todayIso, weekStart } from "@/lib/date";
import { useSwipeNavigation } from "@/lib/useSwipeNavigation";
import type { Session } from "@/types";
import { mobileApi } from "./api";
import { useMobile } from "./MobileContext";
import { CourseIntroSheet, MonthPickerSheet } from "./MobileSheets";
import { SessionRow, useBookingActions } from "./MobileSessionRow";
import { dateBarCells, monthCells, shiftMonth } from "./shared";

type View = "day" | "week" | "month";
const VIEWS: { key: View; label: "schDay" | "schWeek" | "schMonth" }[] = [{ key: "day", label: "schDay" }, { key: "week", label: "schWeek" }, { key: "month", label: "schMonth" }];

export function MobileSchedule() {
  const { mt, lang, sessionsVersion } = useMobile();
  const now = todayIso();
  const [date, setDate] = useState(now);
  const [view, setView] = useState<View>("day");
  const [sessions, setSessions] = useState<Session[]>([]);
  const [courseType, setCourseType] = useState<"all" | "group" | "5d">("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [course, setCourse] = useState<Session | null>(null);
  const { requestBook, requestCancel, dialogs } = useBookingActions();
  const range = useMemo(() => {
    if (view === "week") { const start = weekStart(date); return { start, end: addDays(start, 6) }; }
    if (view === "month") return { start: monthStart(date), end: monthEnd(date) };
    return { start: date, end: date };
  }, [date, view]);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    void mobileApi.sessions(range.start, range.end)
      .then((result) => { if (active) { setSessions(result.items); setLoading(false); } })
      .catch((err) => { if (active) { setSessions([]); setError(err instanceof Error && err.message ? err.message : mt("errRequest")); setLoading(false); } });
    return () => { active = false; };
  }, [mt, range.end, range.start, sessionsVersion]);

  /** 整页左右滑：日视图换一天，周视图换一周，月视图换一月；都翻不到今天以前。 */
  function shift(direction: number) {
    if (view === "month") { const next = shiftMonth(date, direction); if (next >= monthStart(now)) setDate(next); return; }
    const next = addDays(date, direction * (view === "week" ? 7 : 1));
    if (next >= now) setDate(next);
  }
  const swipe = useSwipeNavigation(() => shift(-1), () => shift(1), { distance: 60, ratio: 1.4 });

  const visibleSessions = useMemo(() => courseType === "all" ? sessions : sessions.filter((session) => session.course.course_type === courseType), [courseType, sessions]);
  const byDate = useMemo(() => {
    const map = new Map<string, Session[]>();
    visibleSessions.forEach((session) => map.set(session.session_date, [...(map.get(session.session_date) ?? []), session]));
    return map;
  }, [visibleSessions]);
  const weekDays = useMemo(() => Array.from({ length: 7 }, (_, index) => addDays(weekStart(date), index)), [date]);
  const cells = useMemo(() => (view === "month" ? monthCells(date) : []), [date, view]);

  function openDay(day: string) { setDate(day); setView("day"); window.scrollTo(0, 0); }

  return <div className="m-wrap m-wrap-tab" {...swipe}>
    <div className="m-date-bar">
      <div className="m-date-scroll">
        {dateBarCells(date, lang === "en").map((cell) => <button key={cell.day} type="button" className={`m-date-cell ${cell.day === date ? "is-on" : ""}`} onClick={() => openDay(cell.day)}><span className="m-date-cell-label">{cell.labelKey ? mt(cell.labelKey) : cell.labelText}</span><span className="m-date-cell-day">{Number(cell.day.slice(8))}</span></button>)}
      </div>
      <button type="button" className="m-date-picker-btn" onClick={() => setCalendarOpen(true)} aria-label={mt("schPickDate")}><Icon name="calendar" size={20}/></button>
    </div>

    {/* H5 独有的周 / 月视图：小程序只有日视图，这里放在次要位置，默认仍是日。 */}
    <div className="m-segmented" role="tablist">{VIEWS.map((item) => <button key={item.key} type="button" role="tab" aria-selected={view === item.key} className={view === item.key ? "is-on" : ""} onClick={() => setView(item.key)}>{mt(item.label)}</button>)}</div>

    <div className="m-segmented m-course-tabs" role="tablist" aria-label="课程类别">{(["all", "group", "5d"] as const).map((value) => <button key={value} type="button" role="tab" aria-selected={courseType === value} className={courseType === value ? "is-on" : ""} onClick={() => setCourseType(value)}>{value === "all" ? mt("all") : value === "group" ? mt("typeGroup") : mt("typeFiveD")}</button>)}</div>

    {error && <p className="m-notice m-notice-error" role="alert">{error}</p>}
    {loading ? <p className="m-loading">{mt("loading")}</p> : view === "day" ? (!visibleSessions.length ? <p className="m-empty">{mt("schNoSession")}</p> : visibleSessions.map((session) => <section className="m-card" key={session.id}><SessionRow session={session} variant="schedule" onBook={requestBook} onCancel={requestCancel} onCourse={setCourse}/></section>))
      : view === "week" ? weekDays.map((day) => {
        const items = byDate.get(day) ?? [];
        return <section className="m-card" key={day}>
          <div className="m-card-head"><strong className="m-card-title">{dateLabel(day, lang === "en")}</strong><span className="m-card-sub">{items.length} {mt("schCountUnit")}</span></div>
          {items.length ? items.map((session) => <SessionRow key={session.id} session={session} variant="schedule" onBook={requestBook} onCancel={requestCancel} onCourse={setCourse}/>) : <p className="m-empty">{mt("schNoArrangement")}</p>}
        </section>;
      }) : <section className="m-card"><div className="m-month-grid">{cells.map((day, index) => {
        if (!day) return <span className="m-month-cell is-blank" key={`blank-${index}`}/>;
        const count = byDate.get(day)?.length ?? 0;
        const off = day < now;
        return <button key={day} type="button" className={`m-month-cell ${off ? "is-off" : ""} ${day === now ? "is-today" : ""} ${day === date ? "is-on" : ""}`} disabled={off} onClick={() => openDay(day)}><span className="m-month-day">{Number(day.slice(8))}</span><span className="m-month-count">{count ? `${count} ${mt("schCountUnit")}` : ""}</span></button>;
      })}</div></section>}

    <MonthPickerSheet open={calendarOpen} value={date} onPick={(day) => { setDate(day); setView("day"); setCalendarOpen(false); }} onClose={() => setCalendarOpen(false)}/>
    <CourseIntroSheet session={course} onClose={() => setCourse(null)}/>
    {dialogs}
  </div>;
}
