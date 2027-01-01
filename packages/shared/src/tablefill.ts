/**
 * DFA minimisation by the table-filling algorithm (Myhill–Nerode). On the alphabet {0, 1}:
 *   1. drop states that cannot be reached from the start state;
 *   2. round 0: mark every pair {p, q} where one state is accepting and the other is not;
 *   3. round r: mark an unmarked pair {p, q} if, on some symbol a, the pair {δ(p, a), δ(q, a)}
 *      is already marked; repeat until a round marks nothing;
 *   4. unmarked pairs are equivalent states; merging them gives the minimal DFA.
 * A pair marked in round r is told apart by some string of length r. Deterministic, no AI.
 */

export const TABLE_FILL_LIMITS = { minStates: 2, maxStates: 8, maxName: 3 } as const;

export interface TableFillInput {
  states: string[];
  /** next[i] = [δ(i, 0), δ(i, 1)] as indexes. */
  next: [number, number][];
  accepting: number[];
  /** The start state is the first one typed. */
}

export interface TableFillMark {
  p: number;
  q: number;
  round: number;
  /** The symbol and the marked pair that told p and q apart (round ≥ 1). */
  symbol?: 0 | 1;
  via?: [number, number];
  /** A shortest string that one of p, q accepts and the other rejects. */
  witness: string;
}

export interface TableFillRound {
  round: number;
  marks: TableFillMark[];
  note: string;
}

export interface TableFillResult {
  input: TableFillInput;
  reachable: number[];
  unreachable: number[];
  marks: TableFillMark[];
  rounds: TableFillRound[];
  /** Equivalent pairs (both reachable, never marked). */
  equal: [number, number][];
  /** Classes of equivalent reachable states, each sorted, in order of their first state. */
  classes: number[][];
  /** Minimal DFA: one row per class, with the class indexes for 0 and 1. */
  minimal: { name: string; next: [number, number]; accepting: boolean; start: boolean }[];
  answer: string;
}

export function parseTableFill(tableText: string, acceptText: string): { values?: TableFillInput; error?: string } {
  const L = TABLE_FILL_LIMITS;
  const lines = tableText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the DFA one state per part, such as A: B C; B: B A — the next state on 0, then on 1.' };
  const rows: { name: string; to: [string, string] }[] = [];
  for (const line of lines) {
    const m = /^([A-Za-z0-9]+)\s*:\s*([A-Za-z0-9]+)[\s,]+([A-Za-z0-9]+)$/.exec(line);
    if (!m) return { error: `"${line.slice(0, 24)}" should look like A: B C (state, then its next state on 0 and on 1).` };
    const [, name, n0, n1] = m;
    for (const nm of [name!, n0!, n1!]) if (nm.length > L.maxName) return { error: `"${nm}" is too long; use state names of up to ${L.maxName} letters or digits.` };
    if (rows.some((r) => r.name === name)) return { error: `State ${name} is listed twice.` };
    rows.push({ name: name!, to: [n0!, n1!] });
  }
  if (rows.length < L.minStates || rows.length > L.maxStates) return { error: `Give from ${L.minStates} to ${L.maxStates} states (you gave ${rows.length}).` };
  const states = rows.map((r) => r.name);
  const next: [number, number][] = [];
  for (const r of rows) {
    const bad = r.to.find((t) => !states.includes(t));
    if (bad !== undefined) return { error: `State ${r.name} goes to ${bad}, which is not in the list.` };
    next.push([states.indexOf(r.to[0]), states.indexOf(r.to[1])]);
  }
  const acc = acceptText.split(/[\s,]+/).filter(Boolean);
  if (!acc.length) return { error: 'Name the accepting states, such as C E.' };
  const accepting: number[] = [];
  for (const a of acc) {
    const i = states.indexOf(a);
    if (i < 0) return { error: `Accepting state ${a.slice(0, 8)} is not in the table.` };
    if (!accepting.includes(i)) accepting.push(i);
  }
  return { values: { states, next, accepting: accepting.sort((x, y) => x - y) } };
}

const key = (p: number, q: number) => (p < q ? `${p},${q}` : `${q},${p}`);

