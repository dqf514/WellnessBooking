import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { Field, Notice, PageHeader } from "@/components/AdminUI";
import { MemberProfileDrawer } from "@/components/MemberProfileDrawer";
import { Badge, Dropdown, Empty, Icon, Modal, ResponsiveTable, Spinner } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { NumberInput } from "@/components/NumberInput";
import { apiFetch, downloadFile } from "@/lib/api";
import { cardDisplayStatus } from "@/lib/cardCopy";
import { money, today } from "@/lib/date";
import { genderLabel } from "@/lib/memberCopy";
import { hasCapability, useCan, type Capability } from "@/lib/permissions";
import type { Member, MemberDetail, Meta } from "@/types";

interface MemberForm { name: string; name_en: string; phone: string; gender: string; id_number: string; birth_date: string; source: string; source_other: string; advisor_id: string; emergency_phone: string; wechat: string; email: string; notes: string }
const emptyForm: MemberForm = { name: "", name_en: "", phone: "", gender: "", id_number: "", birth_date: "", source: "", source_other: "", advisor_id: "", emergency_phone: "", wechat: "", email: "", notes: "" };
const SOURCE_OTHER = "其他";
const SOURCE_PREFIX = "其他 · ";
const CARD_CATEGORY_OPTIONS = [{ value: "group", zh: "团课", en: "Group" }, { value: "private", zh: "私教", en: "PT" }, { value: "annual", zh: "年卡/组合套餐", en: "Annual package" }];
const CARD_STATUS_OPTIONS = [{ value: "active", zh: "有效卡", en: "Active card" }, { value: "pending", zh: "未激活", en: "Not activated" }, { value: "expired", zh: "已过期", en: "Expired" }, { value: "used_up", zh: "已用完", en: "Used up" }, { value: "none", zh: "无会员卡", en: "No card" }];
const EXPORT_SCOPES = { all: { zh: "全部会员", en: "All members" }, new: { zh: "当月新进会员", en: "New this month" }, renew_pending: { zh: "当月未续会会员", en: "Not renewed this month" } } as const;
const SORT_OPTIONS = [{ value: "card", zh: "按卡种", en: "By card" }, { value: "name", zh: "按姓名", en: "By name" }, { value: "joined", zh: "按加入时间", en: "By join date" }] as const;
// 导出对话框里的具体卡课产品：细化到产品一级，附带持有该卡的人数。
interface ExportProduct { id: number; name: string; name_en: string; category: string; category_label: string; active: boolean; valid_members: number; all_members: number }
// 单次体验类默认不勾：这类卡导出出来只会干扰名单。
const SINGLE_USE = /单次|单节|体验/;
interface CardStat { product_id: number; name: string; name_en: string; category: string; count: number }
const CATEGORY_GROUP_LABEL: Record<string, string> = { group: "团课", private: "私教", annual: "年卡/组合套餐", package: "年卡/组合套餐", assessment: "私教" };
function splitSource(source: string) { const value = (source || "").trim(); return value.startsWith(SOURCE_PREFIX) ? { option: SOURCE_OTHER, other: value.slice(SOURCE_PREFIX.length).trim() } : { option: value, other: "" }; }

