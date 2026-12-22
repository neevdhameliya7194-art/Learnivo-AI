/**
 * fork() with copy-on-write: after a fork parent and child share every frame read-only, and a frame
 * is copied only when one of them writes to it. Runs a script of fork, read, write, exec and exit on
 * page tables with reference counts, beside a fork that copies everything. Deterministic, no AI.
 */

export const COWFORK_LIMITS = { maxPages: 6, maxProcesses: 5, maxSteps: 24 } as const;

export type CowEvent =
  | { kind: 'fork'; who: string; child: string }
  | { kind: 'write'; who: string; page: number; value: string }
  | { kind: 'read'; who: string; page: number }
  | { kind: 'exec' | 'exit'; who: string };

export interface CowInput {
  /** What the pages of the first process, P, hold. */
  pages: string[];
  events: CowEvent[];
}

export interface CowEntry {
  frame: number;
  writable: boolean;
}

export interface CowRow {
  label: string;
  /** Page tables of the running processes; null after exec, when the old pages are gone. */
  tables: { name: string; entries: CowEntry[] | null }[];
  /** Frames in use, by number, with the count of page-table entries that point at each. */
  frames: { id: number; value: string; refs: number }[];
  /** The frame this event read, wrote or made. */
  touched: number | null;
  effect: 'fork' | 'copy' | 'reuse' | 'plain' | 'free';
  note: string;
}

export interface CowResult {
  input: CowInput;
  rows: CowRow[];
  copies: number;
  /** Write faults, with or without a copy. */
  faults: number;
  /** Pages a fork that copies everything would have copied. */
  eagerCopies: number;
  peak: number;
  eagerPeak: number;
  lines: string[];
  answer: string;
}

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function parseCowFork(f: { pages: string; script: string }): { values?: CowInput; error?: string } {
  const pages = f.pages.split(/[\s,]+/).filter(Boolean);
  if (pages.length < 1 || pages.length > COWFORK_LIMITS.maxPages) return { error: `Give 1 to ${COWFORK_LIMITS.maxPages} pages, such as a b c.` };
  const long = pages.find((p) => p.length > 3);
  if (long) return { error: `"${long}" is too long. Use up to 3 characters for each page.` };
  const parts = f.script.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type some events, such as fork P A, write A 1 x.' };
  if (parts.length > COWFORK_LIMITS.maxSteps) return { error: `Use at most ${COWFORK_LIMITS.maxSteps} events.` };
  const live = new Map<string, 'own' | 'exec'>([['P', 'own']]);
  const seen = new Set(['P']);
  const events: CowEvent[] = [];
  for (const s of parts) {
    const w = s.split(/\s+/);
    const kind = w[0]!.toLowerCase();
    const who = (w[1] ?? '').toUpperCase();
    const size = { fork: 3, write: 4, read: 3, exec: 2, exit: 2 }[kind];
    if (!size || w.length !== size) return { error: `"${s}" is not an event. Use fork P A, write A 1 x, read P 1, exec A or exit A.` };
    if (!live.has(who)) return { error: `In "${s}", ${who} is not running.` };
    if (kind !== 'exit' && live.get(who) === 'exec') return { error: `In "${s}", ${who} has already run exec, so its old pages are gone.` };
    if (kind === 'fork') {
      const child = w[2]!.toUpperCase();
      if (!/^[A-Z]$/.test(child)) return { error: 'Name each child with one letter, such as A.' };
      if (seen.has(child)) return { error: `The name ${child} is already taken.` };
      if (live.size >= COWFORK_LIMITS.maxProcesses) return { error: `At most ${COWFORK_LIMITS.maxProcesses} processes can run at once.` };
      live.set(child, 'own');
      seen.add(child);
      events.push({ kind, who, child });
    } else if (kind === 'write' || kind === 'read') {
      const page = Number(w[2]);
      if (!(Number.isInteger(page) && page >= 1 && page <= pages.length)) return { error: `In "${s}", the page must be 1 to ${pages.length}.` };
      if (kind === 'read') events.push({ kind, who, page });
      else if (w[3]!.length > 3) return { error: `"${w[3]}" is too long. Use up to 3 characters for each page.` };
      else events.push({ kind, who, page, value: w[3]! });
    } else {
      if (kind === 'exit') live.delete(who);
      else live.set(who, 'exec');
      events.push({ kind: kind as 'exec' | 'exit', who });
    }
  }
  return { values: { pages, events } };
}

