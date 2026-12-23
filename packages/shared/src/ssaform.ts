/**
 * Static single assignment form (Cytron and others): dominators, the dominance frontier, φ
 * functions for variables that are still needed (pruned form) and new names for every value.
 * One block on each line: "A: i = 0; s = 0 -> B". Deterministic, no AI.
 */

export const SSA_LIMITS = { maxBlocks: 10, maxStatements: 6 } as const;

export interface SsaStatement {
  /** Empty for a statement that only reads, such as "print x". */
  target: string;
  /** The right side cut into names and other text. */
  tokens: string[];
}

export interface SsaBlock {
  name: string;
  code: SsaStatement[];
  /** Index of every block that can come next. */
  next: number[];
}

export interface SsaPhi {
  variable: string;
  /** The new name, such as i2. */
  target: string;
  /** One name for each block that leads here, in the order of `preds`. */
  args: string[];
}

export interface SsaResult {
  blocks: SsaBlock[];
  preds: number[][];
  /** dom[b] lists every block that lies on all ways to b, b included. */
  dom: number[][];
  /** The closest dominator; −1 for the first block. */
  idom: number[];
  frontier: number[][];
  phis: SsaPhi[][];
  /** The rewritten statements of each block, without the φ lines. */
  code: string[][];
  /** Variables, and in which blocks each one gets a φ, with the reason. */
  variables: { name: string; defs: number[]; at: number[]; versions: number }[];
  steps: { title: string; note: string }[];
  answer: string;
}

const WORD = /[A-Za-z][A-Za-z0-9_]*|[^A-Za-z]+/g;
const isName = (t: string) => /^[A-Za-z]/.test(t) && t !== 'print' && t !== 'if' && t !== 'return';

export function parseSsa(text: string): { values?: SsaBlock[]; error?: string } {
  const rows = text
    .split('\n')
    .map((x) => x.trim())
    .filter(Boolean);
  if (rows.length < 2) return { error: 'Type at least two blocks, one on each line, such as A: i = 0 -> B.' };
  if (rows.length > SSA_LIMITS.maxBlocks) return { error: `Use at most ${SSA_LIMITS.maxBlocks} blocks.` };
  const raw: { name: string; code: SsaStatement[]; to: string[] }[] = [];
  for (const row of rows) {
    const m = /^([A-Za-z0-9]{1,4})\s*:\s*(.*)$/.exec(row);
    if (!m) return { error: `"${row.slice(0, 24)}" has no block name. Begin with a short name and a colon, such as A:.` };
    const name = m[1]!;
    if (raw.some((b) => b.name === name)) return { error: `Block ${name} is there twice.` };
    const [body, arrow, ...more] = m[2]!.split(/->|→/);
    if (more.length) return { error: `Block ${name}: use one arrow and list the next blocks after it, such as -> B C.` };
    const to = (arrow ?? '').split(/[\s,]+/).filter(Boolean);
    if (new Set(to).size !== to.length) return { error: `Block ${name} names the same next block twice.` };
    if (to.length > 2) return { error: `Block ${name}: a block has at most two next blocks.` };
    const code: SsaStatement[] = [];
    for (const s of body!.split(';').map((x) => x.trim())) {
      if (!s) continue;
      const read = /^(print|if|return)\s+(?!=)(.+)$/.exec(s);
      const set = /^([A-Za-z][A-Za-z0-9]{0,5})\s*=(?!=)\s*(.+)$/.exec(s);
      if (!read && !set) return { error: `Block ${name}: "${s.slice(0, 24)}" is not a statement. Write x = …, if … or print ….` };
      if (set && !isName(set[1]!)) return { error: `Block ${name}: ${set[1]} cannot be a variable.` };
      code.push({ target: read ? '' : set![1]!, tokens: (read ? s : set![2]!).match(WORD)! });
    }
    if (code.length > SSA_LIMITS.maxStatements) return { error: `Block ${name}: use at most ${SSA_LIMITS.maxStatements} statements.` };
    raw.push({ name, code, to });
  }
  const at = new Map(raw.map((b, i) => [b.name, i]));
  for (const b of raw) for (const t of b.to) if (!at.has(t)) return { error: `Block ${b.name} goes to ${t}, but there is no block ${t}.` };
  const blocks = raw.map((b) => ({ name: b.name, code: b.code, next: b.to.map((t) => at.get(t)!) }));
  if (blocks.some((b) => b.next.includes(0))) return { error: `Nothing may go back to the first block, ${blocks[0]!.name}. Put an empty block before it.` };
  const seen = new Set([0]);
  for (const b of seen) for (const n of blocks[b]!.next) seen.add(n);
  const lost = blocks.findIndex((_, i) => !seen.has(i));
  if (lost >= 0) return { error: `Block ${blocks[lost]!.name} can never be reached from ${blocks[0]!.name}.` };
  return { values: blocks };
}

const show = (s: SsaStatement, name: (v: string) => string, target: string) => `${s.target ? `${target} = ` : ''}${s.tokens.map((t) => (isName(t) ? name(t) : t)).join('')}`;

