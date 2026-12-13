import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Field, Notice, PageHeader } from "@/components/AdminUI";
import { RecycleDeleteButton } from "@/components/RecycleDeleteButton";
import { Badge, Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { NumberInput } from "@/components/NumberInput";
import { SortableTh, useTableSort } from "@/components/SortableTable";
import { useViewPreferences, ViewControls } from "@/components/ViewControls";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { money } from "@/lib/date";
import { loadCategoryDictionary } from "@/lib/categoryDictionary";
import { activeCategories, benefitKey, benefitLabel, canonicalCategory, categoryLabel, courseTypeLabel, productCategories } from "@/lib/financeCopy";
import { useCan } from "@/lib/permissions";
import type { Benefit, Product } from "@/types";

interface BenefitRow extends Omit<Benefit, "quantity"> { key: string; quantity: string; unlimited: boolean }
/** 「指定课程」下拉的选项：课程库里在用的课程。 */
interface BenefitCourse { id: number; name: string; name_en: string; course_type: string; duration_minutes: number }
interface ProductForm { name: string; name_en: string; category: string; price: string; original_price: string; validity_days: string; total_sessions: string; description: string; description_en: string; online_sale: boolean; active: boolean; sort_order: string; benefits: BenefitRow[] }
const blank: ProductForm = { name: "", name_en: "", category: "group", price: "", original_price: "", validity_days: "30", total_sessions: "1", description: "", description_en: "", online_sale: true, active: true, sort_order: "0", benefits: [] };
const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `benefit-${Math.random().toString(36).slice(2)}`);
const BENEFIT_TYPES = ["group", "private", "assessment", "workshop", "training"];
// 权益下拉的值：类别直接用类别名，指定课程用 course:<id>，与后端的分项权益标识保持一致。
const benefitValue = (benefit: BenefitRow) => benefitKey(benefit);

