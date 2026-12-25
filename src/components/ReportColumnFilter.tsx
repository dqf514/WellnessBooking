import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLanguage } from "@/context/LanguageContext";
import { Icon } from "@/components/UI";

export type ColumnFilter =
  | { kind: "values"; values: string[] }
  | { kind: "range"; min: string; max: string };

export interface FilterColumn { key: string; kind: "dimension" | "metric" }

/** 报表结果表格的列筛选（客户端）：维度列按值多选，指标列按数值区间。 */
export function filterReportRows<T extends Record<string, number | string>>(rows: T[], columns: FilterColumn[], filters: Record<string, ColumnFilter>): T[] {
  return rows.filter((row) => columns.every((column) => {
    const filter = filters[column.key];
    if (!filter) return true;
    if (filter.kind === "values") return filter.values.length === 0 || filter.values.includes(String(row[column.key] ?? ""));
    const value = Number(row[column.key] ?? 0);
    const min = filter.min.trim() === "" ? null : Number(filter.min);
    const max = filter.max.trim() === "" ? null : Number(filter.max);
    if (min !== null && Number.isFinite(min) && value < min) return false;
    if (max !== null && Number.isFinite(max) && value > max) return false;
    return true;
  }));
}

export function isFilterActive(filter?: ColumnFilter): boolean {
  if (!filter) return false;
  if (filter.kind === "values") return filter.values.length > 0;
  return filter.min.trim() !== "" || filter.max.trim() !== "";
}

/** 表头里的筛选按钮：点开面板选值/填区间；面板挂到 body，表格的 overflow 容器裁不到。 */
export function ReportColumnFilter({ label, kind, values, filter, onChange }: { label: string; kind: "dimension" | "metric"; values: string[]; filter?: ColumnFilter; onChange: (next: ColumnFilter | undefined) => void }) {
  const { local } = useLanguage();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [query, setQuery] = useState("");
  const buttonRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const active = isFilterActive(filter);
  useEffect(() => {
    if (!open) return;
    const onDown = (event: MouseEvent) => { const target = event.target as Node; if (buttonRef.current?.contains(target) || panelRef.current?.contains(target)) return; setOpen(false); };
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    const onScroll = (event: Event) => { if (panelRef.current && event.target instanceof Node && panelRef.current.contains(event.target)) return; setOpen(false); };
    const onResize = () => setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onResize);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); window.removeEventListener("scroll", onScroll, true); window.removeEventListener("resize", onResize); };
  }, [open]);
  useLayoutEffect(() => {
    if (!open) { setPos(null); return; }
    const button = buttonRef.current, panel = panelRef.current;
    if (!button || !panel) return;
    const rect = button.getBoundingClientRect();
    const width = panel.offsetWidth, height = panel.offsetHeight;
    const gap = 6, margin = 8;
    const top = window.innerHeight - rect.bottom >= height + gap + margin ? rect.bottom + gap : Math.max(margin, rect.top - gap - height);
    const left = Math.max(margin, Math.min(rect.left, window.innerWidth - width - margin));
    setPos({ top, left });
  }, [open]);
  const selected = filter?.kind === "values" ? filter.values : [];
  const min = filter?.kind === "range" ? filter.min : "";
  const max = filter?.kind === "range" ? filter.max : "";
  const keyword = query.trim().toLowerCase();
  const shownValues = keyword ? values.filter((value) => value.toLowerCase().includes(keyword)) : values;
  function toggleValue(value: string) {
    const next = selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value];
    onChange(next.length ? { kind: "values", values: next } : undefined);
  }
  function setRange(nextMin: string, nextMax: string) {
    onChange(nextMin.trim() === "" && nextMax.trim() === "" ? undefined : { kind: "range", min: nextMin, max: nextMax });
  }
  return <>
    <button ref={buttonRef} type="button" className={`report-filter-trigger ${active ? "active" : ""}`} aria-expanded={open} title={local(`筛选：${label}`, `Filter: ${label}`)} onClick={() => setOpen((value) => !value)}>{label}<Icon name="sliders" size={12}/>{active && <span className="report-filter-dot"/>}</button>
    {open && createPortal(<div ref={panelRef} className="report-filter-panel" style={{ top: pos?.top ?? 0, left: pos?.left ?? 0, visibility: pos ? "visible" : "hidden" }}>
      <strong className="report-filter-title">{label}</strong>
      {kind === "dimension" ? <>
        {values.length > 8 && <input className="report-filter-search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={local("搜索值…", "Search values…")}/>}
        <div className="report-filter-values">
          {shownValues.length === 0 && <span className="muted">{local("没有可选值", "No values")}</span>}
          {shownValues.map((value) => <label key={value}><input type="checkbox" checked={selected.includes(value)} onChange={() => toggleValue(value)}/><span>{value === "" ? local("（空）", "(empty)") : value}</span></label>)}
        </div>
        <div className="report-filter-actions"><button className="text-button" type="button" disabled={!selected.length} onClick={() => onChange(undefined)}>{local("清除筛选", "Clear filter")}</button></div>
      </> : <>
        <div className="report-filter-range">
          <input type="number" step="any" inputMode="decimal" value={min} placeholder={local("最小值", "Min")} onChange={(event) => setRange(event.target.value, max)}/>
          <span>–</span>
          <input type="number" step="any" inputMode="decimal" value={max} placeholder={local("最大值", "Max")} onChange={(event) => setRange(min, event.target.value)}/>
        </div>
        <div className="report-filter-actions"><button className="text-button" type="button" disabled={!active} onClick={() => onChange(undefined)}>{local("清除筛选", "Clear filter")}</button></div>
      </>}
    </div>, document.body)}
  </>;
}
