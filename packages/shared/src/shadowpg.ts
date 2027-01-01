/**
 * Shadow paging: recovery without a log. The shadow page table on disk always describes the last
 * committed state. A transaction works on a current page table; the first time it changes a page,
 * the new version goes to a free block and only the current table points to it. Commit makes the
 * current table the shadow table by changing one root pointer; a crash simply forgets it.
 * One transaction at a time. Deterministic, no AI.
 */

export const SHADOW_LIMITS = { pages: 6, ops: 16 } as const;

export type ShadowOp = { kind: 'write'; page: number; value: number } | { kind: 'commit' } | { kind: 'crash' };

export interface ShadowInput {
  /** Starting value of page 1, 2, … */
  pages: number[];
  ops: ShadowOp[];
}

export interface ShadowStep {
  title: string;
  note: string;
  /** Block numbers for page 1, 2, … */
  shadow: number[];
  current: number[];
  /** What each block holds, from block 1; null = never written. */
  blocks: (number | null)[];
  /** Block written in this step, or 0. */
  wrote: number;
}

export interface ShadowResult {
  input: ShadowInput;
  steps: ShadowStep[];
  commits: number;
  crashes: number;
  /** Blocks written for data pages. */
  written: number;
  /** Values on the disk that recovery would see at the end. */
  safe: number[];
  /** Pages changed but not committed at the end. */
  open: number[];
  /** Neighbouring pages that also sit in neighbouring blocks, at the end. */
  inOrder: number;
  answer: string;
}

export interface ShadowFields {
  pages: string;
  ops: string;
}

export const SHADOW_EXAMPLES: { label: string; fields: ShadowFields }[] = [
  { label: 'Commit, then crash', fields: { pages: '10 20 30 40', ops: '2=25 4=44 commit 1=11 2=26 crash' } },
  { label: 'Money transfer', fields: { pages: '500 300', ops: '1=400 crash 1=400 2=400 commit' } },
  { label: 'Same page twice', fields: { pages: '5 6 7', ops: '3=70 3=71 3=72 commit' } },
  { label: 'Scattered pages', fields: { pages: '1 2 3 4 5 6', ops: '2=20 5=50 commit 3=30 commit 1=10 6=60 commit' } },
];

export function parseShadow(f: ShadowFields): { values?: ShadowInput; error?: string } {
  const words = f.pages.split(/[\s,]+/).filter(Boolean);
  if (words.length < 2 || words.length > SHADOW_LIMITS.pages) return { error: `Type 2 to ${SHADOW_LIMITS.pages} page values, such as 10 20 30 40.` };
  const number = (w: string) => (/^[-−]?\d{1,4}$/.test(w) ? Number(w.replace('−', '-')) : NaN);
  for (const w of words) if (Number.isNaN(number(w))) return { error: `"${w}" is not a whole number of up to 4 digits.` };
  const pages = words.map(number);
  const steps = f.ops
    .replace(/\s*=\s*/g, '=')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!steps.length) return { error: 'Type the steps, such as 2=25 4=44 commit.' };
  if (steps.length > SHADOW_LIMITS.ops) return { error: `Use at most ${SHADOW_LIMITS.ops} steps.` };
  const ops: ShadowOp[] = [];
  for (const w of steps) {
    const low = w.toLowerCase();
    if (low === 'commit' || low === 'crash') {
      ops.push({ kind: low });
      continue;
    }
    const m = /^(\d+)=(.+)$/.exec(w);
    if (!m) return { error: `"${w}" is not a step. Use page=value, commit or crash.` };
    const page = Number(m[1]);
    if (page < 1 || page > pages.length) return { error: `There is no page ${page}. The pages are 1 to ${pages.length}.` };
    const value = number(m[2]!);
    if (Number.isNaN(value)) return { error: `"${m[2]}" is not a whole number of up to 4 digits.` };
    ops.push({ kind: 'write', page, value });
  }
  return { values: { pages, ops } };
}

export function solveShadow(input: ShadowInput): ShadowResult {
  const n = input.pages.length;
  // Twice as many blocks as pages is always enough: each page has at most two versions.
  const blocks: (number | null)[] = Array.from({ length: 2 * n }, (_, i) => (i < n ? input.pages[i]! : null));
  let shadow = Array.from({ length: n }, (_, i) => i + 1);
  let current = shadow.slice();
  let commits = 0;
  let crashes = 0;
  let written = 0;
  const steps: ShadowStep[] = [];
  const push = (title: string, note: string, wrote = 0) => steps.push({ title, note, shadow: shadow.slice(), current: current.slice(), blocks: blocks.slice(), wrote });
  const changed = () => current.flatMap((b, i) => (b === shadow[i] ? [] : [i + 1]));
  const list = (v: number[]) => (v.length === 1 ? `page ${v[0]}` : `pages ${v.slice(0, -1).join(', ')} and ${v.at(-1)}`);
  push('Start', 'Both page tables point to the same blocks.');
  for (const op of input.ops) {
    if (op.kind === 'write') {
      const i = op.page - 1;
      const fresh = current[i] === shadow[i];
      if (fresh) current[i] = blocks.findIndex((_, b) => !shadow.includes(b + 1) && !current.includes(b + 1)) + 1;
      const block = current[i]!;
      blocks[block - 1] = op.value;
      written++;
      push(`Page ${op.page} = ${op.value}`, fresh ? `First change to page ${op.page}: the new version goes to free block ${block}. Block ${shadow[i]} keeps the old value ${blocks[shadow[i]! - 1]}.` : `Page ${op.page} already has its own new block, so block ${block} is written again.`, block);
    } else if (op.kind === 'commit') {
      const v = changed();
      const freed = v.map((p) => shadow[p - 1]!);
      shadow = current.slice();
      commits++;
      push('Commit', v.length ? `The root pointer now points to the current table. In that one write ${list(v)} became permanent, and ${freed.length === 1 ? `block ${freed[0]} is` : `blocks ${freed.join(', ')} are`} free again.` : 'Nothing had changed, so the commit changes nothing.');
    } else {
      const v = changed();
      current = shadow.slice();
      crashes++;
      push('Crash', v.length ? `The current table is lost. The root still points to the shadow table, so ${list(v)} ${v.length === 1 ? 'has its' : 'have their'} old ${v.length === 1 ? 'value' : 'values'} back. Nothing to undo, nothing to redo.` : 'Nothing was open, so nothing is lost. The shadow table is ready to use.');
    }
  }
  const safe = shadow.map((b) => blocks[b - 1]!);
  const open = changed();
  const inOrder = current.filter((b, i) => i > 0 && b === current[i - 1]! + 1).length;
  const answer = `After a crash now, the pages would hold ${safe.join(', ')}. ${open.length ? `The change to ${list(open)} is not committed and would be lost.` : 'Every change that is left was committed.'}`;
  return { input, steps, commits, crashes, written, safe, open, inOrder, answer };
}
