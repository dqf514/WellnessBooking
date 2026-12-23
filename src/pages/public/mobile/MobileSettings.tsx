import { useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "@/components/UI";
import { SiteFooterMeta } from "@/components/SiteFooterMeta";
import { APP_VERSION } from "@/lib/changelog";
import { useMobile } from "./MobileContext";
import { ConfirmDialog } from "./MobileSheets";
import { copyText, mapHref } from "./shared";

export function MobileSettings() {
  const { mt, mpick, lang, setLang, bootstrap, signedIn, signOut, push, toast } = useMobile();
  const [signOutOpen, setSignOutOpen] = useState(false);
  const venue = bootstrap?.venue;
  const address = venue ? mpick(venue.address, venue.address_en) : "";
  const name = venue ? mpick(venue.name, venue.name_en) : "";
  const phone = venue?.phone ?? "";
  const href = venue ? mapHref(venue) : "";
  const env = /MicroMessenger/i.test(navigator.userAgent) ? mt("envWechat") : mt("envMobile");

  async function copyAddress() {
    if (!address) { toast(mt("toastNoAddress"), "error"); return; }
    const copied = await copyText(address);
    toast(copied ? mt("toastAddressCopied") : mt("errRequest"), copied ? "ok" : "error");
  }

  /** 导航：场馆登记了经纬度就打开地图，没有就复制地址让会员粘到地图软件里。 */
  async function openMap() {
    if (!address) { toast(mt("toastNoAddress"), "error"); return; }
    if (!href) { await copyAddress(); return; }
    window.open(href, "_blank", "noopener");
  }

  return <div className="m-wrap m-wrap-tab">
    <button type="button" className="m-card m-help-entry" onClick={() => push("usage")}>
      <span className="m-help-entry-icon"><Icon name="book" size={22}/></span>
      <span className="m-help-entry-copy"><strong>{mt("setGuideTitle")}</strong><small>{mt("setGuideSubtitle")}</small></span>
      <Icon name="chevron" size={18}/>
    </button>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("setVenueInfo")}</strong></div>
      <div className="m-setting-row" role="button" tabIndex={0} onClick={() => void openMap()} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void openMap(); } }}>
        <span className="m-setting-label-wrap"><Icon name="pin" size={16}/><span className="m-setting-label-text">{mt("address")}</span></span>
        <span className="m-setting-value"><span className="m-setting-text">{address || mt("notSet")}</span><span className="m-setting-action">{mt("navigate")}</span></span>
      </div>
      <a className="m-setting-row" href={phone ? `tel:${phone}` : undefined} onClick={(event) => { if (!phone) { event.preventDefault(); toast(mt("toastNoPhone"), "error"); } }}>
        <span className="m-setting-label-wrap"><Icon name="phone" size={16}/><span className="m-setting-label-text">{mt("setPhoneLabel")}</span></span>
        <span className="m-setting-value"><span className="m-setting-text">{phone || mt("notSet")}</span><span className="m-setting-action">{mt("call")}</span></span>
      </a>
      <div className="m-setting-row">
        <span className="m-setting-label-wrap"><Icon name="home" size={16}/><span className="m-setting-label-text">{mt("venue")}</span></span>
        <span className="m-setting-text">{name || mt("notSet")}</span>
      </div>
      <button type="button" className="m-text-button" onClick={() => void copyAddress()}>{mt("copyAddress")}</button>
    </section>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("language")}</strong></div>
      <div className="m-lang-row">
        <button type="button" className={`m-lang-option ${lang === "zh" ? "is-on" : ""}`} onClick={() => setLang("zh")}>{mt("languageZh")}</button>
        <button type="button" className={`m-lang-option ${lang === "en" ? "is-on" : ""}`} onClick={() => setLang("en")}>{mt("languageEn")}</button>
      </div>
    </section>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("setVersionTitle")}</strong></div>
      <div className="m-setting-row"><span className="m-setting-label">{mt("version")}</span><span className="m-setting-text">{APP_VERSION}</span></div>
      <div className="m-setting-row"><span className="m-setting-label">{mt("runtimeEnv")}</span><span className="m-setting-text">{env}</span></div>
    </section>

    {signedIn
      ? <button type="button" className="m-btn m-btn-danger m-btn-block" onClick={() => setSignOutOpen(true)}><Icon name="logout" size={16}/>{mt("meSignOut")}</button>
      : <button type="button" className="m-btn m-btn-primary m-btn-block" onClick={() => push("login", { kind: "tab", tab: "settings" })}><Icon name="user" size={16}/>{mt("signInPhone")}</button>}
    <Link className="m-staff-link" to="/admin">{mt("staffPortal")}</Link>
    <SiteFooterMeta className="m-footer-meta"/>

    {signOutOpen && <ConfirmDialog title={mt("modalSignOut")} tone="danger" cancelLabel={mt("cancel")} confirmLabel={mt("meSignOut")} onCancel={() => setSignOutOpen(false)} onConfirm={() => { setSignOutOpen(false); signOut(); }} body={<p className="m-dialog-text">{mt("modalSignOutBody")}</p>}/>}
  </div>;
}
