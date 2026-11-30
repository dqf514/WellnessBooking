import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/api";
import type { MemberOption } from "@/types";

/** 会员下拉里显示的文本：姓名 + 英文名 + 手机号。 */
export function memberLabel(member: MemberOption) {
  return `${member.name}${member.name_en ? ` ${member.name_en}` : ""} · ${member.phone}`;
}

export interface MemberQuery { q?: string; activeOnly?: boolean; limit?: number; ids?: number[] }

/** 检索精简会员名单：会员上千后不再整包拉回，服务端只回用得上的那几十条。 */
export async function fetchMemberOptions({ q = "", activeOnly = false, limit = 60, ids }: MemberQuery = {}) {
  const params = new URLSearchParams();
  if (ids?.length) params.set("ids", ids.join(","));
  else {
    if (q.trim()) params.set("q", q.trim());
    if (activeOnly) params.set("active_only", "true");
  }
  params.set("limit", String(limit));
  const result = await apiFetch<{ items: MemberOption[] }>(`/api/admin/members/options?${params}`);
  return result.items;
}

/** 会员名单检索：输入停顿后再发请求，避免每敲一个字都打一次接口。 */
export function useMemberOptions(query: MemberQuery, enabled = true) {
  const [items, setItems] = useState<MemberOption[]>([]);
  const [loading, setLoading] = useState(false);
  const key = JSON.stringify(query);
  useEffect(() => {
    if (!enabled) return;
    let stopped = false;
    setLoading(true);
    const timer = window.setTimeout(() => {
      fetchMemberOptions(query).then((result) => { if (!stopped) setItems(result); }).catch(() => { if (!stopped) setItems([]); }).finally(() => { if (!stopped) setLoading(false); });
    }, 250);
    return () => { stopped = true; window.clearTimeout(timer); };
  }, [key, enabled]);
  return { items, loading };
}
