import { apiFetch } from "@/lib/api";
import type { CourseCategory } from "@/types";

const FALLBACK: CourseCategory[] = [
  { id: 1, code: "group", name: "团课", name_en: "Group class", description: "", sort_order: 0, active: true },
  { id: 2, code: "private", name: "私教", name_en: "Personal training", description: "", sort_order: 1, active: true },
  { id: 3, code: "assessment", name: "评估", name_en: "Assessment", description: "", sort_order: 2, active: true },
  { id: 4, code: "workshop", name: "工作坊", name_en: "Workshop", description: "", sort_order: 3, active: true },
  { id: 5, code: "training", name: "培训课", name_en: "Training", description: "", sort_order: 4, active: true },
  { id: 6, code: "enterprise", name: "企业课", name_en: "Corporate class", description: "", sort_order: 5, active: true },
  { id: 7, code: "5d", name: "5D 课程", name_en: "5D course", description: "", sort_order: 6, active: true },
];

let items: CourseCategory[] = [];
let pending: Promise<CourseCategory[]> | null = null;

export function setCourseTypeDictionary(values: CourseCategory[]) {
  items = values;
}

export function courseTypeOptions(activeOnly = true) {
  const source = items.length ? items : FALLBACK;
  return source.filter((item) => !activeOnly || item.active).sort((a, b) => a.sort_order - b.sort_order);
}

export function courseTypeName(value: string, english = false) {
  const item = [...items, ...FALLBACK].find((entry) => entry.code === value);
  return item ? (english ? item.name_en || item.name : item.name) : value;
}

export async function loadCourseTypeDictionary(force = false) {
  if (!force && pending) return pending;
  pending = apiFetch<{ items: CourseCategory[] }>("/api/admin/course-categories").then((result) => {
    setCourseTypeDictionary(result.items ?? []);
    return result.items ?? [];
  }).catch(() => []);
  return pending;
}
