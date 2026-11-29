import { useEffect, useState, type FormEvent } from "react";
import { Field, Notice } from "@/components/AdminUI";
import { Spinner } from "@/components/UI";
import { ReceiptTemplatePreview, type ReceiptPreviewOptions, type ReceiptPreviewVenue } from "@/components/ReceiptTemplatePreview";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, viewFile } from "@/lib/api";
import { useCan } from "@/lib/permissions";

interface ReceiptTemplate { id: string; name: string; description: string }
interface Settings { receipt_template: string; receipt_options: ReceiptOptions; receipt_templates: ReceiptTemplate[]; venue_name: string; venue_name_en: string; address: string; phone: string; logo_url: string }

interface ReceiptOptions extends ReceiptPreviewOptions {}

const TOGGLES: { key: keyof ReceiptOptions; zh: string; en: string }[] = [
  { key: "show_logo", zh: "显示品牌 Logo", en: "Show the brand logo" },
  { key: "show_receipt_no", zh: "显示小票编号与时间", en: "Show receipt number and time" },
  { key: "show_member", zh: "显示客户姓名", en: "Show the member name" },
  { key: "show_note", zh: "显示摘要（备注）", en: "Show the note" },
  { key: "show_tax", zh: "显示去税与增值税明细", en: "Show the net amount and VAT" },
  { key: "show_signature", zh: "显示签字栏", en: "Show the signature line" },
  { key: "show_footer", zh: "显示门店地址与电话", en: "Show the venue address and phone" },
];

export function ReceiptSettings() {
  const { admin: a, local } = useLanguage();
  const canWrite = useCan("settings.write");
  const [data, setData] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    void apiFetch<Settings>("/api/admin/settings").then((result) => setData(result)).catch((err) => setError(err.message));
  }, []);
  function patchOptions(patch: Partial<ReceiptOptions>) { setData((current) => current ? { ...current, receipt_options: { ...current.receipt_options, ...patch } } : current); }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!data) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const result = await apiFetch<Settings>("/api/admin/settings", { method: "PUT", json: { receipt_template: data.receipt_template, receipt_options: data.receipt_options } });
      setData(result);
      setMessage(a("小票模板设置已保存"));
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }
  async function preview() {
    if (!data) return;
    setError("");
    try {
      const query = new URLSearchParams({ template: data.receipt_template, options: JSON.stringify(data.receipt_options) });
      await viewFile(`/api/admin/settings/receipt-preview.pdf?${query.toString()}`, "staff", true);
    } catch (err) { setError(err instanceof Error ? err.message : local("预览失败", "Preview failed")); }
  }
  if (!data) return <Spinner/>;
  const venue: ReceiptPreviewVenue = { name: data.venue_name || "音昱 Wellness", nameEn: data.venue_name_en || "YINYU Wellness", address: data.address || "", phone: data.phone || "", logoUrl: data.logo_url || "" };
  return <form className="settings-section" onSubmit={save}>
    <section className="panel settings-panel"><header><h2>{a("小票版式")}</h2><p>{a("账单小票有三套现成版式，选一套作为默认；保存后财务流水里打印的账单小票都会按这套版式排版。", "Three ready-made layouts are available. Pick one as the default; every receipt printed from the finance ledger will use it.")}</p></header>
      <div className="receipt-templates">{data.receipt_templates.map((template) => <label className={`receipt-template${data.receipt_template === template.id ? " active" : ""}`} key={template.id}><span className="receipt-template-head"><input type="radio" name="receipt-template" value={template.id} checked={data.receipt_template === template.id} disabled={!canWrite} onChange={() => setData({ ...data, receipt_template: template.id })}/><strong>{template.name}</strong></span><p>{template.description}</p><ReceiptTemplatePreview template={template.id} options={data.receipt_options} venue={venue}/></label>)}</div>
      <p className="form-help"><button className="button button-secondary" type="button" disabled={busy} onClick={() => void preview()}>{a("预览当前排版", "Preview the layout")}</button> {a("上面三张样张与打印效果一致；这个按钮会在新标签页打开同样内容的大图，方便放大核对或直接打印。", "The samples above match the printed output; this button opens the same content larger in a new tab.")}</p>
    </section>
    <section className="panel settings-panel"><header><h2>{a("自定义抬头与留言")}</h2><p>{a("留空则使用场馆资料里的名称、地址与电话。", "Leave these blank to fall back to the venue name, address and phone.")}</p></header>
      <div className="form-grid">
        <Field label={a("抬头主标题")}><input value={data.receipt_options.header_title} disabled={!canWrite} placeholder={a("默认使用场馆中文名", "Defaults to the venue name")} onChange={(event) => patchOptions({ header_title: event.target.value })}/></Field>
        <Field label={a("抬头副标题")}><input value={data.receipt_options.header_subtitle} disabled={!canWrite} placeholder={a("默认使用场馆英文名", "Defaults to the venue name in English")} onChange={(event) => patchOptions({ header_subtitle: event.target.value })}/></Field>
        <Field label={a("底部留言")} hint={a("例如：感谢您的到访，祝您身心愉快", "For example: Thank you for visiting, see you soon")}><input value={data.receipt_options.footer_note} disabled={!canWrite} onChange={(event) => patchOptions({ footer_note: event.target.value })}/></Field>
      </div>
    </section>
    <section className="panel settings-panel"><header><h2>{a("内容显示")}</h2><p>{a("按需要开关小票上的各个信息块。", "Turn individual blocks on or off as needed.")}</p></header>
      <div className="toggle-list">{TOGGLES.map((item) => <label key={item.key}><input type="checkbox" checked={Boolean(data.receipt_options[item.key])} disabled={!canWrite} onChange={(event) => patchOptions({ [item.key]: event.target.checked } as Partial<ReceiptOptions>)}/>{a(item.zh, item.en)}</label>)}</div>
    </section>
    {canWrite && <button className="button button-primary" disabled={busy} type="submit">{busy ? a("保存中…") : a("保存小票设置")}</button>}
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
  </form>;
}
