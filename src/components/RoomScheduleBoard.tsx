import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/UI";
import type { Room, Session } from "@/types";

export interface BoardReservation { id: number; room_id: number; title: string; reservation_date: string; start_time: string; end_time: string; usage_type: string; notes: string }
export interface BoardRoom extends Room { sessions: Session[]; reservations: BoardReservation[] }

const AXIS_WIDTH = 76;
const COLUMN_HEADER = 52;
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
function toMinutes(value: string) { const [h, m] = value.split(":").map(Number); return h * 60 + m; }
function pad(value: number) { return String(value).padStart(2, "0"); }

// 进入浏览器全屏：隐藏地址栏与工具栏，效果等同于按 F11；被浏览器拒绝时退回整页浮层。
export function requestBoardFullscreen() {
  const root = document.documentElement;
  if (!document.fullscreenElement && root.requestFullscreen) root.requestFullscreen().catch(() => {});
}

// 大屏配色模式：浅色 / 深色，选择结果记住，下次打开沿用；默认深色（公共区域大屏夜里更耐看）。
const THEME_KEY = "wellness_board_mode";
type BoardTheme = "light" | "dark";
function useBoardTheme() {
  const [theme, setTheme] = useState<BoardTheme>(() => (window.localStorage.getItem(THEME_KEY) === "light" ? "light" : "dark"));
  useEffect(() => { window.localStorage.setItem(THEME_KEY, theme); }, [theme]);
  return { theme, toggle: () => setTheme((current) => (current === "dark" ? "light" : "dark")) };
}

// 打印当前大屏：浏览器自带的打印预览会重新加载页面，大屏状态直接丢掉，打出来的是普通后台页面。
// 这里改成拦截 Ctrl/Cmd+P，单独开一个窗口渲染大屏的浅色版本再打印，保证打出来就是眼前这一屏。
// A3 横向减去 8mm 页边距后的可打印区域（毫米）；版面宽度锁到这个值，就不会横向溢出多出一页。
// 根元素（html）的 width 由视口决定、写上去无效，所以宽度要落在 body 上。
const PRINT_PAGE_W_MM = 403;
const PRINT_PAGE_H_MM = 281;
const MM_TO_PX = 96 / 25.4;

const PRINT_CSS = `
@page { size: A3 landscape; margin: 8mm; }
body { width: ${PRINT_PAGE_W_MM}mm; }
/* 后台的 body 带着 min-height: 100vh，打印时正好等于一整页高度，多出一点点就会多出一张空白纸；
   这里把高度放开，内容多高纸就多高。 */
html, body { margin: 0; min-height: 0 !important; height: auto !important; max-width: none !important; background: #fff; overflow: visible !important; -webkit-print-color-adjust: economy; print-color-adjust: economy; }
.room-board { position: static !important; inset: auto !important; height: auto !important; background: #fff !important; color: var(--ink) !important; }
.room-board-header { border-color: var(--line) !important; background: #fff !important; }
.room-board-axis > header, .room-board-column > header { border-color: var(--line) !important; background: #fff !important; color: var(--ink) !important; }
.room-board-slots { background: #fff !important; }
.room-board-slots > i { background: #b9c3bb !important; }
.room-board-block { background: transparent !important; border-top: 1px solid #ccd3cc; border-right: 1px solid #ccd3cc; border-bottom: 1px solid #ccd3cc; }
.room-board-block > strong { color: var(--ink) !important; }
.room-board-block > span { color: var(--muted) !important; }
.room-board-title strong, .room-board-date span, .room-board-axis-track > span, .room-board-column > header span { color: var(--muted) !important; }
.room-board-date b, .room-board-clock { color: var(--ink) !important; }
.room-board-body { height: auto !important; overflow: visible !important; }
.room-board-grid { grid-auto-columns: minmax(0, 1fr) !important; }
.room-board-hint, .room-board-header .icon-button { display: none !important; }
`;

/** 大屏是按屏幕尺寸排的版，打到 A3 上多半会溢出一页空白：这里按纸面尺寸整体缩放，压进一页。 */
async function fitPrintPage(win: Window) {
  const doc = win.document;
  const board = doc.querySelector(".room-board") as HTMLElement | null;
  if (!board) return;
  const pageW = PRINT_PAGE_W_MM * MM_TO_PX;
  const pageH = PRINT_PAGE_H_MM * MM_TO_PX;
  await new Promise((resolve) => win.setTimeout(resolve, 60));
  const height = board.getBoundingClientRect().height;
  if (!height) return;
  const scale = Math.min(1, (pageH - 8) / height);
  if (scale >= 1) return;
  board.style.setProperty("zoom", String(scale));
  // 版面宽度同步放大同样的倍数，缩放后正好铺满纸面宽度。
  doc.body.style.width = `${pageW / scale}px`;
}

