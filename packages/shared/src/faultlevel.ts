/**
 * Symmetrical (three-phase) fault on a radial system by the per-unit method. A source feeds a
 * chain of transformers and lines. Every reactance is brought to one base and added up:
 *   X_new = X_old · (S_base / S_rated),   X_pu = X_Ω · S_base / kV²,   fault MVA = S_base / X_pu
 * Resistance, load current and faults other than three-phase are left out. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export const FAULT_LIMITS = { maxParts: 8 } as const;

export type FaultPart =
  /** Generator or grid: MVA rating (or fault level for the grid) and percent reactance. */
  | { kind: 'gen'; mva: number; kv: number; pct: number; count: number }
  | { kind: 'grid'; level: number; kv: number; count: number }
  | { kind: 'tr'; mva: number; kv1: number; kv2: number; pct: number; count: number }
  | { kind: 'line'; ohm: number; count: number };

export interface FaultInput {
  base: number;
  parts: FaultPart[];
}

export interface FaultBus {
  /** Number of the part whose far end this is, from 0. */
  part: number;
  name: string;
  /** Line voltage at this point, kV. */
  kv: number;
  /** Reactance of this part alone and of everything up to here, per unit. */
  x: number;
  total: number;
  mva: number;
  /** Fault current, kA. */
  ka: number;
  work: string;
}

