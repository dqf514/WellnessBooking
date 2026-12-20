import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Field, Notice, PageHeader } from "@/components/AdminUI";
import { Badge, Dropdown, Empty, Icon, ResponsiveTable, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, downloadFile } from "@/lib/api";
import { OWNERSHIP_LABELS, retailMoney, stockKindLabel, type RetailStockMove } from "@/lib/retail";
import { SortableTh, useTableSort } from "@/components/SortableTable";

/** 出入库记录：显示商品名与商品编号（代替单据编号），「总成本」改成「总成本/结算价」。 */
export function RetailStockPage() {
  const { local } = useLanguage();
  const [items, setItems] = useState<RetailStockMove[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [kind, setKind] = useState("");
  const [ownership, setOwnership] = useState("");
  const [keyword, setKeyword] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const key = ++latestRequest.current;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (kind) params.set("kind", kind);
      if (ownership) params.set("ownership", ownership);
      if (keyword.trim()) params.set("keyword", keyword.trim());
      if (from) params.set("date_from", from);
      if (to) params.set("date_to", to);
      const result = await apiFetch<{ items: RetailStockMove[] }>(`/api/admin/retail/stock-moves?${params}`);
      if (key === latestRequest.current) setItems(result.items);
    } catch (err) {
      if (key === latestRequest.current) setError(err instanceof Error ? err.message : local("加载失败", "Loading failed"));
    } finally {
      if (key === latestRequest.current) setLoading(false);
    }
  }, [from, keyword, kind, local, ownership, to]);

  useEffect(() => { void load(); }, [load]);

  const sortValues = useMemo(() => ({ time: (row: RetailStockMove) => row.occurred_at, quantity: (row: RetailStockMove) => row.quantity, cost: (row: RetailStockMove) => row.total_cost }), []);
  const sort = useTableSort(items, "time", sortValues);
  const totalCost = useMemo(() => sort.sorted.reduce((sum, row) => sum + row.total_cost, 0), [sort.sorted]);

  async function exportExcel() {
    setError("");
    try { await downloadFile("/api/admin/retail/stock-moves.xlsx", "retail-stock-moves.xlsx"); }
    catch (err) { setError(err instanceof Error ? err.message : local("导出失败", "Export failed")); }
  }

  return <div>
    <PageHeader title={local("零售商品 · 出入库记录", "Retail goods · stock records")} actions={<Dropdown align="right" label={<><Icon name="download" size={17}/>{local("导出", "Export")}</>}><button className="dropdown-item" type="button" onClick={() => void exportExcel()}>{local("导出出入库记录（Excel）", "Export stock records (Excel)")}</button></Dropdown>}/>
    <section className="filter-panel">
      <Field label={local("商品", "Product")}><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder={local("商品名称或编号", "Name or code")}/></Field>
      <Field label={local("出入库类型", "Type")}><select value={kind} onChange={(event) => setKind(event.target.value)}><option value="">{local("全部类型", "All types")}</option><option value="inbound">{local("入库", "Stock in")}</option><option value="outbound">{local("出库", "Stock out")}</option><option value="loss">{local("报损", "Damage")}</option><option value="gift">{local("赠送", "Gift")}</option><option value="initial">{local("期初库存", "Opening stock")}</option></select></Field>
      <Field label={local("商品归属", "Ownership")}><select value={ownership} onChange={(event) => setOwnership(event.target.value)}><option value="">{local("全部", "All")}</option><option value="own">{local(OWNERSHIP_LABELS.own[0], OWNERSHIP_LABELS.own[1])}</option><option value="consign">{local(OWNERSHIP_LABELS.consign[0], OWNERSHIP_LABELS.consign[1])}</option></select></Field>
      <Field label={local("开始日期", "From")}><input type="date" value={from} onChange={(event) => setFrom(event.target.value)}/></Field>
      <Field label={local("结束日期", "To")}><input type="date" value={to} onChange={(event) => setTo(event.target.value)}/></Field>
      <span className="filter-summary">{local(`${items.length} 条记录`, `${items.length} records`)}</span>
    </section>
    {error && <Notice error message={error}/>}
    {loading ? <Spinner/> : items.length === 0 ? <Empty>{local("该条件下没有出入库记录", "No stock records match these filters")}</Empty> : <section className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><SortableTh column="time" label={local("时间", "Time")} sort={sort}/><th>{local("商品名称", "Product")}</th><th>{local("商品编号", "Code")}</th><th>{local("归属", "Ownership")}</th><SortableTh column="quantity" label={local("类型 / 数量", "Type / quantity")} sort={sort}/><SortableTh column="cost" label={local("总成本/结算价", "Total cost")} sort={sort}/><th>{local("备注", "Notes")}</th><th>{local("操作账号", "By")}</th></tr></thead><tbody>{sort.sorted.map((row) => <tr key={row.id}>
      <td>{row.occurred_at.slice(0, 16)}</td>
      <td><strong>{local(row.product_name, row.product_name_en)}</strong></td>
      <td>{row.product_code}</td>
      <td><Badge tone={row.ownership === "own" ? "blue" : "neutral"}>{local(OWNERSHIP_LABELS[row.ownership as "own"][0], OWNERSHIP_LABELS[row.ownership as "own"][1])}</Badge></td>
      <td><Badge tone={row.kind === "inbound" ? "green" : row.kind === "outbound" ? "amber" : row.kind === "loss" ? "red" : "neutral"}>{stockKindLabel(row.kind, local)}</Badge> {row.quantity} {local(row.unit, row.unit)}</td>
      <td className="amount-cell">{retailMoney(row.total_cost)}</td>
      <td>{row.note || "—"}</td>
      <td>{row.created_by || "—"}</td>
    </tr>)}</tbody></table></ResponsiveTable>
    <div className="retail-total-bar"><span>{local("本页总成本/结算价合计", "Total cost on this page")}</span><strong>{retailMoney(totalCost)}</strong></div></section>}
  </div>;
}