export function solveSsa(blocks: SsaBlock[]): SsaResult {
  const n = blocks.length;
  const all = blocks.map((_, i) => i);
  const preds = all.map((b) => all.filter((p) => blocks[p]!.next.includes(b)));
  // dom(b) = b and everything that dominates every block before b, repeated until nothing changes.
  const sets = all.map((b) => new Set(b === 0 ? [0] : all));
  for (let changed = true; changed; ) {
    changed = false;
    for (let b = 1; b < n; b++) {
      const next = new Set(all.filter((d) => d === b || preds[b]!.every((p) => sets[p]!.has(d))));
      if (next.size !== sets[b]!.size) {
        sets[b] = next;
        changed = true;
      }
    }
  }
  const dom = sets.map((s) => [...s].sort((a, b) => a - b));
  // The closest strict dominator is the one with the most dominators of its own.
  const idom = all.map((b) => dom[b]!.filter((d) => d !== b).reduce((best, d) => (best < 0 || sets[d]!.size > sets[best]!.size ? d : best), -1));
  const strict = (d: number, b: number) => d !== b && sets[b]!.has(d);
  const frontier = all.map((d) => all.filter((b) => preds[b]!.some((p) => sets[p]!.has(d)) && !strict(d, b)));

  const names = [...new Set(blocks.flatMap((b) => b.code.flatMap((s) => [...s.tokens.filter(isName), ...(s.target ? [s.target] : [])])))].sort();
  // Live on entry: read here before it is set, or live after this block and not set in it.
  const liveIn = all.map(() => new Set<string>());
  for (let changed = true; changed; ) {
    changed = false;
    for (let b = n - 1; b >= 0; b--) {
      const live = new Set(blocks[b]!.next.flatMap((s) => [...liveIn[s]!]));
      for (const s of blocks[b]!.code.slice().reverse()) {
        if (s.target) live.delete(s.target);
        for (const t of s.tokens) if (isName(t)) live.add(t);
      }
      if (live.size !== liveIn[b]!.size) {
        liveIn[b] = live;
        changed = true;
      }
    }
  }
  const phiVars = all.map(() => new Set<string>());
  const variables = names.map((name) => {
    const defs = all.filter((b) => blocks[b]!.code.some((s) => s.target === name));
    const work = defs.slice();
    for (const b of work)
      for (const f of frontier[b]!) {
        if (phiVars[f]!.has(name) || !liveIn[f]!.has(name)) continue;
        phiVars[f]!.add(name);
        // A φ is a new value too, so its own frontier counts as well.
        if (!defs.includes(f)) work.push(f);
      }
    return { name, defs, at: all.filter((b) => phiVars[b]!.has(name)), versions: 0 };
  });
  // New names, from the top of the dominator tree down. Version 0 is the value before the program.
  const count = new Map(names.map((v) => [v, 0]));
  const phis: SsaPhi[][] = all.map((b) => [...phiVars[b]!].sort().map((variable) => ({ variable, target: '', args: preds[b]!.map(() => '') })));
  const code: string[][] = all.map(() => []);
  const fresh = (v: string) => {
    count.set(v, count.get(v)! + 1);
    return `${v}${count.get(v)}`;
  };
  const rename = (b: number, before: Map<string, string>) => {
    const now = new Map(before);
    for (const p of phis[b]!) {
      p.target = fresh(p.variable);
      now.set(p.variable, p.target);
    }
    for (const s of blocks[b]!.code) {
      const read = new Map(now);
      const target = s.target ? fresh(s.target) : '';
      if (s.target) now.set(s.target, target);
      code[b]!.push(show(s, (v) => read.get(v)!, target));
    }
    for (const t of blocks[b]!.next) for (const p of phis[t]!) p.args[preds[t]!.indexOf(b)] = now.get(p.variable)!;
    for (const k of all) if (idom[k] === b) rename(k, now);
  };
  rename(0, new Map(names.map((v) => [v, `${v}0`])));
  for (const v of variables) v.versions = count.get(v.name)!;

  const nm = (b: number) => blocks[b]!.name;
  const list = (bs: number[]) => (bs.length ? bs.map(nm).join(', ') : 'none');
  const total = phis.reduce((a, p) => a + p.length, 0);
  const steps = [
    { title: 'Dominators', note: `A block dominates another when every way to it passes through. The closest one: ${all.slice(1).map((b) => `${nm(b)} has ${nm(idom[b]!)}`).join(', ')}.` },
    { title: 'Dominance frontier', note: `Where the power of a block ends and other ways join: ${all.map((b) => `${nm(b)}: ${list(frontier[b]!)}`).join('; ')}.` },
    ...variables
      .filter((v) => v.defs.length)
      .map((v) => ({
        title: `φ for ${v.name}`,
        note: `${v.name} is set in ${list(v.defs)}. ${v.at.length ? `Different values can meet in ${list(v.at)}, and ${v.name} is still needed there, so ${v.at.length === 1 ? 'that block gets' : 'those blocks get'} a φ.` : `No φ is needed: ${v.defs.some((d) => frontier[d]!.length) ? `where values could meet, ${v.name} is not read any more.` : 'its values never meet.'}`}`,
      })),
    { title: 'New names', note: `Every value gets its own number: ${variables.filter((v) => v.versions).map((v) => `${v.name} has ${v.versions}`).join(', ') || 'there is nothing to number'}. ${/[A-Za-z]0\b/.test([...code.flat(), ...phis.flat().flatMap((p) => p.args)].join(' ')) ? 'Number 0 is the value from before the program.' : ''}`.trim() },
  ];
  const answer = total ? `${total} φ function${total === 1 ? '' : 's'}: ${all.filter((b) => phis[b]!.length).map((b) => `${phis[b]!.map((p) => p.variable).join(' and ')} in ${nm(b)}`).join('; ')}.` : 'No φ functions are needed: no two values of a variable meet where it is read.';
  return { blocks, preds, dom, idom, frontier, phis, code, variables, steps, answer };
}

export const ssaPhiText = (p: SsaPhi): string => `${p.target} = φ(${p.args.join(', ')})`;
export const ssaSource = (b: SsaBlock): string[] => b.code.map((s) => show(s, (v) => v, s.target));