export interface FaultResult {
  input: FaultInput;
  buses: FaultBus[];
  /** Base current at the last point, kA. */
  baseKa: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;

/** Reads one line for each part: gen 100 11 20, grid 2000 132, tr 50 11/132 10 x2, line 20. */
export function parseFault(f: { base: string; parts: string }): { values?: FaultInput; error?: string } {
  const base = Number(f.base.trim() || NaN);
  if (!(base >= 0.1 && base <= 10000)) return { error: 'The base must be 0.1 to 10000 MVA.' };
  const rows = f.parts
    .split(/[\n;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (rows.length < 1) return { error: 'Type the parts, one on each line. Begin with gen or grid.' };
  if (rows.length > FAULT_LIMITS.maxParts) return { error: `Use at most ${FAULT_LIMITS.maxParts} parts.` };
  const parts: FaultPart[] = [];
  let kv = 0;
  for (const [i, row] of rows.entries()) {
    const w = row.toLowerCase().split(/[\s,]+/).filter(Boolean);
    const kind = w.shift()!;
    let count = 1;
    if (/^x\d+$/.test(w.at(-1) ?? '')) count = Number(w.pop()!.slice(1));
    if (!(count >= 1 && count <= 10)) return { error: `Line ${i + 1}: use x1 to x10 for equal parts side by side.` };
    if ((kind === 'gen' || kind === 'grid') !== (i === 0)) return { error: i === 0 ? 'The first part must be gen or grid, because it feeds the fault.' : `Line ${i + 1}: only the first part can be gen or grid. Then come tr and line.` };
    const n = w.map((x) => (kind === 'tr' && x.includes('/') ? NaN : Number(x)));
    const ok = (v: number | undefined, lo: number, hi: number) => v !== undefined && v >= lo && v <= hi;
    if (kind === 'gen') {
      if (n.length !== 3 || !ok(n[0], 0.01, 10000) || !ok(n[1], 0.1, 1200) || !ok(n[2], 0.1, 300)) return { error: `Line ${i + 1}: write gen, MVA, kV and percent reactance, such as gen 100 11 20.` };
      parts.push({ kind, mva: n[0]!, kv: n[1]!, pct: n[2]!, count });
      kv = n[1]!;
    } else if (kind === 'grid') {
      if (n.length !== 2 || !ok(n[0], 1, 1e6) || !ok(n[1], 0.1, 1200)) return { error: `Line ${i + 1}: write grid, fault level in MVA and kV, such as grid 2000 132.` };
      parts.push({ kind, level: n[0]!, kv: n[1]!, count });
      kv = n[1]!;
    } else if (kind === 'tr') {
      const v = (w[1] ?? '').split('/').map(Number);
      if (w.length !== 3 || !ok(n[0], 0.01, 10000) || v.length !== 2 || !ok(v[0], 0.1, 1200) || !ok(v[1], 0.1, 1200) || !ok(n[2], 0.1, 100)) return { error: `Line ${i + 1}: write tr, MVA, both kV and percent reactance, such as tr 50 11/132 10.` };
      if (v[0] !== kv) return { error: `Line ${i + 1}: the transformer starts at ${s4(v[0]!)} kV, but the part before it ends at ${s4(kv)} kV.` };
      parts.push({ kind, mva: n[0]!, kv1: v[0]!, kv2: v[1]!, pct: n[2]!, count });
      kv = v[1]!;
    } else if (kind === 'line') {
      if (n.length !== 1 || !ok(n[0], 0.001, 1000)) return { error: `Line ${i + 1}: write line and its reactance in ohms, such as line 20.` };
      parts.push({ kind, ohm: n[0]!, count });
    } else return { error: `Line ${i + 1}: "${kind.slice(0, 12)}" is not known. Use gen, grid, tr or line.` };
  }
  return { values: { base, parts } };
}

export function solveFault(input: FaultInput): FaultResult {
  const { base, parts } = input;
  let kv = 0;
  let total = 0;
  const seen = new Map<string, number>();
  const many = (k: FaultPart['kind']) => parts.filter((p) => p.kind === k).length > 1;
  const buses = parts.map((p, part): FaultBus => {
    const n = (seen.get(p.kind) ?? 0) + 1;
    seen.set(p.kind, n);
    const word = p.kind === 'gen' ? 'Generator' : p.kind === 'grid' ? 'Grid' : p.kind === 'tr' ? 'Transformer' : 'Line';
    const name = `${word}${many(p.kind) ? ` ${n}` : ''}`;
    let one: number;
    let work: string;
    if (p.kind === 'gen' || p.kind === 'tr') {
      kv = p.kind === 'gen' ? p.kv : p.kv2;
      one = (p.pct / 100) * (base / p.mva);
      work = `${s4(p.pct / 100)} × ${s4(base)} ÷ ${s4(p.mva)}`;
    } else if (p.kind === 'grid') {
      kv = p.kv;
      one = base / p.level;
      work = `${s4(base)} ÷ ${s4(p.level)}`;
    } else {
      one = (p.ohm * base) / kv ** 2;
      work = `${s4(p.ohm)} × ${s4(base)} ÷ ${s4(kv)}²`;
    }
    const x = one / p.count;
    total += x;
    const mva = base / total;
    return {
      part,
      name,
      kv,
      x,
      total,
      mva,
      ka: mva / (Math.sqrt(3) * kv),
      work: `${name}: ${work} = ${s4(one)} pu${p.count > 1 ? `, and ${p.count} side by side give ${s4(x)} pu` : ''}.`,
    };
  });
  const end = buses.at(-1)!;
  const baseKa = base / (Math.sqrt(3) * end.kv);
  const lines = [
    ...buses.map((b) => b.work),
    `Up to the fault: ${buses.length > 1 ? `${buses.map((b) => s4(b.x)).join(' + ')} = ` : ''}${s4(end.total)} pu.`,
    `Fault level = base ÷ X = ${s4(base)} ÷ ${s4(end.total)} = ${s4(end.mva)} MVA.`,
    `Base current at ${s4(end.kv)} kV = ${s4(base)} ÷ (√3 × ${s4(end.kv)}) = ${s4(baseKa)} kA.`,
    `Fault current = ${s4(baseKa)} ÷ ${s4(end.total)} = ${s4(end.ka)} kA.`,
  ];
  const answer = `Three-phase fault at the end, ${s4(end.kv)} kV: ${s4(end.ka)} kA, a fault level of ${s4(end.mva)} MVA (X = ${s4(end.total)} pu).`;
  return { input, buses, baseKa, lines, answer };
}
