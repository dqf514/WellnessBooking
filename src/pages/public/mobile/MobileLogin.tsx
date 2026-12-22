import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/UI";
import { mobileApi } from "./api";
import { useMobile } from "./MobileContext";
import { PHONE_KEY, readWechatPending, WECHAT_PENDING_KEY, type Resume, type WechatPending } from "./shared";

function reason(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** 手机网页通过微信小程序确认登录，也保留手机号 + 短信验证码。 */
export function MobileLogin({ resume }: { resume?: Resume }) {
  const { mt, bootstrap, completeLogin, toast } = useMobile();
  const [phone, setPhone] = useState(() => localStorage.getItem(PHONE_KEY) ?? "");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [wechatAvailable, setWechatAvailable] = useState(false);
  const [wechatBusy, setWechatBusy] = useState(false);
  const [wechatError, setWechatError] = useState("");
  const [challenge, setChallenge] = useState<WechatPending | null>(readWechatPending);
  const sent = useRef("");
  const logoUrl = bootstrap?.venue.logo_url;

  const clearWechat = useCallback(() => {
    sessionStorage.removeItem(WECHAT_PENDING_KEY);
    setChallenge(null);
    setWechatError("");
  }, []);

  const finishWechat = useCallback(async (token: string, memberPhone?: string) => {
    clearWechat();
    localStorage.setItem("wellness_member_token", token);
    if (memberPhone) localStorage.setItem(PHONE_KEY, memberPhone);
    toast(mt("loginSuccess"));
    await completeLogin(resume);
  }, [clearWechat, completeLogin, mt, resume, toast]);

  async function sendCode() {
    if (!/^1[0-9]{10}$/.test(phone)) { setError(mt("loginErrorPhone")); return; }
    setBusy(true); setError("");
    try {
      const result = await mobileApi.sendCode(phone);
      sent.current = phone; setCooldown(60);
      setMessage(result.dev_mode ? `${mt("loginCodeSent")}${mt("loginDevLogHint")}` : mt("loginCodeSent"));
    } catch (err) { setError(reason(err, mt("errRequest"))); }
    finally { setBusy(false); }
  }

  useEffect(() => {
    void mobileApi.appConfig().then((result) => setWechatAvailable(Boolean(result.wechat_login))).catch(() => {});
  }, []);

  // 打开登录页时手机号合法就自动发一次验证码，省掉一次点击。
  useEffect(() => {
    if (challenge || sent.current === phone || !/^1[0-9]{10}$/.test(phone)) return;
    void sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  useEffect(() => {
    const ticket = challenge?.ticket;
    if (!ticket) return;
    let active = true;
    let inFlight = false;
    const claim = async () => {
      if (inFlight) return;
      inFlight = true;
      try {
        const result = await mobileApi.claimWechatWeb(ticket);
        if (!active) return;
        if (result.status === "confirmed") {
          if (result.access_token) await finishWechat(result.access_token, result.member?.phone);
          else { clearWechat(); setWechatError(mt("errRequest")); }
        } else setWechatError("");
      } catch (err) {
        if (!active) return;
        const status = (err as { status?: number }).status;
        if (status && status >= 400 && status < 500) { clearWechat(); setWechatError(reason(err, mt("errRequest"))); }
        else setWechatError(mt("loginWechatRetry"));
      } finally { inFlight = false; }
    };
    void claim();
    const timer = window.setInterval(() => void claim(), 2500);
    const onVisible = () => { if (document.visibilityState === "visible") void claim(); };
    document.addEventListener("visibilitychange", onVisible);
    return () => { active = false; window.clearInterval(timer); document.removeEventListener("visibilitychange", onVisible); };
  }, [challenge?.ticket, clearWechat, finishWechat, mt]);

  async function startWechat() {
    if (wechatBusy) return;
    setWechatBusy(true); setWechatError(""); setError(""); setMessage("");
    try {
      const result = await mobileApi.startWechatWeb();
      const next = { ticket: result.ticket, launch_url: result.launch_url, resume };
      sessionStorage.setItem(WECHAT_PENDING_KEY, JSON.stringify(next));
      setChallenge(next);
      window.location.assign(result.launch_url);
    } catch (err) { setWechatError(reason(err, mt("errRequest"))); }
    finally { setWechatBusy(false); }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!/^1[0-9]{10}$/.test(phone)) { setError(mt("loginErrorPhone")); return; }
    if (!code.trim()) { setError(mt("loginErrorCode")); return; }
    setBusy(true); setError("");
    try {
      const result = await mobileApi.login(phone, code.trim());
      localStorage.setItem("wellness_member_token", result.access_token);
      localStorage.setItem(PHONE_KEY, phone);
      toast(mt("loginSuccess"));
      await completeLogin(resume);
    } catch (err) { setError(reason(err, mt("errRequest"))); }
    finally { setBusy(false); }
  }

  return <div className="m-wrap m-login-wrap">
    <div className="m-login-brand">{logoUrl && <img className="m-login-mark" src={logoUrl} alt=""/>}<strong className="m-login-logo">音昱 Wellness</strong></div>
    <p className="m-login-sub">{mt("loginSub")}</p>
    <form className="m-card" onSubmit={(event) => void submit(event)}>
      {(challenge || wechatAvailable) && <>
        {challenge ? <div className="m-wechat-panel" role="status" aria-live="polite">
          <strong>{mt("loginWechatPending")}</strong>
          <p>{mt("loginWechatPendingText")}</p>
          <a className="m-btn m-btn-wechat m-btn-block" href={challenge.launch_url}><Icon name="arrow" size={16}/>{mt("loginWechatOpen")}</a>
          <button type="button" className="m-text-button m-wechat-cancel" onClick={clearWechat}>{mt("loginWechatCancel")}</button>
        </div> : <>
          <button type="button" className="m-btn m-btn-wechat m-btn-block" disabled={wechatBusy} onClick={() => void startWechat()}><Icon name="user" size={16}/>{wechatBusy ? mt("loginWechatStarting") : mt("loginWechat")}</button>
          <p className="m-login-tip">{mt("loginWechatTip")}</p>
        </>}
        {wechatError && <p className="m-notice m-notice-error" role="alert">{wechatError}</p>}
        <div className="m-login-divider"><span>{mt("loginOtherWay")}</span></div>
      </>}
      <label className="m-field"><span className="m-field-label">{mt("loginPhone")}</span><input className="m-input" inputMode="numeric" autoComplete="tel" maxLength={11} value={phone} placeholder={mt("loginPhonePlaceholder")} onChange={(event) => setPhone(event.target.value)}/></label>
      <div className="m-field">
        <span className="m-field-label">{mt("loginCodeLabel")}</span>
        <div className="m-code-row">
          <input className="m-input m-input-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} placeholder={mt("loginCodePlaceholder")} onChange={(event) => setCode(event.target.value)}/>
          <button type="button" className="m-btn m-btn-outline m-code-btn" disabled={busy || cooldown > 0} onClick={() => void sendCode()}>{cooldown > 0 ? `${cooldown} ${mt("loginSeconds")}` : mt("loginGetCode")}</button>
        </div>
      </div>
      {message && <p className="m-notice">{message}</p>}
      {error && <p className="m-notice m-notice-error" role="alert">{error}</p>}
      <button className="m-btn m-btn-primary m-btn-block" type="submit" disabled={busy}><Icon name="user" size={16}/>{mt("loginSubmit")}</button>
      <p className="m-login-tip">{mt("loginTip")}</p>
    </form>
  </div>;
}