export function solveCowFork(input: CowInput): CowResult {
  const { pages, events } = input;
  const memory = new Map<number, string>(pages.map((v, i) => [i + 1, v]));
  const tables = new Map<string, CowEntry[] | null>([['P', pages.map((_, i) => ({ frame: i + 1, writable: true }))]]);
  const refs = (frame: number) => [...tables.values()].reduce((n, t) => n + (t?.filter((e) => e.frame === frame).length ?? 0), 0);
  const rows: CowRow[] = [];
  let [copies, faults, eagerCopies, peak, eagerPeak] = [0, 0, 0, pages.length, pages.length];
  for (const e of events) {
    let row: Pick<CowRow, 'label' | 'touched' | 'effect' | 'note'>;
    if (e.kind === 'fork') {
      const parent = tables.get(e.who)!;
      for (const x of parent) x.writable = false;
      tables.set(e.child, parent.map((x) => ({ ...x })));
      eagerCopies += pages.length;
      row = { label: `fork ${e.who} ${e.child}`, touched: null, effect: 'fork', note: `${e.child} gets a copy of ${e.who}'s page table, not of the pages. ${pages.length === 1 ? 'The page is' : `All ${pages.length} pages are`} shared and marked read-only in both.` };
    } else if (e.kind === 'read') {
      const x = tables.get(e.who)![e.page - 1]!;
      row = { label: `read ${e.who} ${e.page}`, touched: x.frame, effect: 'plain', note: `${e.who} reads page ${e.page} from frame ${x.frame}: ${memory.get(x.frame)}. Reading never needs a copy.` };
    } else if (e.kind === 'write') {
      const x = tables.get(e.who)![e.page - 1]!;
      const label = `write ${e.who} ${e.page} ${e.value}`;
      if (x.writable) {
        memory.set(x.frame, e.value);
        row = { label, touched: x.frame, effect: 'plain', note: `${e.who} owns frame ${x.frame} and may write to it, so ${e.value} goes straight in. No fault.` };
      } else {
        faults++;
        const sharers = refs(x.frame);
        if (sharers > 1) {
          copies++;
          let free = 1;
          while (memory.has(free)) free++;
          const old = x.frame;
          memory.set(free, e.value);
          x.frame = free;
          x.writable = true;
          row = { label, touched: free, effect: 'copy', note: `Page ${e.page} is read-only, so the write faults. Frame ${old} has ${sharers} users, so the kernel copies it to frame ${free}, gives that to ${e.who} and writes ${e.value} there. Frame ${old} now has ${count(sharers - 1, 'user')}.` };
        } else {
          x.writable = true;
          memory.set(x.frame, e.value);
          row = { label, touched: x.frame, effect: 'reuse', note: `Page ${e.page} is read-only, so the write faults. But ${e.who} is the only user of frame ${x.frame} now, so the kernel just makes it writable. No copy.` };
        }
      }
    } else {
      const before = memory.size;
      const gone = !tables.get(e.who);
      if (e.kind === 'exit') tables.delete(e.who);
      else tables.set(e.who, null);
      for (const id of [...memory.keys()]) if (!refs(id)) memory.delete(id);
      const freed = before - memory.size;
      const drop = freed ? `${count(freed, 'frame')} had no other user and ${freed === 1 ? 'is' : 'are'} freed` : 'no frame becomes free, because each one still has another user';
      row = { label: `${e.kind} ${e.who}`, touched: null, effect: 'free', note: gone ? `${e.who} ends. It let go of its old pages at exec, so nothing changes here.` : e.kind === 'exit' ? `${e.who} ends and lets go of its pages: ${drop}.` : `${e.who} loads a new program, so it lets go of its old pages: ${drop}. Pages of the new program are not drawn.` };
    }
    peak = Math.max(peak, memory.size);
    eagerPeak = Math.max(eagerPeak, [...tables.values()].filter(Boolean).length * pages.length);
    rows.push({
      ...row,
      tables: [...tables].map(([name, t]) => ({ name, entries: t && t.map((x) => ({ ...x })) })),
      frames: [...memory].sort((a, b) => a[0] - b[0]).map(([id, value]) => ({ id, value, refs: refs(id) })),
    });
  }
  const saved = eagerCopies - copies;
  const lines = [
    `Copying everything at each fork: ${count(eagerCopies, 'page')} copied, and up to ${count(eagerPeak, 'frame')} in use.`,
    `Copy-on-write: ${count(copies, 'page')} copied, and up to ${count(peak, 'frame')} in use.`,
    `The price is ${count(faults, 'write fault')}${faults ? `, ${copies} with a copy and ${faults - copies} without` : ''}. Each one traps into the kernel.`,
  ];
  return {
    input,
    rows,
    copies,
    faults,
    eagerCopies,
    peak,
    eagerPeak,
    lines,
    answer: eagerCopies ? `${count(copies, 'page')} copied instead of ${eagerCopies}${saved > 0 ? `: copy-on-write saves ${saved}` : ': nothing saved here'}. At most ${count(peak, 'frame')} in use, against ${eagerPeak}.` : 'There is no fork here, so nothing is shared and nothing is copied.',
  };
}
