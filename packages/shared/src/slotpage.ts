/**
 * Slotted page: how a database keeps records of different lengths in one page.
 * The header and the slot directory grow from the front, the records from the back. A slot holds the
 * place and the length of one record; a record is known outside by (page, slot number), so records may
 * move inside the page while their slot numbers stay.
 * Insert: the lowest free slot number is used again, else a new slot is added. If the free piece in the
 * middle is too small but all free bytes together are enough, the page is compacted first.
 * Update: a record that shrinks or keeps its size stays in place; one that grows is written again.
 * Deterministic, no AI.
 */

export const SLOTTED_LIMITS = { ops: 24, slots: 14 } as const;

export type SlottedOp = { kind: 'insert'; len: number } | { kind: 'delete'; slot: number } | { kind: 'update'; slot: number; len: number } | { kind: 'compact' };

export interface SlottedInput {
  size: number;
  header: number;
  slot: number;
  ops: SlottedOp[];
}

export interface SlottedSlot {
  at: number;
  len: number;
}

export interface SlottedStep {
  text: string;
  note: string;
  /** Slot n is slots[n − 1]; null is an empty slot. */
  slots: (SlottedSlot | null)[];
  /** Where the free piece in the middle begins and ends. */
  from: number;
  to: number;
  holes: number;
  compacted: boolean;
  refused: boolean;
}

export interface SlottedResult {
  input: SlottedInput;
  steps: SlottedStep[];
  compactions: number;
  refused: number;
  answer: string;
}

/** Returns an error text when an operation makes no sense. */
export function solveSlotted(input: SlottedInput): SlottedResult | string {
  const { size, header } = input;
  let slots: (SlottedSlot | null)[] = [];
  let to = size;
  const from = () => header + slots.length * input.slot;
  const used = () => slots.reduce((n, s) => n + (s?.len ?? 0), 0);
  const free = () => size - from() - used();
  const compact = () => {
    to = size;
    const order = slots.map((s, i) => ({ s, i })).filter((x) => x.s !== null).sort((a, b) => b.s!.at - a.s!.at);
    slots = slots.slice();
    for (const { s, i } of order) {
      to -= s!.len;
      slots[i] = { at: to, len: s!.len };
    }
  };
  const steps: SlottedStep[] = [];
  for (const op of input.ops) {
    let note = '';
    let text = 'c';
    let compacted = false;
    let refused = false;
    if (op.kind === 'insert') {
      text = `i${op.len}`;
      const old = slots.findIndex((s) => s === null);
      const need = op.len + (old < 0 ? input.slot : 0);
      const what = old < 0 ? `${op.len} bytes and a new slot of ${input.slot}` : `${op.len} bytes; slot ${old + 1} is empty and is used again`;
      const middle = to - from();
      if (need > free()) {
        refused = true;
        note = `Insert ${what}. Only ${free()} bytes are free in all, so the record goes to another page.`;
      } else {
        if (old < 0 && slots.length === SLOTTED_LIMITS.slots) return `Use at most ${SLOTTED_LIMITS.slots} slots, so that the page can be drawn.`;
        if (need > middle) {
          compact();
          compacted = true;
        }
        to -= op.len;
        const n = old < 0 ? slots.length : old;
        slots = slots.slice();
        slots[n] = { at: to, len: op.len };
        note = `Insert ${what}. ${compacted ? `The free piece has only ${middle} bytes, but with the holes there is room: the page is compacted first. ` : ''}Slot ${n + 1} points to byte ${to}.`;
      }
    } else if (op.kind === 'compact') {
      const holes = to - from();
      compact();
      compacted = true;
      note = to - from() === holes ? 'Compact: there are no holes, so nothing changes.' : `Compact: the records move to the end of the page. The free piece grows from ${holes} to ${to - from()} bytes, and every slot number stays.`;
    } else {
      const s = slots[op.slot - 1];
      if (s === undefined) return `There is no slot ${op.slot} yet.`;
      if (s === null) return `Slot ${op.slot} is empty: its record was deleted before.`;
      slots = slots.slice();
      if (op.kind === 'delete') {
        text = `d${op.slot}`;
        slots[op.slot - 1] = null;
        note = `Delete the record in slot ${op.slot}. Its ${s.len} bytes become a hole, and the slot stays as empty.`;
      } else {
        text = `u${op.slot}:${op.len}`;
        const start = `Update slot ${op.slot} from ${s.len} to ${op.len} bytes.`;
        if (op.len <= s.len) {
          slots[op.slot - 1] = { at: s.at, len: op.len };
          note = `${start} It stays in its place${op.len < s.len ? ` and leaves a hole of ${s.len - op.len} bytes` : ''}.`;
        } else if (op.len > free() + s.len) {
          refused = true;
          note = `${start} Even with its old bytes only ${free() + s.len} are free, so the new version goes to another page. Here the old one is kept.`;
        } else {
          const middle = to - from();
          slots[op.slot - 1] = null;
          if (op.len > middle) {
            compact();
            compacted = true;
          }
          to -= op.len;
          slots[op.slot - 1] = { at: to, len: op.len };
          note = `${start} ${compacted ? `The free piece has only ${middle} bytes, so the page is compacted without the old version. ` : 'It no longer fits in its place and is written into the free piece. '}Slot ${op.slot} now points to byte ${to}.`;
        }
      }
    }
    steps.push({ text, note, slots, from: from(), to, holes: free() - (to - from()), compacted, refused });
  }
  const end = steps.at(-1)!;
  const live = end.slots.filter((s) => s !== null).length;
  const bytes = end.slots.reduce((n, s) => n + (s?.len ?? 0), 0);
  const answer = `At the end ${live} record${live === 1 ? '' : 's'} use${live === 1 ? 's' : ''} ${bytes} of ${size} bytes. ${end.to - end.from} bytes are free in one piece and ${end.holes} in holes.`;
  return { input, steps, compactions: steps.filter((s) => s.compacted).length, refused: steps.filter((s) => s.refused).length, answer };
}

