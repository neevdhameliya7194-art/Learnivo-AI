/**
 * Parallel-prefix adders. Each bit first makes g = a·b (creates a carry) and p = a ⊕ b (passes one on);
 * the carry-in is put into bit 0 as g₀ + p₀·c₀. A cell joins the group [i:k] with the group [k−1:j]:
 * G = G₁ + P₁·G₀ and P = P₁·P₀. When every bit i has its group [i:0], all carries are known,
 * because c(i+1) = G[i:0]. The networks differ only in which groups they join in which stage.
 * Deterministic, no AI.
 */

export type PrefixNet = 'serial' | 'sklansky' | 'kogge' | 'brent';
export const PREFIX_NETS: { id: PrefixNet; name: string }[] = [
  { id: 'kogge', name: 'Kogge–Stone' },
  { id: 'brent', name: 'Brent–Kung' },
  { id: 'sklansky', name: 'Sklansky' },
  { id: 'serial', name: 'One after another' },
];

export interface PrefixInput {
  a: number;
  b: number;
  cin: 0 | 1;
  bits: 4 | 8 | 16;
  net: PrefixNet;
}

/** The cell in column `at` takes its lower group from column `from` of the stage before. */
export interface PrefixCell {
  at: number;
  from: number;
}

export interface PrefixGroup {
  g: 0 | 1;
  p: 0 | 1;
  /** Lowest bit of the group; the highest is the column. */
  low: number;
}

export interface PrefixStep {
  /** 0 = g and p of the single bits, then the stages, last = sum. */
  stage: number;
  note: string;
}

export interface PrefixCost {
  cells: number;
  stages: number;
  /** Most cells of one stage that one group feeds. */
  fan: number;
}

export interface PrefixResult {
  input: PrefixInput;
  stages: PrefixCell[][];
  /** rows[0] single bits, rows[s] after stage s; index = bit. */
  rows: PrefixGroup[][];
  /** carries[i] goes into bit i; carries[bits] is the carry-out. */
  carries: (0 | 1)[];
  sum: number;
  total: number;
  cost: PrefixCost;
  steps: PrefixStep[];
  answer: string;
}

export function prefixStages(net: PrefixNet, n: number): PrefixCell[][] {
  const bits = Array.from({ length: n }, (_, i) => i);
  if (net === 'serial') return bits.slice(1).map((i) => [{ at: i, from: i - 1 }]);
  const logs = Array.from({ length: Math.log2(n) }, (_, l) => l);
  if (net === 'kogge') return logs.map((l) => bits.filter((i) => i >= 2 ** l).map((i) => ({ at: i, from: i - 2 ** l })));
  if (net === 'sklansky') return logs.map((l) => bits.filter((i) => (i >> l) & 1).map((i) => ({ at: i, from: ((i >> l) << l) - 1 })));
  const up = logs.map((l) => bits.filter((i) => (i + 1) % 2 ** (l + 1) === 0).map((i) => ({ at: i, from: i - 2 ** l })));
  const down = logs.slice(0, -1).reverse().map((l) => bits.filter((i) => i >= 2 ** (l + 1) && (i + 1) % 2 ** (l + 1) === 2 ** l).map((i) => ({ at: i, from: i - 2 ** l })));
  return [...up, ...down];
}

export function prefixCost(net: PrefixNet, n: number): PrefixCost {
  const stages = prefixStages(net, n);
  const fan = Math.max(...stages.map((cells) => Math.max(...Array.from({ length: n }, (_, i) => cells.filter((k) => k.from === i || k.at === i).length))));
  return { cells: stages.reduce((s, k) => s + k.length, 0), stages: stages.length, fan };
}

const bit = (v: number): 0 | 1 => (v ? 1 : 0);

export function solvePrefix(input: PrefixInput): PrefixResult {
  const { a, b, cin, bits: n, net } = input;
  const at = (v: number, i: number) => Math.floor(v / 2 ** i) % 2;
  const props = Array.from({ length: n }, (_, i) => bit(at(a, i) ^ at(b, i)));
  const first: PrefixGroup[] = props.map((p, i) => {
    const g = bit(at(a, i) & at(b, i));
    // With the carry-in inside, bit 0 can no longer pass on anything else.
    return i === 0 ? { g: bit(g | (p & cin)), p: 0, low: 0 } : { g, p, low: i };
  });
  const stages = prefixStages(net, n);
  const rows = [first];
  const steps: PrefixStep[] = [];
  const make = first.flatMap((x, i) => (x.g ? [i] : []));
  steps.push({ stage: 0, note: `Every bit alone: ${make.length ? `bit${make.length === 1 ? '' : 's'} ${make.join(', ')} ${make.length === 1 ? 'makes' : 'make'} a carry` : 'no bit makes a carry'}${cin ? ' (the carry-in is counted in bit 0)' : ''}.` });
  stages.forEach((cells, k) => {
    const old = rows.at(-1)!;
    const now = old.slice();
    for (const { at: i, from } of cells) {
      const hi = old[i]!;
      const lo = old[from]!;
      now[i] = { g: bit(hi.g | (hi.p & lo.g)), p: bit(hi.p & lo.p), low: lo.low };
    }
    rows.push(now);
    const ready = now.filter((x) => x.low === 0).length;
    const last = cells.at(-1)!;
    const x = now[last.at]!;
    steps.push({ stage: k + 1, note: `Stage ${k + 1}: ${cells.length} cell${cells.length === 1 ? '. ' : 's at the same time. For example '}[${last.at}:${old[last.at]!.low}] and [${last.from}:${old[last.from]!.low}] give [${last.at}:${x.low}] with G = ${x.g}, P = ${x.p}. ${ready} of ${n} carries are known.` });
  });
  const carries: (0 | 1)[] = [cin, ...rows.at(-1)!.map((x) => x.g)];
  const sum = props.reduce<number>((s, p, i) => s + (p ^ carries[i]!) * 2 ** i, 0);
  const total = sum + carries[n]! * 2 ** n;
  steps.push({ stage: stages.length + 1, note: `Sum: each bit is p ⊕ the carry from the group below it. The carry-out is ${carries[n]}.` });
  const cost = prefixCost(net, n);
  const answer = `${a} + ${b}${cin ? ' + 1' : ''} = ${total}. All carries are known after ${cost.stages} stage${cost.stages === 1 ? '' : 's'} with ${cost.cells} cells.`;
  return { input, stages, rows, carries, sum, total, cost, steps, answer };
}

export function parsePrefix(t: { a: string; b: string; cin: 0 | 1; bits: 4 | 8 | 16; net: PrefixNet }): { values?: PrefixInput; error?: string } {
  const max = 2 ** t.bits - 1;
  const num = (s: string) => (/^\d{1,6}$/.test(s.trim()) ? Number(s) : NaN);
  const a = num(t.a);
  if (!(a <= max)) return { error: `a must be a whole number from 0 to ${max} (${t.bits} bits).` };
  const b = num(t.b);
  if (!(b <= max)) return { error: `b must be a whole number from 0 to ${max} (${t.bits} bits).` };
  return { values: { a, b, cin: t.cin, bits: t.bits, net: t.net } };
}
