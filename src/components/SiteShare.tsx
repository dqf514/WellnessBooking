import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { qrDataUrl } from "@/components/QrCode";
import { Icon, Modal, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { copyText } from "@/pages/public/mobile/shared";

/**
 * 桌面端页头的「手机扫码打开网站」二维码：常驻小码，点击弹出大码，
 * 可以复制链接或把二维码存成图片发到微信。手机版与电脑版是同一个网址，扫码后按视口自动进手机版。
 */
export function SiteShare({ onNotice }: { onNotice: (message: string, isError?: boolean) => void }) {
  const { local } = useLanguage();
  const [open, setOpen] = useState(false);
  const [image, setImage] = useState("");
  // 只取站点根地址：二维码不带 hash 与查询参数，扫码回到首页。
  const url = useMemo(() => `${window.location.origin}/`, []);
  useEffect(() => {
    let active = true;
    void qrDataUrl(url).then((dataUrl) => { if (active) setImage(dataUrl); }).catch(() => { /* 生成失败时按钮退回图标，仍可复制链接 */ });
    return () => { active = false; };
  }, [url]);
  async function copy() {
    const copied = await copyText(url);
    onNotice(copied ? local("链接已复制，可直接粘贴到微信发送", "Link copied. Paste it into WeChat to share.") : local("复制失败，请手动复制下方网址", "Could not copy. Please copy the address below."), !copied);
  }
  const hint = local("手机扫码打开网站", "Scan to open on your phone");
  return <>
    <button className="header-qr" type="button" onClick={() => setOpen(true)} aria-label={hint} title={hint}>{image ? <img src={image} alt=""/> : <Icon name="qr" size={22}/>}</button>
    {/* 弹层挂到 body：页头有 backdrop-filter，会给 position: fixed 的后代当包含块，留在页头里会被裁掉。 */}
    {open && createPortal(<Modal title={local("手机扫码打开网站", "Open on your phone")} onClose={() => setOpen(false)}>
      <div className="site-share">
        <div className="site-share-qr">{image ? <img src={image} alt={local("手机版网站二维码", "QR code for the mobile site")}/> : <Spinner/>}</div>
        <p>{local("用手机相机或微信扫一扫，打开手机版网站。", "Scan with your phone camera or WeChat to open the mobile site.")}</p>
        <code className="site-share-url">{url}</code>
        <div className="site-share-actions">
          <button className="button button-primary" type="button" onClick={() => void copy()}><Icon name="copy" size={17}/>{local("复制链接", "Copy link")}</button>
          {image && <a className="button button-outline" href={image} download="yinyu-wellness-qr.png"><Icon name="download" size={17}/>{local("保存二维码图片", "Save QR image")}</a>}
        </div>
      </div>
    </Modal>, document.body)}
  </>;
}
