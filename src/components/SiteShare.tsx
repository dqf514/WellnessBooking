import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { qrDataUrl } from "@/components/QrCode";
import { Icon, Modal, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { copyText } from "@/pages/public/mobile/shared";

const MINI_PROGRAM_QR = "/api/public/miniprogram-qr.png";

export function SiteShare({ onNotice }: { onNotice: (message: string, isError?: boolean) => void }) {
  const { local } = useLanguage();
  const [open, setOpen] = useState(false);
  const [webImage, setWebImage] = useState("");
  const [miniProgram, setMiniProgram] = useState(true);
  const url = useMemo(() => `${window.location.origin}/`, []);
  const image = miniProgram ? MINI_PROGRAM_QR : webImage;

  useEffect(() => {
    let active = true;
    void qrDataUrl(url).then((dataUrl) => { if (active) setWebImage(dataUrl); }).catch(() => {});
    return () => { active = false; };
  }, [url]);

  async function copy() {
    const copied = await copyText(url);
    onNotice(copied ? local("网页链接已复制，可直接粘贴到微信发送", "Website link copied. Paste it into WeChat to share.") : local("复制失败，请手动复制下方网址", "Could not copy. Please copy the address below."), !copied);
  }

  const hint = miniProgram ? local("微信扫码打开小程序", "Open the mini program in WeChat") : local("手机扫码打开网站", "Scan to open on your phone");
  return <>
    <button className="header-qr" type="button" onClick={() => setOpen(true)} aria-label={hint} title={hint}>{image ? <img src={image} alt="" onError={() => setMiniProgram(false)}/> : <Icon name="qr" size={22}/>}</button>
    {open && createPortal(<Modal title={hint} onClose={() => setOpen(false)}>
      <div className="site-share">
        <div className="site-share-qr">{image ? <img src={image} alt={hint} onError={() => setMiniProgram(false)}/> : <Spinner/>}</div>
        <p>{miniProgram ? local("使用微信扫一扫，进入音昱 Wellness 小程序。", "Scan with WeChat to open Octave Wellness mini program.") : local("用手机相机或微信扫一扫，打开手机版网站。", "Scan with your phone camera or WeChat to open the mobile site.")}</p>
        <code className="site-share-url">{url}</code>
        <div className="site-share-actions">
          <button className="button button-primary" type="button" onClick={() => void copy()}><Icon name="copy" size={17}/>{local("复制网页链接", "Copy website link")}</button>
          {image && <a className="button button-outline" href={image} download={miniProgram ? "octave-miniprogram-qr.png" : "octave-web-qr.png"}><Icon name="download" size={17}/>{local("保存二维码图片", "Save QR image")}</a>}
        </div>
      </div>
    </Modal>, document.body)}
  </>;
}