/** 收集页面上的样式表文本：开发环境是内联 <style>，生产环境是外链 CSS，两种都要拿到。 */
async function collectAppCss(): Promise<string> {
  const parts: string[] = [];
  for (const node of Array.from(document.querySelectorAll("style"))) parts.push(node.textContent ?? "");
  for (const link of Array.from(document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'))) {
    try { const response = await fetch(link.href); if (response.ok) parts.push(await response.text()); } catch { /* 单个样式表取不到就跳过 */ }
  }
  return parts.join("\n");
}

/** 打开打印窗口：必须同步调用，否则会被浏览器当弹窗拦掉。 */
function openPrintWindow(): Window | null {
  const win = window.open("", "_blank", "width=1680,height=1000");
  if (!win) return null;
  win.document.write("<!doctype html><html><head><meta charset=\"utf-8\"><title>打印排课表</title></head><body>正在准备打印…</body></html>");
  win.document.close();
  return win;
}

/** 把大屏的浅色版本写进打印窗口，等排版与字体就绪后唤起打印。 */
async function fillPrintWindow(win: Window) {
  const board = document.querySelector(".room-board");
  if (!board) { win.close(); return; }
  const css = await collectAppCss();
  const clone = board.cloneNode(true) as HTMLElement;
  clone.className = "room-board light";
  win.document.open();
  win.document.write(`<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>${document.title}</title><style>${css}</style><style>${PRINT_CSS}</style></head><body class="room-board-open">${clone.outerHTML}</body></html>`);
  win.document.close();
  // 打印对话框关掉后自动回收这个打印窗口。
  win.addEventListener("afterprint", () => win.close());
  let waited = 0;
  const poll = () => {
    waited += 60;
    const ready = win.document.readyState === "complete" && win.document.querySelector(".room-board");
    if (!ready && waited < 3000) { win.setTimeout(poll, 60); return; }
    const trigger = async () => {
      try { await win.document.fonts?.ready; } catch { /* 字体没就绪也照样打印 */ }
      await fitPrintPage(win);
      win.setTimeout(() => { try { win.focus(); win.print(); } catch { /* 打印被浏览器拒绝时忽略 */ } }, 150);
    };
    trigger();
  };
  poll();
}

// 大屏时钟：每秒跳动一次。
function useClock() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

// 公共区域大屏用的全屏排课表：所有教室一次铺开，按可用空间压缩列宽与行高，保证不用上下左右滚动即可看全。
export function RoomScheduleBoard({ rooms, date, hours, local, onPrev, onNext, onClose }: {
  rooms: BoardRoom[];
  date: string;
  hours: number[];
  local: (zh: string, en: string) => string;
  onPrev: () => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const bodyRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef(onClose);
  const [layout, setLayout] = useState({ hourHeight: 48, roomWidth: 110 });
  // 手机端：全屏排课表改为固定格宽 + 可缩放画布，桌面端仍然铺满整屏不动。
  const [compact, setCompact] = useState(() => window.matchMedia("(max-width: 700px)").matches);
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{ mode: "pan" | "pinch" | "swipe"; origin: { x: number; y: number }; startDist: number; startZoom: number; startPan: { x: number; y: number }; startTime: number } | null>(null);
  const now = useClock();
  const { theme, toggle } = useBoardTheme();
  // 大屏只留当天有安排的教室：空教室没有内容，占着宽度反而看不清排课。
  const visibleRooms = useMemo(() => rooms.filter((room) => room.sessions.length > 0 || room.reservations.length > 0), [rooms]);

  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 700px)");
    const update = () => setCompact(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (compact) { setLayout({ hourHeight: 46, roomWidth: 132 }); return; }
    const update = () => {
      const body = bodyRef.current;
      if (!body) return;
      const height = body.clientHeight - COLUMN_HEADER;
      const width = body.clientWidth - AXIS_WIDTH;
      const hourHeight = Math.max(24, Math.floor(height / Math.max(1, hours.length)));
      const roomWidth = visibleRooms.length ? Math.max(20, Math.floor(width / visibleRooms.length)) : Math.max(20, width);
      setLayout({ hourHeight, roomWidth });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [visibleRooms.length, hours.length, compact]);

  // 用浏览器菜单直接打印时（没走我们的打印窗口），大屏也按纸面高度缩一次，避免多打出一张空白纸。
  useEffect(() => {
    const fit = () => {
      const board = rootRef.current;
      if (!board) return;
      const height = board.getBoundingClientRect().height;
      if (!height) return;
      const scale = Math.min(1, (PRINT_PAGE_H_MM * MM_TO_PX - 8) / height);
      board.style.setProperty("--board-print-zoom", String(scale));
    };
    const reset = () => rootRef.current?.style.removeProperty("--board-print-zoom");
    window.addEventListener("beforeprint", fit);
    window.addEventListener("afterprint", reset);
    return () => { window.removeEventListener("beforeprint", fit); window.removeEventListener("afterprint", reset); };
  }, []);

  // 切换到手机端布局时重置缩放与位置，避免沿用桌面端的偏移。
  useEffect(() => { zoomRef.current = 1; panRef.current = { x: 0, y: 0 }; setZoom(1); setPan({ x: 0, y: 0 }); }, [compact]);

  // 排课块里的文字尽量都显示出来：按块的宽高给课程名挑一个尽量大的字号，实在放不下时先舍掉时间那一行。
  const measureRef = useRef<CanvasRenderingContext2D | null>(null);
  function fitBlockTexts() {
    const root = bodyRef.current;
    if (!root) return;
    if (!measureRef.current) measureRef.current = document.createElement("canvas").getContext("2d");
    const ctx = measureRef.current;
    if (!ctx) return;
    root.querySelectorAll<HTMLElement>(".room-board-block").forEach((block) => {
      const strong = block.querySelector<HTMLElement>("strong");
      const time = block.querySelector<HTMLElement>("span");
      if (!strong) return;
      const name = (strong.textContent ?? "").trim();
      if (!name) return;
      const style = getComputedStyle(strong);
      const boxStyle = getComputedStyle(block);
      const availH = block.clientHeight - parseFloat(boxStyle.paddingTop) - parseFloat(boxStyle.paddingBottom);
      const availW = strong.clientWidth;
      if (availH <= 0 || availW <= 0) return;
      ctx.font = `${style.fontWeight} 100px ${style.fontFamily}`;
      const widthAt100 = ctx.measureText(name).width;
      const timeSize = (size: number) => Math.max(10, Math.min(14, Math.round(size * 0.65)));
      const linesAt = (size: number) => Math.max(1, Math.ceil((widthAt100 * size / 100) / availW));
      const fits = (size: number, withTime: boolean) => linesAt(size) * size * 1.2 + (withTime ? timeSize(size) * 1.15 : 0) + 2 <= availH;
      const pick = (withTime: boolean) => {
        let low = 11, high = 26, best = 0;
        while (low <= high) { const mid = (low + high) >> 1; if (fits(mid, withTime)) { best = mid; low = mid + 1; } else high = mid - 1; }
        return best;
      };
      let size = fits(26, true) ? 26 : pick(true);
      let showTime = true;
      if (!size) { size = pick(false); showTime = false; }
      if (!size) { size = 11; showTime = false; }
      strong.style.fontSize = `${size}px`;
      strong.style.webkitLineClamp = String(linesAt(size));
      if (time) { time.style.fontSize = `${timeSize(size)}px`; time.style.display = showTime ? "" : "none"; }
    });
  }

  useLayoutEffect(() => { fitBlockTexts(); }, [layout, visibleRooms, date, compact]);

  // 缩放与平移：以锚点为基准换算画布坐标，缩放时锚点下的内容保持不动。
  function applyZoom(next: number, anchor?: { x: number; y: number }) {
    const body = bodyRef.current;
    const point = anchor ?? { x: (body?.clientWidth ?? 0) / 2, y: (body?.clientHeight ?? 0) / 2 };
    const current = zoomRef.current;
    const clamped = Math.min(3, Math.max(0.5, next));
    const canvasX = (point.x - panRef.current.x) / current;
    const canvasY = (point.y - panRef.current.y) / current;
    zoomRef.current = clamped;
    panRef.current = { x: point.x - canvasX * clamped, y: point.y - canvasY * clamped };
    setZoom(clamped);
    setPan(panRef.current);
  }
  function resetView() { zoomRef.current = 1; panRef.current = { x: 0, y: 0 }; setZoom(1); setPan({ x: 0, y: 0 }); }

  function handlePointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (!compact && event.pointerType !== "touch") return;
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (compact && pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      gesture.current = { mode: "pinch", origin: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, startDist: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), startZoom: zoomRef.current, startPan: { ...panRef.current }, startTime: Date.now() };
    } else {
      gesture.current = { mode: compact ? "pan" : "swipe", origin: { x: event.clientX, y: event.clientY }, startDist: 0, startZoom: zoomRef.current, startPan: { ...panRef.current }, startTime: Date.now() };
    }
  }
  function handlePointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const g = gesture.current;
    if (!g) return;
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (!compact) return;
    if (g.mode === "pan" && pointers.current.size === 1) {
      const next = { x: g.startPan.x + (event.clientX - g.origin.x), y: g.startPan.y + (event.clientY - g.origin.y) };
      panRef.current = next; setPan(next);
      return;
    }
    if (g.mode === "pinch" && pointers.current.size >= 2) {
      const [a, b] = Array.from(pointers.current.values());
      const dist = Math.max(1, Math.hypot(a.x - b.x, a.y - b.y));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const canvasX = (g.origin.x - g.startPan.x) / g.startZoom;
      const canvasY = (g.origin.y - g.startPan.y) / g.startZoom;
      const next = Math.min(3, Math.max(0.5, g.startZoom * (dist / g.startDist)));
      zoomRef.current = next;
      panRef.current = { x: mid.x - canvasX * next, y: mid.y - canvasY * next };
      setZoom(next);
      setPan(panRef.current);
    }
  }
  function handlePointerUp(event: ReactPointerEvent<HTMLDivElement>, cancelled = false) {
    const current = gesture.current;
    const point = pointers.current.get(event.pointerId);
    pointers.current.delete(event.pointerId);
    if (!cancelled && current && point && current.mode !== "pinch" && pointers.current.size === 0) {
      const deltaX = point.x - current.origin.x;
      const deltaY = point.y - current.origin.y;
      const quick = Date.now() - current.startTime <= 600;
      if (quick && Math.abs(deltaX) >= 70 && Math.abs(deltaX) >= Math.abs(deltaY) * 1.35) {
        if (deltaX > 0) onPrev();
        else onNext();
        if (compact) resetView();
      }
    }
    if (pointers.current.size === 1) {
      const remaining = Array.from(pointers.current.values())[0];
      gesture.current = { mode: compact ? "pan" : "swipe", origin: { x: remaining.x, y: remaining.y }, startDist: 0, startZoom: zoomRef.current, startPan: { ...panRef.current }, startTime: Date.now() };
      return;
    }
    gesture.current = null;
  }

  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); closeRef.current(); return; }
      if (event.key === "ArrowLeft") { event.preventDefault(); onPrev(); return; }
      if (event.key === "ArrowRight") { event.preventDefault(); onNext(); return; }
      // Ctrl/Cmd+P：改印当前这一屏大屏（浅色、无背景色），不印普通后台页面。
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "p") {
        const win = openPrintWindow();
        if (!win) return;
        event.preventDefault();
        void fillPrintWindow(win);
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onPrev, onNext]);

  // 浏览器全屏：进入后隐藏地址栏与工具栏；退出全屏时同步关闭大屏。
  useEffect(() => {
    const onChange = () => { if (!document.fullscreenElement) closeRef.current(); };
    document.addEventListener("fullscreenchange", onChange);
    return () => {
      document.removeEventListener("fullscreenchange", onChange);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, []);

  useEffect(() => {
    document.body.classList.add("room-board-open");
    return () => document.body.classList.remove("room-board-open");
  }, []);

  const weekday = useMemo(() => {
    const parsed = new Date(`${date}T00:00:00`);
    return Number.isNaN(parsed.getTime()) ? "" : WEEKDAYS[parsed.getDay()] ?? "";
  }, [date]);

  const span = hours.length * layout.hourHeight;
  const topOf = (time: string) => Math.max(0, (toMinutes(time) - hours[0] * 60) / 60 * layout.hourHeight);
  // 色块高度覆盖所在的整段时间区间，文字两行随格子自适应。
  const sizeOf = (start: string, end: string) => Math.max(24, (toMinutes(end) - toMinutes(start)) / 60 * layout.hourHeight);

  return createPortal(
    <div className={`room-board ${theme}`} ref={rootRef} role="dialog" aria-modal="true" aria-label={local("全屏排课表", "Full screen schedule")}>
      <header className="room-board-header">
        <div className="room-board-title"><strong>{local("音昱 Wellness · 今日排课", "Yinyu Wellness · Today schedule")}</strong></div>
        <div className="room-board-center">
          <div className="room-board-date"><b>{date}</b><span>{weekday}</span></div>
          <div className="room-board-clock">{pad(now.getHours())}:{pad(now.getMinutes())}:{pad(now.getSeconds())}</div>
        </div>
        <div className="room-board-tools">
          <p className="room-board-hint">{compact ? local("左右快滑换日期 · 拖动查看 · 双指缩放", "Swipe to change date · drag to pan · pinch to zoom") : local("← → / 触屏左右滑动切换日期 · Esc 退出 · Ctrl+P 打印", "← → / swipe to change date · Esc to exit · Ctrl+P to print")}</p>
          {compact && <div className="room-board-zoom"><button className="icon-button" type="button" aria-label={local("缩小", "Zoom out")} onClick={() => applyZoom(zoomRef.current - 0.2)}><span aria-hidden="true">−</span></button><span>{Math.round(zoom * 100)}%</span><button className="icon-button" type="button" aria-label={local("放大", "Zoom in")} onClick={() => applyZoom(zoomRef.current + 0.2)}><Icon name="plus" size={15}/></button><button className="icon-button" type="button" aria-label={local("复位", "Reset")} onClick={resetView}><Icon name="refresh" size={15}/></button></div>}
          <button className="icon-button room-board-theme" type="button" onClick={toggle} title={theme === "dark" ? local("切换到浅色模式", "Switch to light mode") : local("切换到深色模式", "Switch to dark mode")} aria-label={theme === "dark" ? local("切换到浅色模式", "Switch to light mode") : local("切换到深色模式", "Switch to dark mode")}><Icon name={theme === "dark" ? "sun" : "moon"} size={17}/></button>
          <button className="icon-button" type="button" onClick={() => closeRef.current()} aria-label={local("退出全屏", "Exit full screen")}><Icon name="close"/></button>
        </div>
      </header>
      <div className="room-board-body" ref={bodyRef} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={(event) => handlePointerUp(event, true)}>
        <div className="room-board-canvas" style={compact ? { width: `${AXIS_WIDTH + visibleRooms.length * layout.roomWidth}px`, height: `${COLUMN_HEADER + span}px`, transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})` } : undefined}>
          <div className="room-board-axis"><header>{local("时间", "Time")}</header><div className="room-board-axis-track" style={{ height: `${span}px` }}>{hours.map((hour) => <span key={hour} style={{ top: `${(hour - hours[0]) * layout.hourHeight}px` }}>{String(hour).padStart(2, "0")}:00</span>)}</div></div>
          {visibleRooms.length ? <div className="room-board-grid" style={(compact ? { "--board-room-count": visibleRooms.length, "--board-room-width": `${layout.roomWidth}px` } : { gridAutoColumns: "minmax(0, 1fr)" }) as React.CSSProperties}>
            {visibleRooms.map((room) => <div className="room-board-column" key={room.id}>
              <header title={`${local(room.name, room.name_en)} · ${room.floor}`}><strong>{local(room.name, room.name_en)}</strong><span>{room.floor}</span></header>
              <div className="room-board-slots" style={{ height: `${span}px` }}>
                {hours.map((hour) => <i key={hour} style={{ top: `${(hour - hours[0]) * layout.hourHeight}px` }}/>)}
                {room.sessions.map((session) => <div className="room-board-block course-block" key={`s-${session.id}`} style={{ top: `${topOf(session.start_time)}px`, height: `${sizeOf(session.start_time, session.end_time)}px`, "--course-color": session.course.color } as React.CSSProperties} title={`${session.start_time}-${session.end_time} ${local(session.course.name, session.course.name_en)} · ${local(session.teacher.name, session.teacher.name_en)} · ${session.booked_count}/${session.capacity}`}><span>{session.start_time}–{session.end_time}</span><strong>{local(session.course.name, session.course.name_en)}</strong></div>)}
                {room.reservations.map((reservation) => <div className={`room-board-block internal-block ${reservation.usage_type}`} key={`r-${reservation.id}`} style={{ top: `${topOf(reservation.start_time)}px`, height: `${sizeOf(reservation.start_time, reservation.end_time)}px` }} title={`${reservation.start_time}-${reservation.end_time} ${reservation.title}${reservation.notes ? ` · ${reservation.notes}` : ""}`}><span>{reservation.start_time}–{reservation.end_time}</span><strong>{reservation.title}</strong></div>)}
              </div>
            </div>)}
          </div> : <p className="room-board-empty">{local("当天没有排课", "Nothing scheduled on this day")}</p>}
        </div>
      </div>
    </div>,
    document.body,
  );
}
