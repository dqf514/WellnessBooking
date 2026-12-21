import { useLanguage } from "@/context/LanguageContext";

/** 零售商品板块的类型与文案。与后端 backend/app/retail_service.py 保持一致。 */

export type RetailOwnership = "own" | "consign";
export type RetailStockKind = "inbound" | "outbound" | "loss" | "gift" | "initial";

export interface RetailProduct {
  id: number;
  code: string;
  name: string;
  name_en: string;
  ownership: RetailOwnership;
  unit: string;
  image_url: string;
  price: number;
  cost_price: number;
  supplier: string;
  initial_stock: number;
  stock: number;
  active: boolean;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface RetailStockMove {
  id: number;
  product_id: number;
  product_name: string;
  product_name_en: string;
  product_code: string;
  ownership: RetailOwnership;
  unit: string;
  kind: RetailStockKind;
  quantity: number;
  total_cost: number;
  note: string;
  created_by: string;
  occurred_at: string;
}

export interface RetailSaleItem {
  id: number;
  sale_id: number;
  product_id: number;
  product_name: string;
  product_code: string;
  ownership: RetailOwnership;
  is_5d: boolean;
  unit_price: number;
  quantity: number;
  amount: number;
  received_amount: number;
  tax_rate: number;
}

/** 商品明细弹层里的销售行：不是完整销售单，只列出这一件商品在那一单里的情况。 */
export interface RetailSaleDetail {
  sale_code: string;
  occurred_at: string;
  quantity: number;
  amount: number;
  is_5d: boolean;
  status: string;
}

export interface RetailSale {
  id: number;
  code: string;
  member_id: number | null;
  member_name: string;
  payment_method: string;
  gross_amount: number;
  discount_amount: number;
  amount: number;
  tax_rate: number;
  note: string;
  status: string;
  created_by: string;
  occurred_at: string;
  cancelled_at: string | null;
  cancelled_by: string;
  items: RetailSaleItem[];
}

/** 商品单位：与勤鸟一致，后端 RETAIL_UNITS 是同一份。 */
export const RETAIL_UNITS = ["瓶", "件", "个", "听", "盒", "箱", "条", "份", "杯"];

export const RETAIL_UNITS_EN: Record<string, string> = { 瓶: "bottle", 件: "piece", 个: "unit", 听: "can", 盒: "box", 箱: "case", 条: "strip", 份: "portion", 杯: "cup" };

export const OWNERSHIP_LABELS: Record<RetailOwnership, [string, string]> = {
  own: ["自有商品", "Own goods"],
  consign: ["寄售商品", "Consigned goods"],
};

export const STOCK_KIND_LABELS: Record<RetailStockKind, [string, string]> = {
  inbound: ["入库", "Stock in"],
  outbound: ["出库", "Stock out"],
  loss: ["报损", "Damage"],
  gift: ["赠送", "Gift"],
  initial: ["期初库存", "Opening stock"],
};

/** 出入库里会减库存的三种。 */
export const STOCK_DECREASE_KINDS: RetailStockKind[] = ["outbound", "loss", "gift"];

/** 金额：零售要精确到分，不能用会员端那个取整的 money()。 */
export function retailMoney(value: number) {
  return `¥${new Intl.NumberFormat("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(value) || 0)}`;
}

export function ownershipLabel(ownership: string, local: (zh: string, en?: string) => string) {
  const copy = OWNERSHIP_LABELS[ownership as RetailOwnership];
  return copy ? local(copy[0], copy[1]) : ownership;
}

export function stockKindLabel(kind: string, local: (zh: string, en?: string) => string) {
  const copy = STOCK_KIND_LABELS[kind as RetailStockKind];
  return copy ? local(copy[0], copy[1]) : kind;
}

export function unitLabel(unit: string, local: (zh: string, en?: string) => string) {
  return local(unit, RETAIL_UNITS_EN[unit] ?? unit);
}

/** 会员端 i18n 的 local() 在英文界面下才用 en；后台统一走这个。 */
export function useRetailCopy() {
  const { local } = useLanguage();
  return { local, money: retailMoney, ownershipLabel: (value: string) => ownershipLabel(value, local), stockKindLabel: (value: string) => stockKindLabel(value, local), unitLabel: (value: string) => unitLabel(value, local) };
}