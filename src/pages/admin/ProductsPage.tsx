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
import { activeCategories, benefitKey, benefitLabel, canonicalCategory, categoryLabel, productCategories } from "@/lib/financeCopy";
import { useCan } from "@/lib/permissions";
import type { Benefit, Product } from "@/types";

interface BenefitRow extends Omit<Benefit, "quantity"> { key: string; quantity: string; unlimited: boolean }
/** 「指定产品」的候选：卡课产品的精简清单（/api/admin/products/options）。 */
interface BenefitProduct { id: number; name: string; name_en: string; category: string; total_sessions: number | null; active: boolean }
interface ProductForm { name: string; name_en: string; category: string; price: string; original_price: string; validity_days: string; total_sessions: string; description: string; description_en: string; online_sale: boolean; active: boolean; sort_order: string; benefits: BenefitRow[] }
const blank: ProductForm = { name: "", name_en: "", category: "group", price: "", original_price: "", validity_days: "30", total_sessions: "1", description: "", description_en: "", online_sale: true, active: true, sort_order: "0", benefits: [] };
const newKey = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `benefit-${Math.random().toString(36).slice(2)}`);
const norm = (value: string) => value.trim().toLocaleLowerCase();
/** 权益类别与产品类别用同一套口径比较（历史 assessment / package 归并到 private / annual）。 */
const sameCategory = (left: string, right: string) => canonicalCategory(left) === canonicalCategory(right);
/** 产品框里输入的正好是某个卡课产品的名字（中英文名都认）就记下它。 */
const exactProduct = (products: BenefitProduct[], category: string, text: string) => products.find((product) => sameCategory(product.category, category) && (norm(product.name) === norm(text) || norm(product.name_en) === norm(text)));
/** 失焦时若只模糊命中一个产品，就当作选了它；否则按「全部此类课程」处理。 */
const looseProduct = (products: BenefitProduct[], category: string, text: string) => {
  const term = norm(text);
  if (!term) return undefined;
  const hits = products.filter((product) => sameCategory(product.category, category) && `${product.name} ${product.name_en}`.toLocaleLowerCase().includes(term));
  return hits.length === 1 ? hits[0] : undefined;
};

