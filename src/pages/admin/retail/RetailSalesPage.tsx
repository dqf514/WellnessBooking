import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Field, Notice, PageHeader } from "@/components/AdminUI";
import { Badge, Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { RecycleDeleteButton } from "@/components/RecycleDeleteButton";
import { apiFetch, downloadFile } from "@/lib/api";
import { useCan } from "@/lib/permissions";
import { paymentLabel } from "@/lib/financeCopy";
import { OWNERSHIP_LABELS, retailMoney, type RetailSale } from "@/lib/retail";
import { SortableTh, useTableSort } from "@/components/SortableTable";

/** 消费记录：商品名后带商品编号，可区分自有 / 寄售与 5D，导出报表也按同样口径筛。 */
export function RetailSalesPage() {
  const { local } = useLanguage();
  const canWrite = useCan("retail.write");
  const [items, setItems] = useState<RetailSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [keyword, setKeyword] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [ownership, setOwnership] = useState("");
  const [fiveD, setFiveD] = useState("");
  const [cancelTarget, setCancelTarget] = useState<RetailSale | null>(null);
  const [detailTarget, setDetailTarget] = useState<RetailSale | null>(null);
  const [detail, setDetail] = useState<RetailSale | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [busy, setBusy] = useState(false);
  const latestRequest = useRef(0);

  const load = useCallback(async () => {
    const key = ++latestRequest.current;
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (keyword.trim()) params.set("keyword", keyword.trim());
      if (from) params.set("date_from", from);
      if (to) params.set("date_to", to);
      if (ownership) params.set("ownership", ownership);
      if (fiveD) params.set("five_d", fiveD);
      const result = await apiFetch<{ items: RetailSale[]; total_amount: number }>(`/api/admin/retail/sales?${params}`);
      if (key === latestRequest.current) setItems(result.items);
    } catch (err) {
      if (key === latestRequest.current) setError(err instanceof Error ? err.message : local("加载失败", "Loading failed"));
    } finally {
      if (key === latestRequest.current) setLoading(false);
    }
  }, [fiveD, from, keyword, local, ownership, to]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!error && !message) return; const timer = window.setTimeout(() => { setError(""); setMessage(""); }, 5000); return () => window.clearTimeout(timer); }, [error, message]);

  const sortValues = useMemo(() => ({ time: (row: RetailSale) => row.occurred_at, amount: (row: RetailSale) => row.amount }), []);
  const sort = useTableSort(items, "time", sortValues);
  const totalAmount = useMemo(() => sort.sorted.reduce((sum, row) => sum + (row.status === "paid" ? row.amount : 0), 0), [sort.sorted]);

  async function cancel() {
    if (!cancelTarget) return;
    setBusy(true); setError("");
    try {
      await apiFetch(`/api/admin/retail/sales/${cancelTarget.id}/cancel`, { method: "POST" });
      setMessage(local(`销售单 ${cancelTarget.code} 已撤销，库存已退回`, `Order ${cancelTarget.code} cancelled; stock restored`));
      setCancelTarget(null);
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("撤销失败", "Cancel failed")); }
    finally { setBusy(false); }
  }

  async function openDetail(sale: RetailSale) {
    setDetailTarget(sale); setDetail(null); setDetailError(""); setDetailLoading(true);
    try {
      const result = await apiFetch<RetailSale>(`/api/admin/retail/sales/${sale.id}`);
      setDetail(result);
    } catch (err) { setDetailError(err instanceof Error ? err.message : local("加载消费详情失败", "Loading sale details failed")); }
    finally { setDetailLoading(false); }
  }

  function exportExcel() {
    const params = new URLSearchParams();
    if (ownership) params.set("ownership", ownership);
    if (fiveD) params.set("five_d", fiveD);
    if (from) params.set("date_from", from);
    if (to) params.set("date_to", to);
    return downloadFile(`/api/admin/retail/sales.xlsx?${params}`, "retail-sales.xlsx");
  }

  return <div>
    <PageHeader title={local("零售商品 · 消费记录", "Retail goods · sales records")} actions={<button className="button button-outline" type="button" onClick={() => { setError(""); void exportExcel().catch((err: unknown) => setError(err instanceof Error ? err.message : local("导出失败", "Export failed"))); }}><Icon name="download" size={17}/>{local("导出 Excel", "Export Excel")}</button>}/>
    <section className="filter-panel">
      <Field label={local("搜索", "Search")}><input value={keyword} onChange={(event) => setKeyword(event.target.value)} placeholder={local("商品名称、编号或销售单号", "Name, code or order no.")}/></Field>
      <Field label={local("开始日期", "From")}><input type="date" value={from} onChange={(event) => setFrom(event.target.value)}/></Field>
      <Field label={local("结束日期", "To")}><input type="date" value={to} onChange={(event) => setTo(event.target.value)}/></Field>
      <Field label={local("商品归属", "Ownership")}><select value={ownership} onChange={(event) => setOwnership(event.target.value)}><option value="">{local("全部", "All")}</option><option value="own">{local(OWNERSHIP_LABELS.own[0], OWNERSHIP_LABELS.own[1])}</option><option value="consign">{local(OWNERSHIP_LABELS.consign[0], OWNERSHIP_LABELS.consign[1])}</option></select></Field>
      <Field label={local("5D 课程", "5D course")}><select value={fiveD} onChange={(event) => setFiveD(event.target.value)}><option value="">{local("全部", "All")}</option><option value="1">{local("只看 5D", "5D only")}</option><option value="0">{local("只看非 5D", "Non-5D only")}</option></select></Field>
      <span className="filter-summary">{local(`${items.length} 笔结算`, `${items.length} checkouts`)}</span>
    </section>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
    {loading ? <Spinner/> : items.length === 0 ? <Empty>{local("该条件下没有消费记录", "No sales records match these filters")}</Empty> : <section className="panel table-panel"><ResponsiveTable><table className="data-table"><thead><tr><SortableTh column="time" label={local("购买时间", "Time")} sort={sort}/><th>{local("商品名称", "Product")}</th><th>{local("商品编号", "Code")}</th><th>{local("归属", "Ownership")}</th><th>{local("5D", "5D")}</th><th>{local("单价", "Price")}</th><th>{local("数量", "Qty")}</th><SortableTh column="amount" label={local("实收", "Received")} sort={sort}/><th>{local("结账方式", "Payment")}</th><th>{local("会员", "Member")}</th><th>{local("销售单号", "Order")}</th><th>{local("状态", "Status")}</th><th>{local("操作", "Actions")}</th></tr></thead><tbody>{sort.sorted.map((sale) => sale.items.map((item, itemIndex) => <tr key={`${sale.id}-${item.id}`}>
      <td>{sale.occurred_at.slice(0, 16)}</td>
      <td><button className="retail-name-button" type="button" title={local(`查看消费详情：${item.product_name}`, `View sale details: ${item.product_name}`)} onClick={() => void openDetail(sale)}>{local(item.product_name, item.product_name)}</button></td>
      <td>{item.product_code}</td>
      <td><Badge tone={item.ownership === "own" ? "blue" : "neutral"}>{local(OWNERSHIP_LABELS[item.ownership][0], OWNERSHIP_LABELS[item.ownership][1])}</Badge></td>
      <td>{item.is_5d ? <Badge tone="amber">{local("5D", "5D")}</Badge> : <span className="muted">—</span>}</td>
      <td>{retailMoney(item.unit_price)}</td>
      <td>{item.quantity}</td>
      <td className="amount-cell">{retailMoney(item.received_amount)}{item.received_amount !== item.amount && <small>{local(`折前 ${retailMoney(item.amount)}`, `Before adjustment ${retailMoney(item.amount)}`)}</small>}</td>
      <td>{paymentLabel(sale.payment_method, local)}</td>
      <td>{sale.member_name || local("非会员", "Non-member")}</td>
      <td>{sale.code}</td>
      <td><Badge tone={sale.status === "paid" ? "green" : "neutral"}>{sale.status === "paid" ? local("已入账", "Posted") : sale.status === "cancelled" ? local("已取消", "Cancelled") : sale.status}</Badge></td>
      <td><div className="table-actions">{itemIndex === 0 && canWrite && sale.status === "paid" && <button className="text-button danger" type="button" onClick={() => { setError(""); setCancelTarget(sale); }}>{local("撤销整单", "Cancel order")}</button>}{itemIndex === 0 && canWrite && sale.status === "cancelled" && <RecycleDeleteButton resource="retail-sales" id={sale.id} label={`零售销售单 ${sale.code}`} onDeleted={load}/>}</div></td>
    </tr>))}</tbody></table></ResponsiveTable>
    <div className="retail-total-bar"><span>{local("本页已入账合计", "Posted total on this page")}</span><strong>{retailMoney(totalAmount)}</strong></div></section>}

    {detailTarget && <Modal wide className="retail-sale-detail-modal" title={local(`消费详情 · ${detailTarget.code}`, `Sale details · ${detailTarget.code}`)} onClose={() => setDetailTarget(null)}>
      {detailLoading ? <Spinner/> : detailError ? <><Notice error message={detailError}/><button className="button button-outline" type="button" onClick={() => void openDetail(detailTarget)}>{local("重新加载", "Retry")}</button></> : detail ? <>
        <dl className="retail-sale-meta">
          <div><dt>{local("销售单号", "Order no.")}</dt><dd>{detail.code}</dd></div>
          <div><dt>{local("购买时间", "Purchased at")}</dt><dd>{detail.occurred_at.slice(0, 16)}</dd></div>
          <div><dt>{local("状态", "Status")}</dt><dd><Badge tone={detail.status === "paid" ? "green" : "neutral"}>{detail.status === "paid" ? local("已入账", "Posted") : detail.status === "cancelled" ? local("已取消", "Cancelled") : detail.status}</Badge></dd></div>
          <div><dt>{local("实收金额", "Amount received")}</dt><dd>{retailMoney(detail.amount)}</dd></div>
          <div><dt>{local("会员", "Member")}</dt><dd>{detail.member_name || local("非会员", "Non-member")}</dd></div>
          <div><dt>{local("结账方式", "Payment")}</dt><dd>{paymentLabel(detail.payment_method, local)}</dd></div>
          <div><dt>{local("商品合计", "Products subtotal")}</dt><dd>{retailMoney(detail.gross_amount)}</dd></div>
          <div><dt>{local("折扣 / 调整", "Discount / adjustment")}</dt><dd>{retailMoney(detail.discount_amount)}</dd></div>
          <div><dt>{local("价内税率", "Tax-inclusive rate")}</dt><dd>{detail.tax_rate}%</dd></div>
          <div><dt>{local("操作账号", "Created by")}</dt><dd>{detail.created_by || "—"}</dd></div>
          {detail.cancelled_at && <div><dt>{local("撤销时间", "Cancelled at")}</dt><dd>{detail.cancelled_at.slice(0, 16)}</dd></div>}
          {detail.cancelled_by && <div><dt>{local("撤销账号", "Cancelled by")}</dt><dd>{detail.cancelled_by}</dd></div>}
          <div className="retail-sale-meta-wide"><dt>{local("备注", "Notes")}</dt><dd>{detail.note || "—"}</dd></div>
        </dl>
        <ResponsiveTable><table className="data-table"><thead><tr><th>{local("商品名称", "Product")}</th><th>{local("商品编号", "Code")}</th><th>{local("归属", "Ownership")}</th><th>{local("5D", "5D")}</th><th>{local("单价", "Price")}</th><th>{local("数量", "Qty")}</th><th>{local("折前小计", "Before adjustment")}</th><th>{local("分摊实收", "Allocated received")}</th><th>{local("税率", "Tax")}</th></tr></thead><tbody>{detail.items.map((item) => <tr key={item.id}>
          <td><strong>{item.product_name}</strong></td><td>{item.product_code}</td><td>{local(OWNERSHIP_LABELS[item.ownership][0], OWNERSHIP_LABELS[item.ownership][1])}</td><td>{item.is_5d ? local("是", "Yes") : "—"}</td><td>{retailMoney(item.unit_price)}</td><td>{item.quantity}</td><td>{retailMoney(item.amount)}</td><td className="amount-cell">{retailMoney(item.received_amount)}</td><td>{item.tax_rate}%</td>
        </tr>)}</tbody></table></ResponsiveTable>
      </> : null}
    </Modal>}

    {cancelTarget && <Modal title={local("取消这笔结算", "Cancel this checkout")} onClose={() => { if (!busy) setCancelTarget(null); }}>
      <div className="logout-confirmation">
        <p>{local(`确定撤销整张销售单 ${cancelTarget.code} 吗？订单内全部商品都会退回库存，全部关联流水都会取消，不只是当前筛选出的商品行。`, `Cancel the entire order ${cancelTarget.code}? All items will be returned to stock and every linked ledger entry will be cancelled, not just the rows in this filtered view.`)}</p>
        {error && <Notice error message={error}/>}
        <div className="logout-confirmation-actions"><button className="button button-outline" disabled={busy} type="button" onClick={() => setCancelTarget(null)}>{local("返回", "Back")}</button><button className="button button-danger-ghost" disabled={busy} type="button" onClick={() => void cancel()}>{busy ? local("处理中…", "Processing…") : local("确认撤销", "Confirm")}</button></div>
      </div>
    </Modal>}
  </div>;
}