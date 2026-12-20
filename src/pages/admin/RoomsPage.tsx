import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { Field, Notice, PageHeader } from "@/components/AdminUI";
import { RoomScheduleBoard, requestBoardFullscreen } from "@/components/RoomScheduleBoard";
import { SessionEditor } from "@/components/SessionEditor";
import { RecycleDeleteButton } from "@/components/RecycleDeleteButton";
import { Badge, Dropdown, Empty, Icon, Modal, Spinner } from "@/components/UI";
import { useAuth } from "@/context/AuthContext";
import { useLanguage } from "@/context/LanguageContext";
import { NumberInput } from "@/components/NumberInput";
import { apiFetch, downloadFile } from "@/lib/api";
import { countChunks, iterIcsChunks } from "@/lib/ics";
import { addDays, addMonths, monthStart, shortDate, today, weekStart, weekday } from "@/lib/date";
import { categoryLabel } from "@/lib/financeCopy";
import { useCan } from "@/lib/permissions";
import { useRoomDrag, type DragItem, type DragTarget } from "@/lib/useRoomDrag";
import { useSwipeNavigation } from "@/lib/useSwipeNavigation";
import type { Meta, Room, Session } from "@/types";

interface RoomReservation { id: number; room_id: number; title: string; reservation_date: string; start_time: string; end_time: string; usage_type: string; notes: string }
interface OverviewRoom extends Room { sessions: Session[]; reservations: RoomReservation[] }
// 单教室模式下按天分组的一段安排（周视图 7 天、月视图 42 天）。
interface OverviewDay { date: string; sessions: Session[]; reservations: RoomReservation[] }
// 单教室模式的日历视图：日 / 周 / 月。
type RoomViewMode = "day" | "week" | "month";
// 导入 Outlook 日历的一行：一间教室 + 它自己的 .ics 文件（一个教室一个日历时逐行排开）。
interface ImportRow { key: number; roomId: string; file: File | null }
function toMinutes(value: string) { const [h, m] = value.split(":").map(Number); return h * 60 + m; }
function plusHour(value: string) { return `${String(Math.min(23, Number(value.slice(0, 2)) + 1)).padStart(2, "0")}:${value.slice(3)}`; }
// 每小时占用的行高（像素）：格子越矮，一屏能看到的时段越多。
const HOUR_HEIGHT = 44;
// 交换视图：一天 16 小时（07:00–23:00），时间横着排、格子宽度平均分，铺满容器宽度。
const SWAPPED_HOURS = 16;

