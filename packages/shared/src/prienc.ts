/**
 * A priority encoder with 4 or 8 active-high inputs, as in digital logic courses.
 * Among the inputs that are 1, the one with the highest priority wins and its index appears in
 * binary on the outputs; V (valid) is 1 when any input is 1. With highest-index priority:
 *   Y_j = OR over inputs i with bit j of i set of ( D_i · NOT D_k for every higher k whose bit j is 0 )
 * (higher inputs that have bit j set are already in the OR, so they need no NOT: X + X′Y = X + Y).
 * Lowest-index priority mirrors this. Deterministic, no AI.
 */

export type PriEncPriority = 'high' | 'low';

export interface PriEncInput {
  /** bits[i] is input D_i. */
  bits: number[];
  priority: PriEncPriority;
}

export interface PriEncRow {
  /** Pattern from D(n−1) down to D0, with X for don't care. */
  pattern: string;
  code: string;
  valid: 0 | 1;
}

export interface PriEncResult {
  input: PriEncInput;
  n: number;
  k: number;
  winner: number | null;
  ignored: number[];
  code: string;
  valid: 0 | 1;
  /** Output equations, Y(k−1) first, then V. */
  equations: string[];
  table: PriEncRow[];
  /** Index into table of the row that matches the input. */
  row: number;
  steps: string[];
  answer: string;
}

export const PRIENC_EXAMPLES = [
  { label: 'Three inputs on', bits: '00101100', priority: 'high' as PriEncPriority },
  { label: 'Four inputs', bits: '0110', priority: 'high' as PriEncPriority },
  { label: 'Lowest wins', bits: '00101100', priority: 'low' as PriEncPriority },
  { label: 'Nothing on', bits: '0000', priority: 'high' as PriEncPriority },
] as const;

const binary = (v: number, k: number) => v.toString(2).padStart(k, '0');

export function parsePriorityEncoder(bits: string, priority: string): { values?: PriEncInput; error?: string } {
  const s = bits.replace(/\s+/g, '');
  if (s.length !== 4 && s.length !== 8) return { error: 'Type the inputs as 4 or 8 bits, highest input first, such as 0110 or 00101100.' };
  if (!/^[01]+$/.test(s)) return { error: 'Use only 0 and 1 for the inputs.' };
  if (priority !== 'high' && priority !== 'low') return { error: 'Choose whether the highest or the lowest input wins.' };
  return { values: { bits: [...s].reverse().map(Number), priority } };
}

function encode(bits: number[], priority: PriEncPriority): number | null {
  const n = bits.length;
  if (priority === 'high') {
    for (let i = n - 1; i >= 0; i--) if (bits[i]) return i;
  } else for (let i = 0; i < n; i++) if (bits[i]) return i;
  return null;
}

export function solvePriorityEncoder(input: PriEncInput): PriEncResult {
  const { bits, priority } = input;
  const n = bits.length;
  const k = Math.log2(n);
  const winner = encode(bits, priority);
  const active = bits.map((b, i) => (b ? i : -1)).filter((i) => i >= 0);
  const ignored = active.filter((i) => i !== winner).sort((a, b) => b - a);
  const code = binary(winner ?? 0, k);
  const valid: 0 | 1 = winner === null ? 0 : 1;
  const beats = (a: number, b: number) => (priority === 'high' ? a > b : a < b);

  const equations: string[] = [];
  for (let j = k - 1; j >= 0; j--) {
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => (priority === 'high' ? b - a : a - b));
    const terms = order
      .filter((i) => (i >> j) & 1)
      .map((i) => {
        const nots = order.filter((h) => beats(h, i) && !((h >> j) & 1)).map((h) => `D${h}′`);
        return [...nots, `D${i}`].join('');
      });
    equations.push(`Y${j} = ${terms.join(' + ')}`);
  }
  equations.push(`V = ${Array.from({ length: n }, (_, i) => `D${n - 1 - i}`).join(' + ')}`);

  // Compact truth table: all zeros, then one row per input in priority order.
  const table: PriEncRow[] = [{ pattern: '0'.repeat(n), code: 'X'.repeat(k), valid: 0 }];
  const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => (priority === 'high' ? b - a : a - b));
  for (const i of order) {
    const p = Array.from({ length: n }, (_, pos) => {
      const idx = n - 1 - pos;
      if (idx === i) return '1';
      return beats(idx, i) ? '0' : 'X';
    }).join('');
    table.push({ pattern: p, code: binary(i, k), valid: 1 });
  }
  const row = winner === null ? 0 : table.findIndex((t) => t.code === code && t.valid === 1);

  const shown = [...bits].reverse().join('');
  const names = `D${n - 1}…D0`;
  const rule = priority === 'high' ? 'the highest-numbered input that is 1 wins' : 'the lowest-numbered input that is 1 wins';
  const outs = Array.from({ length: k }, (_, j) => `Y${k - 1 - j}`).join(' ');
  const steps = [
    `Inputs ${names} = ${shown}: ${active.length ? `${active.sort((a, b) => b - a).map((i) => `D${i}`).join(', ')} ${active.length === 1 ? 'is' : 'are'} 1` : 'none is 1'}.`,
    winner === null
      ? 'No input is 1, so there is nothing to encode: V = 0 tells the next circuit to ignore the outputs.'
      : `Priority: ${rule}, so D${winner} wins${ignored.length ? ` and ${ignored.map((i) => `D${i}`).join(', ')} ${ignored.length === 1 ? 'is' : 'are'} ignored` : ''}.`,
    winner === null ? `${outs} = ${code} with V = 0 (the code means nothing).` : `${outs} = ${code}, which is ${winner} in binary, and V = 1.`,
    `Output equations: ${equations.join('; ')}.`,
  ];
  const answer = winner === null ? `No input is 1, so V = 0 and ${outs} = ${code} carries no meaning.` : `D${winner} has the highest priority among the inputs that are 1, so ${outs} = ${code} and V = 1.`;
  return { input, n, k, winner, ignored, code, valid, equations, table, row, steps, answer };
}

/** Evaluates one output equation (as produced above) for the given inputs. */
export function evalPriEncEquation(eq: string, bits: number[]): 0 | 1 {
  const rhs = eq.split(' = ')[1]!;
  return rhs.split(' + ').some((term) => [...term.matchAll(/D(\d+)(′?)/g)].every((m) => (bits[Number(m[1])] ? 1 : 0) === (m[2] ? 0 : 1))) ? 1 : 0;
}