export function parseSlotted(t: { size: string; header: string; slot: string; ops: string }): { values?: SlottedResult; error?: string } {
  const num = (s: string) => (/^\d{1,6}$/.test(s.trim()) ? Number(s) : NaN);
  const size = num(t.size);
  if (!(size >= 100 && size <= 16384)) return { error: 'The page size must be 100 to 16384 bytes.' };
  const header = num(t.header);
  if (!(header >= 0 && header <= size / 2)) return { error: 'The header must be 0 bytes to half of the page.' };
  const slot = num(t.slot);
  if (!(slot >= 1 && slot <= 16)) return { error: 'A slot must have 1 to 16 bytes.' };
  const words = t.ops.toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (!words.length) return { error: 'Type what happens, such as i200 i300 d1 i150.' };
  if (words.length > SLOTTED_LIMITS.ops) return { error: `Use at most ${SLOTTED_LIMITS.ops} operations.` };
  const ops: SlottedOp[] = [];
  for (const w of words) {
    const m = /^(?:i(\d{1,5})|d(\d{1,2})|u(\d{1,2}):(\d{1,5})|c)$/.exec(w);
    if (!m) return { error: `“${w}” is not an operation. Use i200 (insert 200 bytes), d2 (delete slot 2), u3:150 (update slot 3 to 150 bytes) or c (compact).` };
    const len = Number(m[1] ?? m[4] ?? 1);
    if (len < 1) return { error: 'A record needs at least 1 byte.' };
    if (m[1]) ops.push({ kind: 'insert', len });
    else if (m[2]) ops.push({ kind: 'delete', slot: Number(m[2]) });
    else if (m[3]) ops.push({ kind: 'update', slot: Number(m[3]), len });
    else ops.push({ kind: 'compact' });
  }
  const r = solveSlotted({ size, header, slot, ops });
  return typeof r === 'string' ? { error: r } : { values: r };
}