export function solveTableFill(input: TableFillInput): TableFillResult {
  const { states, next, accepting } = input;
  const n = states.length;
  const name = (i: number) => states[i]!;
  const isAcc = (i: number) => accepting.includes(i);

  // 1. Reachable states, breadth first from the start.
  const seen = [0];
  for (let h = 0; h < seen.length; h++) for (const t of next[seen[h]!]!) if (!seen.includes(t)) seen.push(t);
  const reachable = seen.slice().sort((a, b) => a - b);
  const unreachable = states.map((_, i) => i).filter((i) => !reachable.includes(i));

  const pairs: [number, number][] = [];
  for (let a = 0; a < reachable.length; a++) for (let b = a + 1; b < reachable.length; b++) pairs.push([reachable[a]!, reachable[b]!]);
  const marked = new Map<string, TableFillMark>();
  const rounds: TableFillRound[] = [];
  const pairName = (p: number, q: number) => `{${name(p)}, ${name(q)}}`;

  const first: TableFillMark[] = pairs.filter(([p, q]) => isAcc(p) !== isAcc(q)).map(([p, q]) => ({ p, q, round: 0, witness: 'ε' }));
  for (const m of first) marked.set(key(m.p, m.q), m);
  rounds.push({ round: 0, marks: first, note: `Round 0: mark each pair with one accepting and one non-accepting state (the empty string tells them apart): ${first.length ? first.map((m) => pairName(m.p, m.q)).join(', ') : 'none'}.` });
  for (let r = 1; ; r++) {
    const fresh: TableFillMark[] = [];
    for (const [p, q] of pairs) {
      if (marked.has(key(p, q))) continue;
      for (const a of [0, 1] as const) {
        const x = next[p]![a]!;
        const y = next[q]![a]!;
        const m = x !== y ? marked.get(key(x, y)) : undefined;
        if (m && m.round < r) {
          fresh.push({ p, q, round: r, symbol: a, via: [x, y], witness: `${a}${m.witness === 'ε' ? '' : m.witness}` });
          break;
        }
      }
    }
    for (const m of fresh) marked.set(key(m.p, m.q), m);
    if (!fresh.length) {
      rounds.push({ round: r, marks: [], note: `Round ${r}: no unmarked pair leads to a marked pair on 0 or 1, so the table is finished. The pairs still blank are equivalent.` });
      break;
    }
    rounds.push({ round: r, marks: fresh, note: `Round ${r}: ${fresh.map((m) => `${pairName(m.p, m.q)} on ${m.symbol} goes to ${pairName(m.via![0], m.via![1])}, marked`).join('; ')}.` });
  }

  const equal = pairs.filter(([p, q]) => !marked.has(key(p, q)));
  const classOf = new Map<number, number[]>();
  const classes: number[][] = [];
  for (const s of reachable) {
    if (classOf.has(s)) continue;
    const cls = [s, ...reachable.filter((t) => t > s && equal.some(([p, q]) => p === s && q === t))];
    classes.push(cls);
    for (const t of cls) classOf.set(t, cls);
  }
  const idx = (s: number) => classes.indexOf(classOf.get(s)!);
  const minimal = classes.map((cls) => ({
    name: cls.map(name).join(''),
    next: [idx(next[cls[0]!]![0]!), idx(next[cls[0]!]![1]!)] as [number, number],
    accepting: isAcc(cls[0]!),
    start: cls.includes(0),
  }));
  const lastMark = rounds.length - 2;
  const merged = classes.filter((c) => c.length > 1).map((c) => c.map(name).join(' = '));
  const dropped = unreachable.length ? ` Unreachable ${unreachable.length === 1 ? 'state' : 'states'} ${unreachable.map(name).join(', ')} ${unreachable.length === 1 ? 'is' : 'are'} dropped first.` : '';
  const answer = `${n} state${n === 1 ? '' : 's'} → ${classes.length} in the minimal DFA.${dropped} ${merged.length ? `Equivalent: ${merged.join('; ')}.` : 'No two reachable states are equivalent.'} ${lastMark === 0 ? 'All marks came in round 0.' : `Marks came in rounds 0 to ${lastMark}.`}`;
  return { input, reachable, unreachable, marks: [...marked.values()], rounds, equal, classes, minimal, answer };
}
