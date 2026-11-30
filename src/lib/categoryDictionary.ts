import { apiFetch } from "@/lib/api";
import { setCategoryDictionary, type CategoryEntry } from "@/lib/financeCopy";

/** 入账类别词典：产品页、财务页的下拉都读这里，管理员在「系统设置 → 类别词典」维护。 */
let pending: Promise<CategoryEntry[]> | null = null;

export async function loadCategoryDictionary(force = false): Promise<CategoryEntry[]> {
  if (!force && pending) return pending;
  pending = apiFetch<{ items: CategoryEntry[] }>("/api/admin/transaction-categories")
    .then((data) => {
      const items = data.items ?? [];
      setCategoryDictionary(items);
      return items;
    })
    .catch(() => {
      // 词典读不到时用静态兜底列表，页面照常显示，不白屏。
      return [];
    });
  return pending;
}
