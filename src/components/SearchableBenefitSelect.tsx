import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/UI";
import { useLanguage } from "@/context/LanguageContext";
import { courseTypeLabel } from "@/lib/financeCopy";

export interface BenefitCourseOption { id: number; name: string; name_en: string; course_type: string; duration_minutes: number }

interface Option { value: string; title: string; hint: string; group: string; order: number; search: string }

// 课程分组顺序：与权益里的大类一致，课程多时按类别归拢方便找。
const TYPE_ORDER = ["group", "private", "assessment", "workshop", "training"];

/** 权益选择：既可以是课程类别，也可以是课程库里的某一门课。
 * 课程多时直接输入名称或类别检索（输入「私教」会列出全部私教课），选项按类别分组。 */
export function SearchableBenefitSelect({ categories, courses, value, fallbackLabel, label, onChange }: { categories: string[]; courses: BenefitCourseOption[]; value: string; fallbackLabel?: string; label: string; onChange: (value: string) => void }) {
  const { admin: a, local } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const options = useMemo<Option[]>(() => [
    ...categories.map((type, index) => ({ value: type, title: courseTypeLabel(type, local), hint: local("全部此类课程", "All classes of this type"), group: a("课程类别"), order: index, search: `${type} ${courseTypeLabel(type, local)}` })),
    ...courses.map((course, index) => { const typeLabel = courseTypeLabel(course.course_type, local); return { value: `course:${course.id}`, title: local(course.name, course.name_en), hint: `${typeLabel} · ${course.duration_minutes} ${local("分钟", "min")}`, group: `${a("指定课程")} · ${typeLabel}`, order: 10 + Math.max(0, TYPE_ORDER.indexOf(course.course_type)) + index / 1000, search: `${course.name} ${course.name_en} ${course.course_type} ${typeLabel}` }; }),
  ], [categories, courses]);
  const selected = options.find((option) => option.value === value);
  const text = (option?: Option) => option ? `${option.title} · ${option.hint}` : fallbackLabel ? `${fallbackLabel} · ${local("已不在课程库", "no longer in the course library")}` : "";
  const [query, setQuery] = useState(text(selected));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [dropUp, setDropUp] = useState(false);
  useEffect(() => { if (!open) setQuery(text(selected)); }, [value, selected?.title, selected?.hint, fallbackLabel, local]);
  const filtered = useMemo(() => { const term = query.trim().toLocaleLowerCase(); return term ? options.filter((option) => option.search.toLocaleLowerCase().includes(term)) : options; }, [options, query]);
  const shown = filtered.slice(0, 80);
  const groups = useMemo(() => {
    const buckets = new Map<string, { order: number; items: Option[] }>();
    for (const option of shown) { const bucket = buckets.get(option.group); buckets.set(option.group, { order: bucket?.order ?? option.order, items: [...(bucket?.items ?? []), option] }); }
    return [...buckets.entries()].sort((left, right) => left[1].order - right[1].order);
  }, [shown]);
  const flat = useMemo(() => groups.flatMap(([, bucket]) => bucket.items), [groups]);
  function show() { const rect = inputRef.current?.getBoundingClientRect(); setDropUp(Boolean(rect && rect.bottom + 300 > window.innerHeight)); setOpen(true); }
  function choose(option: Option) { onChange(option.value); setQuery(text(option)); setOpen(false); setActive(0); }
  return <div className={dropUp ? "searchable-select drop-up" : "searchable-select"}>
    <input ref={inputRef} role="combobox" aria-label={label} aria-expanded={open} aria-controls={listId} aria-autocomplete="list" value={query} placeholder={local("输入课程名称或类别检索", "Search class name or type")} onFocus={(event) => { show(); setQuery(""); event.target.select(); }} onBlur={() => window.setTimeout(() => { setOpen(false); setQuery(text(selected)); }, 120)} onChange={(event) => { setQuery(event.target.value); show(); setActive(0); }} onKeyDown={(event) => {
      if (event.key === "ArrowDown") { event.preventDefault(); show(); setActive((current) => Math.min(flat.length - 1, current + 1)); }
      if (event.key === "ArrowUp") { event.preventDefault(); setActive((current) => Math.max(0, current - 1)); }
      if (event.key === "Enter" && open && flat[active]) { event.preventDefault(); choose(flat[active]); }
      if (event.key === "Escape") { setOpen(false); setQuery(text(selected)); }
    }}/><Icon name="chevron" size={16}/>
    {open && <div className="searchable-options" id={listId} role="listbox">{filtered.length > 80 && <p className="searchable-hint">{local("课程较多，先输入名称或类别（如「私教」）缩小范围", "Many courses — type a name or a class type (e.g. “PT”) to narrow the list")}</p>}{groups.map(([group, bucket]) => <div className="searchable-group" key={group}><span className="searchable-group-title">{group}</span>{bucket.items.map((option) => { const index = flat.indexOf(option); return <button key={option.value} className={index === active ? "active" : ""} type="button" role="option" aria-selected={option.value === value} onMouseDown={(event) => event.preventDefault()} onClick={() => choose(option)}><strong>{option.title}</strong><small>{option.hint}</small></button>; })}</div>)}{!filtered.length && <p>{local("没有匹配的类别或课程，请更换关键词", "No matching class type or course")}</p>}</div>}
  </div>;
}
