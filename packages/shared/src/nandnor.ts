/**
 * Universal gates: a sum of products built from NAND gates only (NAND–NAND), or a product of
 * sums built from NOR gates only (NOR–NOR). By De Morgan, AB + CD = ((AB)'·(CD)')', so every AND
 * of the first level and the OR at the output become NANDs; dually (A + B)(C + D) =
 * ((A + B)' + (C + D)')'. A term with one literal skips the first level and enters the output
 * gate complemented. Without complemented inputs, each needed complement costs one more gate used
 * as an inverter. The gate network is checked against the expression on every row of the truth
 * table. Deterministic, no AI.
 */

export const NANDNOR_LIMITS = { maxTerms: 6, maxLiterals: 6, maxVars: 6 } as const;

export type NandNorMode = 'nand' | 'nor';

export interface NnLiteral {
  v: string;
  neg: boolean;
}

export interface NandNorInput {
  mode: NandNorMode;
  /** Product terms (NAND mode) or sum terms (NOR mode). */
  terms: NnLiteral[][];
  /** Complemented inputs (A', B'…) are available for free. */
  complements: boolean;
}

export interface NnGate {
  /** 'g1', 'g2'… for the first level, 'out' for the output, 'inv-A' for an inverter. */
  id: string;
  kind: 'first' | 'output' | 'inverter';
  inputs: string[];
}

export interface NandNorResult {
  input: NandNorInput;
  vars: string[];
  expr: string;
  /** The De Morgan form that the gates build. */
  demorgan: string;
  gates: NnGate[];
  firstLevel: number;
  inverters: string[];
  total: number;
  gateInputs: number;
  levels: number;
  rows: number;
  /** Rows of the truth table: variable values, expression value, network value. */
  table: { values: number[]; expr: number; net: number }[];
  matches: boolean;
  answer: string;
}

const litText = (l: NnLiteral) => `${l.v}${l.neg ? "'" : ''}`;

