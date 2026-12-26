import { useEffect, useState, type FormEvent } from "react";
import { Field, Notice } from "@/components/AdminUI";
import { NumberInput } from "@/components/NumberInput";
import { RecycleDeleteButton } from "@/components/RecycleDeleteButton";
import { Badge, Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { setCategoryDictionary } from "@/lib/financeCopy";
import { setCourseTypeDictionary } from "@/lib/courseTypeDictionary";
import { useCan } from "@/lib/permissions";
import type { CourseCategory, TransactionCategory } from "@/types";

interface CategoryForm { code: string; name: string; name_en: string; tax_rate: string; description: string; sort_order: string; active: boolean }
const blank: CategoryForm = { code: "", name: "", name_en: "", tax_rate: "6", description: "", sort_order: "0", active: true };

export function CategoryDictionarySettings() {
  const { admin: a, local } = useLanguage();
  const canWrite = useCan("settings.write");
  const [items, setItems] = useState<TransactionCategory[]>([]);
  const [courseItems, setCourseItems] = useState<CourseCategory[]>([]);
  const [courseOpen, setCourseOpen] = useState(false);
  const [courseEditing, setCourseEditing] = useState<CourseCategory | null>(null);
  const [courseForm, setCourseForm] = useState<CategoryForm>(blank);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<TransactionCategory | null>(null);
  const [form, setForm] = useState<CategoryForm>(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function load() {
    try {
      const result = await apiFetch<{ items: TransactionCategory[] }>("/api/admin/transaction-categories");
      setItems(result.items);
      // 词典改完要同步到全局缓存，财务页与产品页的下拉才会跟着更新。
      setCategoryDictionary(result.items);
    } catch (err) { setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); void loadCourseTypes(); }, []);

  async function loadCourseTypes() {
    try {
      const result = await apiFetch<{ items: CourseCategory[] }>("/api/admin/course-categories");
      setCourseItems(result.items);
      setCourseTypeDictionary(result.items);
    } catch (err) { setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); }
  }
  function openCourseCreate() { setCourseEditing(null); setCourseForm({ ...blank, sort_order: String(courseItems.length) }); setError(""); setCourseOpen(true); }
  function openCourseEdit(row: CourseCategory) { setCourseEditing(row); setCourseForm({ code: row.code, name: row.name, name_en: row.name_en, tax_rate: "6", description: row.description, sort_order: String(row.sort_order), active: row.active }); setError(""); setCourseOpen(true); }
  async function saveCourseType(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const payload = { name: courseForm.name, name_en: courseForm.name_en, description: courseForm.description, sort_order: Number(courseForm.sort_order) || 0, active: courseForm.active };
    try {
      await apiFetch(courseEditing ? `/api/admin/course-categories/${courseEditing.id}` : "/api/admin/course-categories", { method: courseEditing ? "PATCH" : "POST", json: courseEditing ? payload : { ...payload, code: courseForm.code } });
      setCourseOpen(false); setMessage(local("课程类别已保存", "Course category saved")); await loadCourseTypes();
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }

  function openCreate() { setEditing(null); setForm({ ...blank, sort_order: String(items.length) }); setError(""); setMessage(""); setOpen(true); }
  function openEdit(row: TransactionCategory) { setEditing(row); setForm({ code: row.code, name: row.name, name_en: row.name_en, tax_rate: String(row.tax_rate), description: row.description, sort_order: String(row.sort_order), active: row.active }); setError(""); setMessage(""); setOpen(true); }
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError("");
    const payload = { name: form.name, name_en: form.name_en, tax_rate: Number(form.tax_rate), description: form.description, sort_order: Number(form.sort_order) || 0, active: form.active };
    try {
      await apiFetch(editing ? `/api/admin/transaction-categories/${editing.id}` : "/api/admin/transaction-categories", { method: editing ? "PATCH" : "POST", json: editing ? payload : { ...payload, code: form.code } });
      setOpen(false);
      setMessage(local(editing ? "类别已更新" : "类别已创建", editing ? "Category updated" : "Category created"));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }
  async function toggleActive(row: TransactionCategory) {
    setError("");
    try { await apiFetch(`/api/admin/transaction-categories/${row.id}`, { method: "PATCH", json: { active: !row.active } }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : local("操作失败", "Action failed")); }
  }

  if (loading) return <Spinner/>;
  return <section className="settings-section">
    <div className="settings-action-row">
      <p>{a("入账类别决定财务入账、卡课产品与小票上的分类名称；税率按类别维护，入账时按当时的税率算税并写入流水，之后改税率不影响历史小票。", "Categories drive the labels used in finance entries, card products and receipts. The tax rate is maintained per category and snapshotted into each transaction when it is posted, so later changes never alter past receipts.")}</p>
      {canWrite && <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus" size={17}/>{a("新建类别")}</button>}
    </div>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
    <div className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><th>{a("入账类别")}</th><th>{a("英文")}</th><th>{a("税率")}</th><th>{a("说明")}</th><th>{a("排序")}</th><th>{a("状态")}</th><th>{a("操作")}</th></tr></thead><tbody>{items.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.code}</small></td><td>{row.name_en || "—"}</td><td>{row.tax_rate}%</td><td>{row.description || "—"}</td><td>{row.sort_order}</td><td><Badge tone={row.active ? "green" : "neutral"}>{row.active ? a("启用") : a("停用")}</Badge></td><td><div className="table-actions">{canWrite && <><button className="text-button" type="button" onClick={() => openEdit(row)}>{a("编辑")}</button><button className="text-button" type="button" onClick={() => void toggleActive(row)}>{row.active ? a("停用") : a("启用")}</button></>}{canWrite && <RecycleDeleteButton resource="transaction-categories" id={row.id} label={`${row.name}（${row.code}）`} onDeleted={load}/>}</div></td></tr>)}</tbody></table></ResponsiveTable>{!items.length && <Empty>{a("还没有入账类别", "No categories yet")}</Empty>}</div>
    <p className="settings-hint">{a("提示：停用的类别不会出现在财务与产品的下拉里，但历史流水仍按原来的类别显示；已被产品或流水引用的类别不能删除，只能停用。", "Tip: deactivated categories disappear from the finance and product dropdowns while past transactions keep their original category. A category already used by products or transactions cannot be deleted, only deactivated.")}</p>
    <section className="settings-section">
      <div className="settings-action-row"><div><h2>{a("课程类别")}</h2><p>{a("课程库、排课、预约与套餐权益使用这套类别；默认已包含团课、私教、评估、工作坊、培训课、企业课和 5D 课程。", "Class types used by the course library, scheduling, bookings and card benefits, including 5D courses.")}</p></div>{canWrite && <button className="button button-outline" type="button" onClick={openCourseCreate}><Icon name="plus" size={17}/>{a("新建课程类别")}</button>}</div>
      <div className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><th>{a("课程类别")}</th><th>{a("英文")}</th><th>{a("说明")}</th><th>{a("排序")}</th><th>{a("状态")}</th><th>{a("操作")}</th></tr></thead><tbody>{courseItems.map((row) => <tr key={row.id}><td><strong>{row.name}</strong><small>{row.code}</small></td><td>{row.name_en || "—"}</td><td>{row.description || "—"}</td><td>{row.sort_order}</td><td><Badge tone={row.active ? "green" : "neutral"}>{row.active ? a("启用") : a("停用")}</Badge></td><td>{canWrite && <button className="text-button" type="button" onClick={() => openCourseEdit(row)}>{a("编辑")}</button>}</td></tr>)}</tbody></table></ResponsiveTable></div>
    </section>
    {courseOpen && <Modal title={courseEditing ? a("编辑课程类别") : a("新建课程类别")} onClose={() => { if (!busy) setCourseOpen(false); }}><form className="form-grid" onSubmit={saveCourseType}>{!courseEditing && <Field label={a("类别代码")} hint={a("小写字母、数字或下划线，创建后不可修改", "Lowercase letters, digits or underscores; immutable after creation")}><input required pattern="[a-z][a-z0-9_]{0,23}" value={courseForm.code} onChange={(event) => setCourseForm({ ...courseForm, code: event.target.value.toLowerCase() })}/></Field>}<Field label={a("课程类别")}><input required value={courseForm.name} onChange={(event) => setCourseForm({ ...courseForm, name: event.target.value })}/></Field><Field label={a("英文名称")}><input value={courseForm.name_en} onChange={(event) => setCourseForm({ ...courseForm, name_en: event.target.value })}/></Field><Field label={a("排序编号")}><NumberInput min={0} value={courseForm.sort_order} onChange={(value) => setCourseForm({ ...courseForm, sort_order: value })}/></Field><Field label={a("说明")}><textarea rows={2} value={courseForm.description} onChange={(event) => setCourseForm({ ...courseForm, description: event.target.value })}/></Field><label className="checkbox-label"><input type="checkbox" checked={courseForm.active} onChange={(event) => setCourseForm({ ...courseForm, active: event.target.checked })}/>{a("启用该类别")}</label><button className="button button-primary button-full" type="submit" disabled={busy}>{busy ? a("保存中…", "Saving…") : a("保存类别")}</button></form></Modal>}
    {open && <Modal title={editing ? a("编辑入账类别") : a("新建入账类别")} onClose={() => { if (!busy) setOpen(false); }}>
      {error && <Notice error message={error}/>}
      <form className="form-grid" onSubmit={save}>
        {!editing && <Field label={a("类别代码")} hint={a("小写字母、数字或下划线，创建后不可修改；产品与流水都按它识别", "Lowercase letters, digits or underscores. It cannot be changed later; products and transactions rely on it.")}><input required pattern="[a-z][a-z0-9_]{0,23}" value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value.toLowerCase() })}/></Field>}
        <Field label={a("入账类别")}><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></Field>
        <Field label={a("英文名称")}><input value={form.name_en} onChange={(event) => setForm({ ...form, name_en: event.target.value })}/></Field>
        <Field label={a("税率 %")} hint={a("价内税率：去税金额 = 含税金额 ÷ (1 + 税率)", "Tax-inclusive rate: net amount = gross ÷ (1 + rate)")}><NumberInput required min={0} max={100} step="0.01" value={form.tax_rate} onChange={(value) => setForm({ ...form, tax_rate: value })}/></Field>
        <Field label={a("排序编号")} hint={a("数字小的排在前面", "Lower numbers come first")}><NumberInput min={0} value={form.sort_order} onChange={(value) => setForm({ ...form, sort_order: value })}/></Field>
        <Field label={a("说明")} className="span-two"><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></Field>
        <label className="checkbox-label"><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })}/>{a("启用该类别")}</label>
        <button className="button button-primary button-full" type="submit" disabled={busy}>{busy ? a("保存中…", "Saving…") : a("保存类别")}</button>
      </form>
    </Modal>}
  </section>;
}
