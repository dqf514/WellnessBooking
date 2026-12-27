import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Field, Notice } from "@/components/AdminUI";
import { Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch, downloadFile } from "@/lib/api";
import { money, today } from "@/lib/date";

interface MemberCardReportItem {
  card_id: number;
  purchased_at: string;
  member_name: string;
  product_name: string;
  total: number;
  used: number;
  remaining: number;
  starts_on: string;
  expires_on: string;
  history_amount: number;
  period_amount: number;
  balance: number;
  note: string;
}

export function MemberCardReportModal({ onClose, onExported }: { onClose: () => void; onExported?: () => void }) {
  const { local } = useLanguage();
  const [from, setFrom] = useState(today().slice(0, 8) + "01");
  const [to, setTo] = useState(today());
  const [items, setItems] = useState<MemberCardReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState("");
  const latestRequest = useRef(0);
  const validPeriod = Boolean(from && to && from <= to);
  const totals = useMemo(() => items.reduce((sum, item) => ({
    history: sum.history + item.history_amount,
    period: sum.period + item.period_amount,
    balance: sum.balance + item.balance,
  }), { history: 0, period: 0, balance: 0 }), [items]);
  const periodHeader = from.slice(0, 7) === to.slice(0, 7)
    ? local(`${from.slice(0, 4)}年${Number(from.slice(5, 7))}月的消费`, `Consumption in ${from.slice(0, 7)}`)
    : local(`${from} 至 ${to} 消费`, `Consumption from ${from} to ${to}`);

  const load = useCallback(async () => {
    if (!from || !to || to < from) {
      setError(local("请选择有效的报表日期区间", "Select a valid report date range"));
      setLoading(false);
      return;
    }
    const requestId = ++latestRequest.current;
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ date_from: from, date_to: to });
      const result = await apiFetch<{ items: MemberCardReportItem[]; total: number }>(`/api/admin/export/member-cards?${params}`);
      if (requestId === latestRequest.current) setItems(result.items);
    } catch (err) {
      if (requestId === latestRequest.current) setError(err instanceof Error ? err.message : local("清单加载失败", "Failed to load card list"));
    } finally {
      if (requestId === latestRequest.current) setLoading(false);
    }
  }, [from, to, local]);

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 200);
    return () => window.clearTimeout(timer);
  }, [load]);

  async function exportReport() {
    if (!validPeriod) {
      setError(local("请选择有效的报表日期区间", "Select a valid report date range"));
      return;
    }
    setExporting(true);
    setError("");
    try {
      const params = new URLSearchParams({ date_from: from, date_to: to });
      await downloadFile(`/api/admin/export/member-cards.xlsx?${params}`, `会员卡明细-${from}-${to}.xlsx`);
      onExported?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : local("导出失败，请稍后重试", "Export failed. Please try again later."));
    } finally {
      setExporting(false);
    }
  }

  return <Modal
    wide
    className="member-card-report-modal"
    title={local("会员卡月度明细", "Membership card monthly report")}
    onClose={onClose}
    actions={<button className="button button-primary" type="button" disabled={exporting || !validPeriod} onClick={() => void exportReport()}><Icon name="download" size={17}/>{exporting ? local("导出中…", "Exporting…") : local("导出 Excel", "Export Excel")}</button>}
  >
    <section className="member-card-report-toolbar">
      <Field label={local("期间开始日期", "Period from")}><input type="date" value={from} onChange={(event) => setFrom(event.target.value)}/></Field>
      <Field label={local("统计截止日期", "Report as of")}><input type="date" value={to} onChange={(event) => setTo(event.target.value)}/></Field>
      <div className="member-card-report-summary" aria-live="polite">
        <strong>{local(`${items.length} 张有效会员卡`, `${items.length} active cards`)}</strong>
        <span>{local("历史消费", "Historical")} {money(totals.history)} · {local("期间消费", "Period")} {money(totals.period)} · {local("会员卡余额", "Balance")} {money(totals.balance)}</span>
      </div>
    </section>
    {error && <Notice error message={error}/>}
    {loading ? <Spinner/> : <section className="panel table-panel member-card-report-table">
      <ResponsiveTable><table className="data-table"><thead><tr>
        <th>{local("序号", "No.")}</th><th>{local("收款日期", "Payment date")}</th><th>{local("会员姓名", "Member")}</th><th>{local("会员卡类型", "Card type")}</th><th>{local("总次数/天数", "Total")}</th><th>{local("已使用次数/天数", "Used")}</th><th>{local("剩余次数/天数", "Remaining")}</th><th>{local("开卡日期", "Starts")}</th><th>{local("截止日期", "Expires")}</th><th>{local("历史消费", "Historical")}</th><th>{periodHeader}</th><th>{local("会员卡余额", "Balance")}</th><th>{local("备注", "Notes")}</th>
      </tr></thead><tbody>{items.map((item, index) => <tr key={item.card_id}>
        <td>{index + 1}</td><td>{item.purchased_at || "—"}</td><td><strong>{item.member_name}</strong></td><td>{item.product_name}</td><td>{item.total}</td><td>{item.used}</td><td>{item.remaining}</td><td>{item.starts_on || "—"}</td><td>{item.expires_on || "—"}</td><td>{money(item.history_amount)}</td><td>{money(item.period_amount)}</td><td className="amount-cell">{money(item.balance)}</td><td><span className="member-card-report-note" title={item.note}>{item.note || "—"}</span></td>
      </tr>)}</tbody></table></ResponsiveTable>
      {!items.length && <Empty>{local("所选截止日期暂无有效会员卡", "No active membership cards as of the selected date")}</Empty>}
    </section>}
  </Modal>;
}
