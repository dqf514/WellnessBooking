export interface ReceiptPreviewOptions {
  header_title: string;
  header_subtitle: string;
  footer_note: string;
  show_logo: boolean;
  show_tax: boolean;
  show_signature: boolean;
  show_member: boolean;
  show_footer: boolean;
  show_receipt_no: boolean;
  show_note: boolean;
}

export interface ReceiptPreviewVenue {
  name: string;
  nameEn: string;
  address: string;
  phone: string;
  logoUrl: string;
}

/** 预览用的样例数据，与后台「预览当前排版」出图时保持一致。 */
const SAMPLE_AMOUNT = 1280;
// 样张按 6% 价内税率演示；实际小票的税率按入账类别取（见「系统设置 → 类别词典」）。
const SAMPLE_TAX_RATE = 6;
const sampleNet = Math.round((SAMPLE_AMOUNT / (1 + SAMPLE_TAX_RATE / 100)) * 100) / 100;
const sampleTax = Math.round((SAMPLE_AMOUNT - sampleNet) * 100) / 100;
const yuan = (value: number) => `¥${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const SAMPLE = { item: "团课十次卡", category: "团课", entry: "购卡", member: "示例会员", payment: "微信支付", operator: "前台小王", note: "示例备注", amount: yuan(SAMPLE_AMOUNT), net: yuan(sampleNet), tax: yuan(sampleTax), taxLabel: `增值税（${SAMPLE_TAX_RATE}%）`, receiptNo: "#1024", date: "2026-11-29", time: "14:32" };

const PINE = "#173f35";
const INK = "#243b33";
const MUTED = "#66776f";

function Row({ label, value, size = 8.5, labelColor = INK, valueColor = INK, strong = false, rule = true }: { label: string; value: string; size?: number; labelColor?: string; valueColor?: string; strong?: boolean; rule?: boolean }) {
  return <div className="receipt-row"><span className="receipt-row-label" style={{ fontSize: `${size}pt`, color: labelColor }}>{label}</span>{rule ? <span className="receipt-row-leader"/> : null}<span className="receipt-row-value" style={{ fontSize: `${size * (strong ? 1.25 : 1)}pt`, color: valueColor }}>{value}</span></div>;
}

function Logo({ venue, size }: { venue: ReceiptPreviewVenue; size: number }) {
  if (venue.logoUrl) return <img className="receipt-logo" src={venue.logoUrl} alt="" style={{ width: `${size}mm`, height: `${size}mm` }}/>;
  return <span className="receipt-logo-mark" style={{ width: `${size}mm`, height: `${size}mm`, fontSize: `${size * 0.34}mm` }}>YY</span>;
}

function Signature({ options }: { options: ReceiptPreviewOptions }) {
  if (!options.show_signature) return null;
  return <div className="receipt-signature"><span className="receipt-signature-label">签字 Signature：</span><span className="receipt-signature-line"/></div>;
}

function Footer({ options, venue }: { options: ReceiptPreviewOptions; venue: ReceiptPreviewVenue }) {
  return <>
    {options.show_footer && <div className="receipt-footer"><strong style={{ color: PINE }}>{venue.name}</strong><span>{venue.address}</span>{venue.phone ? <span>{venue.phone}</span> : null}</div>}
    {options.footer_note ? <p className="receipt-note">{options.footer_note}</p> : null}
  </>;
}

/** 小票样张：宽度与字号跟 PDF 里的 75mm 热敏纸一一对应，所见即所得。 */
export function ReceiptTemplatePreview({ template, options, venue }: { template: string; options: ReceiptPreviewOptions; venue: ReceiptPreviewVenue }) {
  const title = options.header_title || venue.name;
  const subtitle = options.header_subtitle || venue.nameEn;
  const item = SAMPLE.item;
  const detail = `${SAMPLE.category} · ${SAMPLE.entry}`;
  const meta = `${SAMPLE.date}  ${SAMPLE.time}`;
  if (template === "modern") return <div className="receipt-paper">
    {options.show_logo ? <div className="receipt-logo-wrap"><Logo venue={venue} size={11}/></div> : null}
    <div className="receipt-head-row"><strong style={{ fontSize: "13pt", color: PINE }}>{title}</strong><span style={{ fontSize: "7.5pt", color: MUTED }}>{subtitle}</span></div>
    <hr className="receipt-rule" style={{ borderTopWidth: "1.4mm" }}/>
    {options.show_receipt_no ? <div className="receipt-band"><strong style={{ fontSize: "8.5pt" }}>{"账单  BILL"}</strong><strong style={{ fontSize: "8.5pt" }}>{SAMPLE.receiptNo}</strong><span style={{ fontSize: "7.5pt", color: MUTED }}>{SAMPLE.date} {SAMPLE.time}</span></div> : null}
    <div className="receipt-section">{"入账明细"}</div>
    <Row label={item} value={SAMPLE.amount} size={10} labelColor={INK} valueColor={PINE} strong/>
    <p className="receipt-sub" style={{ fontSize: "7.5pt" }}>{detail}</p>
    <div className="receipt-kv">
      {options.show_member ? <div className="receipt-kv-cell"><span style={{ fontSize: "7.5pt", color: MUTED }}>{"客户姓名"}</span><span style={{ fontSize: "8.5pt" }}>{SAMPLE.member}</span></div> : null}
      <div className="receipt-kv-cell"><span style={{ fontSize: "7.5pt", color: MUTED }}>{"结账方式"}</span><span style={{ fontSize: "8.5pt" }}>{SAMPLE.payment}</span></div>
      {options.show_note ? <div className="receipt-kv-cell"><span style={{ fontSize: "7.5pt", color: MUTED }}>{"备注"}</span><span style={{ fontSize: "8.5pt" }}>{SAMPLE.note}</span></div> : null}
      <div className="receipt-kv-cell"><span style={{ fontSize: "7.5pt", color: MUTED }}>{"入账人"}</span><span style={{ fontSize: "8.5pt" }}>{SAMPLE.operator}</span></div>
    </div>
    <div className="receipt-total"><span style={{ fontSize: "9pt" }}>{"合计（已含税）"}</span><strong style={{ fontSize: "13pt" }}>{SAMPLE.amount}</strong></div>
    {options.show_tax ? <div className="receipt-tax"><div><span style={{ fontSize: "7.5pt", color: MUTED }}>{"去税金额"}</span><span style={{ fontSize: "8pt" }}>{SAMPLE.net}</span></div><div><span style={{ fontSize: "7.5pt", color: MUTED }}>{SAMPLE.taxLabel}</span><span style={{ fontSize: "8pt" }}>{SAMPLE.tax}</span></div></div> : null}
    <Signature options={options}/>
    <Footer options={options} venue={venue}/>
  </div>;
  if (template === "minimal") return <div className="receipt-paper">
    <div className="receipt-head-row"><strong style={{ fontSize: "11pt", color: INK }}>{"收据  RECEIPT"}</strong><span style={{ fontSize: "8pt", color: MUTED }}>{SAMPLE.receiptNo}</span></div>
    <p className="receipt-sub" style={{ fontSize: "7.5pt" }}>{meta}</p>
    <hr className="receipt-rule" style={{ borderTopWidth: "0.9mm", borderTopColor: INK }}/>
    <Row label={item} value={SAMPLE.amount} size={10} labelColor={INK} valueColor={INK} strong/>
    <p className="receipt-sub" style={{ fontSize: "7.5pt" }}>{detail}</p>
    <hr className="receipt-rule thin"/>
    {options.show_member ? <Row label={"客户"} value={SAMPLE.member} size={8.5}/> : null}
    <Row label={"支付"} value={SAMPLE.payment} size={8.5}/>
    {options.show_note ? <Row label={"备注"} value={SAMPLE.note} size={8}/> : null}
    <Row label={"经办"} value={SAMPLE.operator} size={8.5}/>
    <hr className="receipt-rule" style={{ borderTopWidth: "0.9mm", borderTopColor: INK }}/>
    <Row label={"合计"} value={SAMPLE.amount} size={11} labelColor={INK} valueColor={INK} strong rule={false}/>
    {options.show_tax ? <><Row label={"去税金额"} value={SAMPLE.net} size={8}/><Row label={SAMPLE.taxLabel} value={SAMPLE.tax} size={8}/></> : null}
    <Signature options={options}/>
    <Footer options={options} venue={venue}/>
  </div>;
  return <div className="receipt-paper">
    {options.show_logo ? <div className="receipt-logo-wrap"><Logo venue={venue} size={12}/></div> : null}
    <p className="receipt-center" style={{ fontSize: "12pt", color: PINE }}>{title}</p>
    {subtitle ? <p className="receipt-center" style={{ fontSize: "7.5pt", color: MUTED }}>{subtitle}</p> : null}
    <hr className="receipt-rule"/>
    {options.show_receipt_no ? <div className="receipt-head-row"><span style={{ fontSize: "7.5pt", color: MUTED }}>{"账单编号"} {SAMPLE.receiptNo}</span><span style={{ fontSize: "7.5pt", color: MUTED }}>{meta}</span></div> : null}
    <div className="receipt-section">{"入账明细"}</div>
    <Row label={item} value={SAMPLE.amount} size={9.5} labelColor={INK} valueColor={PINE} strong/>
    <p className="receipt-sub" style={{ fontSize: "7.5pt" }}>{detail}</p>
    <hr className="receipt-rule thin"/>
    {options.show_member ? <Row label={"客户姓名"} value={SAMPLE.member} size={8.5}/> : null}
    <Row label={"结账方式"} value={SAMPLE.payment} size={8.5}/>
    {options.show_note && SAMPLE.note ? <Row label={"备注"} value={SAMPLE.note} size={8}/> : null}
    <Row label={"入账人"} value={SAMPLE.operator} size={8.5}/>
    <hr className="receipt-rule thin"/>
    <Row label={"合计（已含税）"} value={SAMPLE.amount} size={10} labelColor={INK} valueColor={PINE} strong rule={false}/>
    {options.show_tax ? <><Row label={"去税金额"} value={SAMPLE.net} size={8}/><Row label={SAMPLE.taxLabel} value={SAMPLE.tax} size={8}/></> : null}
    <Signature options={options}/>
    <Footer options={options} venue={venue}/>
  </div>;
}
