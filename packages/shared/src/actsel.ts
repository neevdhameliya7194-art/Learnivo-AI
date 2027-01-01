/**
 * Activity selection (unweighted interval scheduling): the most activities that one room can hold
 * with no overlap. Greedy rule: sort by finish time and take each activity that starts at or after
 * the finish of the last one taken. For comparison, the same greedy sweep by earliest start and by
 * shortest length, which can do worse. Also the fewest rooms that hold every activity (interval
 * partitioning), which equals the largest number running at one moment. Deterministic, no AI.
 */

export const ACT_SEL_LIMITS = { maxItems: 16, maxTime: 1000 } as const;

export interface ActSelItem {
  name: string;
  start: number;
  finish: number;
}

export interface ActSelStep {
  item: ActSelItem;
  taken: boolean;
  /** Finish time of the last activity taken before this step, if any. */
  free?: number;
  note: string;
}

export interface ActSelResult {
  items: ActSelItem[];
  steps: ActSelStep[];
  chosen: ActSelItem[];
  byStart: ActSelItem[];
  byLength: ActSelItem[];
  /** Room number (from 1) of each activity, in the order of `items`. */
  rooms: number[];
  roomCount: number;
  /** The earliest moment at which roomCount activities run together. */
  busiest: number;
  answer: string;
}

export function parseActSel(text: string): { values?: ActSelItem[]; error?: string } {
  const L = ACT_SEL_LIMITS;
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the activities as name:start-finish, such as A:1-4 B:3-5.' };
  if (parts.length > L.maxItems) return { error: `Use at most ${L.maxItems} activities.` };
  const items: ActSelItem[] = [];
  for (const p of parts) {
    const m = /^([^:]{1,6}):(\d+(?:\.\d+)?)[-–−](\d+(?:\.\d+)?)$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 16)}" should look like A:1-4 (a short name, a colon, start-finish).` };
    const [name, start, finish] = [m[1]!, Number(m[2]), Number(m[3])];
    if (finish > L.maxTime) return { error: `Times go from 0 to ${L.maxTime}.` };
    if (finish <= start) return { error: `${name} must finish after it starts.` };
    if (items.some((x) => x.name === name)) return { error: `The name ${name} is used twice.` };
    items.push({ name, start, finish });
  }
  return { values: items };
}

/** Takes activities in the given order whenever they overlap nothing taken so far. */
export function actSelSweep(items: readonly ActSelItem[], key: (x: ActSelItem) => number): ActSelItem[] {
  const out: ActSelItem[] = [];
  const order = [...items].sort((a, b) => key(a) - key(b) || a.start - b.start || a.finish - b.finish);
  for (const x of order) if (out.every((y) => x.start >= y.finish || x.finish <= y.start)) out.push(x);
  return out.sort((a, b) => a.start - b.start);
}

export function solveActSel(items: ActSelItem[]): ActSelResult {
  const order = [...items].sort((a, b) => a.finish - b.finish || a.start - b.start);
  const chosen: ActSelItem[] = [];
  const steps: ActSelStep[] = order.map((item) => {
    const last = chosen[chosen.length - 1];
    const taken = !last || item.start >= last.finish;
    const who = `${item.name} (${item.start} to ${item.finish})`;
    const note = !last
      ? `${who} finishes first of all, so take it. The room is free again at ${item.finish}.`
      : taken
        ? `${who} starts at ${item.start}, not before the room is free at ${last.finish}: take it. The room is free again at ${item.finish}.`
        : `${who} starts at ${item.start}, but ${last.name} keeps the room until ${last.finish}: skip it.`;
    if (taken) chosen.push(item);
    return { item, taken, ...(last ? { free: last.finish } : {}), note };
  });

  // Rooms: by start time, reuse the room that has been free the longest, else open a new one.
  const rooms: number[] = Array(items.length).fill(0);
  const free: number[] = [];
  const idx = items.map((_, i) => i).sort((a, b) => items[a]!.start - items[b]!.start || items[a]!.finish - items[b]!.finish);
  let busiest = items[idx[0]!]!.start;
  for (const i of idx) {
    const it = items[i]!;
    let room = -1;
    for (let r = 0; r < free.length; r++) if (free[r]! <= it.start && (room < 0 || free[r]! < free[room]!)) room = r;
    if (room < 0) {
      room = free.length;
      free.push(0);
      busiest = it.start;
    }
    free[room] = it.finish;
    rooms[i] = room + 1;
  }
  const n = chosen.length;
  const answer = `One room can hold at most ${n} of the ${items.length} activit${items.length === 1 ? 'y' : 'ies'}: ${chosen.map((x) => x.name).join(', ')}. Holding all of them needs ${free.length} room${free.length === 1 ? '' : 's'}.`;
  return { items, steps, chosen, byStart: actSelSweep(items, (x) => x.start), byLength: actSelSweep(items, (x) => x.finish - x.start), rooms, roomCount: free.length, busiest, answer };
}
