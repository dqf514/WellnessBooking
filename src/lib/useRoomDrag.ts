import { useCallback, useEffect, useRef, useState } from "react";

/** 教室总览里可拖动的区块：排课（课程）或教室占用（内部使用 / 企业活动 / Outlook 会议）。 */
export interface DragItem { kind: "session" | "reservation"; id: number; title: string; startTime: string; endTime: string; roomId: number }
export interface DragTarget { roomId: number; roomName: string; startTime: string; endTime: string }
export interface DragPreview extends DragTarget { item: DragItem; x: number; y: number }

// 时间轴范围与页面一致：07:00–23:00；拖动按 15 分钟吸附。
const START_MINUTES = 7 * 60;
const END_MINUTES = 23 * 60;
const SNAP = 15;
const THRESHOLD = 6;

export function toMinutes(value: string) { const [hour, minute] = value.split(":").map(Number); return (hour || 0) * 60 + (minute || 0); }
function toTime(minutes: number) { return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`; }

/** 指针下面的教室格子：两种视图都把 data-room-slots 标在格子上（纵向是教室列，交换视图是教室行）。 */
function slotsUnder(x: number, y: number): HTMLElement | null {
  for (const element of document.elementsFromPoint(x, y)) {
    const slots = (element as HTMLElement).closest?.("[data-room-slots]") as HTMLElement | null;
    if (slots) return slots;
  }
  return null;
}

function minutesAt(slots: HTMLElement, x: number, y: number) {
  const rect = slots.getBoundingClientRect();
  const axis = slots.dataset.axis === "x" ? "x" : "y";
  const ratio = axis === "x" ? (x - rect.left) / Math.max(1, rect.width) : (y - rect.top) / Number(slots.dataset.hourHeight || 44);
  return START_MINUTES + ratio * (axis === "x" ? END_MINUTES - START_MINUTES : 60);
}

function clampStart(value: number, duration: number) {
  const snapped = Math.round(value / SNAP) * SNAP;
  return Math.min(Math.max(snapped, START_MINUTES), Math.max(START_MINUTES, END_MINUTES - duration));
}

/**
 * Outlook 式的拖动改约：按住区块拖到别的时间（换教室也行），松手时回调 onMove。
 * 没拖动（移动不足几像素）就是一次普通点击，不会触发改约；拖完的那一下点击也会被吃掉，
 * 不会误开编辑弹窗。
 */
export function useRoomDrag(onMove: (item: DragItem, target: DragTarget) => void) {
  const [preview, setPreview] = useState<DragPreview | null>(null);
  const lastDragEnd = useRef(0);
  const cleanup = useRef<(() => void) | null>(null);

  const begin = useCallback((event: React.PointerEvent, item: DragItem) => {
    if (event.button !== 0) return;
    const startX = event.clientX;
    const startY = event.clientY;
    const origin = slotsUnder(startX, startY);
    const duration = Math.max(30, toMinutes(item.endTime) - toMinutes(item.startTime));
    // 记住按下时指针落在区块里的位置，拖动时区块不会跳到指针正上方。
    const offset = (origin ? minutesAt(origin, startX, startY) : toMinutes(item.startTime)) - toMinutes(item.startTime);
    let active = false;
    let target: DragTarget | null = null;

    function move(pointer: PointerEvent) {
      if (!active && Math.hypot(pointer.clientX - startX, pointer.clientY - startY) < THRESHOLD) return;
      active = true;
      const slots = slotsUnder(pointer.clientX, pointer.clientY);
      if (slots) {
        const start = clampStart(minutesAt(slots, pointer.clientX, pointer.clientY) - offset, duration);
        target = { roomId: Number(slots.dataset.roomId), roomName: slots.dataset.roomName || "", startTime: toTime(start), endTime: toTime(start + duration) };
      }
      setPreview(target ? { item, ...target, x: pointer.clientX, y: pointer.clientY } : { item, roomId: item.roomId, roomName: "", startTime: item.startTime, endTime: item.endTime, x: pointer.clientX, y: pointer.clientY });
    }
    function finish(commit: boolean) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", cancel);
      cleanup.current = null;
      setPreview(null);
      if (!active) return;
      lastDragEnd.current = Date.now();
      if (commit && target) onMove(item, target);
    }
    function up() { finish(true); }
    function cancel() { finish(false); }

    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", cancel);
    cleanup.current = () => finish(false);
  }, [onMove]);

  useEffect(() => () => cleanup.current?.(), []);

  /** 拖完松手会紧跟着一次 click：这几毫秒内的点击一律不算，免得误开编辑弹窗。 */
  const wasDragged = useCallback(() => Date.now() - lastDragEnd.current < 300, []);
  return { preview, begin, wasDragged };
}