export function MembersPage() {
  const { user } = useAuth();
  const { local } = useLanguage();
  const canWrite = useCan("members.write");
  const canCards = useCan("cards.write");
  const can = (capability: Capability) => hasCapability(user?.role, capability, user?.capabilities);
  const [members, setMembers] = useState<Member[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(1);
  const [pageInput, setPageInput] = useState("1");
  const [meta, setMeta] = useState<Meta | null>(null);
  const [query, setQuery] = useState("");
  const [categories, setCategories] = useState<string[]>([]);
  const [cardStatuses, setCardStatuses] = useState<string[]>([]);
  const [exportMonth, setExportMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [exportOpen, setExportOpen] = useState(false);
  const [exportScope, setExportScope] = useState<keyof typeof EXPORT_SCOPES>("all");
  const [exportCategories, setExportCategories] = useState<string[]>([]);
  const [exportOnlyCards, setExportOnlyCards] = useState(true);
  const [exportPhotos, setExportPhotos] = useState(true);
  const [exportProducts, setExportProducts] = useState<ExportProduct[]>([]);
  const [exportProductIds, setExportProductIds] = useState<number[]>([]);
  const [exportActiveOnly, setExportActiveOnly] = useState(true);
  const [cardReportOpen, setCardReportOpen] = useState(false);
  const [cardReportFrom, setCardReportFrom] = useState(today().slice(0, 8) + "01");
  const [cardReportTo, setCardReportTo] = useState(today());
  const [sort, setSort] = useState("card");
  const [cardStats, setCardStats] = useState<CardStat[]>([]);
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [form, setForm] = useState<MemberForm>(emptyForm);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const latestRequest = useRef(0);
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchDays, setBatchDays] = useState("7");

  const loadMembers = useCallback(async () => {
    setLoading(true);
    const requestId = ++latestRequest.current;
    try {
      const params = new URLSearchParams({ sort, page: String(page), page_size: String(pageSize) }); if (query) params.set("q", query); if (categories.length) params.set("category", categories.join(",")); if (cardStatuses.length) params.set("card_status", cardStatuses.join(","));
      const result = await apiFetch<{ items: Member[]; total?: number; page?: number; pages?: number; card_stats?: CardStat[] }>(`/api/admin/members?${params}`); if (requestId === latestRequest.current) { setMembers(result.items); setCardStats(result.card_stats ?? []); setTotal(result.total ?? result.items.length); setPages(result.pages ?? 1); if (result.page && result.page !== page) setPage(result.page); }
    } catch (err) { if (requestId === latestRequest.current) setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); }
    finally { if (requestId === latestRequest.current) setLoading(false); }
  }, [query, categories, cardStatuses, sort, page, pageSize]);
  useEffect(() => { const timer = window.setTimeout(() => void loadMembers(), 250); return () => window.clearTimeout(timer); }, [loadMembers]);
  useEffect(() => { setPageInput(String(page)); }, [page]);
  useEffect(() => { void apiFetch<Meta>("/api/admin/meta").then(setMeta).catch((err) => setError(err.message)); }, []);

  // 档案里的侧边清单与转卡选择改成按需检索，不再为了打开一份档案就拉回整份会员名单。
  async function openDetail(id: number) {
    setError("");
    try {
      const [memberDetail, documentResult] = await Promise.all([
        apiFetch<MemberDetail>(`/api/admin/members/${id}`),
        apiFetch<{ items: NonNullable<MemberDetail["documents"]> }>(`/api/admin/members/${id}/documents`),
      ]);
      setDetail({ ...memberDetail, documents: documentResult.items });
    } catch (err) { setError(err instanceof Error ? err.message : local("加载会员失败", "Failed to load member")); }
  }
  async function reloadDetail() { if (detail) await openDetail(detail.id); await loadMembers(); }
  function openCreate() { setEditing(false); setForm(emptyForm); setFormOpen(true); }
  function openEdit() {
    if (!detail) return;
    const source = splitSource(detail.source);
    setEditing(true); setForm({ name: detail.name, name_en: detail.name_en, phone: detail.phone, gender: detail.gender, id_number: detail.id_number, birth_date: detail.birth_date, source: source.option, source_other: source.other, advisor_id: String(detail.advisor_id ?? ""), emergency_phone: detail.emergency_phone, wechat: detail.wechat, email: detail.email ?? "", notes: detail.notes }); setFormOpen(true);
  }
  async function saveMember(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError("");
    const source = form.source === SOURCE_OTHER ? (form.source_other.trim() ? `${SOURCE_PREFIX}${form.source_other.trim()}` : SOURCE_OTHER) : form.source;
    const payload = { ...form, source, advisor_id: form.advisor_id ? Number(form.advisor_id) : null };
    try {
      const result = await apiFetch<MemberDetail>(editing && detail ? `/api/admin/members/${detail.id}` : "/api/admin/members", { method: editing ? "PATCH" : "POST", json: payload });
      setMessage(local(editing ? "会员资料已更新" : "会员档案已创建", editing ? "Member details updated" : "Member profile created")); setFormOpen(false); await loadMembers(); if (editing) await openDetail(result.id);
    } catch (err) { setError(err instanceof Error ? err.message : local("保存失败", "Save failed")); }
    finally { setBusy(false); }
  }
  // 打开导出窗口时拉一次具体卡课产品；默认勾上除单次体验以外的全部产品。
  async function openExport() {
    setExportOpen(true); setError("");
    try {
      const result = await apiFetch<{ items: ExportProduct[] }>("/api/admin/export/members/options");
      setExportProducts(result.items);
      setExportProductIds(result.items.filter((item) => !SINGLE_USE.test(item.name)).map((item) => item.id));
    } catch { setExportProducts([]); setExportProductIds([]); }
  }
  async function exportMembers(scope: keyof typeof EXPORT_SCOPES, selectedCategories: string[] = [], onlyCards = true, withPhotos = true, productIds: number[] = [], activeOnly = true) {
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ scope, only_cards: onlyCards ? "1" : "0", with_photos: withPhotos ? "1" : "0", active_only: activeOnly ? "1" : "0" });
      if (scope !== "all") params.set("month", exportMonth);
      // 勾了具体产品就按产品筛；全勾等于不筛。读不到产品清单时才退回粗分类。
      if (productIds.length && productIds.length !== exportProducts.length) params.set("products", productIds.join(","));
      else if (!productIds.length && selectedCategories.length) params.set("categories", selectedCategories.join(","));
      const label = EXPORT_SCOPES[scope];
      await downloadFile(`/api/admin/export/members.xlsx?${params}`, `会员列表-${label.zh}-${exportMonth}.xlsx`);
      setExportOpen(false);
      setMessage(local(`会员名单已导出为 Excel（${onlyCards ? "仅含已购卡客户" : "含全部客户"}${activeOnly ? "，已排除失效卡" : ""}，附卡种统计页${withPhotos ? "与照片" : ""}）`, `Member list exported as Excel with a card-type summary sheet${withPhotos ? " and photos" : ""}`));
    } catch (err) { setError(err instanceof Error ? err.message : local("导出失败，请稍后重试", "Export failed. Please try again later.")); }
    finally { setBusy(false); }
  }
  async function exportCardReport() {
    if (!cardReportFrom || !cardReportTo || cardReportTo < cardReportFrom) { setError(local("请选择有效的报表日期区间", "Select a valid report date range")); return; }
    setBusy(true); setError("");
    try {
      const params = new URLSearchParams({ date_from: cardReportFrom, date_to: cardReportTo });
      await downloadFile(`/api/admin/export/member-cards.xlsx?${params}`, `会员卡明细-${cardReportFrom}-${cardReportTo}.xlsx`);
      setCardReportOpen(false);
      setMessage(local("会员卡明细已按财务模板导出", "Membership card report exported using the finance template"));
    } catch (err) { setError(err instanceof Error ? err.message : local("导出失败，请稍后重试", "Export failed. Please try again later.")); }
    finally { setBusy(false); }
  }
  async function batchExtend() {
    const days = Number(batchDays);
    if (!Number.isFinite(days) || days < 1 || days > 365) { setError(local("延期天数需在 1-365 之间", "Days must be between 1 and 365")); return; }
    setBusy(true); setError("");
    try { const result = await apiFetch<{ updated: number }>("/api/admin/cards/batch-extend", { method: "POST", json: { days, note: "闭馆统一延期" } }); setMessage(local(`已为 ${result.updated} 张有效会员卡延期`, `Extended ${result.updated} active cards`)); setBatchOpen(false); await loadMembers(); }
    catch (err) { setError(err instanceof Error ? err.message : local("批量延期失败", "Batch extension failed")); }
    finally { setBusy(false); }
  }

  return <div>
    <PageHeader title={local("会员管理", "Members")} actions={canWrite && <><button className="button button-outline" type="button" disabled={!canCards} onClick={() => { setBatchOpen(true); setError(""); }}>{local("批量延期", "Batch extend")}</button><button className="button button-primary" type="button" onClick={openCreate}><Icon name="plus" size={18}/>{local("新建客户", "New member")}</button></>}/>
    <section className="filter-panel member-filter"><label className="search-box"><Icon name="search" size={18}/><input aria-label={local("搜索会员", "Search members")} placeholder={local("搜索姓名、英文名或手机号", "Search name or mobile")} value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }}/></label><Dropdown label={categories.length === 0 ? local("全部卡种", "All cards") : categories.length === 1 ? local(CARD_CATEGORY_OPTIONS.find((option) => option.value === categories[0])?.zh ?? "卡种", CARD_CATEGORY_OPTIONS.find((option) => option.value === categories[0])?.en ?? "Cards") : local(`${categories.length} 项卡种`, `${categories.length} card types`)}>{CARD_CATEGORY_OPTIONS.map((option) => <label key={option.value}><input type="checkbox" checked={categories.includes(option.value)} onChange={(event) => { setCategories((previous) => event.target.checked ? [...previous, option.value] : previous.filter((item) => item !== option.value)); setPage(1); }}/>{local(option.zh, option.en)}</label>)}</Dropdown><Dropdown label={cardStatuses.length === 0 ? local("全部持卡状态", "All card status") : cardStatuses.length === 1 ? local(CARD_STATUS_OPTIONS.find((option) => option.value === cardStatuses[0])?.zh ?? "持卡状态", CARD_STATUS_OPTIONS.find((option) => option.value === cardStatuses[0])?.en ?? "Card status") : local(`${cardStatuses.length} 项持卡状态`, `${cardStatuses.length} card statuses`)}>{CARD_STATUS_OPTIONS.map((option) => <label key={option.value}><input type="checkbox" checked={cardStatuses.includes(option.value)} onChange={(event) => { setCardStatuses((previous) => event.target.checked ? [...previous, option.value] : previous.filter((item) => item !== option.value)); setPage(1); }}/>{local(option.zh, option.en)}</label>)}</Dropdown><Dropdown label={local(`排序：${SORT_OPTIONS.find((option) => option.value === sort)?.zh ?? "按卡种"}`, `Sort: ${SORT_OPTIONS.find((option) => option.value === sort)?.en ?? "By card"}`)}>{SORT_OPTIONS.map((option) => <label key={option.value}><input type="radio" name="member-sort" checked={sort === option.value} onChange={() => { setSort(option.value); setPage(1); }}/>{local(option.zh, option.en)}</label>)}</Dropdown><Dropdown align="right" label={<><Icon name="download" size={17}/>{local("导出", "Export")}</>}><button className="dropdown-item" type="button" onClick={() => void openExport()}>{local("导出会员名单（Excel，含照片）", "Export member list (Excel)")}</button><button className="dropdown-item" type="button" onClick={() => { setCardReportOpen(true); setError(""); }}>{local("会员卡月度明细（Excel）", "Membership card monthly report (Excel)")}</button><div className="dropdown-separator"/><button className="dropdown-item" type="button" onClick={() => void downloadFile("/api/admin/maintenance/export/members.csv", "members.csv")}>{local("客户档案（CSV）", "Member list (CSV)")}</button></Dropdown></section>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>}
    {loading ? <Spinner/> : <section className="panel table-panel"><ResponsiveTable><table className="data-table members-table"><thead><tr><th className="col-name">{local("会员", "Member")}</th><th className="col-phone">{local("手机号", "Mobile")}</th><th className="col-gender">{local("性别 / 生日", "Gender / birth date")}</th><th className="col-cards">{local("会员卡", "Cards")}</th><th className="col-price">{local("购卡价格", "Price")}</th><th className="col-expiry">{local("到期日期", "Expiry")}</th><th className="col-advisor">{local("会籍归属", "Advisor")}</th><th className="col-tenure">{local("会员时长", "Member for")}</th></tr></thead><tbody>{members.map((member) => { const cards = member.cards ?? []; const activeCards = cards.filter((card) => cardDisplayStatus(card) === "active"); const first = activeCards[0] ?? cards[0]; const chips = [...activeCards.map((card) => ({ key: `a-${card.id}`, tone: "green" as const, text: local(card.product_name, card.product_name_en) })), ...cards.filter((card) => cardDisplayStatus(card) === "frozen").map((card) => ({ key: `f-${card.id}`, tone: "amber" as const, text: local(`${card.product_name} · 请假/停卡中`, `${card.product_name_en || card.product_name} · On leave`) })), ...cards.filter((card) => cardDisplayStatus(card) === "pending").map((card) => ({ key: `p-${card.id}`, tone: "amber" as const, text: local("未激活", "Not activated") })), ...cards.filter((card) => cardDisplayStatus(card) === "expired").map((card) => ({ key: `e-${card.id}`, tone: "red" as const, text: local("已过期", "Expired") })), ...cards.filter((card) => cardDisplayStatus(card) === "used_up").map((card) => ({ key: `u-${card.id}`, tone: "red" as const, text: local("已用完", "Used up") })), ...cards.filter((card) => ["void", "upgraded"].includes(cardDisplayStatus(card))).map((card) => ({ key: `o-${card.id}`, tone: "neutral" as const, text: local(card.product_name, card.product_name_en) }))]; const cardNames = cards.map((card) => local(card.product_name, card.product_name_en)); return <tr key={member.id} className="clickable-row" tabIndex={0} onClick={() => void openDetail(member.id)} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); void openDetail(member.id); } }}><td className="col-name"><div className="member-cell">{member.photo_url ? <img className="member-photo" src={member.photo_url} alt={member.name}/> : <span className="user-avatar">{member.name.slice(0, 1)}</span>}<div className="member-cell-info"><button className="member-name-button" type="button" onClick={(event) => { event.stopPropagation(); void openDetail(member.id); }}><strong>{member.name} {member.name_en}</strong></button><small>#{String(member.id).padStart(4, "0")}</small></div></div></td><td className="col-phone">{member.phone}</td><td className="col-gender">{member.gender ? genderLabel(member.gender, local) : "—"}<small>{member.birth_date || local("未填写生日", "No birth date")}</small></td><td className="col-cards"><div className="member-cards" title={cardNames.join(local("、", ", "))}>{chips.length ? <>{chips.slice(0, 4).map((chip) => <Badge tone={chip.tone} key={chip.key}>{chip.text}</Badge>)}{chips.length > 4 && <Badge tone="neutral">+{chips.length - 4}</Badge>}</> : <Badge>{local("无会员卡", "No card")}</Badge>}</div></td><td className="col-price">{first ? money(first.purchase_price) : "—"}</td><td className="col-expiry">{first?.expires_on || "—"}</td><td className="col-advisor">{member.advisor_name || "—"}</td><td className="col-tenure">{member.created_at ? local(`${Math.max(0, Math.floor((Date.now() - new Date(member.created_at.replace(" ", "T")).getTime()) / 86400000))} 天`, `${Math.max(0, Math.floor((Date.now() - new Date(member.created_at.replace(" ", "T")).getTime()) / 86400000))} days`) : "—"}</td></tr>; })}</tbody></table></ResponsiveTable>{members.length === 0 && <Empty>{local("没有匹配的会员，调整搜索条件或新建档案。", "No matching members")}</Empty>}{total > 0 && <div className="member-pagination"><span>{local(`共 ${total} 位会员 · 每页 ${pageSize} 条`, `${total} members · ${pageSize} per page`)}</span><div><select aria-label={local("每页条数", "Rows per page")} value={pageSize} onChange={(event) => { setPageSize(Number(event.target.value)); setPage(1); }}><option value={20}>20</option><option value={50}>50</option><option value={100}>100</option></select><button className="button button-outline" disabled={page <= 1} type="button" onClick={() => setPage(1)}>{local("首页", "First")}</button><button className="button button-outline" disabled={page <= 1} type="button" onClick={() => setPage(page - 1)}>{local("上一页", "Previous")}</button><span className="page-current"><NumberInput className="page-jump" aria-label={local("跳转页码", "Go to page")} min={1} max={pages} value={pageInput} onChange={setPageInput} onBlur={() => { const value = Number(pageInput); if (Number.isFinite(value) && value >= 1 && value <= pages) setPage(value); else setPageInput(String(page)); }} onKeyDown={(event) => { if (event.key === "Enter") { const value = Number(pageInput); if (Number.isFinite(value) && value >= 1 && value <= pages) setPage(value); else setPageInput(String(page)); } }}/> / {pages}</span><button className="button button-outline" disabled={page >= pages} type="button" onClick={() => setPage(page + 1)}>{local("下一页", "Next")}</button><button className="button button-outline" disabled={page >= pages} type="button" onClick={() => setPage(pages)}>{local("末页", "Last")}</button></div></div>}</section>}
    {cardStats.length > 0 && <section className="card-stats-strip"><span className="card-stats-title">{local("卡种人数统计", "Cards by type")}</span><div className="card-stats-list">{cardStats.map((item) => <span key={item.product_id} className="card-stat-chip"><em>{CATEGORY_GROUP_LABEL[item.category] ?? item.category}</em>{local(item.name, item.name_en)}<b>{item.count}</b></span>)}</div></section>}
    {detail && <MemberProfileDrawer detail={detail} meta={meta} can={can} onClose={() => { setDetail(null); void loadMembers(); }} onSelect={(id) => void openDetail(id)} onEdit={openEdit} onChanged={reloadDetail}/>}
    {batchOpen && <Modal title={local("批量延期有效会员卡", "Batch extend active cards")} onClose={() => setBatchOpen(false)}><form className="form-grid" onSubmit={(event) => { event.preventDefault(); void batchExtend(); }}><p className="form-help">{local("将为所有状态正常的会员卡统一延期，请谨慎执行。", "Every active membership card will be extended by the same number of days.")}</p><Field label={local("延期天数（1-365）", "Days to extend (1–365)")}><NumberInput required min={1} max={365} data-autofocus value={batchDays} onChange={setBatchDays}/></Field><button className="button button-primary button-full" disabled={busy} type="submit">{busy ? local("处理中…", "Working…") : local("确认延期", "Extend cards")}</button><button className="button button-outline button-full" type="button" onClick={() => setBatchOpen(false)}>{local("取消", "Cancel")}</button></form></Modal>}
    {cardReportOpen && <Modal title={local("会员卡月度明细", "Membership card monthly report")} onClose={() => setCardReportOpen(false)}><form className="form-grid" onSubmit={(event) => { event.preventDefault(); void exportCardReport(); }}><p className="form-help">{local("按财务模板导出截止日每张有效会员卡的总次数/天数、已用与剩余数量、历史消费、期间消费和余额。", "Export every active card as of the selected date, including usage, remaining allowance, historical and period consumption, and balance.")}</p><div className="form-grid two-columns"><Field label={local("期间开始日期", "Period from")}><input required type="date" value={cardReportFrom} onChange={(event) => setCardReportFrom(event.target.value)}/></Field><Field label={local("统计截止日期", "Report as of")}><input required type="date" value={cardReportTo} onChange={(event) => setCardReportTo(event.target.value)}/></Field></div><button className="button button-primary button-full" disabled={busy} type="submit">{busy ? local("导出中…", "Exporting…") : local("导出会员卡明细 Excel", "Export card report Excel")}</button><button className="button button-outline button-full" type="button" onClick={() => setCardReportOpen(false)}>{local("取消", "Cancel")}</button></form></Modal>}
    {exportOpen && <Modal title={local("导出会员名单（Excel，含照片）", "Export member list (Excel)")} onClose={() => setExportOpen(false)}><form className="form-grid" onSubmit={(event) => { event.preventDefault(); void exportMembers(exportScope, exportCategories, exportOnlyCards, exportPhotos, exportProductIds, exportActiveOnly); }}><p className="form-help">{local("默认只导出真正买过会员卡的客户，并剔除已失效的卡；可按具体卡课产品多选，导出文件附带「卡种统计」页，表头自带筛选。", "Only members who actually purchased a card are exported by default, expired cards excluded. Pick concrete card products to narrow down. The file includes a card-type summary sheet and header filters.")}</p><div className="export-options"><span className="export-options-title">{local("导出范围", "Scope")}</span>{(Object.keys(EXPORT_SCOPES) as (keyof typeof EXPORT_SCOPES)[]).map((key) => <label key={key}><input type="radio" name="export-scope" checked={exportScope === key} onChange={() => setExportScope(key)}/>{local(EXPORT_SCOPES[key].zh, EXPORT_SCOPES[key].en)}</label>)}</div>{exportScope !== "all" && <Field label={local("统计月份", "Month")}><input type="month" value={exportMonth} onChange={(event) => setExportMonth(event.target.value)}/></Field>}<label className="export-check"><input type="checkbox" checked={exportOnlyCards} onChange={(event) => setExportOnlyCards(event.target.checked)}/>{local("仅导出已购卡客户（团课 / 私教 / 年卡·组合套餐）", "Only members who purchased a card")}</label><label className="export-check"><input type="checkbox" checked={exportActiveOnly} onChange={(event) => setExportActiveOnly(event.target.checked)}/>{local("只算有效卡（排除已过期 / 已用完 / 已销卡 / 请假停卡中的卡）", "Count active cards only (exclude expired, used-up, voided or frozen cards)")}</label><label className="export-check"><input type="checkbox" checked={exportPhotos} onChange={(event) => setExportPhotos(event.target.checked)}/>{local("附带会员照片（历史数据里的外链照片会自动下载，文件会大一些）", "Include member photos (linked photos are downloaded automatically, the file gets bigger)")}</label>{exportProducts.length > 0 ? <div className="export-options export-products"><span className="export-options-title">{local("具体卡课产品（可多选，全勾等于不筛）", "Card products (multi-select; all selected means no filter)")}<span className="export-products-actions"><button className="text-button" type="button" onClick={() => setExportProductIds(exportProducts.map((item) => item.id))}>{local("全选", "All")}</button><button className="text-button" type="button" onClick={() => setExportProductIds([])}>{local("清空", "None")}</button></span></span>{Array.from(new Set(exportProducts.map((item) => item.category_label))).map((group) => <div className="export-product-group" key={group}><em>{group}</em>{exportProducts.filter((item) => item.category_label === group).map((item) => <label key={item.id}><input type="checkbox" checked={exportProductIds.includes(item.id)} onChange={(event) => setExportProductIds((previous) => event.target.checked ? [...previous, item.id] : previous.filter((value) => value !== item.id))}/>{local(item.name, item.name_en)}<small>{local(`${item.valid_members} 人持有效卡`, `${item.valid_members} active`)}{item.all_members > item.valid_members ? local(`（含失效 ${item.all_members}）`, ` (${item.all_members} incl. expired)`) : ""}</small></label>)}</div>)}</div> : <div className="export-options"><span className="export-options-title">{local("卡种（可多选，不选为全部卡种）", "Card types (multi-select)")}</span>{CARD_CATEGORY_OPTIONS.map((option) => <label key={option.value}><input type="checkbox" checked={exportCategories.includes(option.value)} onChange={(event) => setExportCategories((previous) => event.target.checked ? [...previous, option.value] : previous.filter((item) => item !== option.value))}/>{local(option.zh, option.en)}</label>)}</div>}<button className="button button-primary button-full" disabled={busy} type="submit">{busy ? local("导出中…", "Exporting…") : local("导出 Excel", "Export Excel")}</button><button className="button button-outline button-full" type="button" onClick={() => setExportOpen(false)}>{local("取消", "Cancel")}</button></form></Modal>}
    {formOpen && <Modal title={editing ? local("编辑客户资料", "Edit member") : local("新建客户", "New member")} wide onClose={() => setFormOpen(false)}><form className="form-grid two-columns" onSubmit={saveMember}><Field label={local("姓名（必填）", "Name (required)")}><input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })}/></Field><Field label={local("英文名", "English name")}><input value={form.name_en} onChange={(event) => setForm({ ...form, name_en: event.target.value })}/></Field><Field label={local("手机号（必填）", "Mobile (required)")}><input required pattern="1[0-9]{10}" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })}/></Field><Field label={local("性别", "Gender")}><select value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}><option value="">{local("未填写", "Not provided")}</option><option value="女">{local("女", "Female")}</option><option value="男">{local("男", "Male")}</option><option value="其他">{local("其他", "Other")}</option></select></Field><Field label={local("出生日期", "Birth date")}><input type="date" value={form.birth_date} onChange={(event) => setForm({ ...form, birth_date: event.target.value })}/></Field><Field label={local("证件号", "ID number")}><input value={form.id_number} onChange={(event) => setForm({ ...form, id_number: event.target.value })}/></Field><Field label={local("获客来源", "Source")}><select value={form.source} onChange={(event) => setForm({ ...form, source: event.target.value, source_other: event.target.value === SOURCE_OTHER ? form.source_other : "" })}><option value="">{local("未填写", "Not provided")}</option>{(meta?.member_sources ?? []).map((item) => <option key={item} value={item}>{item}</option>)}{form.source && !(meta?.member_sources ?? []).includes(form.source) && <option value={form.source}>{form.source} · {local("历史记录", "legacy value")}</option>}</select></Field>{form.source === SOURCE_OTHER && <Field label={local("来源说明", "Source detail")} className="span-two"><input value={form.source_other} onChange={(event) => setForm({ ...form, source_other: event.target.value })} placeholder={local("如：小区业主群、电梯广告", "e.g. neighbourhood group, lift ad")}/></Field>}<Field label={local("会籍归属", "Advisor")}><select value={form.advisor_id} onChange={(event) => setForm({ ...form, advisor_id: event.target.value })}><option value="">{local("未分配", "Unassigned")}</option>{meta?.users.filter((item) => item.active).map((item) => <option value={item.id} key={item.id}>{item.full_name}</option>)}</select></Field><div className="form-grid three-columns span-two"><Field label={local("微信号", "WeChat")}><input value={form.wechat} onChange={(event) => setForm({ ...form, wechat: event.target.value })}/></Field><Field label={local("紧急联系电话", "Emergency contact")}><input value={form.emergency_phone} onChange={(event) => setForm({ ...form, emergency_phone: event.target.value })}/></Field><Field label={local("邮件地址", "Email")}><input type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@example.com"/></Field></div><Field label={local("备注", "Notes")} className="span-two"><textarea rows={3} value={form.notes} onChange={(event) => setForm({ ...form, notes: event.target.value })}/></Field><button className="button button-primary button-full span-two" disabled={busy} type="submit">{busy ? local("保存中…", "Saving…") : local("保存会员资料", "Save member")}</button></form></Modal>}
  </div>;
}
