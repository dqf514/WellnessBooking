/** Outlook 导出的 .ics 可能几十 MB，一次请求发不完；按 VEVENT 边界切成若干段，逐段提交。 */

/** 找出每个 VEVENT 的起始位置（保留行首缩进，续行跟随所属事件）。 */
function eventStarts(text: string): number[] {
  const marks: number[] = [];
  const pattern = /(^|\r?\n)BEGIN:VEVENT/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) marks.push(match.index + (match[1]?.length ?? 0));
  return marks;
}

/** 切段位置：只算下标不复制文本，几十 MB 的文件不会被复制多份。切点落在 BEGIN:VEVENT 之前，不会把一条日程劈开。 */
export function chunkRanges(text: string, maxEvents = 1500, maxBytes = 2 * 1024 * 1024): { start: number; end: number }[] {
  const marks = eventStarts(text);
  if (!marks.length) return text.trim() ? [{ start: 0, end: text.length }] : [];
  const ranges: { start: number; end: number }[] = [];
  let start = 0;
  let events = 0;
  for (let index = 0; index < marks.length; index += 1) {
    const begin = marks[index];
    const end = index + 1 < marks.length ? marks[index + 1] : text.length;
    if (events > 0 && (events >= maxEvents || end - start > maxBytes)) {
      ranges.push({ start, end: begin });
      start = begin;
      events = 0;
    }
    events += 1;
  }
  if (start < text.length) ranges.push({ start, end: text.length });
  return ranges;
}

/** 一个 .ics 文件会切成几段，用来提前显示进度。 */
export function countChunks(text: string, maxEvents?: number, maxBytes?: number): number {
  return chunkRanges(text, maxEvents, maxBytes).length;
}

/** 逐段产出：一次只持有一段文本，导入完一段就放掉，不把整个文件复制成好几份。 */
export function* iterIcsChunks(text: string, maxEvents = 1500, maxBytes = 2 * 1024 * 1024): Generator<string> {
  for (const range of chunkRanges(text, maxEvents, maxBytes)) {
    const chunk = text.slice(range.start, range.end);
    if (chunk.trim()) yield chunk;
  }
}
