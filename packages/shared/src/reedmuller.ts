/**
 * Reed–Muller form: any Boolean function as an XOR of AND terms. Each variable is used either
 * plain or complemented everywhere (fixed polarity). The coefficients come from the output column
 * by a butterfly of XORs, one round for each variable. Deterministic, no AI.
 */

export interface RmInput {
  /** Output column of the truth table; the first variable is the most significant bit. */
  table: number[];
  /** For each variable: true = complemented everywhere. */
  neg: boolean[];
}

export interface RmFrame {
  column: number[];
  /** Pairs that were joined: `to` ^= `from`. */
  pairs: { from: number; to: number }[];
  /** Variable of this round, or null at the start. */
  variable: string | null;
  note: string;
}

export interface RmForm {
  neg: boolean[];
  terms: string[];
  literals: number;
}

export interface RmResult {
  input: RmInput;
  vars: string[];
  frames: RmFrame[];
  coeffs: number[];
  /** Product term of each coefficient, "1" for the constant. */
  names: string[];
  form: RmForm;
  /** The polarity with the fewest terms, then the fewest literals, then the fewest complements. */
  best: RmForm;
  xorGates: number;
  minterms: number;
  lines: string[];
  answer: string;
}

const VARS = ['A', 'B', 'C', 'D'];

export function parseRm(text: string, neg: boolean[]): { values?: RmInput; error?: string } {
  const t = text.replace(/[\s,]+/g, '');
  if (!t) return { error: 'Type the output column of the truth table, such as 0110.' };
  if (/[^01]/.test(t)) return { error: 'Use only 0 and 1 in the output column.' };
  if (![4, 8, 16].includes(t.length)) return { error: `The column has ${t.length} value${t.length === 1 ? '' : 's'}. It needs 4 (two inputs), 8 (three inputs) or 16 (four inputs).` };
  const n = Math.log2(t.length);
  return { values: { table: [...t].map(Number), neg: VARS.slice(0, n).map((_, i) => neg[i] ?? false) } };
}

const literal = (v: number, neg: boolean[]) => VARS[v]! + (neg[v] ? '′' : '');

function termName(i: number, n: number, neg: boolean[]): string {
  const s = Array.from({ length: n }, (_, v) => ((i >> (n - 1 - v)) & 1 ? literal(v, neg) : '')).join('');
  return s || '1';
}

function transform(table: number[], neg: boolean[], onRound?: (column: number[], pairs: { from: number; to: number }[], v: number) => void): number[] {
  const n = neg.length;
  let col = [...table];
  for (let v = 0; v < n; v++) {
    const bit = 1 << (n - 1 - v);
    const next = [...col];
    const pairs: { from: number; to: number }[] = [];
    col.forEach((_, i) => {
      if (i & bit) return;
      // Plain: f = f0 ⊕ x (f0 ⊕ f1). Complemented: f = f1 ⊕ x′ (f0 ⊕ f1).
      if (neg[v]) next[i] = col[i | bit]!;
      next[i | bit] = col[i]! ^ col[i | bit]!;
      pairs.push({ from: i, to: i | bit });
    });
    col = next;
    onRound?.(col, pairs, v);
  }
  return col;
}

function formOf(coeffs: number[], neg: boolean[]): RmForm {
  const n = neg.length;
  const on = coeffs.map((c, i) => (c ? i : -1)).filter((i) => i >= 0);
  const count = (i: number) => Array.from({ length: n }, (_, v) => (i >> v) & 1).reduce((a, b) => a + b, 0);
  // Short terms first, then in the order of the table from the first variable on.
  on.sort((a, b) => count(a) - count(b) || b - a);
  return { neg, terms: on.map((i) => termName(i, n, neg)), literals: on.reduce((a, i) => a + count(i), 0) };
}

export function showRm(f: RmForm): string {
  return f.terms.length ? f.terms.join(' ⊕ ') : '0';
}

export function solveRm(input: RmInput): RmResult {
  const { table, neg } = input;
  const n = neg.length;
  const vars = VARS.slice(0, n);
  const frames: RmFrame[] = [{ column: table, pairs: [], variable: null, note: `Start with the output column of the truth table. There are ${n} rounds, one for each input.` }];
  const coeffs = transform(table, neg, (column, pairs, v) => {
    const name = vars[v]!;
    frames.push({
      column, pairs, variable: literal(v, neg),
      note: neg[v]
        ? `Round ${name}′: join rows that differ only in ${name}. The upper row takes the value for ${name} = 1, the lower row gets the XOR of the two.`
        : `Round ${name}: join rows that differ only in ${name}. The upper row stays, the lower row gets the XOR of the two.`,
    });
  });
  const form = formOf(coeffs, neg);
  const flips = (x: boolean[]) => x.filter(Boolean).length;
  let best = form;
  for (let m = 0; m < 1 << n; m++) {
    const p = vars.map((_, v) => Boolean((m >> (n - 1 - v)) & 1));
    const f = formOf(transform(table, p), p);
    const better = f.terms.length - best.terms.length || f.literals - best.literals || flips(p) - flips(best.neg);
    if (better < 0) best = f;
  }
  const minterms = table.filter(Boolean).length;
  const k = form.terms.length;
  const xorGates = Math.max(0, k - 1);
  const plural = (c: number, w: string) => `${c} ${w}${c === 1 ? '' : 's'}`;
  const degree = Math.max(0, ...form.terms.map((t) => (t === '1' ? 0 : t.replace(/′/g, '').length)));
  const same = best.terms.length === k && best.literals === form.literals;
  const lines = [
    `The last column says which terms are in the form: ${k ? form.terms.join(', ') : 'none, so F is always 0'}.`,
    k > 1 ? `${plural(k, 'term')} need ${plural(xorGates, 'XOR gate')} with two inputs.` : 'No XOR gate is needed.',
    degree <= 1 ? 'No term multiplies two inputs, so F is a linear function: only XORs, and perhaps a 1.' : `The longest term multiplies ${degree} inputs, so F is not linear.`,
    same
      ? 'No other choice of plain and complemented inputs gives a shorter form.'
      : `The shortest form with one fixed choice for each input is F = ${showRm(best)}, with ${plural(best.terms.length, 'term')}.`,
    `As a plain sum of minterms the function would need ${plural(minterms, 'AND term')}.`,
  ];
  return {
    input, vars, frames, coeffs, names: table.map((_, i) => termName(i, n, neg)), form, best, xorGates, minterms, lines,
    answer: `F = ${showRm(form)}. That is ${plural(k, 'term')}${same ? ', the fewest possible with fixed inputs' : `; the shortest choice needs ${best.terms.length}`}.`,
  };
}
