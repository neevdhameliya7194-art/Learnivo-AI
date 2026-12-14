/**
 * State reduction of a completely specified sequential circuit (Mealy state table) by the
 * partition method. Two states are equivalent when, for every input sequence, they give the same
 * output sequence. Round 1 groups states with the same outputs for every input; each later round
 * splits a block when its states move, for some input, into different blocks of the previous
 * round. When a round changes nothing, each block is one state of the reduced circuit (named by its
 * first state). Deterministic, no AI.
 */

export const STATEMIN_LIMITS = { maxStates: 12, maxInputs: 4, maxName: 6 } as const;

export interface StateMinRow {
  name: string;
  /** Next-state indexes, one per input column. */
  next: number[];
  /** Outputs, one per input column. */
  out: string[];
}

export interface StateMinInput {
  rows: StateMinRow[];
}

export interface StateMinRound {
  /** Blocks of state indexes, in order of their first state. */
  blocks: number[][];
  /** Why this round looks the way it does. */
  note: string;
}

export interface StateMinResult {
  input: StateMinInput;
  rounds: StateMinRound[];
  /** Final blocks (the reduced states). */
  blocks: number[][];
  /** Block index of each original state. */
  blockOf: number[];
  /** Reduced table rows: name of the block (its first state), next names and outputs. */
  reduced: { name: string; members: string[]; next: string[]; out: string[] }[];
  /** Pairs of equivalent states, such as "e ≡ g". */
  pairs: string[];
  lines: string[];
  answer: string;
}

export function parseStateMin(tableText: string): { values?: StateMinInput; error?: string } {
  const lines = tableText
    .split(/\n|;/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { error: 'Type at least 2 states, one per line: state, then next/output for each input, such as "a a/0 b/0".' };
  if (lines.length > STATEMIN_LIMITS.maxStates) return { error: `Use at most ${STATEMIN_LIMITS.maxStates} states.` };
  const raw = lines.map((l) => l.replace(/:/g, ' ').split(/[\s,]+/).filter(Boolean));
  const names = raw.map((r) => r[0]!);
  for (const n of names) {
    if (n.length > STATEMIN_LIMITS.maxName || !/^[A-Za-z0-9_]+$/.test(n)) return { error: `"${n}" is not a state name. Use up to ${STATEMIN_LIMITS.maxName} letters or digits, such as a or S1.` };
  }
  if (new Set(names).size !== names.length) {
    const dup = names.find((n, i) => names.indexOf(n) !== i);
    return { error: `State ${dup} is listed twice.` };
  }
  const k = raw[0]!.length - 1;
  if (k < 1 || k > STATEMIN_LIMITS.maxInputs) return { error: `Give 1 to ${STATEMIN_LIMITS.maxInputs} next/output entries after each state, one per input column.` };
  const rows: StateMinRow[] = [];
  for (const r of raw) {
    if (r.length - 1 !== k) return { error: `State ${r[0]} has ${r.length - 1} entr${r.length === 2 ? 'y' : 'ies'}, but the first state has ${k}. Give one next/output entry per input column.` };
    const next: number[] = [];
    const out: string[] = [];
    for (const cell of r.slice(1)) {
      const m = /^([A-Za-z0-9_]+)\/([A-Za-z0-9]+)$/.exec(cell);
      if (!m) return { error: `"${cell}" (state ${r[0]}) should be next/output, such as b/0.` };
      const j = names.indexOf(m[1]!);
      if (j < 0) return { error: `State ${r[0]} goes to ${m[1]}, which is not in the table.` };
      next.push(j);
      out.push(m[2]!);
    }
    rows.push({ name: r[0]!, next, out });
  }
  return { values: { rows } };
}

const show = (rows: StateMinRow[], blocks: number[][]) => blocks.map((b) => `{${b.map((i) => rows[i]!.name).join(', ')}}`).join(' ');

export function solveStateMin(input: StateMinInput): StateMinResult {
  const { rows } = input;
  const n = rows.length;
  const group = (key: (i: number) => string) => {
    const blocks: number[][] = [];
    const seen = new Map<string, number>();
    for (let i = 0; i < n; i++) {
      const kk = key(i);
      const at = seen.get(kk);
      if (at === undefined) {
        seen.set(kk, blocks.length);
        blocks.push([i]);
      } else blocks[at]!.push(i);
    }
    return blocks;
  };
  const rounds: StateMinRound[] = [];
  let blocks = group((i) => rows[i]!.out.join('|'));
  rounds.push({ blocks, note: 'P1: states with the same outputs for every input' });
  for (;;) {
    const of = new Array<number>(n);
    blocks.forEach((b, bi) => b.forEach((i) => (of[i] = bi)));
    const prev = blocks;
    // Split inside each block only: same previous block and same next blocks for every input.
    const nb = group((i) => `${of[i]}:${rows[i]!.next.map((j) => of[j]).join(',')}`);
    const split = nb.length !== prev.length;
    const k = rounds.length + 1;
    if (!split) {
      rounds.push({ blocks: nb, note: `P${k}: no block splits, so P${k} = P${k - 1} and the states in each block are equivalent` });
      blocks = nb;
      break;
    }
    const broken = prev.filter((b) => nb.filter((x) => b.includes(x[0]!)).length > 1).map((b) => `{${b.map((i) => rows[i]!.name).join(', ')}}`);
    rounds.push({ blocks: nb, note: `P${k}: ${broken.join(' and ')} split${broken.length === 1 ? 's' : ''} because their next states fall in different blocks of P${k - 1}` });
    blocks = nb;
  }
  const blockOf = new Array<number>(n);
  blocks.forEach((b, bi) => b.forEach((i) => (blockOf[i] = bi)));
  const reduced = blocks.map((b) => {
    const r = rows[b[0]!]!;
    return { name: r.name, members: b.map((i) => rows[i]!.name), next: r.next.map((j) => rows[blocks[blockOf[j]!]![0]!]!.name), out: r.out.slice() };
  });
  const pairs: string[] = [];
  for (const b of blocks) for (let x = 0; x < b.length; x++) for (let y = x + 1; y < b.length; y++) pairs.push(`${rows[b[x]!]!.name} ≡ ${rows[b[y]!]!.name}`);
  const lines = rounds.map((r) => `${r.note}: ${show(rows, r.blocks)}`);
  const merged = blocks.filter((b) => b.length > 1);
  if (merged.length) lines.push(`Keep the first state of each block: ${merged.map((b) => `${b.slice(1).map((i) => rows[i]!.name).join(', ')} → ${rows[b[0]!]!.name}`).join('; ')}`);
  const answer =
    blocks.length === n
      ? `No two states are equivalent: all ${n} states are needed (${rounds.length} rounds).`
      : `${n} states reduce to ${blocks.length}: ${show(rows, blocks)} (${rounds.length} rounds).`;
  return { input, rounds, blocks, blockOf, reduced, pairs, lines, answer };
}