function parseLiterals(text: string, sep: 'product' | 'sum'): { lits?: NnLiteral[]; error?: string } {
  const t = text.replace(/[·.*]/g, ' ').replace(/[’′]/g, "'").trim();
  const parts = sep === 'sum' ? t.split('+').map((s) => s.trim()) : [t];
  const lits: NnLiteral[] = [];
  for (const p of parts) {
    if (!p) return { error: 'An empty term: check for a doubled + or empty brackets.' };
    const body = p.replace(/\s+/g, '');
    if (!/^([A-Za-z]'?)+$/.test(body)) return { error: `"${p}" is not a term. Use single-letter variables, with ' for NOT, such as AB'C.` };
    if (sep === 'sum' && !/^[A-Za-z]'?$/.test(body)) return { error: `"${p}" inside a sum term must be one literal, such as (A + B' + C).` };
    for (const m of body.matchAll(/([A-Za-z])('?)/g)) lits.push({ v: m[1]!.toUpperCase(), neg: m[2] === "'" });
  }
  // Repeated literals mean nothing; a variable and its complement in one term is a constant.
  const out: NnLiteral[] = [];
  for (const l of lits) {
    const same = out.find((x) => x.v === l.v);
    if (!same) out.push(l);
    else if (same.neg !== l.neg) return { error: `A term contains both ${l.v} and ${l.v}', so it is always ${sep === 'product' ? 0 : 1}. Remove it first.` };
  }
  return { lits: out };
}

export function parseNandNor(mode: NandNorMode, exprText: string, complements: boolean): { values?: NandNorInput; error?: string } {
  const text = exprText.trim();
  if (!text) return { error: mode === 'nand' ? "Type a sum of products, such as AB' + CD + E." : "Type a product of sums, such as (A + B')(C + D)E." };
  const terms: NnLiteral[][] = [];
  if (mode === 'nand') {
    if (/[()]/.test(text)) return { error: "NAND–NAND needs a sum of products without brackets, such as AB' + CD." };
    for (const part of text.split('+')) {
      if (!part.trim()) return { error: 'An empty term: check for a doubled + or empty brackets.' };
      const p = parseLiterals(part, 'product');
      if (p.error) return { error: p.error };
      terms.push(p.lits!);
    }
  } else {
    // A lone sum without brackets, such as A + B', is one sum term.
    const src = !/[()]/.test(text) && text.includes('+') ? `(${text})` : text;
    const re = /\(([^()]*)\)|([A-Za-z]'?)/g;
    const rest = src.replace(re, '').replace(/[\s·.*]/g, '');
    if (rest) return { error: `"${rest}" does not fit a product of sums. Write each sum in brackets, such as (A + B')(C + D).` };
    for (const m of src.matchAll(re)) {
      const p = parseLiterals(m[1] ?? m[2]!, 'sum');
      if (p.error) return { error: p.error };
      terms.push(p.lits!);
    }
    if (!terms.length) return { error: 'Type a product of sums, such as (A + B\')(C + D)E.' };
  }
  if (terms.length > NANDNOR_LIMITS.maxTerms) return { error: `Use at most ${NANDNOR_LIMITS.maxTerms} terms.` };
  if (terms.some((t) => t.length > NANDNOR_LIMITS.maxLiterals)) return { error: `Use at most ${NANDNOR_LIMITS.maxLiterals} literals in a term.` };
  const vars = new Set(terms.flat().map((l) => l.v));
  if (vars.size > NANDNOR_LIMITS.maxVars) return { error: `Use at most ${NANDNOR_LIMITS.maxVars} different variables.` };
  return { values: { mode, terms, complements } };
}

export function solveNandNor(input: NandNorInput): NandNorResult {
  const { mode, terms, complements } = input;
  const G = mode === 'nand' ? 'NAND' : 'NOR';
  const vars = [...new Set(terms.flat().map((l) => l.v))].sort();
  const termText = (t: NnLiteral[]) => (mode === 'nand' ? t.map(litText).join('') : t.length > 1 ? `(${t.map(litText).join(' + ')})` : litText(t[0]!));
  const expr = mode === 'nand' ? terms.map(termText).join(' + ') : terms.map(termText).join('');
  const flip = (l: NnLiteral): NnLiteral => ({ v: l.v, neg: !l.neg });
  // Signals: literal names like A or A', or gate ids.
  const gates: NnGate[] = [];
  const outInputs: string[] = [];
  const need = new Set<string>();
  terms.forEach((t) => {
    if (t.length > 1) {
      const id = `g${gates.length + 1}`;
      gates.push({ id, kind: 'first', inputs: t.map(litText) });
      outInputs.push(id);
      t.filter((l) => l.neg).forEach((l) => need.add(l.v));
    } else {
      const c = flip(t[0]!);
      outInputs.push(litText(c));
      if (c.neg) need.add(c.v);
    }
  });
  gates.push({ id: 'out', kind: 'output', inputs: outInputs });
  const inverters = complements ? [] : [...need].sort();
  for (const v of inverters) gates.unshift({ id: `inv-${v}`, kind: 'inverter', inputs: [v] });
  const firstLevel = gates.filter((g) => g.kind === 'first').length;
  const total = gates.length;
  const gateInputs = gates.reduce((s, g) => s + g.inputs.length, 0);
  const levels = 1 + (firstLevel ? 1 : 0) + (inverters.length ? 1 : 0);

  // Evaluate the expression directly, and the gate network gate by gate.
  const gateFn = (xs: number[]) => (mode === 'nand' ? (xs.every((x) => x === 1) ? 0 : 1) : xs.some((x) => x === 1) ? 0 : 1);
  const table: NandNorResult['table'] = [];
  let matches = true;
  for (let m = 0; m < 2 ** vars.length; m++) {
    const values = vars.map((_, i) => (m >> (vars.length - 1 - i)) & 1);
    const val = (l: NnLiteral) => (values[vars.indexOf(l.v)]! ^ (l.neg ? 1 : 0)) as number;
    const e = mode === 'nand' ? (terms.some((t) => t.every((l) => val(l) === 1)) ? 1 : 0) : terms.every((t) => t.some((l) => val(l) === 1)) ? 1 : 0;
    const sig = new Map<string, number>();
    for (const v of vars) sig.set(v, values[vars.indexOf(v)]!);
    const read = (s: string) => {
      if (sig.has(s)) return sig.get(s)!;
      // a complemented input: free, or from its inverter gate
      return complements ? 1 - sig.get(s[0]!)! : sig.get(`inv-${s[0]}`)!;
    };
    for (const g of gates) sig.set(g.id, gateFn(g.inputs.map(read)));
    const net = sig.get('out')!;
    if (net !== e) matches = false;
    table.push({ values, expr: e, net });
  }

  const inner = outInputs.map((s) => {
    const g = gates.find((x) => x.id === s);
    if (!g) return s;
    return mode === 'nand' ? `(${g.inputs.join('')})'` : `(${g.inputs.join(' + ')})'`;
  });
  const demorgan = mode === 'nand' ? `F = (${inner.join(' · ')})'` : `F = (${inner.join(' + ')})'`;
  const inv = inverters.length ? `, plus ${inverters.length} ${G} gate${inverters.length === 1 ? '' : 's'} as inverter${inverters.length === 1 ? '' : 's'} for ${inverters.map((v) => `${v}'`).join(', ')}` : '';
  const answer = `F = ${expr} as ${G}–${G}: ${firstLevel} first-level ${G} gate${firstLevel === 1 ? '' : 's'} and 1 output ${G}${inv}. ${total} ${G} gate${total === 1 ? '' : 's'}, ${gateInputs} gate inputs; ${matches ? `it matches the expression on all ${2 ** vars.length} rows` : 'it does NOT match the expression on every row'}.`;
  return { input, vars, expr, demorgan, gates, firstLevel, inverters, total, gateInputs, levels, rows: 2 ** vars.length, table, matches, answer };
}