export function ProductsPage() {
  const { admin: a, local } = useLanguage();
  const canWrite = useCan("products.write");
  const [products, setProducts] = useState<Product[]>([]);
  const [courses, setCourses] = useState<BenefitCourse[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState("");
  const [view, setView] = useViewPreferences("products");
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(blank);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [keyword, setKeyword] = useState("");
  // 产品类别取自「系统设置 → 类别词典」，读不到时用静态列表兜底。
  const [categories, setCategories] = useState<string[]>(productCategories);
  const filtered = useMemo(() => {
    const term = keyword.trim().toLocaleLowerCase();
    return products.filter((product) => (!category || canonicalCategory(product.category) === category) && (!term || `${product.name} ${product.name_en} ${product.description} ${product.description_en}`.toLocaleLowerCase().includes(term)));
  }, [products, category, keyword]);
  // 产品列表排序：默认保持后台归拢顺序（团课、私教评估、年卡），也可点表头排序。
  const productSortValues = useMemo(() => ({
    default: (product: Product) => products.findIndex((item) => item.id === product.id),
    name: (product: Product) => product.name,
    price: (product: Product) => product.price,
    validity: (product: Product) => product.validity_days,
    sessions: (product: Product) => product.total_sessions ?? 0,
    order: (product: Product) => product.sort_order ?? 0,
  }), [products]);
  const productSort = useTableSort(filtered, "default", productSortValues);
  async function load() { try { const result = await apiFetch<{ items: Product[] }>("/api/admin/products"); setProducts(result.items); } catch (err) { setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); } finally { setLoading(false); } }
  useEffect(() => { void load(); }, []);
  useEffect(() => { void apiFetch<{ items: BenefitCourse[] }>("/api/admin/products/benefit-courses").then((result) => setCourses(result.items)).catch(() => setCourses([])); }, []);
  useEffect(() => { void loadCategoryDictionary().then((items) => { if (items.length) setCategories(activeCategories(productCategories)); }); }, []);
  function openCreate() { setEditing(null); setForm({ ...blank, sort_order: String(products.length) }); setFormOpen(true); }
  function openEdit(product: Product) { setEditing(product); setForm({ name: product.name, name_en: product.name_en, category: canonicalCategory(product.category), price: String(product.price ?? ""), original_price: product.original_price ? String(product.original_price) : "", validity_days: String(product.validity_days ?? ""), total_sessions: product.total_sessions === null ? "" : String(product.total_sessions), description: product.description, description_en: product.description_en, online_sale: product.online_sale, active: product.active, sort_order: String(product.sort_order ?? 0), benefits: product.benefits.map((benefit) => ({ ...benefit, quantity: String(benefit.quantity ?? ""), unlimited: Boolean(benefit.unlimited), key: newKey() })) }); setFormOpen(true); }
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const payload = { ...form, price: Number(form.price), original_price: form.original_price ? Number(form.original_price) : 0, validity_days: Number(form.validity_days), total_sessions: form.total_sessions ? Number(form.total_sessions) : null, sort_order: Number(form.sort_order) || 0, benefits: form.benefits.map(({ key: _key, quantity, unlimited, ...benefit }) => ({ ...benefit, quantity: Number(quantity), unlimited: Boolean(unlimited) })) };
    try { await apiFetch(editing ? `/api/admin/products/${editing.id}` : "/api/admin/products", { method: editing ? "PATCH" : "POST", json: payload }); setMessage(local(editing ? "产品已更新" : "产品已创建", editing ? "Product updated" : "Product created")); setFormOpen(false); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }
  function addBenefit() { setForm({ ...form, benefits: [...form.benefits, { key: newKey(), course_type: "group", quantity: "1", unlimited: false }] }); }
  // 切换权益类型：选类别就清掉课程字段，选课程则记下课程编号与名称（消课时按 course_id 与排课的课程对上号）。
  function changeBenefit(index: number, value: string) {
    setForm((current) => ({ ...current, benefits: current.benefits.map((item, idx) => {
      if (idx !== index) return item;
      if (!value.startsWith("course:")) return { ...item, course_type: value, course_id: undefined, course_name: undefined };
      const course = courses.find((entry) => entry.id === Number(value.slice("course:".length)));
      return { ...item, course_type: course?.course_type ?? item.course_type, course_id: course?.id, course_name: course?.name };
    }) }));
  }
  // 产品前后移动：只在同一类别内移动，保持团课、私教评估、年卡各自成组。
  async function moveProduct(product: Product, direction: -1 | 1) {
    const ordered = [...products];
    const index = ordered.findIndex((item) => item.id === product.id);
    if (index < 0) return;
    const group = canonicalCategory(product.category);
    let target = index + direction;
    while (target >= 0 && target < ordered.length && canonicalCategory(ordered[target].category) !== group) target += direction;
    if (target < 0 || target >= ordered.length) return;
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    try { await apiFetch("/api/admin/products/reorder", { method: "POST", json: { product_ids: ordered.map((item) => item.id) } }); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : local("排序失败", "Reorder failed")); }
  }

  return <div>
    <PageHeader title={a("卡课产品")} actions={canWrite && <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus" size={18}/>{a("新建产品")}</button>}/>
    <section className="filter-panel catalog-view-toolbar"><Field label={local("产品类别", "Category")}><select value={category} onChange={(event) => setCategory(event.target.value)}><option value="">{local("全部类别", "All categories")}</option>{categories.map((value) => <option value={value} key={value}>{categoryLabel(value, local)}</option>)}</select></Field><Field label={local("搜索", "Search")}><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder={local("产品名称或说明", "Product name or description")}/></Field><span className="filter-summary">{local(`${filtered.length} 个产品`, `${filtered.length} products`)}</span><ViewControls value={view} onChange={setView}/></section>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
    {loading ? <Spinner/> : view.mode === "cards" ? <section className="product-admin-grid responsive-card-grid" style={{ "--view-columns": view.columns } as React.CSSProperties}>{productSort.sorted.map((product) => <article className="product-admin-card" key={product.id}><header><Badge tone={product.active ? "green" : "neutral"}>{product.active ? a("销售中") : a("已停用")}</Badge><div className="table-actions">{canWrite && <><button className="button button-small button-outline" type="button" onClick={() => void moveProduct(product, -1)}>↑</button><button className="button button-small button-outline" type="button" onClick={() => void moveProduct(product, 1)}>↓</button></>}{canWrite && <button className="text-button" type="button" onClick={() => openEdit(product)}>{a("编辑")}</button>}<RecycleDeleteButton resource="products" id={product.id} label={product.name} onDeleted={load}/></div></header><span className="eyebrow">{categoryLabel(product.category, local)}</span><h2>{local(product.name, product.name_en)}</h2><p>{local(product.description, product.description_en)}</p><strong className="product-admin-price">{money(product.price)}</strong>{product.original_price > product.price && <s className="product-admin-original-price">{money(product.original_price)}</s>}<dl><div><dt>{a("有效期")}</dt><dd>{local(`${product.validity_days} 天`, `${product.validity_days} days`)}</dd></div><div><dt>{a("总次数")}</dt><dd>{product.total_sessions ?? a("不限次")}</dd></div><div><dt>{a("线上申请")}</dt><dd>{product.online_sale && product.price <= 5000 ? a("已开启") : a("到店购买")}</dd></div></dl>{product.benefits.length > 0 && <div className="benefit-tags">{product.benefits.map((benefit) => <span key={benefitKey(benefit)}>{benefitLabel(benefit, local)} {benefit.unlimited ? a("不限次") : `× ${benefit.quantity}`}</span>)}</div>}</article>)}</section> : <section className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><SortableTh column="default" label={a("产品类别")} sort={productSort}/><SortableTh column="name" label={a("中文名称")} sort={productSort}/><SortableTh column="price" label={a("售价")} sort={productSort}/><SortableTh column="validity" label={a("有效期")} sort={productSort}/><SortableTh column="sessions" label={a("总次数")} sort={productSort}/><SortableTh column="order" label={a("排序编号")} sort={productSort}/><th>{a("线上申请")}</th><th>{a("状态")}</th><th>{a("操作")}</th></tr></thead><tbody>{productSort.sorted.map((product) => <tr key={product.id}><td>{categoryLabel(product.category, local)}</td><td><strong>{local(product.name, product.name_en)}</strong><small>{local(product.name_en, product.description_en)}</small></td><td>{money(product.price)}{product.original_price > product.price && <small><s>{money(product.original_price)}</s></small>}</td><td>{local(`${product.validity_days} 天`, `${product.validity_days} days`)}</td><td>{product.total_sessions ?? a("不限次")}</td><td>{product.sort_order ?? 0}</td><td>{product.online_sale && product.price <= 5000 ? a("已开启") : a("到店购买")}</td><td><Badge tone={product.active ? "green" : "neutral"}>{product.active ? a("销售中") : a("已停用")}</Badge></td><td><div className="table-actions">{canWrite && <><button className="button button-small button-outline" type="button" onClick={() => void moveProduct(product, -1)}>↑</button><button className="button button-small button-outline" type="button" onClick={() => void moveProduct(product, 1)}>↓</button></>}{canWrite && <button className="text-button" type="button" onClick={() => openEdit(product)}>{a("编辑")}</button>}<RecycleDeleteButton resource="products" id={product.id} label={product.name} onDeleted={load}/></div></td></tr>)}</tbody></table></ResponsiveTable></section>}
    {!loading && filtered.length === 0 && <Empty>{local("该类别暂无产品", "No products in this category")}</Empty>}
    {formOpen && <Modal wide title={editing ? a("编辑卡课产品") : a("新建卡课产品")} onClose={() => setFormOpen(false)}><form className="form-grid two-columns" onSubmit={save}><Field label={a("中文名称")}><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></Field><Field label={a("英文名称")}><input value={form.name_en} onChange={(event) => setForm({ ...form, name_en: event.target.value })}/></Field><Field label={a("产品类别")}><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((value) => <option key={value} value={value}>{categoryLabel(value, local)}</option>)}</select></Field><Field label={a("售价")}><NumberInput required min={0} step="0.01" value={form.price} onChange={(value) => setForm({ ...form, price: value })}/></Field><Field label={a("原价（选填）")} hint={a("用于会员端展示划线价与折扣", "Shown as the struck-through list price and discount on the member site")}><NumberInput min={0} step="0.01" value={form.original_price} onChange={(value) => setForm({ ...form, original_price: value })}/></Field><Field label={a("有效天数")}><NumberInput required min={1} value={form.validity_days} onChange={(value) => setForm({ ...form, validity_days: value })}/></Field><Field label={a("总次数")} hint={a("留空表示周期内不限次", "Leave blank for unlimited sessions")}><NumberInput min={1} value={form.total_sessions} onChange={(value) => setForm({ ...form, total_sessions: value })}/></Field><Field label={a("排序编号")} hint={a("同一类别内数字小的排在前面", "Within the same category, lower numbers come first")}><NumberInput min={0} value={form.sort_order} onChange={(value) => setForm({ ...form, sort_order: value })}/></Field><Field label={a("中文说明")} className="span-two"><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></Field><Field label={a("英文说明")} className="span-two"><textarea rows={2} value={form.description_en} onChange={(event) => setForm({ ...form, description_en: event.target.value })}/></Field><div className="span-two benefit-editor"><header><div><strong>{a("套餐分项权益")}</strong><p>{a("组合套餐可包含评估、团课、私教、工作坊等；单项卡无需添加。选「指定课程」时，这项权益只用于课程库里的这一门课（赠课，或课程包里含多少节），消课时优先扣它。", "Packages can include assessments, group classes, PT and workshops. Pick “Specific course” to limit a benefit to one course from the course library — it is consumed first.")}</p></div><button className="button button-outline button-small" type="button" onClick={addBenefit}><Icon name="plus" size={15}/>{a("添加权益")}</button></header>{form.benefits.map((benefit, index) => <div key={benefit.key}><select aria-label={local(`权益 ${index + 1} 类别`, `Benefit ${index + 1} type`)} value={benefitValue(benefit)} onChange={(event) => changeBenefit(index, event.target.value)}><optgroup label={a("课程类别")}>{BENEFIT_TYPES.map((value) => <option key={value} value={value}>{courseTypeLabel(value, local)}</option>)}</optgroup><optgroup label={a("指定课程")}>{courses.map((course) => <option key={course.id} value={`course:${course.id}`}>{local(course.name, course.name_en)}（{courseTypeLabel(course.course_type, local)}）</option>)}</optgroup>{benefit.course_id && !courses.some((course) => course.id === benefit.course_id) && <option value={`course:${benefit.course_id}`}>{benefit.course_name || `#${benefit.course_id}`}</option>}</select><NumberInput aria-label={local(`权益 ${index + 1} 次数`, `Benefit ${index + 1} sessions`)} min={1} value={benefit.quantity} disabled={benefit.unlimited} onChange={(value) => setForm({ ...form, benefits: form.benefits.map((item, idx) => idx === index ? { ...item, quantity: value } : item) })}/><label className="benefit-unlimited"><input type="checkbox" checked={benefit.unlimited} onChange={(event) => setForm({ ...form, benefits: form.benefits.map((item, idx) => idx === index ? { ...item, unlimited: event.target.checked } : item) })}/>{a("不限次")}</label><button className="icon-button" aria-label={a("删除权益")} type="button" onClick={() => setForm({ ...form, benefits: form.benefits.filter((_, idx) => idx !== index) })}><Icon name="close" size={16}/></button></div>)}</div><div className="toggle-row span-two"><label><input type="checkbox" checked={form.online_sale} onChange={(event) => setForm({ ...form, online_sale: event.target.checked })}/>{a("允许 5000 元以内线上申请", "Allow online requests up to CNY 5,000")}</label><label><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })}/>{a("启用产品")}</label></div><button className="button button-primary button-full span-two" disabled={busy} type="submit">{busy ? a("保存中…") : a("保存产品")}</button></form></Modal>}
  </div>;
}