export function RoomsPage() {
  const { local } = useLanguage();
  const { user } = useAuth();
  const canWrite = useCan("bookings.write");
  const [date, setDate] = useState(today());
  const [floor, setFloor] = useState("");
  // 教室名放横轴（默认）还是纵轴（交换视图）：跟随登录账号保存，换电脑仍是同一套看法。
  const [swapped, setSwapped] = useState(false);
  // 单教室模式：只盯一间教室，按日 / 周 / 月三种日历视图查看它的安排。
  const [singleMode, setSingleMode] = useState(false);
  const [focusRoomId, setFocusRoomId] = useState("");
  const [viewMode, setViewMode] = useState<RoomViewMode>("day");
  const [days, setDays] = useState<OverviewDay[]>([]);
  const [rooms, setRooms] = useState<OverviewRoom[]>([]);
  const [meta, setMeta] = useState<Meta | null>(null);
  const [loading, setLoading] = useState(true);
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 700px)").matches);
  const [page, setPage] = useState(0);
  const [formOpen, setFormOpen] = useState(false);
  const [editingReservation, setEditingReservation] = useState<RoomReservation | null>(null);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  // 只读账号（没有 bookings.write）点色块时打开的只读详情：能看内容，但不能改。
  const [readonlyView, setReadonlyView] = useState<{ kind: "session"; session: Session } | { kind: "reservation"; reservation: RoomReservation; room: Room } | null>(null);
  const [newSession, setNewSession] = useState<{ room_id: string; session_date: string; start_time: string } | null>(null);
  const [formDate, setFormDate] = useState(today());
  const [roomId, setRoomId] = useState("");
  const [title, setTitle] = useState("管理层会议");
  const [start, setStart] = useState("15:00");
  const [end, setEnd] = useState("16:00");
  const [usage, setUsage] = useState("internal");
  const [repeat, setRepeat] = useState(1);
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  // 预约弹窗里的报错：弹窗有遮罩，页面级的 Notice 看不清，所以单独存一份。
  const [formError, setFormError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [boardOpen, setBoardOpen] = useState(false);
  // 全屏大屏固定看「某一天的全部教室」：单教室的周/月视图不参与，避免整月的安排挤成一条时间轴。
  const [boardRooms, setBoardRooms] = useState<OverviewRoom[]>([]);
  const [boardDate, setBoardDate] = useState(date);
  const [importOpen, setImportOpen] = useState(false);
  const [importRows, setImportRows] = useState<ImportRow[]>([{ key: 1, roomId: "", file: null }]);
  const [importSkipped, setImportSkipped] = useState<string[]>([]);
  const [importSkippedCount, setImportSkippedCount] = useState(0);
  const [importProgress, setImportProgress] = useState<{ name: string; done: number; total: number } | null>(null);
  const importKey = useRef(1);
  const hours = Array.from({ length: 16 }, (_, index) => index + 7);
  const perPage = compact ? 2 : Math.max(1, rooms.length);
  const pageCount = Math.max(1, Math.ceil(rooms.length / perPage));
  const visibleRooms = useMemo(() => rooms.slice(page * perPage, (page + 1) * perPage), [rooms, page, perPage]);
  const floors = useMemo(() => Array.from(new Set(meta?.rooms.map((room) => room.floor) ?? [])).sort(), [meta]);
  // 导入用的教室列表取全部教室（不随日期、楼层筛选变化），这样任何一间教室都能指定。
  const allRooms = useMemo(() => meta?.rooms ?? [], [meta]);
  // 单教室模式下拉框里的教室：跟随楼层筛选，楼层换了就把不在该层的教室换掉。
  const roomOptions = useMemo(() => allRooms.filter((room) => !floor || room.floor === floor), [allRooms, floor]);
  useEffect(() => { if (focusRoomId && !roomOptions.some((room) => String(room.id) === focusRoomId)) setFocusRoomId(roomOptions[0] ? String(roomOptions[0].id) : ""); }, [roomOptions, focusRoomId]);
  // 单教室模式的取数区间：日视图只看当天，周视图看本周七天，月视图看整月（含首尾补齐的上下月日期）。
  const range = useMemo(() => {
    if (!singleMode || viewMode === "day") return { from: date, to: date };
    if (viewMode === "week") { const from = weekStart(date); return { from, to: addDays(from, 6) }; }
    const from = weekStart(monthStart(date));
    return { from, to: addDays(from, 41) };
  }, [singleMode, viewMode, date]);
  const rangeLabel = useMemo(() => {
    if (viewMode === "day") return `${date} ${weekday(date)}`;
    if (viewMode === "week") return `${shortDate(range.from)} - ${shortDate(range.to)}`;
    const parsed = new Date(`${date}T12:00:00`);
    return local(`${parsed.getFullYear()}年${parsed.getMonth() + 1}月`, `${parsed.getFullYear()}/${parsed.getMonth() + 1}`);
  }, [viewMode, date, range.from, range.to, local]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const query = new URLSearchParams({ date });
      if (floor && !singleMode) query.set("floor", floor);
      // 单教室模式带上教室与区间，服务端按天分组返回，周视图与月视图直接铺排。
      if (singleMode && focusRoomId) { query.set("room_id", focusRoomId); query.set("date_from", range.from); query.set("date_to", range.to); }
      const result = await apiFetch<{ rooms: OverviewRoom[]; days?: OverviewDay[] }>(`/api/admin/rooms/overview?${query}`);
      setRooms(result.rooms); setDays(result.days ?? []);
    }
    catch (err) { setError(err instanceof Error ? err.message : local("加载失败", "Loading failed")); }
    finally { setLoading(false); }
  }, [date, floor, singleMode, focusRoomId, range.from, range.to]);
  useEffect(() => { void load(); }, [load]);
  // 拖动改约：只换教室与时间，预约名单原样跟着走；冲突由后端拦截并给出中文提示。
  const moveBlock = useCallback(async (item: DragItem, target: DragTarget) => {
    setError(""); setMessage("");
    try {
      await apiFetch(item.kind === "session" ? `/api/admin/sessions/${item.id}` : `/api/admin/room-reservations/${item.id}`, { method: "PATCH", json: { room_id: target.roomId, start_time: target.startTime, end_time: target.endTime } });
      setMessage(local(`已改到 ${target.roomName} ${target.startTime}–${target.endTime}`, `Moved to ${target.roomName} ${target.startTime}–${target.endTime}`));
      await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("改约失败", "Reschedule failed")); }
  }, [load, local]);
  const { preview: dragPreview, begin: beginDrag, wasDragged } = useRoomDrag(moveBlock);
  // 导出安排：PDF（一页纸）/ 长图 / Excel，表头带筛选。
  function exportRooms(extension: "pdf" | "png" | "jpg" | "xlsx") {
    const query = new URLSearchParams({ date }); if (floor) query.set("floor", floor);
    void downloadFile(`/api/admin/rooms/overview.${extension}?${query}`, `wellness-rooms-${date}.${extension}`).catch((err) => setError(err instanceof Error ? err.message : local("导出失败", "Export failed")));
  }
  // 大屏的数据单独取：只看某一天的各教室占用（不带教室与区间参数），因此永远是日视图。
  const loadBoard = useCallback(async (day: string) => {
    try {
      const query = new URLSearchParams({ date: day });
      if (floor) query.set("floor", floor);
      const result = await apiFetch<{ rooms: OverviewRoom[] }>(`/api/admin/rooms/overview?${query}`);
      setBoardRooms(result.rooms);
    } catch (err) { setError(err instanceof Error ? err.message : local("大屏加载失败", "Full screen loading failed")); }
  }, [floor, local]);
  useEffect(() => { void apiFetch<Meta>("/api/admin/meta").then(setMeta).catch((err) => setError(err.message)); }, []);
  useEffect(() => { setPage(0); }, [date, floor, compact]);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 700px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => { if (page >= pageCount) setPage(pageCount - 1); }, [page, pageCount]);
  // 账号里的偏好决定初始视图；用户信息到位后再同步一次。
  useEffect(() => { if (user?.board_axes) setSwapped(user.board_axes === "swapped"); }, [user?.board_axes]);
  /** 切换坐标轴方向，并把这个偏好存到账号上（下次打开、换电脑都一样）。 */
  async function toggleAxes() {
    const next = !swapped;
    setSwapped(next);
    try { await apiFetch("/api/auth/me", { method: "PATCH", json: { board_axes: next ? "swapped" : "rooms" } }); }
    catch (err) { setError(err instanceof Error ? err.message : local("保存偏好失败", "Could not save the preference")); }
  }
  function previous() { if (compact && page > 0) setPage(page - 1); else setDate(addDays(date, -1)); }
  function next() { if (compact && page < pageCount - 1) setPage(page + 1); else setDate(addDays(date, 1)); }
  const roomSwipe = useSwipeNavigation(previous, next);

  // 区块高度覆盖所在的整段时间区间，文字仍只有时间段与主题两行，并随格子大小自适应。
  function blockStyle(startTime: string, endTime: string) {
    const start = toMinutes(startTime);
    const end = Math.max(start + 30, toMinutes(endTime));
    const top = Math.max(0, (start - 420) / 60 * HOUR_HEIGHT);
    const height = Math.max(26, (end - start) / 60 * HOUR_HEIGHT);
    return { top: `${top}px`, height: `${height}px` };
  }
  // 交换视图用：时间横着排，块按左偏移与宽度定位（百分比，跟着容器宽度走）。
  function blockStyleX(startTime: string, endTime: string) {
    const start = toMinutes(startTime);
    const end = Math.max(start + 30, toMinutes(endTime));
    const left = Math.max(0, (start - 420) / (60 * SWAPPED_HOURS) * 100);
    const width = Math.max(1.5, (end - start) / (60 * SWAPPED_HOURS) * 100);
    return { left: `${left}%`, width: `${width}%` };
  }
  function shiftDate(delta: number) { setDate(addDays(date, delta)); }
  // 单教室模式的日历翻页：按当前视图的单位走 —— 日看前后一天，周看前后一周，月看前后一个月。
  function shiftView(delta: number) {
    if (viewMode === "day") setDate(addDays(date, delta));
    else if (viewMode === "week") setDate(addDays(date, delta * 7));
    else setDate(addMonths(monthStart(date), delta));
  }
  // 开关单教室模式：进入时默认选中下拉框里的第一间教室，并把视图切到月视图（一间教室的整月安排一眼看全）。
  function toggleSingleMode() {
    if (singleMode) { setSingleMode(false); return; }
    if (!roomOptions.some((room) => String(room.id) === focusRoomId)) setFocusRoomId(roomOptions[0] ? String(roomOptions[0].id) : "");
    setViewMode("month");
    setSingleMode(true);
  }
  // 打开全屏大屏：同时进入浏览器全屏，隐藏地址栏与工具栏，只留排课内容。
  function openBoard() {
    setBoardDate(date);
    setBoardOpen(true);
    void loadBoard(date);
    requestBoardFullscreen();
  }
  // 大屏左右翻页：只翻大屏自己的日期，底下的页面不动。
  function shiftBoard(delta: number) {
    const next = addDays(boardDate, delta);
    setBoardDate(next);
    void loadBoard(next);
  }
  /** 点色块：有排课权限的人打开编辑弹窗，只读的人打开只读详情（看得清、点得开、改不了）。 */
  function openBlock(session: Session) {
    if (canWrite) setEditingSession(session);
    else setReadonlyView({ kind: "session", session });
  }
  function openBlockReservation(room: Room, reservation: RoomReservation) {
    if (canWrite) openForm(reservation.room_id, reservation.start_time, reservation);
    else setReadonlyView({ kind: "reservation", reservation, room });
  }
  function openForm(id?: number, time = "15:00", reservation?: RoomReservation, dayOverride = "") {
    setEditingReservation(reservation ?? null);
    setRoomId(String(reservation?.room_id ?? id ?? rooms[0]?.id ?? ""));
    setTitle(reservation?.title ?? "管理层会议"); setStart(reservation?.start_time ?? time); setEnd(reservation?.end_time ?? plusHour(time));
    setUsage(reservation?.usage_type ?? "internal"); setNotes(reservation?.notes ?? ""); setRepeat(1);
    // 周视图里点周二的空格要预约到周二，所以预约日期可以由调用方指定。
    // 注意用 || 而不是 ??：dayOverride 缺省值是空字符串，?? 不会兜底，会把空串当成日期发到后端。
    setFormDate(reservation?.reservation_date || dayOverride || date);
    setFormError("");
    setFormOpen(true);
  }
  async function reserve(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(""); setFormError("");
    // 结束时间必须晚于开始时间：前端先拦一道给出即时提示，后端 admin_schedule 也会再校验一次。
    if (!start || !end || toMinutes(end) <= toMinutes(start)) { setFormError(local("结束时间必须晚于开始时间", "The end time must be later than the start time")); setBusy(false); return; }
    try {
      const payload = { room_id: Number(roomId), title, reservation_date: formDate, start_time: start, end_time: end, usage_type: usage, repeat_weeks: repeat, notes };
      const result = await apiFetch<{ created?: number; skipped?: string[] }>(editingReservation ? `/api/admin/room-reservations/${editingReservation.id}` : "/api/admin/room-reservations", { method: editingReservation ? "PATCH" : "POST", json: payload });
      setMessage(editingReservation ? local("教室预约已更新", "Room reservation updated") : local(`已创建 ${result.created} 条教室预约${result.skipped?.length ? `，跳过 ${result.skipped.length} 条冲突` : ""}`, `Created ${result.created} room reservations${result.skipped?.length ? `; skipped ${result.skipped.length} conflicts` : ""}`)); setFormOpen(false); await load();
    } catch (err) { setFormError(err instanceof Error ? err.message : local("预约失败", "Booking failed")); }
    finally { setBusy(false); }
  }
  async function cancelReservation() {
    if (!editingReservation) return;
    setBusy(true);
    try { await apiFetch(`/api/admin/room-reservations/${editingReservation.id}`, { method: "DELETE" }); setMessage(local("教室预约已取消", "Room reservation cancelled")); setConfirmCancel(false); setFormOpen(false); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : local("取消失败", "Cancellation failed")); }
    finally { setBusy(false); }
  }
  async function importIcs(event: FormEvent) {
    event.preventDefault();
    const rows = importRows.filter((row) => row.file);
    if (!rows.length) { setError(local("请先选择 Outlook 导出的 .ics 文件", "Choose the .ics file exported from Outlook")); return; }
    setBusy(true); setError(""); setImportProgress(null);
    try {
      // 大文件按 VEVENT 边界分段提交：一段一次请求，边导边报进度，避免单个几十 MB 的请求把浏览器和服务端都拖住。
      let created = 0; let total = 0; let skippedCount = 0; const skipped: string[] = [];
      for (const row of rows) {
        const file = row.file as File;
        const text = await file.text();
        const chunks = countChunks(text);
        let index = 0;
        for (const chunk of iterIcsChunks(text)) {
          index += 1;
          setImportProgress({ name: file.name, done: index, total: chunks });
          const result = await apiFetch<{ created: number; skipped: string[]; skipped_count?: number; total: number }>("/api/admin/room-reservations/import-ics", { method: "POST", json: { ics: chunk, room_id: row.roomId ? Number(row.roomId) : 0 } });
          created += result.created; total += result.total; skippedCount += result.skipped_count ?? result.skipped?.length ?? 0; skipped.push(...(result.skipped ?? []));
          if (skipped.length > 20) skipped.length = 20;
        }
      }
      setMessage(local(`已从 Outlook 导入 ${created} 条会议室占用（共解析 ${total} 条）`, `Imported ${created} Outlook room bookings out of ${total} parsed`));
      setImportSkipped(skipped); setImportSkippedCount(skippedCount); setImportOpen(false); await load();
    } catch (err) { setError(err instanceof Error ? err.message : local("导入失败", "Import failed")); }
    finally { setBusy(false); setImportProgress(null); }
  }
  // 打开导入窗口：一个教室一个 Outlook 日历，一行一间教室，导入时再指定归入哪间教室。
  function openImport() {
    importKey.current += 1;
    setImportRows([{ key: importKey.current, roomId: "", file: null }]);
    setImportSkipped([]); setImportSkippedCount(0); setError(""); setImportOpen(true);
  }

  return <div className={`rooms-page ${swapped && !singleMode ? "rooms-page-swapped" : ""} ${canWrite ? "" : "rooms-readonly"}`}>
    <PageHeader title={local("教室总览", "Room availability")} actions={<><button className={`button button-outline room-single-toggle ${singleMode ? "active" : ""}`} type="button" title={local("只看一间教室，按日 / 周 / 月查看它的安排", "Focus on one room and browse it by day, week or month")} onClick={toggleSingleMode}><Icon name="room" size={17}/>{singleMode ? local("退出单教室模式", "Exit single room") : local("单教室模式", "Single room")}</button><Dropdown align="right" label={<><Icon name="download" size={17}/>{local("导出安排", "Export")}</>}><button className="dropdown-item" type="button" onClick={() => exportRooms("pdf")}>{local("PDF（一页纸，可直接打印）", "PDF (single page, print ready)")}</button><button className="dropdown-item" type="button" onClick={() => exportRooms("png")}>{local("长图 PNG（发微信群）", "Long image PNG (share in chat)")}</button><button className="dropdown-item" type="button" onClick={() => exportRooms("jpg")}>{local("长图 JPG（体积更小）", "Long image JPG (smaller file)")}</button><button className="dropdown-item" type="button" onClick={() => exportRooms("xlsx")}>{local("Excel（表头带筛选）", "Excel (with header filters)")}</button></Dropdown><button className="button button-outline room-board-action" type="button" title={local("全屏排课表（公共大屏）", "Full screen schedule (public display)")} onClick={openBoard}><Icon name="expand" size={17}/>{local("全屏排课表", "Full screen")}</button>{canWrite && <button className="button button-outline" type="button" onClick={() => openImport()}><Icon name="download" size={17}/>{local("导入 Outlook 日历", "Import Outlook calendar")}</button>}{canWrite && <button className="button button-primary" type="button" onClick={() => openForm()}><Icon name="plus" size={18}/>{local("预约教室", "Reserve room")}</button>}</>}/>
    <section className="filter-panel rooms-filter">{singleMode ? <><Field label={local("教室", "Room")}><select value={focusRoomId} onChange={(event) => setFocusRoomId(event.target.value)}><option value="">{local("请选择教室", "Pick a room")}</option>{roomOptions.map((room) => <option key={room.id} value={room.id}>{local(room.name, room.name_en)} · {room.floor}</option>)}</select></Field><div className="field room-date-field"><span>{local("日历", "Calendar")}</span><div className="room-date-picker room-view-picker"><div className="room-view-switch" role="tablist" aria-label={local("日历视图", "Calendar view")}>{([["day", local("日", "Day")], ["week", local("周", "Week")], ["month", local("月", "Month")]] as const).map(([key, label]) => <button key={key} type="button" role="tab" aria-selected={viewMode === key} className={viewMode === key ? "active" : ""} onClick={() => setViewMode(key)}>{label}</button>)}</div><button className="icon-button" type="button" aria-label={local(`上一${viewMode === "day" ? "日" : viewMode === "week" ? "周" : "月"}`, `Previous ${viewMode}`)} onClick={() => shiftView(-1)}>←</button><span className="room-range-label">{rangeLabel}</span><button className="icon-button" type="button" aria-label={local(`下一${viewMode === "day" ? "日" : viewMode === "week" ? "周" : "月"}`, `Next ${viewMode}`)} onClick={() => shiftView(1)}>→</button></div></div></> : <div className="field room-date-field"><span>{local("查看日期", "Date")}</span><div className="room-date-picker"><button className="icon-button" type="button" aria-label={local("前一天", "Previous day")} onClick={() => shiftDate(-1)}>←</button><input type="date" aria-label={local("查看日期", "Date")} value={date} onChange={(event) => setDate(event.target.value)}/><button className="icon-button" type="button" aria-label={local("后一天", "Next day")} onClick={() => shiftDate(1)}>→</button></div></div>}<Field label={local("楼层", "Floor")}><select value={floor} onChange={(event) => setFloor(event.target.value)}><option value="">{local("全部楼层", "All floors")}</option>{floors.map((item) => <option key={item} value={item}>{item}</option>)}</select></Field><button className="button button-outline" type="button" onClick={() => setDate(today())}>{local("今天", "Today")}</button><div className="room-legend"><span><i className="legend-course"/>{local("课程占用", "Classes")}</span><span><i className="legend-internal"/>{local("内部使用", "Internal")}</span><span><i className="legend-company"/>{local("企业活动", "Corporate")}</span><span><i className="legend-outlook"/>{local("Outlook 会议", "Outlook")}</span></div></section>
    {error && <Notice error message={error}/>} {message && <Notice message={message}/>} {importSkippedCount > 0 && <Notice message={local(`有 ${importSkippedCount} 条日程未导入：${importSkipped.slice(0, 3).join("；")}${importSkippedCount > 3 ? " 等" : ""}`, `${importSkippedCount} events were skipped: ${importSkipped.slice(0, 3).join("; ")}`)}/>}
    {!singleMode && compact && <div className="room-date-navigation"><button className="icon-button" type="button" aria-label={local("上一页", "Previous")} onClick={previous}>←</button><strong>{local(`教室 ${page + 1} / ${pageCount} 页`, `Rooms ${page + 1} / ${pageCount}`)}</strong><button className="icon-button" type="button" aria-label={local("下一页", "Next")} onClick={next}>→</button></div>}
    {singleMode ? <section className="room-single">
      {!focusRoomId ? <Empty>{local("请先在下拉框里选择一间教室", "Pick a room from the dropdown first")}</Empty> : loading ? <Spinner/> : viewMode === "month" ? <div className="room-month">
        <div className="room-month-head">{["周一", "周二", "周三", "周四", "周五", "周六", "周日"].map((label) => <span key={label}>{label}</span>)}</div>
        <div className="room-month-grid">{days.map((day) => { const items = [...day.sessions.map((session) => ({ key: `s-${session.id}`, kind: "course", color: session.course.color, time: session.start_time, title: local(session.course.name, session.course.name_en), action: () => openBlock(session) })), ...day.reservations.map((reservation) => ({ key: `r-${reservation.id}`, kind: reservation.usage_type, color: "", time: reservation.start_time, title: reservation.title, action: () => openBlockReservation(rooms.find((item) => item.id === reservation.room_id) ?? rooms[0], reservation) }))].sort((a, b) => a.time.localeCompare(b.time)); return <div className={`room-month-cell ${day.date.slice(0, 7) === monthStart(date).slice(0, 7) ? "" : "outside"} ${day.date === today() ? "today" : ""}`} key={day.date}>
          <header><span className="room-month-day">{Number(day.date.slice(8, 10))}</span><small>{weekday(day.date)}</small>{items.length > 0 && <em>{items.length}</em>}</header>
          <ul>{items.slice(0, 3).map((item) => <li key={item.key}><button type="button" className={`room-month-item ${item.kind}`} style={item.color ? { "--course-color": item.color } as React.CSSProperties : undefined} onClick={item.action}><b>{item.time}</b><span>{item.title}</span></button></li>)}{items.length > 3 && <li><button type="button" className="room-month-more" onClick={() => { setDate(day.date); setViewMode("day"); }}>+{items.length - 3} {local("项", "more")}</button></li>}</ul>
          {items.length > 0 && <button type="button" className="room-month-open" onClick={() => { setDate(day.date); setViewMode("day"); }}>{local("查看当天", "Open day")}</button>}
        </div>; })}</div>
      </div> : compact ? <div className="room-single-list">{days.map((day) => <article className="room-compact-card" key={day.date}>
        <header><div className="room-compact-names"><strong>{shortDate(day.date)} {weekday(day.date)}</strong></div><span>{local(`${day.sessions.length + day.reservations.length} 项安排`, `${day.sessions.length + day.reservations.length} items`)}</span></header>
        <ul>{day.sessions.length === 0 && day.reservations.length === 0 && <li><button className="room-compact-row empty" type="button" disabled>{local("当日无安排", "Nothing scheduled")}</button></li>}
          {day.sessions.map((session) => <li key={`s-${session.id}`}><button className="room-compact-row" type="button" onClick={() => openBlock(session)}><i/><strong>{session.start_time}–{session.end_time} {local(session.course.name, session.course.name_en)}</strong><small>{local(session.teacher.name, session.teacher.name_en)} · {session.booked_count}/{session.capacity}</small></button></li>)}
          {day.reservations.map((reservation) => <li key={`r-${reservation.id}`}><button className={`room-compact-row ${reservation.usage_type}`} type="button" onClick={() => openBlockReservation(rooms.find((item) => item.id === reservation.room_id) ?? rooms[0] ?? reservation.room_id, reservation)}><i/><strong>{reservation.start_time}–{reservation.end_time} {reservation.title}</strong><small>{reservation.usage_type === "company" ? local("公司活动", "Company") : reservation.usage_type === "enterprise" ? local("企业课", "Corporate") : reservation.usage_type === "outlook" ? local("Outlook 会议", "Outlook meeting") : local("内部使用", "Internal")}</small></button></li>)}
        </ul>
      </article>)}</div> : <div className="room-timeline-frame" style={{ "--room-hour": `${HOUR_HEIGHT}px` } as React.CSSProperties}>
        <div className="time-axis"><header>{local("时间", "Time")}</header><div className="time-axis-track">{hours.map((hour) => <span key={hour} style={{ top: `${(hour - 7) * HOUR_HEIGHT}px` }}>{String(hour).padStart(2, "0")}:00</span>)}</div></div>
        <div className="room-timeline-scroll"><section className="room-columns" style={{ "--room-count": days.length } as React.CSSProperties}>{days.map((day) => <div className="room-column room-day-column" key={day.date}>
          <header><div><strong>{shortDate(day.date)}</strong><span>{weekday(day.date)} · {local(`${day.sessions.length + day.reservations.length} 项安排`, `${day.sessions.length + day.reservations.length} items`)}</span></div>{canWrite && <div className="room-header-actions"><button className="icon-button" type="button" aria-label={local("在这天排课", "Schedule on this day")} onClick={() => setNewSession({ room_id: focusRoomId, session_date: day.date, start_time: "09:00" })}><Icon name="calendar" size={16}/></button><button className="icon-button" type="button" aria-label={local("预约教室", "Reserve room")} onClick={() => openForm(Number(focusRoomId), "15:00", undefined, day.date)}><Icon name="plus" size={16}/></button></div>}</header>
          <div className="room-slots">{hours.map((hour) => { const time = `${String(hour).padStart(2, "0")}:00`; return <button className="room-slot-button" aria-label={local(`${day.date} ${time} 预约`, `${day.date} ${time} reserve`)} key={hour} style={{ top: `${(hour - 7) * HOUR_HEIGHT}px` }} disabled={!canWrite} onClick={() => openForm(Number(focusRoomId), time, undefined, day.date)}/>; })}{day.sessions.map((session) => <button type="button" className="room-block course-block" key={`s-${session.id}`} style={{ ...blockStyle(session.start_time, session.end_time), "--course-color": session.course.color } as React.CSSProperties} title={`${session.start_time}-${session.end_time} ${local(session.course.name, session.course.name_en)} · ${local(session.teacher.name, session.teacher.name_en)} · ${session.booked_count}/${session.capacity}`} onClick={() => openBlock(session)}><span>{session.start_time}–{session.end_time}</span><strong>{local(session.course.name, session.course.name_en)}</strong></button>)}{day.reservations.map((reservation) => <button type="button" className={`room-block internal-block ${reservation.usage_type}`} key={`r-${reservation.id}`} style={blockStyle(reservation.start_time, reservation.end_time)} title={`${reservation.start_time}-${reservation.end_time} ${reservation.title}${reservation.notes ? ` · ${reservation.notes}` : ""}`} onClick={() => openBlockReservation(rooms.find((item) => item.id === reservation.room_id) ?? rooms[0], reservation)}><span>{reservation.start_time}–{reservation.end_time}</span><strong>{reservation.title}</strong></button>)}</div>
        </div>)}</section></div>
      </div>}
    </section> : swapped ? <div className="room-timeline-frame room-timeline-swapped"><div className="room-timeline-scroll"><div className="room-swatch"><div className="room-axis"><header><button className="icon-button axes-toggle" type="button" title={local("切换坐标轴方向（教室名在左 / 在上）", "Swap the axes (rooms on the left / on top)")} onClick={() => void toggleAxes()}><Icon name="refresh" size={15}/></button><span>{local("教室", "Rooms")}</span></header><div className="room-axis-track">{visibleRooms.map((room) => <div className="room-axis-item" key={room.id}><strong>{room.name}</strong><span>{room.name_en ? `${room.name_en} · ` : ""}{room.floor} · {room.capacity} {local("人", "people")}</span>{canWrite && <div className="room-header-actions"><button className="icon-button" type="button" aria-label={local(`在${room.name}排课`, `Schedule in ${room.name_en || room.name}`)} onClick={() => setNewSession({ room_id: String(room.id), session_date: date, start_time: "09:00" })}><Icon name="calendar" size={16}/></button><button className="icon-button" type="button" aria-label={local(`预约${room.name}`, `Reserve ${room.name_en || room.name}`)} onClick={() => openForm(room.id)}><Icon name="plus" size={16}/></button></div>}</div>)}</div></div><div className="room-time-head">{hours.map((hour) => <span key={hour} style={{ left: `${((hour - 7 + 0.5) / SWAPPED_HOURS) * 100}%` }}>{String(hour).padStart(2, "0")}:00</span>)}</div><section className="room-rows">{visibleRooms.map((room) => <div className="room-row" key={room.id} data-room-slots data-axis="x" data-room-id={room.id} data-room-name={room.name}>{hours.map((hour) => { const time = `${String(hour).padStart(2, "0")}:00`; return <button className="room-slot-button" aria-label={local(`${room.name} ${time} 预约`, `${room.name_en || room.name} ${time} reserve`)} key={hour} style={{ left: `${((hour - 7) / SWAPPED_HOURS) * 100}%` }} disabled={!canWrite} onClick={() => openForm(room.id, time)}/>; })}{room.sessions.map((session) => <button type="button" className="room-block course-block" key={`s-${session.id}`} style={{ ...blockStyleX(session.start_time, session.end_time), "--course-color": session.course.color } as React.CSSProperties} title={`${session.start_time}-${session.end_time} ${local(session.course.name, session.course.name_en)} · ${local(session.teacher.name, session.teacher.name_en)} · ${session.booked_count}/${session.capacity}`} onPointerDown={canWrite ? (event) => beginDrag(event, { kind: "session", id: session.id, title: local(session.course.name, session.course.name_en), startTime: session.start_time, endTime: session.end_time, roomId: room.id }) : undefined} onClick={() => { if (canWrite && wasDragged()) return; openBlock(session); }}><strong>{local(session.course.name, session.course.name_en)}</strong></button>)}{room.reservations.map((reservation) => <button type="button" className={`room-block internal-block ${reservation.usage_type}`} key={`r-${reservation.id}`} style={blockStyleX(reservation.start_time, reservation.end_time)} title={`${reservation.start_time}-${reservation.end_time} ${reservation.title}${reservation.notes ? ` · ${reservation.notes}` : ""}`} onPointerDown={canWrite ? (event) => beginDrag(event, { kind: "reservation", id: reservation.id, title: reservation.title, startTime: reservation.start_time, endTime: reservation.end_time, roomId: room.id }) : undefined} onClick={() => { if (canWrite && wasDragged()) return; openBlockReservation(room, reservation); }}><strong>{reservation.title}</strong></button>)}</div>)}</section></div></div></div> : <div className="room-timeline-frame" style={{ "--room-hour": `${HOUR_HEIGHT}px` } as React.CSSProperties}><div className="time-axis"><header><button className="icon-button axes-toggle" type="button" title={local("切换坐标轴方向（教室名在左 / 在上）", "Swap the axes (rooms on the left / on top)")} onClick={() => void toggleAxes()}><Icon name="refresh" size={15}/></button><span>{local("时间", "Time")}</span></header><div className="time-axis-track">{hours.map((hour) => <span key={hour} style={{ top: `${(hour - 7) * HOUR_HEIGHT}px` }}>{String(hour).padStart(2, "0")}:00</span>)}</div></div><div className="room-timeline-scroll" {...roomSwipe}><section className="room-columns" style={{ "--room-count": visibleRooms.length } as React.CSSProperties}>{visibleRooms.map((room) => <div className="room-column" key={room.id}><header title={`${local(room.name, room.name_en)} · ${room.floor} · ${room.capacity} ${local("人", "people")}`}><div><strong>{room.name}</strong>{room.name_en && <small className="room-name-en">{room.name_en}</small>}<span>{room.floor} · {room.capacity} {local("人", "people")}</span></div>{canWrite && <div className="room-header-actions"><button className="icon-button" type="button" aria-label={local(`在${room.name}排课`, `Schedule in ${room.name_en || room.name}`)} onClick={() => setNewSession({ room_id: String(room.id), session_date: date, start_time: "09:00" })}><Icon name="calendar" size={16}/></button><button className="icon-button" type="button" aria-label={local(`预约${room.name}`, `Reserve ${room.name_en || room.name}`)} onClick={() => openForm(room.id)}><Icon name="plus" size={16}/></button></div>}</header><div className="room-slots" data-room-slots data-axis="y" data-hour-height={HOUR_HEIGHT} data-room-id={room.id} data-room-name={room.name}>{hours.map((hour) => { const time = `${String(hour).padStart(2, "0")}:00`; return <button className="room-slot-button" aria-label={local(`${room.name} ${time} 预约`, `${room.name_en || room.name} ${time} reserve`)} key={hour} style={{ top: `${(hour - 7) * HOUR_HEIGHT}px` }} disabled={!canWrite} onClick={() => openForm(room.id, time)}/>; })}{room.sessions.map((session) => <button type="button" className="room-block course-block" key={`s-${session.id}`} style={{ ...blockStyle(session.start_time, session.end_time), "--course-color": session.course.color } as React.CSSProperties} title={`${session.start_time}-${session.end_time} ${local(session.course.name, session.course.name_en)} · ${local(session.teacher.name, session.teacher.name_en)} · ${session.booked_count}/${session.capacity}`} onTouchStart={(event) => event.stopPropagation()} onPointerDown={canWrite ? (event) => beginDrag(event, { kind: "session", id: session.id, title: local(session.course.name, session.course.name_en), startTime: session.start_time, endTime: session.end_time, roomId: room.id }) : undefined} onClick={() => { if (canWrite && wasDragged()) return; openBlock(session); }}><span>{session.start_time}–{session.end_time}</span><strong>{local(session.course.name, session.course.name_en)}</strong></button>)}{room.reservations.map((reservation) => <button type="button" className={`room-block internal-block ${reservation.usage_type}`} key={`r-${reservation.id}`} style={blockStyle(reservation.start_time, reservation.end_time)} title={`${reservation.start_time}-${reservation.end_time} ${reservation.title}${reservation.notes ? ` · ${reservation.notes}` : ""}`} onTouchStart={(event) => event.stopPropagation()} onPointerDown={canWrite ? (event) => beginDrag(event, { kind: "reservation", id: reservation.id, title: reservation.title, startTime: reservation.start_time, endTime: reservation.end_time, roomId: room.id }) : undefined} onClick={() => { if (canWrite && wasDragged()) return; openBlockReservation(room, reservation); }}><span>{reservation.start_time}–{reservation.end_time}</span><strong>{reservation.title}</strong></button>)}</div></div>)}</section></div></div>}
    {!singleMode && compact && !loading && rooms.length > 0 && <section className="room-compact-list">{rooms.map((room) => <article className="room-compact-card" key={room.id}>
      <header><div className="room-compact-names"><strong>{room.name}</strong>{room.name_en && <small>{room.name_en}</small>}</div><span>{room.floor} · {room.capacity} {local("人", "people")} · {local(`${room.sessions.length} 节课`, `${room.sessions.length} classes`)}</span></header>
      <ul>{room.sessions.length === 0 && room.reservations.length === 0 && <li><button className="room-compact-row empty" type="button" disabled>{local("当日无安排", "Nothing scheduled")}</button></li>}
        {room.sessions.map((session) => <li key={`s-${session.id}`}><button className="room-compact-row" type="button" onClick={() => openBlock(session)}><i/><strong>{session.start_time}–{session.end_time} {local(session.course.name, session.course.name_en)}</strong><small>{local(session.teacher.name, session.teacher.name_en)} · {session.booked_count}/{session.capacity}</small></button></li>)}
        {room.reservations.map((reservation) => <li key={`r-${reservation.id}`}><button className={`room-compact-row ${reservation.usage_type}`} type="button" onClick={() => openBlockReservation(room, reservation)}><i/><strong>{reservation.start_time}–{reservation.end_time} {reservation.title}</strong><small>{reservation.usage_type === "company" ? local("公司活动", "Company") : reservation.usage_type === "enterprise" ? local("企业课", "Corporate") : reservation.usage_type === "outlook" ? local("Outlook 会议", "Outlook meeting") : local("内部使用", "Internal")}</small></button></li>)}
      </ul>
    </article>)}</section>}
    {formOpen && <Modal title={editingReservation ? local("编辑教室预约", "Edit room reservation") : local("预约教室", "Reserve room")} onClose={() => setFormOpen(false)}><form className="form-grid two-columns" onSubmit={reserve}>{formError && <div className="span-two"><Notice error message={formError}/></div>}<Field label={local("教室", "Room")}><select value={roomId} onChange={(event) => setRoomId(event.target.value)}>{rooms.map((room) => <option key={room.id} value={room.id}>{local(room.name, room.name_en)} · {room.floor}</option>)}</select></Field><Field label={local("用途名称", "Title")}><input required value={title} onChange={(event) => setTitle(event.target.value)}/></Field><Field label={local("预约日期", "Date")}><input required type="date" value={formDate} onChange={(event) => setFormDate(event.target.value)}/></Field><Field label={local("起止时间", "Start & end time")} multi hint={local("左格开始、右格结束，结束时间要晚于开始时间", "Start on the left, end on the right — the end time must be later than the start time")}><div className="field-pair"><input required aria-label={local("开始时间", "Start time")} type="time" step={900} value={start} onChange={(event) => setStart(event.target.value)}/><input required aria-label={local("结束时间", "End time")} type="time" step={900} value={end} onChange={(event) => setEnd(event.target.value)}/></div></Field><Field label={local("使用类别", "Usage")}><select value={usage} onChange={(event) => setUsage(event.target.value)}><option value="internal">{local("内部使用", "Internal")}</option><option value="company">{local("公司活动", "Company")}</option><option value="enterprise">{local("企业课", "Corporate")}</option></select></Field>{!editingReservation && <Field label={local("每周重复", "Repeat weekly")} hint={local("例如 4 表示连续 4 周同一时间", "For example, 4 repeats for four weeks")}><NumberInput min={1} max={52} value={repeat} onChange={(value) => setRepeat(Number(value))}/></Field>}<Field label={local("备注", "Notes")} className="span-two"><textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)}/></Field><div className="span-two form-info"><Badge tone="blue">{local("冲突检测", "Conflict check")}</Badge> {local("与课程或其他教室预约重叠的时间段会自动拦截。", "Overlaps with classes and room reservations are blocked.")}</div><div className="form-footer span-two">{editingReservation && <div className="table-actions"><button className="button button-danger-ghost" type="button" onClick={() => setConfirmCancel(true)}>{local("取消预约", "Cancel reservation")}</button><RecycleDeleteButton resource="room-reservations" id={editingReservation.id} label={editingReservation.title} onDeleted={async () => { setFormOpen(false); await load(); }}/></div>}<span/><button className="button button-primary" disabled={busy} type="submit">{busy ? local("提交中…", "Saving…") : local("保存预约", "Save reservation")}</button></div></form></Modal>}
    {editingSession && meta && <SessionEditor meta={meta} session={editingSession} onClose={() => setEditingSession(null)} onSaved={load}/>}
    {newSession && meta && <SessionEditor meta={meta} initial={newSession} onClose={() => setNewSession(null)} onSaved={load}/>}
    {confirmCancel && <Modal title={local("取消教室预约", "Cancel room reservation")} onClose={() => setConfirmCancel(false)}><div className="logout-confirmation"><p>{local("取消后该时段会立即释放，操作记录将保留。", "The time slot will be released immediately. The audit record is preserved.")}</p><div className="logout-confirmation-actions"><button className="button button-outline" onClick={() => setConfirmCancel(false)} type="button">{local("返回", "Back")}</button><button className="button button-danger-ghost" disabled={busy} onClick={() => void cancelReservation()} type="button">{local("确认取消", "Confirm")}</button></div></div></Modal>}
    {dragPreview && <div className="room-drag-ghost" style={{ left: dragPreview.x + 16, top: dragPreview.y + 16 }}>{dragPreview.roomName ? `${dragPreview.roomName} · ` : ""}{dragPreview.startTime}–{dragPreview.endTime} {dragPreview.item.title}</div>}
    {/* 只读账号的色块详情：字段全部只读，没有任何编辑控件，改不了内容。 */}
    {readonlyView && <Modal title={readonlyView.kind === "session" ? local("课程安排", "Class session") : local("教室占用", "Room reservation")} onClose={() => setReadonlyView(null)}>
      <dl className="room-readonly-detail">
        {readonlyView.kind === "session" ? <>
          <div><dt>{local("课程", "Course")}</dt><dd>{local(readonlyView.session.course.name, readonlyView.session.course.name_en)}</dd></div>
          <div><dt>{local("类别", "Type")}</dt><dd>{categoryLabel(readonlyView.session.course.course_type, local)}</dd></div>
          <div><dt>{local("教室", "Room")}</dt><dd>{local(readonlyView.session.room.name, readonlyView.session.room.name_en)} · {readonlyView.session.room.floor}</dd></div>
          <div><dt>{local("引导者", "Instructor")}</dt><dd>{local(readonlyView.session.teacher.name, readonlyView.session.teacher.name_en)}</dd></div>
          <div><dt>{local("日期", "Date")}</dt><dd>{readonlyView.session.session_date} {weekday(readonlyView.session.session_date)}</dd></div>
          <div><dt>{local("时间", "Time")}</dt><dd>{readonlyView.session.start_time}–{readonlyView.session.end_time}</dd></div>
          <div><dt>{local("容量", "Capacity")}</dt><dd>{local(`${readonlyView.session.capacity} 人`, `${readonlyView.session.capacity} people`)}</dd></div>
          <div><dt>{local("已约 / 剩余", "Booked / left")}</dt><dd>{readonlyView.session.booked_count} / {readonlyView.session.available}</dd></div>
          <div><dt>{local("状态", "Status")}</dt><dd>{readonlyView.session.status === "scheduled" ? local("正常排课", "Scheduled") : readonlyView.session.status === "cancelled" ? local("已取消", "Cancelled") : readonlyView.session.status === "completed" ? local("已完成", "Completed") : readonlyView.session.status}</dd></div>
          <div className="span-two"><dt>{local("备注", "Notes")}</dt><dd>{readonlyView.session.notes || "—"}</dd></div>
        </> : <>
          <div><dt>{local("用途", "Title")}</dt><dd>{readonlyView.reservation.title}</dd></div>
          <div><dt>{local("使用类别", "Usage")}</dt><dd>{readonlyView.reservation.usage_type === "company" ? local("公司活动", "Company") : readonlyView.reservation.usage_type === "enterprise" ? local("企业课", "Corporate") : readonlyView.reservation.usage_type === "outlook" ? local("Outlook 会议", "Outlook meeting") : local("内部使用", "Internal")}</dd></div>
          <div><dt>{local("教室", "Room")}</dt><dd>{local(readonlyView.room?.name ?? "", readonlyView.room?.name_en ?? "")}{readonlyView.room?.floor ? ` · ${readonlyView.room.floor}` : ""}</dd></div>
          <div><dt>{local("日期", "Date")}</dt><dd>{readonlyView.reservation.reservation_date} {weekday(readonlyView.reservation.reservation_date)}</dd></div>
          <div><dt>{local("时间", "Time")}</dt><dd>{readonlyView.reservation.start_time}–{readonlyView.reservation.end_time}</dd></div>
          <div className="span-two"><dt>{local("备注", "Notes")}</dt><dd>{readonlyView.reservation.notes || "—"}</dd></div>
        </>}
      </dl>
      <p className="form-help">{local("当前账号只有查看权限，这里只能看不能改；需要调整请联系有权限的同事。", "This account is read-only — you can view but not change anything. Ask a colleague with edit rights.")}</p>
      <div className="logout-confirmation-actions"><button className="button button-outline button-full" type="button" onClick={() => setReadonlyView(null)}>{local("关闭", "Close")}</button></div>
    </Modal>}
    {boardOpen && <RoomScheduleBoard rooms={boardRooms} date={boardDate} hours={hours} local={local} onPrev={() => shiftBoard(-1)} onNext={() => shiftBoard(1)} onClose={() => setBoardOpen(false)}/>}
    {importOpen && <Modal title={local("导入 Outlook 会议室日历", "Import Outlook room calendar")} onClose={() => setImportOpen(false)}><form className="form-grid two-columns" onSubmit={importIcs}><p className="form-help span-two">{local("在 Outlook（网页版或客户端）里打开会议室日历 →「导出日历」→ 选择「保存为文件」，得到 .ics 文件后在这里上传。系统会解析日程并生成教室占用；每周重复的日程会自动展开，重复导入同一条不会重复占用。", "In Outlook open the meeting-room calendar → Save Calendar → choose “Save as file”, then upload the .ics file here. Recurring events are expanded and duplicates are skipped.")}</p><p className="form-help span-two">{local("几十 MB 的大文件不用裁剪，系统会自动分成若干段依次上传，导入时会显示「第几段 / 共几段」，请勿中途关闭页面。", "Files of tens of MB do not need trimming: they are uploaded in parts one by one, and the progress shows which part is being imported. Please keep the page open.")}</p><p className="form-help span-two">{local("一个教室一个 Outlook 日历时，每行放一间教室和它自己的 .ics 文件，选好后点“开始导入”即可一次导入完；每行左侧的下拉可以指定这一行归入哪间教室。", "When every room has its own Outlook calendar, put one room and its .ics file on each row and import them all at once. Use the dropdown on each row to pick which room that file belongs to.")}</p><div className="span-two import-ics-list">{importRows.map((row) => <div className="import-ics-row" key={row.key}><select value={row.roomId} aria-label={local("归入教室", "Room")} onChange={(event) => setImportRows((rows) => rows.map((item) => item.key === row.key ? { ...item, roomId: event.target.value } : item))}><option value="">{local("按日程地点自动匹配", "Match by location")}</option>{allRooms.map((room) => <option key={room.id} value={room.id}>{local(room.name, room.name_en)} · {room.floor}</option>)}</select><label className="file-button import-ics-file"><Icon name="download" size={15}/><span>{row.file?.name ?? local("选择 .ics 文件", "Choose an .ics file")}</span><input type="file" accept=".ics,text/calendar" onChange={(event) => setImportRows((rows) => rows.map((item) => item.key === row.key ? { ...item, file: event.target.files?.[0] ?? null } : item))}/></label><button className="icon-button" type="button" aria-label={local("删除这一行", "Remove this row")} disabled={importRows.length <= 1} onClick={() => setImportRows((rows) => rows.filter((item) => item.key !== row.key))}>×</button></div>)}</div><button className="button button-outline span-two" type="button" onClick={() => { importKey.current += 1; const key = importKey.current; setImportRows((rows) => [...rows, { key, roomId: "", file: null }]); }}>{local("再加一间教室", "Add another room")}</button><div className="span-two form-info"><Badge tone="blue">{local("冲突检测", "Conflict check")}</Badge> {local("与已有课程或教室预约重叠的时间段会被跳过，不会覆盖现有安排。", "Slots overlapping existing classes or reservations are skipped.")}</div><button className="button button-primary button-full span-two" disabled={busy || !importRows.some((row) => row.file)} type="submit">{busy ? local("导入中…", "Importing…") : local("开始导入", "Import")}</button>{importProgress && <p className="form-help span-two import-progress">{local(`正在导入 ${importProgress.name} 第 ${importProgress.done} / ${importProgress.total} 段…大文件会自动分段上传，请勿关闭页面。`, `Importing ${importProgress.name}, part ${importProgress.done} of ${importProgress.total}… large files are uploaded in parts, please keep the page open.`)}</p>}<button className="button button-outline button-full span-two" type="button" onClick={() => setImportOpen(false)}>{local("取消", "Cancel")}</button></form></Modal>}
  </div>;
}
