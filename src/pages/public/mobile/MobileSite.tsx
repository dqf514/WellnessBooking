import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { UNAUTHORIZED_EVENT, getToken } from "@/lib/api";
import { mpick as pickText, mt as translate, type MobileLang } from "@/lib/mobileI18n";
import type { Bootstrap, MemberBooking, MemberMe } from "@/types";
import { mobileApi, type CarouselItem } from "./api";
import { MobileCards } from "./MobileCards";
import { MobileCode } from "./MobileCode";
import { MobileContext, type MeSection, type MobileValue } from "./MobileContext";
import { MobileGuides } from "./MobileGuides";
import { MobileHome } from "./MobileHome";
import { MobileLogin } from "./MobileLogin";
import { MobileMe } from "./MobileMe";
import { MobileNavBar } from "./MobileNavBar";
import { MobileSchedule } from "./MobileSchedule";
import { MobileSettings } from "./MobileSettings";
import { MobileTabBar } from "./MobileTabBar";
import { MobileUsageGuide } from "./MobileUsageGuide";
import { readWechatPending, type MobileTab, type Resume, type SubPage, type SubPageKey } from "./shared";
import "./mobile.css";

/**
 * 手机视口下的会员端：四个 tab + 带返回箭头的二级页，结构与交互照小程序来。
 * 页面栈放在内存里（不用真实路由），登录续办与浏览器后退都不会把会员带出站点。
 */
