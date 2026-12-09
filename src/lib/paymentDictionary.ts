import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import { activePaymentMethods, setPaymentDictionary, type PaymentEntry } from "@/lib/financeCopy";

/** 结账方式词典：购卡、消课入账、财务与报表的下拉都读这里，管理员在「系统设置 → 支付方式」维护。 */
let pending: Promise<PaymentEntry[]> | null = null;

export async function loadPaymentDictionary(force = false): Promise<PaymentEntry[]> {
  if (!force && pending) return pending;
  pending = apiFetch<{ items: PaymentEntry[] }>("/api/admin/payment-methods")
    .then((data) => {
      const items = data.items ?? [];
      setPaymentDictionary(items);
      return items;
    })
    .catch(() => {
      // 词典读不到时用静态兜底列表，页面照常显示，不白屏。
      return [];
    });
  return pending;
}

/** 下拉用的结账方式：先给静态列表，词典拉回来后换成管理员维护的那一份。 */
export function usePaymentMethods(): string[] {
  const [items, setItems] = useState(() => activePaymentMethods());
  useEffect(() => { void loadPaymentDictionary().then(() => setItems(activePaymentMethods())); }, []);
  return items;
}
