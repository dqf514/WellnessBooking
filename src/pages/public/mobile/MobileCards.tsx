import { useEffect, useMemo, useState } from "react";
import { money } from "@/lib/date";
import type { Product } from "@/types";
import { mobileApi } from "./api";
import { useMobile } from "./MobileContext";
import { ConfirmDialog } from "./MobileSheets";
import { benefitLines } from "./shared";

function reason(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

/** 线上预约会员卡：提交后不扣款，到店出示电子码支付开卡。 */
export function MobileCards() {
  const { mt, mpick, bootstrap, requireLogin, pendingOrder, clearPendingOrder, refreshMe } = useMobile();
  const products = useMemo(() => bootstrap?.products ?? [], [bootstrap]);
  const [confirm, setConfirm] = useState<Product | null>(null);
  const [offline, setOffline] = useState(false);
  const [submitted, setSubmitted] = useState("");
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  function reserve(product: Product) {
    if (!requireLogin({ kind: "order", productId: product.id })) return;
    if (!product.online_sale || product.price > 5000) { setOffline(true); return; }
    setConfirm(product);
  }

  // 登录后续办：被登录拦下的那张卡，登录完直接弹确认框。
  useEffect(() => {
    if (!pendingOrder) return;
    const product = products.find((item) => item.id === pendingOrder);
    clearPendingOrder();
    if (product) reserve(product);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingOrder, products]);

  async function submit() {
    if (!confirm) return;
    setBusy(true);
    try {
      const order = await mobileApi.createOrder(confirm.id);
      setConfirm(null); setSubmitted(order.redemption_code ?? "");
      await refreshMe();
    } catch (error) { setConfirm(null); setFailure(reason(error, mt("errRequest"))); }
    finally { setBusy(false); }
  }

  return <div className="m-wrap">
    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("cardsTitle")}</strong><span className="m-card-sub">{mt("cardsSub")}</span></div>
      {!products.length ? <p className="m-empty">{mt("cardsEmpty")}</p> : products.map((product) => {
        const online = product.online_sale && product.price <= 5000;
        const benefits = benefitLines(product.benefits, mt);
        const description = mpick(product.description, product.description_en);
        return <div className="m-product" key={product.id}>
          <div className="m-product-head"><span className="m-product-name">{mpick(product.name, product.name_en)}</span><span className={`m-tag ${online ? "" : "m-tag-gray"}`}>{online ? mt("cardsOnline") : mt("cardsOffline")}</span></div>
          <div className="m-product-price"><span className="m-price-now">{money(product.price)}</span>{product.original_price > product.price && <span className="m-price-old">{money(product.original_price)}</span>}</div>
          <div className="m-product-meta">{product.total_sessions ? `${product.total_sessions} ${mt("unitSession")}` : mt("unlimited")} · {mt("validPeriod")} {product.validity_days} {mt("unitDay")}</div>
          {description && <div className="m-product-desc">{description}</div>}
          {benefits.map((line) => <div className="m-benefit" key={line}>· {line}</div>)}
          <button type="button" className="m-btn m-btn-primary m-btn-sm m-product-btn" disabled={busy} onClick={() => reserve(product)}>{mt("cardsApply")}</button>
        </div>;
      })}
    </section>

    <section className="m-card">
      <div className="m-card-head"><strong className="m-card-title">{mt("cardsGuide")}</strong></div>
      <p className="m-tip-line">{mt("cardsTip1")}</p>
      <p className="m-tip-line">{mt("cardsTip2")}</p>
      <p className="m-tip-line">{mt("cardsTip3")}</p>
      <p className="m-tip-line">{mt("cardsTip4")}</p>
    </section>

    {confirm && <ConfirmDialog title={mt("cardsSubmit")} busy={busy} cancelLabel={mt("cancel")} confirmLabel={mt("cardsSubmit")} onCancel={() => setConfirm(null)} onConfirm={() => void submit()} body={<p className="m-dialog-text">{mpick(confirm.name, confirm.name_en)}{"\n"}{money(confirm.price)}{"\n"}{mt("cardsSubmitBody")}</p>}/>}
    {offline && <ConfirmDialog title={mt("cardsCallFront")} confirmLabel={mt("guidesClose")} onCancel={() => setOffline(false)} onConfirm={() => setOffline(false)} body={<p className="m-dialog-text">{mt("cardsCallFrontBody")}</p>}/>}
    {submitted && <ConfirmDialog title={mt("cardsSubmitted")} confirmLabel={mt("guidesClose")} onCancel={() => setSubmitted("")} onConfirm={() => setSubmitted("")} body={<p className="m-dialog-text">{mt("meCode")} {submitted}{"\n"}{mt("cardsSubmittedBody")}</p>}/>}
    {failure && <ConfirmDialog title={mt("cardsSubmitFailed")} confirmLabel={mt("guidesClose")} onCancel={() => setFailure("")} onConfirm={() => setFailure("")} body={<p className="m-dialog-text">{failure}</p>}/>}
  </div>;
}
