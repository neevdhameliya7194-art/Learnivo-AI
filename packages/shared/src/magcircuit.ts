/**
 * Series magnetic circuits: a coil of N turns on a core made of parts in series (iron, steel,
 * an air gap). Each part has reluctance S = l ÷ (μ₀ μr A); the parts add like resistors, and
 * MMF = N I = Φ ΣS (Hopkinson's law, the magnetic Ohm's law). Given the flux, find the MMF and
 * current; given the current, find the flux. Each part's MMF drop is H·l with H = B ÷ (μ₀ μr).
 * Linear (constant μr), no fringing and no leakage. Deterministic, no AI.
 */

export const MU0_MAGCIRCUIT = 4 * Math.PI * 1e-7;
export const MAGCIRCUIT_LIMITS = { maxParts: 8 } as const;

export type MagMode = 'flux' | 'current';

export interface MagPart {
  name: string;
  /** Mean length, cm. */
  l: number;
  /** Cross-sectional area, cm². */
  a: number;
  mur: number;
}

export interface MagCircuitInput {
  parts: MagPart[];
  turns: number;
  mode: MagMode;
  /** The flux in mWb (mode 'flux') or the coil current in A (mode 'current'). */
  value: number;
}

export interface MagPartResult extends MagPart {
  /** Reluctance, A·t/Wb. */
  rel: number;
  /** MMF drop, A·t. */
  mmf: number;
  /** Flux density, T. */
  b: number;
  /** Field strength, A·t/m. */
  h: number;
  /** Share of the total MMF, 0 to 1. */
  share: number;
}

export interface MagCircuitResult {
  input: MagCircuitInput;
  parts: MagPartResult[];
  /** Total reluctance, A·t/Wb. */
  rel: number;
  /** Total MMF, A·t. */
  mmf: number;
  /** Flux, Wb. */
  flux: number;
  /** Coil current, A. */
  current: number;
  /** Self-inductance N² ÷ ΣS, H. */
  inductance: number;
  /** Index of the part with the largest MMF drop. */
  largest: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showMagCircuit = s4;

export function parseMagCircuit(partsText: string, turns: string, mode: MagMode, value: string): { values?: MagCircuitInput; error?: string } {
  const lines = partsText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { error: 'Enter at least one part of the magnetic circuit.' };
  if (lines.length > MAGCIRCUIT_LIMITS.maxParts) return { error: `Use at most ${MAGCIRCUIT_LIMITS.maxParts} parts.` };
  const parts: MagPart[] = [];
  for (const [i, line] of lines.entries()) {
    const k = i + 1;
    const tokens = line.split(/[\s,]+/).filter(Boolean);
    if (tokens.length !== 4) return { error: `Line ${k}: write a name, then the length (cm), the area (cm²) and μr.` };
    const [name, ...rest] = tokens as [string, string, string, string];
    if (!/^[A-Za-z][\w-]{0,15}$/.test(name)) return { error: `Line ${k}: start with a short name such as iron or gap.` };
    if (parts.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: `Line ${k}: the name "${name}" is used twice.` };
    const nums: number[] = [];
    for (const t of rest) {
      const v = Number(t);
      if (!Number.isFinite(v)) return { error: `Line ${k}: "${t}" is not a number.` };
      nums.push(v);
    }
    const [l, a, mur] = nums as [number, number, number];
    if (l < 0.001 || l > 10000) return { error: `Line ${k}: keep the length between 0.001 and 10000 cm.` };
    if (a < 0.001 || a > 10000) return { error: `Line ${k}: keep the area between 0.001 and 10000 cm².` };
    if (mur < 1 || mur > 1e6) return { error: `Line ${k}: keep μr between 1 and 1000000 (1 for air).` };
    parts.push({ name, l, a, mur });
  }
  const t = turns.trim();
  const n = Number(t);
  if (!t || !Number.isInteger(n) || n < 1 || n > 100000) return { error: 'Enter the number of turns as a whole number from 1 to 100000.' };
  const vt = value.trim();
  const v = Number(vt);
  if (mode === 'flux') {
    if (!vt || !Number.isFinite(v)) return { error: 'Enter the flux (mWb) as a number.' };
    if (v <= 0 || v > 1000) return { error: 'Keep the flux above 0 and at most 1000 mWb.' };
  } else {
    if (!vt || !Number.isFinite(v)) return { error: 'Enter the coil current (A) as a number.' };
    if (v <= 0 || v > 1000) return { error: 'Keep the current above 0 and at most 1000 A.' };
  }
  return { values: { parts, turns: n, mode, value: v } };
}

export function solveMagCircuit(input: MagCircuitInput): MagCircuitResult {
  const { parts, turns, mode, value } = input;
  const rels = parts.map((p) => p.l / 100 / (MU0_MAGCIRCUIT * p.mur * (p.a / 1e4)));
  const rel = rels.reduce((s, x) => s + x, 0);
  let flux: number;
  let mmf: number;
  if (mode === 'flux') {
    flux = value / 1000;
    mmf = flux * rel;
  } else {
    mmf = turns * value;
    flux = mmf / rel;
  }
  const current = mmf / turns;
  const inductance = (turns * turns) / rel;
  const out: MagPartResult[] = parts.map((p, i) => {
    const b = flux / (p.a / 1e4);
    const h = b / (MU0_MAGCIRCUIT * p.mur);
    const drop = flux * rels[i]!;
    return { ...p, rel: rels[i]!, mmf: drop, b, h, share: drop / mmf };
  });
  let largest = 0;
  for (const [i, p] of out.entries()) if (p.mmf > out[largest]!.mmf) largest = i;
  const lines = [
    ...out.map((p) => `${p.name}: S = l ÷ (μ₀ μr A) = ${s4(p.l / 100)} ÷ (4π×10⁻⁷ × ${s4(p.mur)} × ${s4(p.a / 1e4)}) = ${s4(p.rel)} A·t/Wb`),
    `In series: ΣS = ${s4(rel)} A·t/Wb`,
    mode === 'flux'
      ? `MMF = Φ × ΣS = ${s4(flux)} × ${s4(rel)} = ${s4(mmf)} A·t, so I = MMF ÷ N = ${s4(mmf)} ÷ ${turns} = ${s4(current)} A`
      : `MMF = N × I = ${turns} × ${s4(value)} = ${s4(mmf)} A·t, so Φ = MMF ÷ ΣS = ${s4(mmf)} ÷ ${s4(rel)} = ${s4(flux * 1000)} mWb`,
    ...out.map((p) => `${p.name}: B = Φ ÷ A = ${s4(p.b)} T, H = B ÷ (μ₀ μr) = ${s4(p.h)} A·t/m, drop H·l = ${s4(p.mmf)} A·t (${s4(p.share * 100)}%)`),
    `Inductance L = N² ÷ ΣS = ${turns}² ÷ ${s4(rel)} = ${s4(inductance * 1000)} mH`,
  ];
  const big = out[largest]!;
  const where = parts.length > 1 ? ` The ${big.name} takes the largest share of the MMF, ${s4(big.share * 100)}%.` : '';
  const answer =
    mode === 'flux'
      ? `MMF ${s4(mmf)} A·t: ${s4(current)} A in ${turns} turns drives ${s4(flux * 1000)} mWb.${where}`
      : `Flux ${s4(flux * 1000)} mWb from ${s4(mmf)} A·t (${turns} turns × ${s4(value)} A).${where}`;
  return { input, parts: out, rel, mmf, flux, current, inductance, largest, lines, answer };
}
