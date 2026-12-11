/**
 * Basic blocks and the control-flow graph of three-address code (code optimisation).
 * Leaders: the first instruction, every jump target, and every instruction just after a jump
 * (conditional or not) or a return. A block runs from a leader up to the next leader.
 * Edges: a goto goes to its target's block; a conditional jump goes to its target and falls
 * through to the next block; any other last instruction falls through. Loops are found from
 * back edges n → h where h dominates n, and each natural loop is h plus every block that can
 * reach n without passing through h (loops with the same header are merged). Deterministic, no AI.
 */

export const BBLOCK_LIMITS = { maxLines: 30, maxLength: 60 } as const;

export type BbKind = 'plain' | 'goto' | 'if' | 'return';

export interface BbLine {
  /** 1-based line number. */
  n: number;
  text: string;
  kind: BbKind;
  /** Jump target line (goto and if), otherwise undefined. */
  target?: number;
}

export interface BbInput {
  lines: BbLine[];
}

export interface BbLeader {
  line: number;
  reason: string;
}

export interface BbBlock {
  /** B1, B2, … */
  name: string;
  /** 0-based block index. */
  index: number;
  first: number;
  last: number;
  /** Successor block indices; -1 means EXIT. */
  succ: number[];
  pred: number[];
  reachable: boolean;
}

export interface BbEdge {
  from: number;
  /** -1 = EXIT. */
  to: number;
  kind: 'fall' | 'jump' | 'exit';
  back: boolean;
}

export interface BbLoop {
  header: number;
  blocks: number[];
}

export interface BbResult {
  input: BbInput;
  leaders: BbLeader[];
  blocks: BbBlock[];
  edges: BbEdge[];
  /** dom[i] = indices of the blocks that dominate block i (reachable blocks only). */
  dom: number[][];
  loops: BbLoop[];
  unreachable: number[];
  answer: string;
}

const listAnd = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export function parseBasicBlocks(text: string): { values?: BbInput; error?: string } {
  const raw = text
    .split(/\r?\n|;/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!raw.length) return { error: 'Type the three-address code, one instruction per line, such as "if i > n goto 5".' };
  if (raw.length > BBLOCK_LIMITS.maxLines) return { error: `Use at most ${BBLOCK_LIMITS.maxLines} instructions.` };
  const lines: BbLine[] = [];
  for (const [i, line0] of raw.entries()) {
    const n = i + 1;
    let line = line0;
    const num = /^\(?(\d+)\)?[:.)]?\s+(.*)$/.exec(line);
    if (num && /^\(\d+\)|^\d+[:.)]/.test(line)) {
      if (Number(num[1]) !== n) return { error: `Line ${n} is numbered ${num[1]}. Number the lines 1, 2, 3… in order, or leave the numbers out.` };
      line = num[2]!.trim();
    }
    if (!line) return { error: `Line ${n} has a number but no instruction.` };
    if (line.length > BBLOCK_LIMITS.maxLength) return { error: `Line ${n} is longer than ${BBLOCK_LIMITS.maxLength} characters.` };
    const lower = line.toLowerCase();
    if (/^(return|halt|exit)\b/.test(lower)) {
      lines.push({ n, text: line, kind: 'return' });
      continue;
    }
    if (/\bgoto\b/.test(lower)) {
      const m = /\bgoto\s*\(?\s*(\d+)\s*\)?\s*$/.exec(lower);
      if (!m) return { error: `Line ${n}: write the jump as "goto 7" or "goto (7)", with the line number it jumps to at the end.` };
      const target = Number(m[1]);
      if (target < 1 || target > raw.length) return { error: `Line ${n} jumps to line ${target}, but there are only ${raw.length} lines.` };
      const before = lower.slice(0, m.index).trim();
      if (before === '') lines.push({ n, text: line, kind: 'goto', target });
      else if (/^(if|iffalse)\b\s*\S/.test(before)) lines.push({ n, text: line, kind: 'if', target });
      else return { error: `Line ${n}: a jump is either "goto 7" or "if <condition> goto 7".` };
      continue;
    }
    if (/^(if|iffalse)\b/.test(lower)) return { error: `Line ${n}: an if needs a goto, such as "if a < b goto 7".` };
    lines.push({ n, text: line, kind: 'plain' });
  }
  return { values: { lines } };
}