export function ProductsPage() {
  const { admin: a, local } = useLanguage();
  const canWrite = useCan("products.write");
  const [products, setProducts] = useState<Product[]>([]);
  const [productOptions, setProductOptions] = useState<BenefitProduct[]>([]);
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
  // 权益的类别与卡课产品同一套分类；年卡 / 组合套餐是卖法而不是课程类别，权益里用不上。
  const benefitCategories = categories.filter((value) => value !== "annual" && value !== "package");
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
  useEffect(() => { void apiFetch<{ items: BenefitProduct[] }>("/api/admin/products/options").then((result) => setProductOptions(result.items)).catch(() => setProductOptions([])); }, []);
  useEffect(() => { void loadCategoryDictionary().then((items) => { if (items.length) setCategories(activeCategories(productCategories)); }); }, []);
  function openCreate() { setEditing(null); setForm({ ...blank, sort_order: String(products.length) }); setFormOpen(true); }
  function openEdit(product: Product) { setEditing(product); setForm({ name: product.name, name_en: product.name_en, category: canonicalCategory(product.category), price: String(product.price ?? ""), original_price: product.original_price ? String(product.original_price) : "", validity_days: String(product.validity_days ?? ""), total_sessions: product.total_sessions === null ? "" : String(product.total_sessions), description: product.description, description_en: product.description_en, online_sale: product.online_sale, active: product.active, sort_order: String(product.sort_order ?? 0), benefits: product.benefits.map((benefit) => ({ ...benefit, quantity: String(benefit.quantity ?? ""), unlimited: Boolean(benefit.unlimited), key: newKey() })) }); setFormOpen(true); }
  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const payload = { ...form, price: Number(form.price), original_price: form.original_price ? Number(form.original_price) : 0, validity_days: Number(form.validity_days), total_sessions: form.total_sessions ? Number(form.total_sessions) : null, sort_order: Number(form.sort_order) || 0, benefits: form.benefits.map(({ key: _key, quantity, unlimited, ...benefit }) => ({ ...benefit, product_id: benefit.product_id || undefined, product_name: benefit.product_id ? benefit.product_name : undefined, quantity: Number(quantity), unlimited: Boolean(unlimited) })) };
    try { await apiFetch(editing ? `/api/admin/products/${editing.id}` : "/api/admin/products", { method: editing ? "PATCH" : "POST", json: payload }); setMessage(local(editing ? "产品已更新" : "产品已创建", editing ? "Product updated" : "Product created")); setFormOpen(false); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }
  function addBenefit() { setForm({ ...form, benefits: [...form.benefits, { key: newKey(), course_type: "group", quantity: "1", unlimited: false }] }); }
  // 切换产品类别：换了类别，之前选的产品就不适用了，一并清掉。
  function changeBenefitType(index: number, value: string) {
    setForm((current) => ({ ...current, benefits: current.benefits.map((item, idx) => idx === index ? { ...item, course_type: value, product_id: undefined, product_name: undefined } : item) }));
  }
  // 产品框：输入的正好是某个卡课产品的名字就记下产品编号；否则先当作用户还在打字。
  function changeBenefitProduct(index: number, text: string) {
    setForm((current) => ({ ...current, benefits: current.benefits.map((item, idx) => {
      if (idx !== index) return item;
      const match = exactProduct(productOptions, item.course_type, text);
      return match ? { ...item, product_id: match.id, product_name: match.name } : { ...item, product_id: undefined, product_name: text };
    }) }));
  }
  // 失焦：没选中产品时，只模糊命中一个就选它；否则清空输入（= 该类别下全部课程）。
  function settleBenefitProduct(index: number) {
    setForm((current) => ({ ...current, benefits: current.benefits.map((item, idx) => {
      if (idx !== index || item.product_id) return item;
      const match = looseProduct(productOptions, item.course_type, item.product_name ?? "");
      return match ? { ...item, product_id: match.id, product_name: match.name } : { ...item, product_name: undefined };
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
    {formOpen && <Modal wide title={editing ? a("编辑卡课产品") : a("新建卡课产品")} onClose={() => setFormOpen(false)}><form className="form-grid two-columns" onSubmit={save}><Field label={a("中文名称")}><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></Field><Field label={a("英文名称")}><input value={form.name_en} onChange={(event) => setForm({ ...form, name_en: event.target.value })}/></Field><Field label={a("产品类别")}><select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })}>{categories.map((value) => <option key={value} value={value}>{categoryLabel(value, local)}</option>)}</select></Field><Field label={a("售价")}><NumberInput required min={0} step="0.01" value={form.price} onChange={(value) => setForm({ ...form, price: value })}/></Field><Field label={a("原价（选填）")} hint={a("用于会员端展示划线价与折扣", "Shown as the struck-through list price and discount on the member site")}><NumberInput min={0} step="0.01" value={form.original_price} onChange={(value) => setForm({ ...form, original_price: value })}/></Field><Field label={a("有效天数")}><NumberInput required min={1} value={form.validity_days} onChange={(value) => setForm({ ...form, validity_days: value })}/></Field><Field label={a("总次数")} hint={a("留空表示周期内不限次", "Leave blank for unlimited sessions")}><NumberInput min={1} value={form.total_sessions} onChange={(value) => setForm({ ...form, total_sessions: value })}/></Field><Field label={a("排序编号")} hint={a("同一类别内数字小的排在前面", "Within the same category, lower numbers come first")}><NumberInput min={0} value={form.sort_order} onChange={(value) => setForm({ ...form, sort_order: value })}/></Field><Field label={a("中文说明")} className="span-two"><textarea rows={2} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })}/></Field><Field label={a("英文说明")} className="span-two"><textarea rows={2} value={form.description_en} onChange={(event) => setForm({ ...form, description_en: event.target.value })}/></Field><div className="span-two benefit-editor"><header><div><strong>{a("套餐分项权益")}</strong><p>{a("组合套餐可包含评估、团课、私教、工作坊等；单项卡无需添加。先选类别（与卡课产品的分类一致），产品框留空表示该类别下全部课程都能用；输入卡课产品名选中某一个产品（例如「量子时光波咨询（三十分钟）」，赠课或套餐里含多少节），这项权益就只用于关联到这个产品的课程，消课时优先扣它。课程库里给对应的课程选上「关联卡课产品」后才会对上号。", "Packages can include assessments, group classes, PT and workshops. Pick a category first (the same categories as products); leave the product box empty for all classes of that category, or type a product name (for example “Quantum Wave Consult (30 min)”) to limit the benefit to the classes linked to that product — a free class, or N sessions of it inside a package. It is consumed first; link the class to the product in the course library for it to match.")}</p></div><button className="button button-outline button-small" type="button" onClick={addBenefit}><Icon name="plus" size={15}/>{a("添加权益")}</button></header>{form.benefits.map((benefit, index) => { const options = productOptions.filter((product) => sameCategory(product.category, benefit.course_type)); return <div key={benefit.key}><select aria-label={local(`权益 ${index + 1} 类别`, `Benefit ${index + 1} category`)} value={benefit.course_type} onChange={(event) => changeBenefitType(index, event.target.value)}>{benefitCategories.map((value) => <option key={value} value={value}>{categoryLabel(value, local)}</option>)}{!benefitCategories.includes(benefit.course_type) && <option value={benefit.course_type}>{categoryLabel(benefit.course_type, local)}</option>}</select><input list={`benefit-products-${benefit.key}`} aria-label={local(`权益 ${index + 1} 产品`, `Benefit ${index + 1} product`)} className={benefit.product_name && !benefit.product_id ? "benefit-product-typing" : ""} value={benefit.product_name ?? ""} placeholder={local("全部此类课程 · 输入卡课产品名检索", "All classes of this category · type a product name")} onFocus={(event) => event.target.select()} onChange={(event) => changeBenefitProduct(index, event.target.value)} onBlur={() => settleBenefitProduct(index)}/><datalist id={`benefit-products-${benefit.key}`}>{options.map((product) => <option key={product.id} value={product.name} label={`${local(product.name, product.name_en)}${product.total_sessions ? ` · ${product.total_sessions} ${local("次", "sessions")}` : ""}${product.active ? "" : local("（已停用）", " (inactive)")}`}/>)}</datalist><NumberInput aria-label={local(`权益 ${index + 1} 次数`, `Benefit ${index + 1} sessions`)} min={1} value={benefit.quantity} disabled={benefit.unlimited} onChange={(value) => setForm({ ...form, benefits: form.benefits.map((item, idx) => idx === index ? { ...item, quantity: value } : item) })}/><label className="benefit-unlimited"><input type="checkbox" checked={benefit.unlimited} onChange={(event) => setForm({ ...form, benefits: form.benefits.map((item, idx) => idx === index ? { ...item, unlimited: event.target.checked } : item) })}/>{a("不限次")}</label><button className="icon-button" aria-label={a("删除权益")} type="button" onClick={() => setForm({ ...form, benefits: form.benefits.filter((_, idx) => idx !== index) })}><Icon name="close" size={16}/></button></div>; })}</div><div className="toggle-row span-two"><label><input type="checkbox" checked={form.online_sale} onChange={(event) => setForm({ ...form, online_sale: event.target.checked })}/>{a("允许 5000 元以内线上申请", "Allow online requests up to CNY 5,000")}</label><label><input type="checkbox" checked={form.active} onChange={(event) => setForm({ ...form, active: event.target.checked })}/>{a("启用产品")}</label></div><button className="button button-primary button-full span-two" disabled={busy} type="submit">{busy ? a("保存中…") : a("保存产品")}</button></form></Modal>}
  </div>;
}
