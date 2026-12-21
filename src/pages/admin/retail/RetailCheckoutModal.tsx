import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Field, Notice } from "@/components/AdminUI";
import { NumberInput } from "@/components/NumberInput";
import { EntryOptionsFields } from "@/components/EntryOptionsFields";
import { MemberPicker } from "@/components/MemberPicker";
import { Icon, Modal } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { apiFetch } from "@/lib/api";
import { usePaymentMethods } from "@/lib/paymentDictionary";
import { isOnAccount, paymentLabel } from "@/lib/financeCopy";
import { OWNERSHIP_LABELS, retailMoney, type RetailProduct, type RetailSale } from "@/lib/retail";

/**
 * 零售结算弹窗：列出已勾选的商品（每行可单独标 5D），可改数量与折扣，
 * 结账方式与手动入账一致。自有与寄售商品可以在同一单里一起结。
 */
export function RetailCheckoutModal({ items, picked, fiveD, onClose, onDone }: { items: RetailProduct[]; picked: Record<number, number>; fiveD: Record<number, boolean>; onClose: () => void; onDone: () => void | Promise<void> }) {
  const { local } = useLanguage();
  const methods = usePaymentMethods();
  const [rows, setRows] = useState(() => items.map((item) => ({ id: item.id, name: item.name, name_en: item.name_en, code: item.code, ownership: item.ownership, unit: item.unit, stock: item.stock, unit_price: item.price, quantity: picked[item.id] ?? 1, is_5d: !!fiveD[item.id] })));
  const [memberId, setMemberId] = useState("");
  const [method, setMethod] = useState(methods[0] ?? "cash");
  const [retailTaxRate, setRetailTaxRate] = useState(13);
  const [fiveDTaxRate, setFiveDTaxRate] = useState(6);
  const [discount, setDiscount] = useState("");
  const [amount, setAmount] = useState("");
  const [amountTouched, setAmountTouched] = useState(false);
  const [note, setNote] = useState("");
  const [recordCash, setRecordCash] = useState(true);
  const [revenueMode, setRevenueMode] = useState("immediate");
  const [revenueStartOn, setRevenueStartOn] = useState("");
  const [revenueDays, setRevenueDays] = useState("365");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sale, setSale] = useState<RetailSale | null>(null);

  const gross = useMemo(() => rows.reduce((sum, row) => sum + row.unit_price * row.quantity, 0), [rows]);
  const discountValue = Number(discount) || 0;
  const autoAmount = Math.max(0, Math.round((gross - discountValue) * 100) / 100);
  const effectiveAmount = amountTouched ? Number(amount) || 0 : autoAmount;
  const fiveDCount = rows.filter((row) => row.is_5d).length;

  useEffect(() => {
    void apiFetch<{ tax_rate: number; tax_rate_5d: number }>("/api/admin/retail/categories/retail-tax").then((result) => {
      setRetailTaxRate(result.tax_rate);
      setFiveDTaxRate(result.tax_rate_5d);
    }).catch(() => undefined);
  }, []);
  useEffect(() => { if (isOnAccount(method)) setRecordCash(false); }, [method]);
  // 折扣或数量变化时，除非前台自己填过实收，否则跟着自动算。
  useEffect(() => { if (!amountTouched) setAmount(String(autoAmount)); }, [amountTouched, autoAmount]);

  function update(id: number, patch: Partial<(typeof rows)[number]>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    try {
      const result = await apiFetch<RetailSale>("/api/admin/retail/checkout", { method: "POST", json: { items: rows.map((row) => ({ product_id: row.id, quantity: row.quantity, unit_price: row.unit_price, is_5d: row.is_5d })), member_id: memberId ? Number(memberId) : null, payment_method: method, discount_amount: discountValue, amount: effectiveAmount, tax_rate: retailTaxRate, tax_rate_5d: fiveDTaxRate, note, record_cash: recordCash, revenue_mode: revenueMode, revenue_start_on: revenueStartOn, revenue_days: Number(revenueDays) } });
      setSale(result);
    } catch (err) { setError(err instanceof Error ? err.message : local("结算失败", "Checkout failed")); }
    finally { setBusy(false); }
  }

  return <Modal wide title={local("零售结算", "Retail checkout")} onClose={() => { if (!busy) onClose(); }}>
    {sale ? <div className="retail-done">
      <span className="retail-done-icon"><Icon name="check" size={26}/></span>
      <h3>{local("结算完成", "Checkout complete")}</h3>
      <p>{local(`销售单号 ${sale.code}`, `Order ${sale.code}`)} · {retailMoney(sale.amount)}</p>
      <div className="retail-done-actions"><button className="button button-outline" type="button" onClick={() => void onDone()}>{local("完成", "Done")}</button></div>
    </div> : <form className="form-grid two-columns" onSubmit={submit}>
      {error && <div className="span-two"><Notice error message={error}/></div>}
      <div className="span-two retail-checkout-list">
        <header><strong>{local("已选商品", "Selected products")}</strong><span>{local("每行可以单独标记是否来自 5D 课程；自有与寄售商品可以在同一单里一起结。", "Mark each line if it was sold inside a 5D course; own and consigned goods can be checked out together.")}</span></header>
        {rows.map((row) => <div className="retail-checkout-row" key={row.id}>
          <div className="retail-checkout-name"><strong>{local(row.name, row.name_en)}</strong><small>{row.code} · {local(OWNERSHIP_LABELS[row.ownership][0], OWNERSHIP_LABELS[row.ownership][1])}</small></div>
          <span className="retail-checkout-price">{retailMoney(row.unit_price)}</span>
          <div className="retail-qty"><button className="button button-small button-outline" type="button" onClick={() => update(row.id, { quantity: Math.max(1, row.quantity - 1) })}>−</button><NumberInput aria-label={local(`${row.name} 数量`, `${row.name} quantity`)} min={1} max={row.stock} value={row.quantity} onChange={(value) => update(row.id, { quantity: Math.max(1, Math.min(row.stock, Number(value) || 1)) })}/><button className="button button-small button-outline" disabled={row.quantity >= row.stock} type="button" onClick={() => update(row.id, { quantity: row.quantity + 1 })}>+</button></div>
          <label className="retail-5d"><input type="checkbox" checked={row.is_5d} onChange={(event) => update(row.id, { is_5d: event.target.checked })}/>{local("5D", "5D")}</label>
          <strong className="retail-checkout-subtotal">{retailMoney(row.unit_price * row.quantity)}</strong>
        </div>)}
      </div>
      <Field label={local("关联会员（可选）", "Linked member (optional)")}><MemberPicker value={memberId} onChange={setMemberId}/></Field>
      <Field label={local("价内税率", "Tax-inclusive rates")} hint={local("税率取自入账类别词典，历史订单保留结算时快照", "Rates come from the category dictionary; each order keeps its own snapshot")}><input readOnly value={local(`零售 ${retailTaxRate}% · 5D ${fiveDTaxRate}%`, `Retail ${retailTaxRate}% · 5D ${fiveDTaxRate}%`)}/></Field>
      <Field label={local("商品合计", "Products subtotal")}><input readOnly value={retailMoney(gross)}/></Field>
      <Field label={local("折扣 / 调整金额", "Discount / adjustment")} hint={local("供应商的货买得多会有折扣；填正数表示优惠掉的金额", "Suppliers may discount bulk orders; enter the amount given off")}><NumberInput min={0} step="0.01" value={discount} onChange={setDiscount}/></Field>
      <Field label={local("实收金额", "Amount received")} hint={local("默认按「合计 − 折扣」自动算，也可以直接改（例如抹零）", "Defaults to subtotal minus discount; override it here (e.g. to round off)")}><NumberInput required min={0} step="0.01" value={amount} onChange={(value) => { setAmountTouched(true); setAmount(value); }}/></Field>
      <Field label={local("结账方式", "Payment method")}><select value={method} onChange={(event) => setMethod(event.target.value)}>{methods.map((value) => <option key={value} value={value}>{paymentLabel(value, local)}</option>)}</select></Field>
      <Field label={local("备注（选填）", "Notes (optional)")}><input value={note} onChange={(event) => setNote(event.target.value)} placeholder={local("例如：5D 课程现场售卖", "e.g. sold during a 5D course")}/></Field>
      <EntryOptionsFields recordCash={recordCash} revenueMode={revenueMode} revenueStartOn={revenueStartOn} revenueDays={revenueDays} onRecordCashChange={setRecordCash} onRevenueModeChange={setRevenueMode} onRevenueStartOnChange={setRevenueStartOn} onRevenueDaysChange={setRevenueDays} onAccount={isOnAccount(method)}/>
      <div className="span-two retail-checkout-summary"><span>{local(`共 ${rows.length} 种商品${fiveDCount > 0 ? ` · 其中 ${fiveDCount} 项来自 5D 课程` : ""}`, `${rows.length} products${fiveDCount > 0 ? ` · ${fiveDCount} from 5D courses` : ""}`)}</span><strong>{retailMoney(effectiveAmount)}</strong></div>
      <button className="button button-primary button-full span-two" disabled={busy || rows.length === 0 || effectiveAmount <= 0 || discountValue > gross || (!recordCash && revenueMode === "none")} type="submit">{busy ? local("结算中…", "Checking out…") : local("确认结算", "Confirm checkout")}</button>
    </form>}
  </Modal>;
}