export function solveBasicBlocks(input: BbInput): BbResult {
  const { lines } = input;
  const count = lines.length;
  // Leaders, with the first reason that applies.
  const reasons = new Map<number, string>();
  const add = (line: number, why: string) => {
    if (line >= 1 && line <= count && !reasons.has(line)) reasons.set(line, why);
  };
  add(1, 'the first instruction');
  for (const l of lines) {
    if (l.target !== undefined) add(l.target, `the target of the jump on line ${l.n}`);
    if (l.kind !== 'plain') add(l.n + 1, `just after the ${l.kind === 'return' ? 'return' : 'jump'} on line ${l.n}`);
  }
  const leaderLines = [...reasons.keys()].sort((a, b) => a - b);
  const leaders: BbLeader[] = leaderLines.map((line) => ({ line, reason: reasons.get(line)! }));
  const blocks: BbBlock[] = leaderLines.map((first, i) => ({
    name: `B${i + 1}`,
    index: i,
    first,
    last: (leaderLines[i + 1] ?? count + 1) - 1,
    succ: [],
    pred: [],
    reachable: false,
  }));
  const blockOf = (line: number) => blocks.findIndex((b) => line >= b.first && line <= b.last);
  const edges: BbEdge[] = [];
  const link = (from: number, to: number, kind: BbEdge['kind']) => {
    if (blocks[from]!.succ.includes(to)) return;
    blocks[from]!.succ.push(to);
    if (to >= 0) blocks[to]!.pred.push(from);
    edges.push({ from, to, kind, back: false });
  };
  for (const b of blocks) {
    const last = lines[b.last - 1]!;
    const next = b.index + 1 < blocks.length ? b.index + 1 : -1;
    if (last.kind === 'return') link(b.index, -1, 'exit');
    else if (last.kind === 'goto') link(b.index, blockOf(last.target!), 'jump');
    else {
      if (last.kind === 'if') link(b.index, blockOf(last.target!), 'jump');
      link(b.index, next, next < 0 ? 'exit' : 'fall');
    }
  }
  // Reachability from B1.
  const stack = [0];
  blocks[0]!.reachable = true;
  while (stack.length) {
    const i = stack.pop()!;
    for (const s of blocks[i]!.succ)
      if (s >= 0 && !blocks[s]!.reachable) {
        blocks[s]!.reachable = true;
        stack.push(s);
      }
  }
  // Dominators by the iterative data-flow method over reachable blocks.
  const all = blocks.filter((b) => b.reachable).map((b) => b.index);
  const dom: number[][] = blocks.map((b) => (b.index === 0 ? [0] : b.reachable ? all.slice() : []));
  let changed = true;
  while (changed) {
    changed = false;
    for (const i of all) {
      if (i === 0) continue;
      const preds = blocks[i]!.pred.filter((p) => blocks[p]!.reachable);
      let meet = preds.length ? dom[preds[0]!]!.slice() : [];
      for (const p of preds.slice(1)) meet = meet.filter((d) => dom[p]!.includes(d));
      const next = [...new Set([...meet, i])].sort((a, b) => a - b);
      if (next.join() !== dom[i]!.join()) {
        dom[i] = next;
        changed = true;
      }
    }
  }
  // Back edges and natural loops.
  const loopMap = new Map<number, Set<number>>();
  for (const e of edges) {
    if (e.to < 0 || !blocks[e.from]!.reachable || !dom[e.from]!.includes(e.to)) continue;
    e.back = true;
    const body = loopMap.get(e.to) ?? new Set([e.to]);
    const work = [e.from];
    while (work.length) {
      const x = work.pop()!;
      if (body.has(x)) continue;
      body.add(x);
      for (const p of blocks[x]!.pred) if (blocks[p]!.reachable) work.push(p);
    }
    loopMap.set(e.to, body);
  }
  const loops: BbLoop[] = [...loopMap.entries()].sort((a, b) => a[0] - b[0]).map(([header, set]) => ({ header, blocks: [...set].sort((a, b) => a - b) }));
  const unreachable = blocks.filter((b) => !b.reachable).map((b) => b.index);
  const between = edges.filter((e) => e.to >= 0).length;
  const name = (i: number) => blocks[i]!.name;
  let answer = `${blocks.length} basic block${blocks.length === 1 ? '' : 's'} and ${between} edge${between === 1 ? '' : 's'} between them. `;
  answer += loops.length ? `${loops.length === 1 ? 'One loop' : `${loops.length} loops`}, headed by ${listAnd(loops.map((l) => name(l.header)))}.` : 'No loops.';
  if (unreachable.length) answer += ` ${listAnd(unreachable.map(name))} can never run.`;
  return { input, leaders, blocks, edges, dom, loops, unreachable, answer };
}
