import { useEffect, useState, type FormEvent } from "react";
import { Field, Notice } from "@/components/AdminUI";
import { NumberInput } from "@/components/NumberInput";
import { RecycleDeleteButton } from "@/components/RecycleDeleteButton";
import { Badge, Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { setPaymentDictionary } from "@/lib/financeCopy";
import { useCan } from "@/lib/permissions";
import type { PaymentMethod } from "@/types";

interface PaymentForm { code: string; name: string; name_en: string; description: string; sort_order: string; active: boolean }
const blank: PaymentForm = { code: "", name: "", name_en: "", description: "", sort_order: "0", active: true };

export function PaymentMethodSettings() {
  const { admin: a, local } = useLanguage();
  const canWrite = useCan("settings.write");
  const [items, setItems] = useState<PaymentMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState<PaymentForm>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const result = await apiFetch<{ items: PaymentMethod[] }>("/api/admin/payment-methods");
      setItems(result.items);
      // 词典改完要同步到全局缓存，购卡、消课入账与财务页的下拉才会跟着更新。
      setPaymentDictionary(result.items);
    } catch (err) { setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);

  function openCreate() { setEditing(null); setForm({ ...blank, sort_order: String(items.length) }); setError(""); setMessage(""); setOpen(true); }
  function openEdit(row: PaymentMethod) { setEditing(row); setForm({ code: row.code, name: row.name, name_en: row.name_en, description: row.description, sort_order: String(row.sort_order), active: row.active }); setError(""); setMessage(""); setOpen(true); }
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const payload = { name: form.name, name_en: form.name_en, description: form.description, sort_order: Number(form.sort_order) || 0, active: form.active };
    try {
      await apiFetch(editing ? `/api/admin/payment-methods/${editing.id}` : "/api/admin/payment-methods", { method: editing ? "PATCH" : "POST", json: editing ? payload : { ...payload, code: form.code } });
      setOpen(false);
      setMessage(local(editing ? "结账方式已更新" : "结账方式已创建", editing ? "Payment method updated" : "Payment method created"));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }
  async function toggleActive(row: PaymentMethod) {
    setError("");
    try { await apiFetch(`/api/admin/payment-methods/${row.id}`, { method: "PATCH", json: { active: !row.active } }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : local("操作失败", "Action failed")); }
  }

  if (loading) return <Spinner/>;
  return <section className="settings-section">
    <div className="settings-action-row">
      <p>{a("结账方式决定购卡、私教消课入账与财务手动入账时可选的支付渠道，报表与导出也按它显示；新增渠道只要在这里加一条，不用改代码。「挂账」是欠款口径：钱还没收到，这类流水不计入现金实收。", "Payment methods are the channels offered when selling cards, posting PT revenue and entering manual finance entries; reports and exports use the same names. Adding a channel only takes one row here. “On account” means the money has not been received yet, so those entries are excluded from cash received.")}</p>
      {canWrite && <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus" size={17}/>{a("新建结账方式")}</button>}
    </div>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
    <div className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><th>{a("结账方式")}</th><th>{a("英文")}</th><th>{a("说明")}</th><th>{a("排序")}</th><th>{a("状态")}</th><th>{a("操作")}</th></tr></thead><tbody>{items.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.code}</small></td><td>{row.name_en || "—"}</td><td>{row.description || "—"}</td><td>{row.sort_order}</td><td><Badge tone={row.active ? "green" : "neutral"}>{row.active ? a("启用") : a("停用")}</Badge></td><td><div className="table-actions">{canWrite && <><button className="text-button" type="button" onClick={() => openEdit(row)}>{a("编辑")}</button><button className="text-button" type="button" onClick={() => void toggleActive(row)}>{row.active ? a("停用") : a("启用")}</button></>}{canWrite && <RecycleDeleteButton resource="payment-methods" id={row.id} label={`${row.name}（${row.code}）`} onDeleted={load}/>}</div></td></tr>)}</tbody></table></ResponsiveTable>{!items.length && <Empty>{a("还没有结账方式", "No payment methods yet")}</Empty>}</div>
    <p className="settings-hint">{a("提示：停用的方式不会出现在下拉里，但历史流水仍按原来的方式显示；已被流水用过的结账方式不能删除，只能停用。", "Tip: deactivated methods disappear from the dropdowns while past transactions keep their original method. A method already used by transactions cannot be deleted, only deactivated.")}</p>
    {open && <Modal title={editing ? a("编辑结账方式") : a("新建结账方式")} onClose={() => { if (!busy) setOpen(false); }}>
      {error && <Notice error message={error}/>}
      <form className="form-grid" onSubmit={save}>
        {!editing && <Field label={a("方式代码")} hint={a("小写字母、数字或下划线，创建后不可修改；流水与会员卡都按它识别", "Lowercase letters, digits or underscores. It cannot be changed later; transactions and member cards rely on it.")}><input required pattern="[a-z][a-z0-9_]{0,23}" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toLowerCase() })}/></Field>}
        <Field label={a("结账方式")}><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></Field>
        <Field label={a("英文名称")}><input value={form.name_en} onChange={(event) => setForm({ ...form, name_en: event.target.value })}/></Field>
        <Field label={a("排序编号")} hint={a("数字小的排在前面", "Lower numbers come first")}><NumberInput min={0} value={form.sort_order} onChange={(value) => setForm({ ...form, sort_order: value })}/></Field>
        <Field label={a("说明")} className="span-two"><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></Field>
        <label className="checkbox-label"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })}/>{a("启用该结账方式")}</label>
        <button className="button button-primary button-full" type="submit" disabled={busy}>{busy ? a("保存中…", "Saving…") : a("保存结账方式")}</button>
      </form>
    </Modal>}
  </section>;
}
