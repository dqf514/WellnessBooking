import type { Transaction } from "@/types";
import { courseTypeName } from "@/lib/courseTypeDictionary";

export const productCategories = ["group", "private", "annual", "workshop", "training"];
export const financeCategories = ["group", "private", "annual", "workshop", "training", "enterprise", "5d", "retail", "misc"];
const categoryCopy: Record<string, [string, string]> = {
  group: ["团课", "Group classes"],
  private: ["私教/评估", "PT / Assessment"],
  assessment: ["私教/评估", "PT / Assessment"],
  annual: ["年卡/组合套餐", "Annual / Package"],
  package: ["年卡/组合套餐", "Annual / Package"],
  workshop: ["工作坊", "Workshops"],
  training: ["培训课", "Training"],
  enterprise: ["企业课", "Corporate"],
  "5d": ["5D课程", "5D course"],
  retail: ["零售商品", "Retail goods"],
  misc: ["杂项", "Miscellaneous"],
};

/** 入账类别词典条目，由「系统设置 → 类别词典」维护。 */
export type CategoryEntry = {
  code: string;
  name: string;
  name_en: string;
  tax_rate: number;
  description: string;
  sort_order: number;
  active: boolean;
};

// 词典缓存：拉一次之后常驻内存，所有页面共用；读不到时回退到上面的静态表。
let categoryDictionary: CategoryEntry[] = [];

export function setCategoryDictionary(items: CategoryEntry[]) {
  categoryDictionary = Array.isArray(items) ? items : [];
}

export function getCategoryDictionary() {
  return categoryDictionary;
}

/** 词典里启用的类别；词典为空时回退到静态列表。 */
export function activeCategories(fallback: string[] = financeCategories) {
  if (!categoryDictionary.length) return fallback;
  return categoryDictionary.filter((item) => item.active).sort((a, b) => a.sort_order - b.sort_order).map((item) => item.code);
}

/** 该类别的税率（价内 %）；词典里没有就是 6%。 */
export function categoryTaxRate(code: string) {
  const item = categoryDictionary.find((entry) => entry.code === canonicalCategory(code));
  return item ? Number(item.tax_rate) : 6;
}

export const paymentCopy: Record<string, [string, string]> = {
  cash: ["现金", "Cash"], pos: ["POS 通", "POS"], company_qr: ["公司二维码", "Company QR code"], alipay: ["支付宝", "Alipay"], wechat: ["微信", "WeChat Pay"], ar: ["AR account", "AR account"], ent: ["ENT", "ENT"], youzan: ["有赞", "Youzan"], dianping: ["大众点评", "Dianping"], voucher: ["券", "Voucher"], stored_card: ["储值卡", "Stored-value card"], fitness_member: ["健身会员", "Fitness member"], offline_verify: ["到店核销", "In-studio redemption"], on_account: ["挂账", "On account"],
};
export const paymentMethods = Object.keys(paymentCopy);

/** 结账方式词典条目，由「系统设置 → 支付方式」维护。 */
export type PaymentEntry = {
  code: string;
  name: string;
  name_en: string;
  description: string;
  sort_order: number;
  active: boolean;
};

/** 购卡等默认场景的挂账标记；手工入账可按实际到账人工选择是否入流水。 */
export const ON_ACCOUNT = "on_account";

// 结账方式词典缓存：拉一次之后常驻内存，所有下拉共用；读不到时回退到静态表。
let paymentDictionary: PaymentEntry[] = [];

export function setPaymentDictionary(items: PaymentEntry[]) {
  paymentDictionary = Array.isArray(items) ? items : [];
}

export function getPaymentDictionary() {
  return paymentDictionary;
}

/** 词典里启用的结账方式；词典为空时回退到静态列表。 */
export function activePaymentMethods(fallback: string[] = paymentMethods) {
  if (!paymentDictionary.length) return fallback;
  return paymentDictionary.filter((item) => item.active).sort((a, b) => a.sort_order - b.sort_order).map((item) => item.code);
}

export function isOnAccount(value: string) {
  return value === ON_ACCOUNT;
}

export function canonicalCategory(value: string) {
  return value === "assessment" ? "private" : value === "package" ? "annual" : value;
}

export function categoryLabel(value: string, local: (zh: string, en?: string) => string) {
  // 词典里的名称优先（管理员可以随时改名），词典没有再用静态表。
  const item = categoryDictionary.find((entry) => entry.code === canonicalCategory(value));
  if (item) return local(item.name, item.name_en || item.name);
  const copy = categoryCopy[value] ?? [value, value];
  return local(copy[0], copy[1]);
}

// 课程类型（用于套餐分项权益、预约类别等），与财务分类分开命名。
const courseTypeCopy: Record<string, [string, string]> = {
  group: ["团课", "Group class"],
  private: ["私教", "Personal training"],
  assessment: ["体测评估", "Assessment"],
  workshop: ["工作坊", "Workshop"],
  training: ["培训课", "Training"],
  enterprise: ["企业课", "Corporate class"],
  "5d": ["5D 课程", "5D course"],
};

export function courseTypeLabel(value: string, local: (zh: string, en?: string) => string) {
  const copy = courseTypeCopy[value] ?? [value, value];
  return local(courseTypeName(value) || copy[0], courseTypeName(value, true) || copy[1]);
}

/** 分项权益的标识：指定了卡课产品的用 product:<id>，其余用类别（与后端 _benefit_key 一致）。 */
export function benefitKey(benefit: { course_type: string; product_id?: number }) {
  return benefit.product_id ? `product:${benefit.product_id}` : benefit.course_type;
}

/** 分项权益的显示名：专属权益显示卡课产品名，普通权益显示类别（与卡课产品的分类同一套）。 */
export function benefitLabel(benefit: { course_type: string; product_id?: number; product_name?: string }, local: (zh: string, en?: string) => string) {
  return benefit.product_id ? benefit.product_name || local("指定产品", "Specific product") : categoryLabel(benefit.course_type, local);
}

export function paymentLabel(value: string, local: (zh: string, en?: string) => string) {
  // 词典里的名称优先（管理员可以随时改名），词典没有再用静态表。
  const item = paymentDictionary.find((entry) => entry.code === value);
  if (item) return local(item.name, item.name_en || item.name);
  const copy = paymentCopy[value] ?? [value, value];
  return local(copy[0], copy[1]);
}

export function defaultRevenueMode(category: string, validityDays = 30) {
  const canonical = canonicalCategory(category);
  if (canonical === "private") return "none";
  if (canonical === "annual" || validityDays === 365) return "amortized";
  return "immediate";
}

export function entryTypeLabel(row: Pick<Transaction, "cash_basis" | "revenue_mode" | "kind" | "category">, local: (zh: string, en?: string) => string) {
  if (row.kind === "consumption_reversal") return local("营收冲销", "Revenue reversal");
  if (row.revenue_mode === "amortized") return row.cash_basis ? local("流水+营收（每日均摊）", "Cash + daily revenue") : local("营收（每日均摊）", "Daily revenue");
  if (row.revenue_mode === "immediate") return row.cash_basis ? local("流水+营收", "Cash + revenue") : local("营收", "Revenue");
  if (row.revenue_mode === "none" || (canonicalCategory(row.category) === "private" && ["purchase", "upgrade"].includes(row.kind))) return local("流水", "Cash");
  return row.cash_basis ? local("流水+营收", "Cash + revenue") : local("营收", "Revenue");
}
