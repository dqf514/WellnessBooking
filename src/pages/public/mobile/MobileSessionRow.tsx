import { useState } from "react";
import { dateLabel } from "@/lib/date";
import type { MemberBooking, Session } from "@/types";
import { mobileApi } from "./api";
import { useMobile } from "./MobileContext";
import { ConfirmDialog } from "./MobileSheets";
import { bookingButtonState } from "./shared";

function reason(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/**
 * 预约与取消的共用动作：先弹确认框再提交，成功提示并让课表与会员资料重拉。
 * 首页、课表、我的预约各调一次，把返回的 dialogs 渲染在页面末尾即可。
 */
export function useBookingActions() {
  const { mt, mpick, lang, bookingNotice, requireLogin, toast, notifyChanged } = useMobile();
  const [booking, setBooking] = useState<Session | null>(null);
  const [cancelling, setCancelling] = useState<MemberBooking | null>(null);
  const [failure, setFailure] = useState<{ title: string; message: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function book(sessionId: number) {
    setBusy(true);
    try { await mobileApi.book(sessionId); setBooking(null); toast(mt("toastBooked")); notifyChanged(); }
    catch (error) { setBooking(null); setFailure({ title: mt("modalBookFailed"), message: reason(error, mt("errRequest")) }); }
    finally { setBusy(false); }
  }

  async function cancel(bookingId: number) {
    setBusy(true);
    try { await mobileApi.cancelBooking(bookingId); setCancelling(null); toast(mt("toastCancelled")); notifyChanged(); }
    catch (error) { setCancelling(null); setFailure({ title: mt("modalCancelFailed"), message: reason(error, mt("errRequest")) }); }
    finally { setBusy(false); }
  }

  /** 未登录时跳登录页并记下这节课，登录成功后自动续办。 */
  function requestBook(session: Session) {
    if (!requireLogin({ kind: "booking", sessionId: session.id })) return;
    setBooking(session);
  }

  const dialogs = <>
    {booking && <ConfirmDialog title={mt("modalConfirmBooking")} busy={busy} cancelLabel={mt("cancel")} confirmLabel={mt("modalConfirmBooking")} onCancel={() => setBooking(null)} onConfirm={() => void book(booking.id)} body={<p className="m-dialog-text">{mpick(booking.course.name, booking.course.name_en)}{"\n"}{dateLabel(booking.session_date, lang === "en")} {booking.start_time}–{booking.end_time}{"\n\n"}{bookingNotice}</p>}/>}
    {cancelling && <ConfirmDialog title={mt("modalCancelBooking")} tone="danger" busy={busy} cancelLabel={mt("cancel")} confirmLabel={mt("modalCancelBooking")} onCancel={() => setCancelling(null)} onConfirm={() => void cancel(cancelling.id)} body={<p className="m-dialog-text">{mt("modalCancelBookingBody")}</p>}/>}
    {failure && <ConfirmDialog title={failure.title} confirmLabel={mt("guidesClose")} onCancel={() => setFailure(null)} onConfirm={() => setFailure(null)} body={<p className="m-dialog-text">{failure.message}</p>}/>}
  </>;

  return { requestBook, requestCancel: (target: MemberBooking) => setCancelling(target), busy, dialogs };
}

/** 首页与课表共用的一行课程：左边信息、右边五态按钮。 */
export function SessionRow({ session, variant = "home", onBook, onCancel, onCourse }: { session: Session; variant?: "home" | "schedule"; onBook: (session: Session) => void; onCancel: (booking: MemberBooking) => void; onCourse?: (session: Session) => void }) {
  const { mt, mpick, bookingMap, cutoff } = useMobile();
  const booking = bookingMap.get(session.id);
  const state = bookingButtonState(session, booking, cutoff);
  const title = mpick(session.course.name, session.course.name_en);
  const teacher = mpick(session.teacher.name, session.teacher.name_en);
  const room = mpick(session.room.name, session.room.name_en);
  const seats = `${mt("seatsLeft")} ${session.available} / ${session.capacity}`;
  return <div className="m-list-item">
    <div className="m-list-item-main">
      <div className="m-course-name-row">{session.teacher.image_url && <img className="m-course-teacher-thumb" src={session.teacher.image_url} alt={teacher}/>} {onCourse ? <button type="button" className="m-list-item-title m-list-item-title-link" onClick={() => onCourse(session)}>{title}</button> : <span className="m-list-item-title">{title}</span>}</div>
      <span className="m-list-item-meta">{variant === "home" ? `${session.start_time}–${session.end_time} · ${teacher} · ${room}` : `${session.start_time}–${session.end_time} · ${teacher}`}</span>
      <span className="m-list-item-meta">{variant === "home" ? seats : `${room} · ${seats}`}</span>
    </div>
    <div className="m-list-item-side">
      <button type="button" className={`m-btn m-btn-${state.tone} m-btn-sm`} disabled={state.disabled} onClick={() => (state.kind === "cancel" && booking ? onCancel(booking) : onBook(session))}>{mt(state.label)}</button>
    </div>
  </div>;
}
