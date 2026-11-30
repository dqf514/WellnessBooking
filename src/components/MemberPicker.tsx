import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useLanguage } from "@/context/LanguageContext";
import { fetchMemberOptions, memberLabel } from "@/lib/memberOptions";
import type { MemberOption } from "@/types";

export function MemberPicker({ value, onChange, required = false, excludeId, activeOnly = false }: { value: string; onChange: (id: string) => void; required?: boolean; excludeId?: number; activeOnly?: boolean }) {
  const { local } = useLanguage();
  const listId = useId();
  const [text, setText] = useState("");
  const [options, setOptions] = useState<MemberOption[]>([]);
  const [selected, setSelected] = useState<MemberOption | null>(null);
  const emitted = useRef("");
  const known = useRef(new Map<number, MemberOption>());
  // 会员上千后不再把整份名单塞进 datalist：按输入内容到服务端检索，最多给 60 条候选。
  useEffect(() => {
    const keyword = text.trim();
    // 已经选中的会员就是当前输入内容时不必再检索：拿整条标签去搜只会搜出空列表。
    if (selected && keyword === memberLabel(selected)) return;
    let stopped = false;
    const timer = window.setTimeout(() => {
      fetchMemberOptions({ q: keyword, activeOnly, limit: 60 }).then((items) => {
        if (stopped) return;
        items.forEach((item) => known.current.set(item.id, item));
        setOptions(items);
      }).catch(() => { if (!stopped) setOptions([]); });
    }, 250);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [text, activeOnly, selected]);
  // 外部改了会员编号（例如财务页从流水带出会员）时要反查姓名：先看手上有没有，没有再按编号问一次。
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    if (!value) { setSelected(null); setText(""); return; }
    const cached = known.current.get(Number(value));
    if (cached) { setSelected(cached); setText(memberLabel(cached)); return; }
    let stopped = false;
    fetchMemberOptions({ ids: [Number(value)] }).then((items) => {
      if (stopped) return;
      const member = items[0] ?? null;
      if (!member) { setSelected(null); setText(""); return; }
      known.current.set(member.id, member);
      setSelected(member); setText(memberLabel(member));
    }).catch(() => {});
    return () => { stopped = true; };
  }, [value]);
  const suggestions = useMemo(() => {
    const pool = selected && !options.some((item) => item.id === selected.id) ? [selected, ...options] : options;
    return pool.filter((item) => item.id !== excludeId).slice(0, 60);
  }, [options, selected, excludeId]);
  return <>
    <input required={required && !selected} value={text} onChange={(event) => {
      const next = event.target.value;
      setText(next);
      const match = suggestions.find((member) => memberLabel(member) === next);
      const nextId = match ? String(match.id) : "";
      if (match) known.current.set(match.id, match);
      emitted.current = nextId; setSelected(match ?? null); onChange(nextId);
    }} list={listId} placeholder={local("输入姓名或手机号检索", "Search by name or mobile number")} autoComplete="off"/>
    <datalist id={listId}>{suggestions.map((member) => <option key={member.id} value={memberLabel(member)}>{local("会员", "Member")} #{member.id}</option>)}</datalist>
  </>;
}
