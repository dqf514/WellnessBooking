import { useEffect, useRef, useState, type ReactNode } from "react";
import { monthLabel, monthStart, today as todayIso } from "@/lib/date";
import { WEEK_LABELS } from "@/lib/mobileI18n";
import type { Session, Teacher } from "@/types";
import { useMobile } from "./MobileContext";
import { monthCells, shiftMonth, splitSpecialties } from "./shared";

/** 底部弹层：遮罩点击、Esc 关闭，打开期间锁住页面滚动。 */
export function BottomSheet({ open, onClose, className = "", handle = true, children }: { open: boolean; onClose: () => void; className?: string; handle?: boolean; children: ReactNode }) {
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") closeRef.current(); };
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = overflow; };
  }, [open]);
  if (!open) return null;
  return <div className="m-sheet-mask" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}><div className={`m-sheet ${className}`} role="dialog" aria-modal="true">{handle && <span className="m-sheet-handle" aria-hidden="true"/>}{children}</div></div>;
}

/** 居中确认框：仿小程序的 wx.showModal —— 标题、内容、并排的取消 / 确定。 */
export function ConfirmDialog({ title, body, confirmLabel, cancelLabel, tone = "primary", busy = false, onConfirm, onCancel }: { title: string; body: ReactNode; confirmLabel: string; cancelLabel?: string | null; tone?: "primary" | "danger"; busy?: boolean; onConfirm: () => void; onCancel: () => void }) {
  const cancelRef = useRef(onCancel);
  cancelRef.current = onCancel;
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") cancelRef.current(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return <div className="m-dialog-mask" role="presentation" onClick={(event) => { if (event.target === event.currentTarget) onCancel(); }}><div className="m-dialog" role="alertdialog" aria-modal="true"><h3>{title}</h3><div className="m-dialog-body">{body}</div><div className={`m-dialog-actions ${cancelLabel ? "" : "is-single"}`}>{cancelLabel && <button className="m-dialog-btn" type="button" disabled={busy} onClick={onCancel}>{cancelLabel}</button>}<button className={`m-dialog-btn ${tone === "danger" ? "is-danger" : "is-primary"}`} type="button" disabled={busy} onClick={onConfirm}>{confirmLabel}</button></div></div></div>;
}

/** 课程介绍：点课程名从底部弹出。 */
export function CourseIntroSheet({ session, onClose }: { session: Session | null; onClose: () => void }) {
  const { mt, mpick } = useMobile();
  if (!session) return null;
  const intro = mpick(session.course.description, session.course.description_en);
  return <BottomSheet open onClose={onClose} className="m-course-sheet">
    <div className="m-course-intro-head">
      {session.course.image_url && <img className="m-course-intro-image" src={session.course.image_url} alt=""/>}
      <div className="m-course-intro-main">
        <strong className="m-course-intro-title">{mpick(session.course.name, session.course.name_en)}</strong>
        <span className="m-course-intro-meta">{mpick(session.teacher.name, session.teacher.name_en)} · {mpick(session.room.name, session.room.name_en)}</span>
        <span className="m-course-intro-meta">{session.start_time}–{session.end_time} · {session.course.duration_minutes} {mt("minutesUnit")}</span>
      </div>
    </div>
    <div className="m-course-teacher-row">{session.teacher.image_url && <img className="m-course-teacher-photo" src={session.teacher.image_url} alt={mpick(session.teacher.name, session.teacher.name_en)}/>}<strong>{mpick(session.teacher.name, session.teacher.name_en)}</strong></div>
    <p className="m-course-intro-text">{intro || mt("courseNoIntro")}</p>
    <button className="m-btn m-btn-ghost m-btn-block m-guide-close" type="button" onClick={onClose}>{mt("guidesClose")}</button>
  </BottomSheet>;
}

/** 引导者详情：头像、姓名、专长标签与简介。 */
export function GuideDetailSheet({ teacher, onClose }: { teacher: Teacher | null; onClose: () => void }) {
  const { mt, mpick } = useMobile();
  if (!teacher) return null;
  const name = mpick(teacher.name, teacher.name_en);
  const specialties = splitSpecialties(mpick(teacher.specialties, teacher.specialties_en));
  const bio = mpick(teacher.bio, teacher.bio_en);
  return <BottomSheet open onClose={onClose} className="m-guide-sheet">
    <div className="m-guide-head">
      {teacher.image_url ? <img className="m-guide-photo" src={teacher.image_url} alt=""/> : <span className="m-guide-photo m-guide-photo-empty">{name}</span>}
      <div className="m-guide-head-main"><strong className="m-guide-name">{name}</strong>{specialties.length > 0 && <div className="m-teacher-tags m-teacher-tags-wrap">{specialties.map((item) => <span className="m-tag" key={item}>{item}</span>)}</div>}</div>
    </div>
    {bio && <p className="m-tip-line">{bio}</p>}
    <button className="m-btn m-btn-ghost m-btn-block m-guide-close" type="button" onClick={onClose}>{mt("guidesClose")}</button>
  </BottomSheet>;
}

/** 自建月历：只能选今天及以后，上个月在当月禁用。 */
export function MonthPickerSheet({ open, value, onPick, onClose }: { open: boolean; value: string; onPick: (date: string) => void; onClose: () => void }) {
  const { mt, lang } = useMobile();
  const now = todayIso();
  const [month, setMonth] = useState(() => monthStart(value));
  useEffect(() => { if (open) setMonth(monthStart(value)); }, [open, value]);
  const canPrevious = month > monthStart(now);
  const title = monthLabel(Number(month.slice(0, 4)), Number(month.slice(5, 7)), lang === "en");
  return <BottomSheet open={open} onClose={onClose} className="m-cal-sheet">
    <div className="m-cal-head">
      <button type="button" className={`m-cal-arrow ${canPrevious ? "" : "is-off"}`} disabled={!canPrevious} onClick={() => setMonth(shiftMonth(month, -1))} aria-label={mt("schPrevMonth")}>‹</button>
      <strong className="m-cal-title">{title}</strong>
      <button type="button" className="m-cal-arrow" onClick={() => setMonth(shiftMonth(month, 1))} aria-label={mt("schNextMonth")}>›</button>
    </div>
    <div className="m-cal-week">{WEEK_LABELS[lang].map((label) => <span key={label}>{label}</span>)}</div>
    <div className="m-cal-grid">{monthCells(month).map((day, index) => (day ? <button key={day} type="button" className={`m-cal-cell ${day < now ? "is-off" : ""} ${day === now ? "is-today" : ""} ${day === value ? "is-on" : ""}`} disabled={day < now} onClick={() => onPick(day)}>{Number(day.slice(8))}</button> : <span className="m-cal-cell is-blank" key={`blank-${index}`}/>))}</div>
    <button className="m-btn m-btn-outline m-btn-block m-cal-cancel" type="button" onClick={onClose}>{mt("cancel")}</button>
  </BottomSheet>;
}
