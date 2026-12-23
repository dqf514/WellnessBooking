import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { PhotoCropper } from "@/components/PhotoCropper";
import { Icon } from "@/components/UI";
import { money } from "@/lib/date";
import type { MKey } from "@/lib/mobileI18n";
import type { MemberBooking, Transaction } from "@/types";
import { mobileApi } from "./api";
import { useMobile, type MeSection } from "./MobileContext";
import { BottomSheet, ConfirmDialog } from "./MobileSheets";
import { useBookingActions } from "./MobileSessionRow";
import { benefitLines, bookingCopyText, bookingStatusLabel, canCancelBooking, cardRemainingText, cardStatusLabel, cardValidityText, copyText, courseTypeLabel, orderStatusLabel, upcomingBookings } from "./shared";

const TABS: { key: MeSection; label: MKey }[] = [{ key: "profile", label: "tabProfile" }, { key: "bookings", label: "tabBookings" }, { key: "cards", label: "tabCards" }, { key: "orders", label: "tabOrders" }];

function reason(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export function MobileMe() {
  const { mt, mpick, lang, me, signedIn, cutoff, meSection, setMeSection, push, requireLogin, signOut, toast, refreshMe, sessionsVersion, notifyChanged } = useMobile();
  const { requestCancel, dialogs } = useBookingActions();
  const [name, setName] = useState("");
  const [birthDate, setBirthDate] = useState("");
  const [busy, setBusy] = useState(false);
  const [cropFile, setCropFile] = useState<File | null>(null);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [cancelOrder, setCancelOrder] = useState<Transaction | null>(null);
  const [orderCode, setOrderCode] = useState<{ order: Transaction; url: string } | null>(null);
  const [currentCode, setCurrentCode] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newCode, setNewCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [history, setHistory] = useState<MemberBooking[]>([]);
  const [historyPage, setHistoryPage] = useState(1);
  const [historyPages, setHistoryPages] = useState(1);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [orders, setOrders] = useState<Transaction[]>([]);
  const [orderPage, setOrderPage] = useState(1);
  const [orderPages, setOrderPages] = useState(1);
  const [ordersBusy, setOrdersBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const historyRequest = useRef(0);
  const orderRequest = useRef(0);

  useEffect(() => { setName(me?.member.name ?? ""); setBirthDate(me?.member.birth_date ?? ""); }, [me]);
  useEffect(() => () => { if (orderCode) URL.revokeObjectURL(orderCode.url); }, [orderCode]);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const upcoming = useMemo(() => upcomingBookings(me?.bookings ?? []), [me]);
  const visibleCards = useMemo(() => (me?.cards ?? []).filter((card) => ["active", "pending", "frozen"].includes(card.display_status ?? "")), [me]);

  async function loadHistory(page: number, append = false) {
    const requestId = ++historyRequest.current;
    setHistoryBusy(true);
    try {
      const result = await mobileApi.bookings(page);
      if (requestId !== historyRequest.current) return;
      const upcomingIds = new Set(upcoming.map((booking) => booking.id));
      setHistory((current) => {
        const base = append ? current : [];
        const existing = new Set(base.map((booking) => booking.id));
        return [...base, ...result.items.filter((booking) => !upcomingIds.has(booking.id) && !existing.has(booking.id))];
      });
      setHistoryPage(result.page); setHistoryPages(result.pages);
    } catch (error) { toast(reason(error, mt("errRequest")), "error"); }
    finally { if (requestId === historyRequest.current) setHistoryBusy(false); }
  }

  async function loadOrders(page: number, append = false) {
    const requestId = ++orderRequest.current;
    setOrdersBusy(true);
    try {
      const result = await mobileApi.transactions(page);
      if (requestId !== orderRequest.current) return;
      const items = result.items.filter((order) => order.kind === "purchase" && order.redemption_code);
      setOrders((current) => {
        const base = append ? current : [];
        const existing = new Set(base.map((order) => order.id));
        return [...base, ...items.filter((order) => !existing.has(order.id))];
      });
      setOrderPage(result.page); setOrderPages(result.pages);
    } catch (error) { toast(reason(error, mt("errRequest")), "error"); }
    finally { if (requestId === orderRequest.current) setOrdersBusy(false); }
  }

  useEffect(() => {
    if (!signedIn) return;
    if (meSection === "bookings") void loadHistory(1);
    if (meSection === "orders") void loadOrders(1);
  }, [signedIn, meSection, sessionsVersion, me?.member.id]);

  if (!signedIn) return <div className="m-wrap m-wrap-tab m-me-guest"><section className="m-card"><p className="m-empty">{mt("meNotLogged")}</p><button className="m-btn m-btn-primary m-btn-block" type="button" onClick={() => push("login", { kind: "tab", tab: "me" })}><Icon name="user" size={17}/>{mt("signInPhone")}</button></section></div>;
  if (!me) return <div className="m-wrap m-wrap-tab"><p className="m-loading">{mt("loading")}</p></div>;

  const member = me.member;
  const photoUrl = member.photo_url;

  function pickFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) setCropFile(file);
  }

  async function uploadPhoto(file: File) {
    setCropFile(null); setBusy(true);
    try { await mobileApi.uploadPhoto(file); toast(mt("toastPhotoUpdated")); await refreshMe(); }
    catch (error) { toast(reason(error, mt("errUpload")), "error"); }
    finally { setBusy(false); }
  }

  async function removePhoto() {
    setBusy(true);
    try { await mobileApi.deletePhoto(); toast(mt("toastPhotoUpdated")); await refreshMe(); }
    catch (error) { toast(reason(error, mt("errRequest")), "error"); }
    finally { setBusy(false); }
  }

  async function saveProfile() {
    setBusy(true);
    try { await mobileApi.updateProfile(name, birthDate); toast(mt("toastSaved")); await refreshMe(); }
    catch (error) { toast(reason(error, mt("errRequest")), "error"); }
    finally { setBusy(false); }
  }

  async function copyBooking(booking: MemberBooking) {
    const copied = await copyText(bookingCopyText(booking, lang === "en"));
    toast(copied ? mt("copied") : mt("errRequest"), copied ? "ok" : "error");
  }

  async function addCalendar(booking: MemberBooking) {
    try { await mobileApi.calendar(booking.id); }
    catch (error) { toast(reason(error, mt("errRequest")), "error"); }
  }

  async function sendPhoneCode(purpose: "current" | "new") {
    const phone = purpose === "current" ? member.phone : newPhone;
    if (purpose === "new" && !/^1[0-9]{10}$/.test(phone)) { toast(mt("errorPhone"), "error"); return; }
    setBusy(true);
    try { await mobileApi.phoneCode(phone, purpose); toast(mt("toastCodeSent")); setCooldown(60); }
    catch (error) { toast(reason(error, mt("errRequest")), "error"); }
    finally { setBusy(false); }
  }

  async function submitPhone() {
    if (!/^1[0-9]{10}$/.test(newPhone)) { toast(mt("errorPhone"), "error"); return; }
    setBusy(true);
    try {
      await mobileApi.changePhone(newPhone, currentCode, newCode);
      setPhoneOpen(false); setCurrentCode(""); setNewPhone(""); setNewCode("");
      toast(mt("toastPhoneChanged")); await refreshMe();
    } catch (error) { toast(reason(error, mt("errRequest")), "error"); }
    finally { setBusy(false); }
  }

  async function openOrderCode(order: Transaction) {
    if (order.status !== "pending" || busy) return;
    setBusy(true);
    try { setOrderCode({ order, url: await mobileApi.orderCode(order.id) }); }
    catch (error) { toast(reason(error, mt("errQrFetch")), "error"); }
    finally { setBusy(false); }
  }

  async function confirmCancelOrder() {
    if (!cancelOrder) return;
    setBusy(true);
    try { await mobileApi.cancelOrder(cancelOrder.id); setCancelOrder(null); toast(mt("toastCancelled")); notifyChanged(); }
    catch (error) { setCancelOrder(null); toast(reason(error, mt("errRequest")), "error"); }
    finally { setBusy(false); }
  }

  return <div className="m-wrap m-wrap-tab">
    <div className="m-tabs" role="tablist">{TABS.map((item) => <button key={item.key} type="button" role="tab" aria-selected={meSection === item.key} className={`m-tab ${meSection === item.key ? "is-on" : ""}`} onClick={() => setMeSection(item.key)}>{mt(item.label)}</button>)}</div>

    {meSection === "profile" && <>
      <section className="m-card">
        <div className="m-profile-head">
          <button type="button" className="m-avatar-wrap" onClick={() => fileRef.current?.click()} aria-label={mt("meAvatarTip")}>
            {photoUrl ? <img className="m-avatar" src={photoUrl} alt=""/> : <span className="m-avatar m-avatar-empty">{mt("photo")}</span>}
            <span className="m-avatar-badge"><Icon name="camera" size={12}/></span>
          </button>
          <div className="m-profile-main">
            <strong className="m-profile-name">{member.name || mt("member")}</strong>
            <span className="m-profile-phone">{member.phone}</span>
            <span className="m-avatar-tip">{mt("meAvatarTip")}</span>
            {photoUrl && <button type="button" className="m-text-button" disabled={busy} onClick={() => void removePhoto()}>{mt("meRemovePhoto")}</button>}
          </div>
        </div>
        <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickFile}/>
        <div className="m-me-actions">
          <button type="button" className="m-me-action" onClick={() => setPhoneOpen(true)}><span className="m-me-action-icon"><Icon name="phone" size={22}/></span><span className="m-me-action-label">{mt("meChangePhone")}</span></button>
          <button type="button" className="m-me-action" onClick={() => { if (requireLogin({ kind: "page", page: "code" })) push("code"); }}><span className="m-me-action-icon"><Icon name="scan" size={22}/></span><span className="m-me-action-label">{mt("meCheckIn")}</span></button>
          <button type="button" className="m-me-action" onClick={() => setSignOutOpen(true)}><span className="m-me-action-icon"><Icon name="logout" size={22}/></span><span className="m-me-action-label">{mt("meSignOut")}</span></button>
        </div>
      </section>

      <section className="m-card">
        <div className="m-card-head"><strong className="m-card-title">{mt("meBasic")}</strong></div>
        <label className="m-field"><span className="m-field-label">{mt("meName")}</span><input className="m-input" value={name} placeholder={mt("meNamePlaceholder")} onChange={(event) => setName(event.target.value)}/></label>
        <label className="m-field"><span className="m-field-label">{mt("meBirth")}</span><input className="m-input" type="date" value={birthDate} onChange={(event) => setBirthDate(event.target.value)}/></label>
        <button className="m-btn m-btn-primary m-btn-block" type="button" disabled={busy} onClick={() => void saveProfile()}><Icon name="check" size={16}/>{mt("meSave")}</button>
      </section>

      <section className="m-card">
        <div className="m-card-head"><strong className="m-card-title">{mt("meVoucher")}</strong></div>
        {!me.vouchers.length ? <p className="m-empty">{mt("meNoVoucher")}</p> : me.vouchers.map((voucher) => <div className="m-list-item" key={voucher.id}>
          <div className="m-list-item-main">
            <span className="m-list-item-title">{voucher.note || mt("meVoucher")}</span>
            <span className="m-list-item-meta">{mt("remaining")} {voucher.remaining_sessions} / {voucher.total_sessions} {mt("unitSession")}</span>
            <span className="m-list-item-meta">{mt("validUntil")} {voucher.expires_on}</span>
          </div>
          <div className="m-list-item-side"><span className="m-tag">{courseTypeLabel(voucher.course_type, mt)}</span></div>
        </div>)}
      </section>
    </>}

    {meSection === "bookings" && <>
      <section className="m-card">
        <div className="m-card-head"><strong className="m-card-title">{mt("meUpcoming")}</strong><span className="m-card-sub">{upcoming.length} {mt("meCountUnit")}</span></div>
        {!upcoming.length ? <p className="m-empty">{mt("meNoUpcoming")}</p> : upcoming.map((booking) => {
          const cancellable = canCancelBooking(booking, cutoff);
          return <div className="m-list-item" key={booking.id}>
            <div className="m-list-item-main">
              <span className="m-list-item-title">{mpick(booking.course_name, booking.course_name_en)}</span>
              <span className="m-list-item-meta">{booking.session_date} {booking.start_time}–{booking.end_time}</span>
              <span className="m-list-item-meta">{mpick(booking.teacher_name, booking.teacher_name_en)} · {mpick(booking.room_name, booking.room_name_en)}</span>
              {booking.card_name && <span className="m-list-item-meta">{booking.card_name}</span>}
            </div>
            <div className="m-list-item-side">
              <span className="m-tag m-tag-blue">{bookingStatusLabel(booking.status, mt)}</span>
              <div className="m-side-btn">
                <button type="button" className="m-btn m-btn-outline m-btn-sm" onClick={() => void copyBooking(booking)}>{mt("copy")}</button>
                <button type="button" className={`m-btn m-btn-sm ${cancellable ? "m-btn-danger" : "m-btn-outline"}`} disabled={!cancellable} onClick={() => requestCancel(booking)}>{cancellable ? mt("cancel") : mt("schCancelNotAllowed")}</button>
                <button type="button" className="m-btn m-btn-ghost m-btn-sm" onClick={() => void addCalendar(booking)}>{mt("addCalendar")}</button>
              </div>
            </div>
          </div>;
        })}
      </section>

      <section className="m-card">
        <div className="m-card-head"><strong className="m-card-title">{mt("meHistory")}</strong><span className="m-card-sub">{history.length} {mt("meRecordUnit")}</span></div>
        {historyBusy && !history.length ? <p className="m-loading">{mt("loading")}</p> : !history.length ? <p className="m-empty">{mt("meNoHistory")}</p> : history.map((booking) => <div className="m-list-item" key={booking.id}>
          <div className="m-list-item-main">
            <span className="m-list-item-title">{mpick(booking.course_name, booking.course_name_en)}</span>
            <span className="m-list-item-meta">{booking.session_date} {booking.start_time}–{booking.end_time}</span>
            <span className="m-list-item-meta">{mpick(booking.teacher_name, booking.teacher_name_en)}</span>
          </div>
          <div className="m-list-item-side"><span className="m-tag m-tag-gray">{bookingStatusLabel(booking.status, mt)}</span></div>
        </div>)}
        {historyPage < historyPages && <button className="m-btn m-btn-outline m-btn-block m-more-btn" type="button" disabled={historyBusy} onClick={() => void loadHistory(historyPage + 1, true)}>{historyBusy ? mt("loading") : mt("meShowMore")}</button>}
      </section>
    </>}

    {meSection === "cards" && <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("meMyCards")}</strong><span className="m-card-sub">{visibleCards.length} {mt("meCardUnit")}</span></div>
      {!visibleCards.length ? <p className="m-empty">{mt("meNoCards")}</p> : visibleCards.map((card) => {
        const shared = card.member_id !== member.id;
        const benefits = benefitLines(card.benefits, mt);
        return <div className="m-card-item" key={card.id}>
          <div className="m-card-item-head"><span className="m-card-item-name">{mpick(card.product_name, card.product_name_en)}</span><span className={`m-tag ${card.display_status === "active" || card.status === "active" ? "" : "m-tag-gray"}`}>{cardStatusLabel(card, mt)}</span></div>
          <div className="m-card-item-meta">{cardRemainingText(card, mt)}{shared && <span className="m-tag m-tag-gray m-tag-inline">{mt("sharedCard")}</span>}</div>
          <div className="m-card-item-meta">{cardValidityText(card, mt)}</div>
          {card.shared_with?.length ? <div className="m-card-item-meta">{mt("sharedWith")}{card.shared_with.map((person) => person.name).join("、")}</div> : null}
          {benefits.length > 0 && <div className="m-card-item-meta">{mt("benefits")}：{benefits.join(" · ")}</div>}
        </div>;
      })}
      <button className="m-btn m-btn-outline m-btn-block m-more-btn" type="button" onClick={() => push("cards")}>{mt("meMoreCards")}</button>
    </section>}

    {meSection === "orders" && <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("meOrders")}</strong><span className="m-card-sub">{orders.length} {mt("meOrderUnit")}</span></div>
      {ordersBusy && !orders.length ? <p className="m-loading">{mt("loading")}</p> : !orders.length ? <p className="m-empty">{mt("meNoOrders")}</p> : orders.map((order) => <div className="m-list-item" key={order.id}>
        <div className="m-list-item-main">
          <span className="m-list-item-title">{mpick(order.product_name || order.note, order.product_name_en)}</span>
          <span className="m-list-item-meta">{money(order.amount)} · {order.occurred_at}</span>
          <span className="m-list-item-meta">{mt("meCode")} {order.redemption_code}</span>
        </div>
        <div className="m-list-item-side">
          <span className={`m-tag ${order.status === "pending" ? "m-tag-amber" : "m-tag-gray"}`}>{orderStatusLabel(order.status, mt)}</span>
          {order.status === "pending" && <div className="m-side-btn"><button type="button" className="m-btn m-btn-outline m-btn-sm" disabled={busy} onClick={() => void openOrderCode(order)}>{mt("meShowOrderCode")}</button><button type="button" className="m-btn m-btn-danger m-btn-sm" onClick={() => setCancelOrder(order)}>{mt("meCancelOrder")}</button></div>}
        </div>
      </div>)}
      {orderPage < orderPages && <button className="m-btn m-btn-outline m-btn-block m-more-btn" type="button" disabled={ordersBusy} onClick={() => void loadOrders(orderPage + 1, true)}>{ordersBusy ? mt("loading") : mt("meShowMore")}</button>}
      <button className="m-btn m-btn-outline m-btn-block m-more-btn" type="button" onClick={() => push("cards")}>{mt("meGoShopping")}</button>
    </section>}

    {cropFile && <PhotoCropper file={cropFile} onConfirm={(file) => void uploadPhoto(file)} onCancel={() => setCropFile(null)}/>}

    <BottomSheet open={phoneOpen} onClose={() => setPhoneOpen(false)} className="m-panel" handle={false}>
      <div className="m-panel-head"><strong className="m-panel-title">{mt("phoneTitle")}</strong><button type="button" className="m-panel-close" onClick={() => setPhoneOpen(false)}>{mt("phoneClose")}</button></div>
      <div className="m-panel-body">
        <div className="m-field"><span className="m-field-label">{mt("phoneStep1")} {member.phone}</span><div className="m-code-row"><input className="m-input m-input-code" inputMode="numeric" maxLength={6} value={currentCode} placeholder={mt("codePlaceholder")} onChange={(event) => setCurrentCode(event.target.value)}/><button type="button" className="m-btn m-btn-outline m-btn-sm m-code-btn" disabled={busy || cooldown > 0} onClick={() => void sendPhoneCode("current")}>{cooldown > 0 ? `${cooldown} ${mt("loginSeconds")}` : mt("codeGet")}</button></div></div>
        <label className="m-field"><span className="m-field-label">{mt("phoneStep2")}</span><input className="m-input" inputMode="numeric" maxLength={11} value={newPhone} placeholder={mt("phoneNewPlaceholder")} onChange={(event) => setNewPhone(event.target.value)}/></label>
        <div className="m-field"><span className="m-field-label">{mt("phoneNewCode")}</span><div className="m-code-row"><input className="m-input m-input-code" inputMode="numeric" maxLength={6} value={newCode} placeholder={mt("codePlaceholder")} onChange={(event) => setNewCode(event.target.value)}/><button type="button" className="m-btn m-btn-outline m-btn-sm m-code-btn" disabled={busy || cooldown > 0} onClick={() => void sendPhoneCode("new")}>{cooldown > 0 ? `${cooldown} ${mt("loginSeconds")}` : mt("codeGet")}</button></div></div>
        <button type="button" className="m-btn m-btn-primary m-btn-block" disabled={busy} onClick={() => void submitPhone()}>{mt("phoneSubmit")}</button>
      </div>
    </BottomSheet>

    {orderCode && <ConfirmDialog title={mt("meCode")} confirmLabel={mt("guidesClose")} onCancel={() => setOrderCode(null)} onConfirm={() => setOrderCode(null)} body={<div className="m-order-code"><img src={orderCode.url} alt={mt("meCode")}/><strong>{orderCode.order.redemption_code}</strong><p>{mpick(orderCode.order.product_name || orderCode.order.note, orderCode.order.product_name_en)}</p></div>}/>}
    {signOutOpen && <ConfirmDialog title={mt("modalSignOut")} tone="danger" cancelLabel={mt("cancel")} confirmLabel={mt("meSignOut")} onCancel={() => setSignOutOpen(false)} onConfirm={() => { setSignOutOpen(false); signOut(); }} body={<p className="m-dialog-text">{mt("modalSignOutBody")}</p>}/>}
    {cancelOrder && <ConfirmDialog title={mt("modalCancelOrder")} tone="danger" busy={busy} cancelLabel={mt("cancel")} confirmLabel={mt("meCancelOrder")} onCancel={() => setCancelOrder(null)} onConfirm={() => void confirmCancelOrder()} body={<p className="m-dialog-text">{mt("modalCancelOrderBody")}</p>}/>}
    {dialogs}
  </div>;
}
