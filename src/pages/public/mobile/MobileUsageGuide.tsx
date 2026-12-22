import { Icon, type IconName } from "@/components/UI";
import type { MKey } from "@/lib/mobileI18n";
import { useMobile } from "./MobileContext";

const QUICK_STEPS: { icon: IconName; title: MKey; path: MKey; text: MKey }[] = [
  { icon: "user", title: "usageLoginTitle", path: "usageLoginPath", text: "usageLoginText" },
  { icon: "calendar", title: "usageBookTitle", path: "usageBookPath", text: "usageBookText" },
  { icon: "receipt", title: "usageManageTitle", path: "usageManagePath", text: "usageManageText" },
  { icon: "scan", title: "usageCheckinTitle", path: "usageCheckinPath", text: "usageCheckinText" },
  { icon: "card", title: "usageCardsTitle", path: "usageCardsPath", text: "usageCardsText" },
];

export function MobileUsageGuide() {
  const { mt, pop } = useMobile();
  const isWeChat = /MicroMessenger/i.test(navigator.userAgent);

  return <div className="m-wrap m-usage-guide">
    <section className="m-card m-usage-hero">
      <span className="m-usage-hero-icon"><Icon name="scan" size={26}/></span>
      <div><h2>{mt("usageIntroTitle")}</h2><p>{mt("usageIntro")}</p></div>
    </section>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("usageBasicTitle")}</strong></div>
      <ol className="m-usage-steps">{QUICK_STEPS.map((step, index) => <li className="m-usage-step" key={step.title}>
        <span className="m-usage-number">{index + 1}</span>
        <div className="m-usage-step-body"><strong><Icon name={step.icon} size={17}/>{mt(step.title)}</strong><span className="m-usage-path">{mt(step.path)}</span><p>{mt(step.text)}</p></div>
      </li>)}</ol>
    </section>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("usageWechatTitle")}</strong></div>
      <p className="m-usage-env">{mt(isWeChat ? "usageWechatNow" : "usageWechatLater")}</p>
      <div className="m-usage-save-block">
        <strong>{mt("usageFloatTitle")}</strong>
        <p className="m-usage-path">{mt("usageFloatAdd")}</p>
        <p>{mt("usageFloatOpen")}</p>
      </div>
      <div className="m-usage-save-block">
        <strong>{mt("usageFavoriteTitle")}</strong>
        <p className="m-usage-path">{mt("usageFavoriteAdd")}</p>
        <p>{mt("usageFavoriteOpen")}</p>
      </div>
      <p className="m-notice">{mt("usageSaveTip")}</p>
    </section>

    <button type="button" className="m-btn m-btn-primary m-btn-block" onClick={pop}>{mt("usageBack")}</button>
  </div>;
}