export function MobileSite() {
  const { language, setLanguage } = useLanguage();
  const lang: MobileLang = language === "en" ? "en" : "zh";
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null);
  const [carousel, setCarousel] = useState<CarouselItem[]>([]);
  const [cutoff, setCutoff] = useState(0);
  const [bookingNotices, setBookingNotices] = useState({ zh: "", en: "" });
  const [me, setMe] = useState<MemberMe | null>(null);
  const [signedIn, setSignedIn] = useState(() => Boolean(getToken("member")));
  const [sessionsVersion, setSessionsVersion] = useState(0);
  const [tab, setTab] = useState<MobileTab>("home");
  const [stack, setStack] = useState<SubPage[]>(() => {
    const pending = readWechatPending();
    return pending ? [{ key: "login", resume: pending.resume }] : [];
  });
  const [meSection, setMeSection] = useState<MeSection>("profile");
  const [pendingOrder, setPendingOrder] = useState<number | null>(null);
  const [notice, setNotice] = useState<{ message: string; tone: "ok" | "error" } | null>(null);
  const noticeTimer = useRef(0);
  const top = stack[stack.length - 1] ?? null;

  const mt = useCallback((key: Parameters<typeof translate>[0], vars?: Record<string, string | number>) => translate(key, lang, vars), [lang]);
  const mpick = useCallback((zh?: string | null, en?: string | null) => pickText(zh, en, lang), [lang]);
  const bookingNotice = (lang === "en" ? bookingNotices.en || bookingNotices.zh : bookingNotices.zh) || mt("bookingTips");

  const toast = useCallback((message: string, tone: "ok" | "error" = "ok") => {
    setNotice({ message, tone });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), 3200);
  }, []);

  const refreshMe = useCallback(async () => {
    if (!getToken("member")) { setMe(null); setSignedIn(false); return; }
    try { setMe(await mobileApi.me()); setSignedIn(true); }
    catch { /* 401 由下面的事件监听统一处理，其它错误保留旧资料 */ }
  }, []);

  const notifyChanged = useCallback(() => { void refreshMe(); setSessionsVersion((value) => value + 1); }, [refreshMe]);

  const goTab = useCallback((next: MobileTab) => { setTab(next); window.scrollTo(0, 0); }, []);
  const push = useCallback((key: SubPageKey, resume?: Resume) => { setStack((current) => [...current, { key, resume }]); window.scrollTo(0, 0); }, []);
  const pop = useCallback(() => { setStack((current) => current.slice(0, -1)); window.scrollTo(0, 0); }, []);

  const requireLogin = useCallback((resume?: Resume) => {
    if (signedIn) return true;
    push("login", resume);
    return false;
  }, [push, signedIn]);

  const completeLogin = useCallback(async (resume?: Resume) => {
    setStack((current) => current.filter((page) => page.key !== "login"));
    await refreshMe();
    if (!resume) { setTab("me"); window.scrollTo(0, 0); return; }
    if (resume.kind === "booking") {
      try { await mobileApi.book(resume.sessionId); toast(translate("toastBooked", lang)); notifyChanged(); }
      catch (error) { toast(error instanceof Error && error.message ? error.message : translate("errRequest", lang), "error"); }
      return;
    }
    if (resume.kind === "order") { setPendingOrder(resume.productId); setStack([{ key: "cards" }]); window.scrollTo(0, 0); return; }
    if (resume.kind === "page") { setStack([{ key: resume.page }]); window.scrollTo(0, 0); return; }
    setTab(resume.tab); window.scrollTo(0, 0);
  }, [lang, notifyChanged, refreshMe, toast]);

  const signOut = useCallback(() => {
    localStorage.removeItem("wellness_member_token");
    setMe(null); setSignedIn(false); setMeSection("profile");
    toast(translate("toastSignedOut", lang));
  }, [lang, toast]);

  const bookingMap = useMemo(() => {
    const map = new Map<number, MemberBooking>();
    (me?.bookings ?? []).forEach((booking) => { if (booking.status === "booked" || booking.status === "checked_in") map.set(booking.session_id, booking); });
    return map;
  }, [me]);

  // 首次访问按系统语言决定界面语言（只在会员没选过语言时生效）。
  useEffect(() => {
    if (localStorage.getItem("wellness_language") || !/^en/i.test(navigator.language || "")) return;
    setLanguage("en");
  }, [setLanguage]);

  useEffect(() => {
    void mobileApi.bootstrap().then(setBootstrap).catch(() => {});
    void mobileApi.carousel().then((result) => setCarousel(result.items ?? [])).catch(() => {});
    void mobileApi.appConfig().then((result) => { setCutoff(Number(result.cancel_cutoff_minutes || 0)); setBookingNotices({ zh: result.booking_notice_zh ?? "", en: result.booking_notice_en ?? "" }); }).catch(() => setCutoff(0));
  }, []);

  // 每次页面显示（切 tab / 进二级页 / 返回）与回到前台时重拉会员资料。
  useEffect(() => { void refreshMe(); }, [refreshMe, tab, stack.length]);
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === "visible") void refreshMe(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [refreshMe]);

  // 登录态失效：api.ts 统一派发事件，这里清资料、提示并回到登录页。
  useEffect(() => {
    const onUnauthorized = (event: Event) => {
      if ((event as CustomEvent).detail !== "member") return;
      setMe(null); setSignedIn(false);
      toast(translate("sessionExpired", lang), "error");
      setStack((current) => [...current.filter((page) => page.key !== "login"), { key: "login", resume: { kind: "tab", tab } }]);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [lang, tab, toast]);

  const value: MobileValue = {
    lang, setLang: setLanguage, mt, mpick, bootstrap, carousel, me, signedIn, cutoff, bookingNotice, bookingMap, sessionsVersion,
    refreshMe, notifyChanged, tab, top, goTab, push, pop, meSection, setMeSection, requireLogin, completeLogin, signOut,
    pendingOrder, clearPendingOrder: () => setPendingOrder(null), toast,
  };

  return <MobileContext.Provider value={value}>
    <div className="m-app">
      <MobileNavBar/>
      <main className="m-main">
        {top ? (top.key === "login" ? <MobileLogin resume={top.resume}/> : top.key === "code" ? <MobileCode/> : top.key === "cards" ? <MobileCards/> : top.key === "guides" ? <MobileGuides/> : <MobileUsageGuide/>) : tab === "home" ? <MobileHome/> : tab === "schedule" ? <MobileSchedule/> : tab === "me" ? <MobileMe/> : <MobileSettings/>}
      </main>
      <MobileTabBar/>
      {notice && <div className={`public-notice m-toast ${notice.tone === "error" ? "error" : ""}`} role={notice.tone === "error" ? "alert" : "status"} aria-live="polite"><span className="toast-icon"><Icon name={notice.tone === "error" ? "bell" : "check"} size={19}/></span><div className="toast-copy"><p>{notice.message}</p></div><button type="button" onClick={() => setNotice(null)} aria-label={mt("guidesClose")}><Icon name="close" size={17}/></button></div>}
    </div>
  </MobileContext.Provider>;
}
