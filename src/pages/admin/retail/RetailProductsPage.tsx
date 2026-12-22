import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Field, Notice, PageHeader } from "@/components/AdminUI";
import { NumberInput } from "@/components/NumberInput";
import { Badge, Dropdown, Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, downloadFile } from "@/lib/api";
import { useCan } from "@/lib/permissions";
import { OWNERSHIP_LABELS, RETAIL_UNITS, retailMoney, type RetailProduct, type RetailSaleDetail, type RetailStockKind, type RetailStockMove } from "@/lib/retail";
import { SortableTh, useTableSort } from "@/components/SortableTable";
import { RetailCheckoutModal } from "./RetailCheckoutModal";

/** 零售商品列表：勾选商品 + 填购买数量，底部汇总条「去结算」；自有与寄售在同一张表里。 */
export function RetailProductsPage() {
  const { local } = useLanguage();
  const canWrite = useCan("retail.write");
  const [items, setItems] = useState<RetailProduct[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [ownership, setOwnership] = useState("");
  const [keyword, setKeyword] = useState("");
  // 勾选状态：picked 是商品 id → 购买数量；fiveD 记下哪些行来自 5D 课程。
  const [picked, setPicked] = useState<Record<number, number>>({});
  const [fiveD, setFiveD] = useState<Record<number, boolean>>({});
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<RetailProduct | null>(null);
  const [busy, setBusy] = useState(false);
  const [moveTarget, setMoveTarget] = useState<RetailProduct | null>(null);
  const [moveKind, setMoveKind] = useState<RetailStockKind>("inbound");
  const [detailTarget, setDetailTarget] = useState<RetailProduct | null>(null);
  const [detail, setDetail] = useState<{ moves: RetailStockMove[]; sales: RetailSaleDetail[] } | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [form, setForm] = useState({ code: "", name: "", name_en: "", ownership: "own", unit: "件", price: "", cost_price: "", supplier: "", initial_stock: "0", sort_order: "0" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState("");
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const key = ++latestRequest.current;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (ownership) params.set("ownership", ownership);
      if (keyword.trim()) params.set("keyword", keyword.trim());
      const result = await apiFetch<{ items: RetailProduct[] }>(`/api/admin/retail/products?${params}`);
      if (key === latestRequest.current) setItems(result.items);
    } catch (err) {
      if (key === latestRequest.current) setError(err instanceof Error ? err.message : local("加载失败", "Loading failed"));
    } finally {
      if (key === latestRequest.current) setLoading(false);
    }
  }, [keyword, local, ownership]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (!photo) { setPhotoPreview(editing?.image_url ?? ""); return; }
    const url = URL.createObjectURL(photo);
    setPhotoPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [editing, photo]);
  useEffect(() => { if (!error && !message) return; const timer = window.setTimeout(() => { setError(""); setMessage(""); }, 5000); return () => window.clearTimeout(timer); }, [error, message]);

  const sortValues = useMemo(() => ({ code: (row: RetailProduct) => row.code, name: (row: RetailProduct) => row.name, stock: (row: RetailProduct) => row.stock, price: (row: RetailProduct) => row.price }), []);
  const sort = useTableSort(items, "default", sortValues);

  const chosen = useMemo(() => items.filter((item) => item.active && (picked[item.id] ?? 0) > 0), [items, picked]);
  const total = useMemo(() => chosen.reduce((sum, item) => sum + item.price * (picked[item.id] ?? 0), 0), [chosen, picked]);
  const totalCount = useMemo(() => chosen.reduce((sum, item) => sum + (picked[item.id] ?? 0), 0), [chosen, picked]);

  function openCreate() {
    setEditing(null);
    setForm({ code: "", name: "", name_en: "", ownership: ownership || "own", unit: "件", price: "", cost_price: "", supplier: "", initial_stock: "0", sort_order: "0" });
    setPhoto(null);
    setFormOpen(true); setError("");
  }
  function openEdit(row: RetailProduct) {
    setEditing(row);
    setForm({ code: row.code, name: row.name, name_en: row.name_en, ownership: row.ownership, unit: row.unit, price: String(row.price), cost_price: String(row.cost_price), supplier: row.supplier, initial_stock: String(row.initial_stock), sort_order: String(row.sort_order) });
    setPhoto(null);
    setFormOpen(true); setError("");
  }

  async function save(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      if (editing) {
        // 商品编号是财务的对账键，创建后不允许改，编辑时不提交 code。
        await apiFetch(`/api/admin/retail/products/${editing.id}`, { method: "PATCH", json: { name: form.name, name_en: form.name_en, ownership: form.ownership, unit: form.unit, price: Number(form.price || 0), cost_price: Number(form.cost_price || 0), supplier: form.supplier, sort_order: Number(form.sort_order || 0) } });
        if (photo) { const body = new FormData(); body.append("file", photo); await apiFetch(`/api/admin/retail/products/${editing.id}/photo`, { method: "POST", body }); }
      } else {
        await apiFetch("/api/admin/retail/products", { method: "POST", json: { code: form.code, name: form.name, name_en: form.name_en, ownership: form.ownership, unit: form.unit, price: Number(form.price || 0), cost_price: Number(form.cost_price || 0), supplier: form.supplier, initial_stock: Number(form.initial_stock || 0), sort_order: Number(form.sort_order || 0) } });
      }
      setMessage(local(editing ? "商品已更新" : "商品已创建", editing ? "Product updated" : "Product created"));
      setFormOpen(false);
      setPhoto(null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }

  async function toggle(row: RetailProduct) {
    setError("");
    try {
      await apiFetch(`/api/admin/retail/products/${row.id}/toggle`, { method: "POST" });
      if (row.active) setPicked((current) => ({ ...current, [row.id]: 0 }));
      await load();
    }
    catch (err) { setError(err instanceof Error ? err.message : local("操作失败", "Action failed")); }
  }

  async function remove(row: RetailProduct) {
    setError("");
    try {
      await apiFetch(`/api/admin/retail/products/${row.id}`, { method: "DELETE" });
      setMessage(local(`「${row.name}」已移入回收站`, `“${row.name}” moved to the recycle bin`));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("删除失败", "Delete failed")); }
  }

  async function openDetail(row: RetailProduct) {
    setDetailTarget(row); setDetail(null); setDetailLoading(true);
    try {
      const result = await apiFetch<{ moves: RetailStockMove[]; sales: RetailSaleDetail[] }>(`/api/admin/retail/products/${row.id}/moves`);
      setDetail(result);
    } catch (err) { setError(err instanceof Error ? err.message : local("加载明细失败", "Loading details failed")); }
    finally { setDetailLoading(false); }
  }

  async function exportExcel() {
    setError("");
    try { await downloadFile("/api/admin/retail/products.xlsx", "retail-products.xlsx"); }
    catch (err) { setError(err instanceof Error ? err.message : local("导出失败", "Export failed")); }
  }

  return <div className={`retail-products-page ${chosen.length > 0 ? "has-cart" : ""}`}>
    <PageHeader title={local("零售商品 · 商品列表", "Retail goods · products")} actions={<>{canWrite && <button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus" size={18}/>{local("添加商品", "Add product")}</button>}<Dropdown align="right" label={<><Icon name="download" size={17}/>{local("导出", "Export")}</>}><button className="dropdown-item" type="button" onClick={() => void exportExcel()}>{local("导出商品列表（Excel）", "Export products (Excel)")}</button></Dropdown></>}/>
    <section className="filter-panel">
      <Field label={local("商品归属", "Ownership")}>
        <select value={ownership} onChange={(event) => { setOwnership(event.target.value); setPicked({}); }}>
          <option value="">{local("全部（自有 + 寄售）", "All (own + consigned)")}</option>
          <option value="own">{local(OWNERSHIP_LABELS.own[0], OWNERSHIP_LABELS.own[1])}</option>
          <option value="consign">{local(OWNERSHIP_LABELS.consign[0], OWNERSHIP_LABELS.consign[1])}</option>
        </select>
      </Field>
      <Field label={local("搜索", "Search")}><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder={local("商品名称、编号或供应商", "Name, code or supplier")}/></Field>
      <span className="filter-summary">{local(`${items.length} 个商品 · 已选 ${totalCount} 件`, `${items.length} products · ${totalCount} selected`)}</span>
    </section>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
    {loading ? <Spinner/> : items.length === 0 ? <Empty>{local("还没有零售商品，点右上角「添加商品」新建一个", "No retail goods yet — use “Add product” to create one")}</Empty> : <section className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><SortableTh column="default" label={local("编号", "Code")} sort={sort}/><SortableTh column="name" label={local("商品名称", "Product")} sort={sort}/><th>{local("归属", "Ownership")}</th><SortableTh column="stock" label={local("库存", "Stock")} sort={sort}/><SortableTh column="price" label={local("单价", "Price")} sort={sort}/><th>{local("购买数量", "Quantity")}</th><th>{local("5D", "5D")}</th><th>{local("总计", "Subtotal")}</th><th>{local("状态", "Status")}</th><th>{local("操作", "Actions")}</th></tr></thead><tbody>{sort.sorted.map((row) => {
      const quantity = picked[row.id] ?? 0;
      const setQuantity = (value: number) => setPicked((current) => ({ ...current, [row.id]: Math.max(0, Math.min(value, row.stock)) }));
      return <tr key={row.id} className={quantity > 0 ? "row-selected" : ""}>
        <td><strong>{row.code}</strong></td>
        <td>{canWrite ? <button className="retail-name-button" type="button" title={local(`编辑商品：${row.name}`, `Edit product: ${row.name}`)} onClick={() => openEdit(row)}>{local(row.name, row.name_en)}</button> : <strong>{local(row.name, row.name_en)}</strong>}{row.supplier && <small>{local("供应商", "Supplier")} · {row.supplier}</small>}{row.image_url && <small><img src={row.image_url} alt="" className="retail-thumb"/></small>}</td>
        <td><Badge tone={row.ownership === "own" ? "blue" : "neutral"}>{local(OWNERSHIP_LABELS[row.ownership][0], OWNERSHIP_LABELS[row.ownership][1])}</Badge></td>
        <td>{row.stock} {local(row.unit, row.unit)}</td>
        <td>{retailMoney(row.price)}</td>
        <td>{canWrite && row.active ? <div className="retail-qty"><button className="button button-small button-outline" type="button" disabled={quantity <= 0} onClick={() => setQuantity(quantity - 1)}>−</button><NumberInput aria-label={local(`${row.name} 购买数量`, `${row.name} quantity`)} min={0} max={row.stock} value={quantity} onChange={(value) => setQuantity(Number(value) || 0)}/><button className="button button-small button-outline" type="button" disabled={quantity >= row.stock} onClick={() => setQuantity(quantity + 1)}>+</button></div> : <span className="muted">{!row.active && canWrite ? local("已下架", "Off shelf") : quantity || "—"}</span>}</td>
        <td>{canWrite && row.active && quantity > 0 ? <label className="retail-5d"><input type="checkbox" checked={!!fiveD[row.id]} aria-label={local(`${row.name} 来自 5D 课程`, `${row.name} sold inside a 5D course`)} onChange={(event) => setFiveD((current) => ({ ...current, [row.id]: event.target.checked }))}/>{local("5D", "5D")}</label> : <span className="muted">—</span>}</td>
        <td className={quantity > 0 ? "amount-cell" : "muted"}>{quantity > 0 ? retailMoney(row.price * quantity) : "—"}</td>
        <td><Badge tone={row.active ? "green" : "neutral"}>{row.active ? local("已上架", "On shelf") : local("已下架", "Off shelf")}</Badge></td>
        <td><div className="table-actions">
          {canWrite && <Dropdown portal align="right" label={<><Icon name="sliders" size={15}/>{local("操作", "Actions")}</>}>
            <button className="dropdown-item" type="button" onClick={() => openEdit(row)}>{local("编辑", "Edit")}</button>
            <button className="dropdown-item" type="button" onClick={() => void toggle(row)}>{row.active ? local("下架", "Take off shelf") : local("上架", "Put on shelf")}</button>
            <div className="dropdown-separator"/>
            <button className="dropdown-item" type="button" onClick={() => { setMoveTarget(row); setMoveKind("inbound"); }}>{local("入库", "Stock in")}</button>
            <button className="dropdown-item" type="button" disabled={row.stock <= 0} onClick={() => { setMoveTarget(row); setMoveKind("outbound"); }}>{local("出库", "Stock out")}</button>
            <button className="dropdown-item" type="button" disabled={row.stock <= 0} onClick={() => { setMoveTarget(row); setMoveKind("loss"); }}>{local("报损", "Damage")}</button>
            <button className="dropdown-item" type="button" disabled={row.stock <= 0} onClick={() => { setMoveTarget(row); setMoveKind("gift"); }}>{local("赠送", "Gift")}</button>
            <div className="dropdown-separator"/>
            <button className="dropdown-item" type="button" onClick={() => void openDetail(row)}>{local("明细", "Details")}</button>
            <button className="dropdown-item" type="button" disabled={row.stock !== 0} onClick={() => void remove(row)}>{local("删除", "Delete")}</button>
          </Dropdown>}
          {!canWrite && <span className="muted">—</span>}
        </div></td>
      </tr>;
    })}</tbody></table></ResponsiveTable></section>}

    {/* 底部汇总条：选了几件、共计多少，点「去结算」打开结算弹窗。 */}
    {chosen.length > 0 && <div className="retail-cart-bar"><span>{local(`已选购 ${chosen.length} 种商品`, `${chosen.length} products selected`)} · {local(`共计 ${totalCount} 件`, `${totalCount} items`)}</span><strong>{retailMoney(total)}</strong><button className="button button-primary" type="button" onClick={() => setCheckoutOpen(true)}>{local("去结算", "Checkout")}<Icon name="arrow" size={17}/></button></div>}

    {checkoutOpen && <RetailCheckoutModal items={chosen} picked={picked} fiveD={fiveD} onClose={() => setCheckoutOpen(false)} onDone={async () => { setCheckoutOpen(false); setPicked({}); setFiveD({}); await load(); }}/>}

    {formOpen && <Modal wide title={editing ? local("编辑商品", "Edit product") : local("添加商品", "Add product")} onClose={() => setFormOpen(false)}>
      <form className="form-grid two-columns" onSubmit={save}>
        <Field label={local("商品名称", "Product name")}><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></Field>
        <Field label={local("商品编号", "Product code")} hint={local("至少 3 位；财务用它区分不同供应商的产品", "At least 3 digits; finance uses it to tell suppliers apart")}><input required minLength={3} disabled={!!editing} value={form.code} onChange={(event) => setForm({ ...form, code: event.target.value })}/></Field>
        <Field label={local("英文名称（选填）", "English name (optional)")}><input value={form.name_en} onChange={(event) => setForm({ ...form, name_en: event.target.value })}/></Field>
        <Field label={local("商品归属", "Ownership")} hint={local("自有商品是音昱自己的货；寄售商品是供应商的货", "Own goods are ours; consigned goods belong to suppliers")}><select value={form.ownership} onChange={(event) => setForm({ ...form, ownership: event.target.value })}><option value="own">{local(OWNERSHIP_LABELS.own[0], OWNERSHIP_LABELS.own[1])}</option><option value="consign">{local(OWNERSHIP_LABELS.consign[0], OWNERSHIP_LABELS.consign[1])}</option></select></Field>
        <Field label={local("商品单位", "Unit")} className="span-two" multi><div className="retail-unit-picker">{RETAIL_UNITS.map((unit) => <label key={unit} className={form.unit === unit ? "selected" : ""}><input type="radio" name="retail-unit" checked={form.unit === unit} onChange={() => setForm({ ...form, unit })}/>{unit}</label>)}</div></Field>
        <Field label={local("单价", "Unit price")}><NumberInput required min={0} step="0.01" value={form.price} onChange={(value) => setForm({ ...form, price: value })}/></Field>
        <Field label={local("成本/结算价", "Cost / settlement price")} hint={local("选填；出入库单据的「总成本/结算价」按它算默认值", "Optional; stock records default their total cost to this")}><NumberInput min={0} step="0.01" value={form.cost_price} onChange={(value) => setForm({ ...form, cost_price: value })}/></Field>
        <Field label={local("供应商名称（选填）", "Supplier (optional)")}><input value={form.supplier} onChange={(event) => setForm({ ...form, supplier: event.target.value })}/></Field>
        {!editing && <Field label={local("期初库存", "Opening stock")} hint={local("会写一张期初单据；之后的库存变动都走「出库 / 入库 / 报损 / 赠送」", "Creates an opening-stock record; later changes go through the stock actions")}><NumberInput min={0} value={form.initial_stock} onChange={(value) => setForm({ ...form, initial_stock: value })}/></Field>}
        <Field label={local("排序编号", "Sort order")} hint={local("数字小的排在前面", "Lower numbers come first")}><NumberInput min={0} value={form.sort_order} onChange={(value) => setForm({ ...form, sort_order: value })}/></Field>
        {editing && <Field label={local("商品图片", "Product image")} hint={local("建议 200×200、小于 100KB；支持 PNG、JPG、WebP，最大 6MB", "200×200 and under 100KB recommended; PNG, JPG or WebP up to 6MB")} className="span-two"><div className="retail-photo-editor">{photoPreview ? <img src={photoPreview} alt={local(form.name, form.name_en)}/> : <span>{local("暂无图片", "No image")}</span>}<label className="profile-upload"><Icon name="plus" size={16}/><span>{local(photo ? "重新选择图片" : "选择并上传图片", photo ? "Choose another image" : "Choose and upload image")}</span><input type="file" accept=".png,.jpg,.jpeg,.webp" disabled={busy} onChange={(event) => setPhoto(event.target.files?.[0] ?? null)}/></label>{photo && <small>{photo.name}</small>}</div></Field>}
        {!editing && <p className="form-help span-two">{local("商品图片在保存后于「操作 → 编辑」里上传：建议 200×200、小于 100KB、jpg 或 png。", "Upload the product image after saving, under Actions → Edit: 200×200, under 100KB, jpg or png recommended.")}</p>}
        <button className="button button-primary button-full span-two" disabled={busy} type="submit">{busy ? local("保存中…", "Saving…") : local("保存商品", "Save product")}</button>
      </form>
    </Modal>}

    {moveTarget && <RetailStockMoveModal product={moveTarget} kind={moveKind} onClose={() => setMoveTarget(null)} onDone={async () => { setMoveTarget(null); await load(); }}/>}

    {detailTarget && <Modal wide title={local(`商品明细 · ${detailTarget.name}`, `Product details · ${detailTarget.name}`)} onClose={() => setDetailTarget(null)}>
      {detailLoading ? <Spinner/> : detail ? <>
        <h3 className="retail-detail-heading">{local("出入库明细", "Stock records")}</h3>
        {detail.moves.length === 0 ? <Empty>{local("暂无出入库记录", "No stock records yet")}</Empty> : <ResponsiveTable><table className="data-table"><thead><tr><th>{local("类型", "Type")}</th><th>{local("数量", "Quantity")}</th><th>{local("总成本/结算价", "Total cost")}</th><th>{local("备注", "Notes")}</th><th>{local("操作账号", "By")}</th><th>{local("时间", "Time")}</th></tr></thead><tbody>{detail.moves.map((move) => <tr key={move.id}><td>{local(move.kind === "inbound" ? "入库" : move.kind === "outbound" ? "出库" : move.kind === "loss" ? "报损" : move.kind === "gift" ? "赠送" : "期初库存", move.kind === "inbound" ? "Stock in" : move.kind === "outbound" ? "Stock out" : move.kind === "loss" ? "Damage" : move.kind === "gift" ? "Gift" : "Opening stock")}</td><td>{move.quantity} {local(detailTarget.unit, detailTarget.unit)}</td><td>{retailMoney(move.total_cost)}</td><td>{move.note || "—"}</td><td>{move.created_by || "—"}</td><td>{move.occurred_at.slice(0, 16)}</td></tr>)}</tbody></table></ResponsiveTable>}
        <h3 className="retail-detail-heading">{local("销售明细", "Sales")}</h3>
        {detail.sales.length === 0 ? <Empty>{local("暂无销售记录", "No sales yet")}</Empty> : <ResponsiveTable><table className="data-table"><thead><tr><th>{local("销售单号", "Order")}</th><th>{local("时间", "Time")}</th><th>{local("数量", "Quantity")}</th><th>{local("金额", "Amount")}</th><th>{local("5D", "5D")}</th><th>{local("状态", "Status")}</th></tr></thead><tbody>{detail.sales.map((sale, index) => <tr key={`${sale.sale_code}-${index}`}><td>{sale.sale_code ?? "—"}</td><td>{String(sale.occurred_at ?? "").slice(0, 16) || "—"}</td><td>{sale.quantity}</td><td>{retailMoney(sale.amount)}</td><td>{sale.is_5d ? local("是", "Yes") : "—"}</td><td>{sale.status === "paid" ? local("已入账", "Posted") : sale.status === "cancelled" ? local("已取消", "Cancelled") : sale.status}</td></tr>)}</tbody></table></ResponsiveTable>}
      </> : null}
    </Modal>}
  </div>;
}

/** 入库 / 出库 / 报损 / 赠送弹窗：数量 + 备注，总成本自动算、可手改。 */
export function RetailStockMoveModal({ product, kind, onClose, onDone }: { product: RetailProduct; kind: RetailStockKind; onClose: () => void; onDone: () => void | Promise<void> }) {
  const { local } = useLanguage();
  const [quantity, setQuantity] = useState("1");
  const [note, setNote] = useState("");
  const [totalCost, setTotalCost] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const kindLabel = kind === "inbound" ? local("入库", "Stock in") : kind === "outbound" ? local("出库", "Stock out") : kind === "loss" ? local("报损", "Damage") : local("赠送", "Gift");
  const amount = Number(quantity) || 0;
  const suggested = Math.round(product.cost_price * amount * 100) / 100;

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      await apiFetch(`/api/admin/retail/products/${product.id}/stock-moves`, { method: "POST", json: { kind, quantity: amount, note, total_cost: totalCost === "" ? undefined : Number(totalCost) } });
      await onDone();
    } catch (err) { setError(err instanceof Error ? err.message : local("操作失败", "Action failed")); }
    finally { setBusy(false); }
  }

  return <Modal title={local(`${kindLabel} · ${product.name}`, `${kindLabel} · ${product.name}`)} onClose={() => { if (!busy) onClose(); }}>
    <form className="form-grid two-columns" onSubmit={submit}>
      <p className="form-help span-two">{local(`当前库存 ${product.stock} ${product.unit}；成本/结算价 ${retailMoney(product.cost_price)}。`, `Current stock ${product.stock} ${product.unit}; unit cost ${retailMoney(product.cost_price)}.`)}</p>
      <Field label={local("数量", "Quantity")}><NumberInput required min={1} value={quantity} onChange={setQuantity}/></Field>
      <Field label={local("总成本/结算价", "Total cost / settlement")} hint={local(`留空按成本自动算（${retailMoney(suggested)}）；可手改成实际发生额`, `Left blank uses the cost (${retailMoney(suggested)}); override with the actual amount`)}><NumberInput min={0} step="0.01" value={totalCost} placeholder={String(suggested)} onChange={setTotalCost}/></Field>
      <Field label={local("备注（选填）", "Notes (optional)")} className="span-two"><textarea rows={2} value={note} onChange={(event) => setNote(event.target.value)} placeholder={kind === "outbound" ? local("例如：转到水中天一批 / 退还给供应商", "e.g. moved to Shuizhongtian, or returned to supplier") : ""}/></Field>
      {error && <div className="span-two"><Notice error message={error}/></div>}
      <button className="button button-primary button-full span-two" disabled={busy || amount <= 0} type="submit">{busy ? local("提交中…", "Submitting…") : local(`确认${kindLabel}`, `Confirm ${kindLabel}`)}</button>
    </form>
  </Modal>;
}