import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/UI";
import { mobileApi } from "./api";
import { useMobile } from "./MobileContext";
import { PHONE_KEY, type Resume } from "./shared";

function reason(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** 手机号 + 短信验证码登录。登录成功后由 MobileSite 续办被拦下的操作。 */
export function MobileLogin({ resume }: { resume?: Resume }) {
  const { mt, bootstrap, completeLogin, toast } = useMobile();
  const [phone, setPhone] = useState(() => localStorage.getItem(PHONE_KEY) ?? "");
  const [code, setCode] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const sent = useRef("");
  const logoUrl = bootstrap?.venue.logo_url;

  async function sendCode() {
    if (!/^1[0-9]{10}$/.test(phone)) { setError(mt("loginErrorPhone")); return; }
    setBusy(true); setError("");
    try {
      const result = await mobileApi.sendCode(phone);
      sent.current = phone; setCooldown(60);
      // 验证码不由接口回显：短信通道没接时只提示去哪看日志。
      setMessage(result.dev_mode ? `${mt("loginCodeSent")}${mt("loginDevLogHint")}` : mt("loginCodeSent"));
    } catch (err) { setError(reason(err, mt("errRequest"))); }
    finally { setBusy(false); }
  }

  // 打开登录页时手机号合法就自动发一次验证码，省掉一次点击。
  useEffect(() => {
    if (sent.current === phone || !/^1[0-9]{10}$/.test(phone)) return;
    void sendCode();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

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
      <label className="m-field"><span className="m-field-label">{mt("loginPhone")}</span><input className="m-input" inputMode="numeric" maxLength={11} value={phone} placeholder={mt("loginPhonePlaceholder")} onChange={(event) => setPhone(event.target.value)}/></label>
      <div className="m-field">
        <span className="m-field-label">{mt("loginCodeLabel")}</span>
        <div className="m-code-row">
          <input className="m-input m-input-code" inputMode="numeric" maxLength={6} value={code} placeholder={mt("loginCodePlaceholder")} onChange={(event) => setCode(event.target.value)}/>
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
