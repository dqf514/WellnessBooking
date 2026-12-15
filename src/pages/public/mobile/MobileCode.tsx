import { useState } from "react";
import { MemberCheckInPanel } from "@/components/CheckInPanels";
import { DynamicQrCode } from "@/components/QrCode";
import { Icon, Modal } from "@/components/UI";
import { useMobile } from "./MobileContext";

/** 到店签到：会员动态签到码 + 签到说明；扫课程码自助签到是 H5 独有的功能，放在次要位置。 */
export function MobileCode() {
  const { mt, signedIn, notifyChanged } = useMobile();
  const [scanOpen, setScanOpen] = useState(false);
  if (!signedIn) return <div className="m-wrap"><p className="m-empty">{mt("errSignInFirst")}</p></div>;
  return <div className="m-wrap m-code-wrap">
    <section className="m-card m-code-card">
      <strong className="m-card-title">{mt("codeTitle")}</strong>
      <span className="m-card-sub">{mt("codeTip")}</span>
      <DynamicQrCode endpoint="/api/public/me/check-in-code" tokenKind="member" title={mt("codeTitle")} description={mt("codeTip")}/>
      <button type="button" className="m-btn m-btn-ghost m-btn-block m-more-btn" onClick={() => setScanOpen(true)}><Icon name="scan" size={16}/>{mt("scanClassCode")}</button>
    </section>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("codeGuide")}</strong></div>
      <p className="m-tip-line">{mt("codeTip1")}</p>
      <p className="m-tip-line">{mt("codeTip2")}</p>
      <p className="m-tip-line">{mt("codeTip3")}</p>
      <p className="m-tip-line">{mt("codeTip4")}</p>
    </section>

    {scanOpen && <Modal title={mt("scanClassCode")} onClose={() => setScanOpen(false)}><MemberCheckInPanel initialMode="scan" onChecked={async () => { setScanOpen(false); notifyChanged(); }}/></Modal>}
  </div>;
}
