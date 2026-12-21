/**
 * Fillet welds in shear, and the lengths of the two edge welds of an angle loaded through its
 * centroid. A fillet weld of leg (size) s has throat t = s cos 45° ≈ 0.707 s and fails by shear on
 * the throat, so each millimetre of weld carries q = 0.707 s τ. The total length is L = P/q. For an
 * angle welded along both edges, the welds at distances a and b from the centroidal axis must have
 * no net moment about it: la·a = lb·b, so la = L·b/(a + b) and lb = L·a/(a + b). An allowance is
 * added to each weld for the craters at its start and end. Deterministic, no AI.
 */

export interface WeldInput {
  /** Load in kN. */
  P: number;
  /** Weld size (leg) in mm. */
  s: number;
  /** Allowable shear stress in N/mm². */
  tau: number;
  /** Distance of weld A (the edge nearer the centroid, usually the back of the angle) and weld B from the centroidal axis, mm. */
  a: number;
  b: number;
  /** Added to each weld for start and end craters, mm. */
  allow: number;
}

export interface WeldResult {
  input: WeldInput;
  throat: number;
  /** Strength of one millimetre of weld, N/mm. */
  perMm: number;
  /** Effective length needed, mm. */
  total: number;
  la: number;
  lb: number;
  /** Lengths to lay, with the allowance. */
  laLaid: number;
  lbLaid: number;
  lines: string[];
  answer: string;
}

export function fmtWeld(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const num = (text: string) => (text.trim() === '' ? NaN : Number(text.trim()));

export function parseWeld(P: string, s: string, tau: string, a: string, b: string, allow: string): { values?: WeldInput; error?: string } {
  const v = { P: num(P), s: num(s), tau: num(tau), a: num(a), b: num(b), allow: num(allow) };
  if (!Number.isFinite(v.P) || v.P <= 0 || v.P > 5000) return { error: 'Type the load P in kN, more than 0 and at most 5000.' };
  if (!Number.isFinite(v.s) || v.s < 1 || v.s > 50) return { error: 'The weld size s is 1 to 50 mm.' };
  if (!Number.isFinite(v.tau) || v.tau < 1 || v.tau > 500) return { error: 'The allowable shear stress τ is 1 to 500 N/mm².' };
  if (!Number.isFinite(v.a) || !Number.isFinite(v.b) || v.a < 1 || v.b < 1 || v.a > 1000 || v.b > 1000) return { error: 'The distances a and b from the centroid are each 1 to 1000 mm.' };
  if (!Number.isFinite(v.allow) || v.allow < 0 || v.allow > 50) return { error: 'The end allowance is 0 to 50 mm for each weld.' };
  return { values: v };
}

export function solveWeld(input: WeldInput): WeldResult {
  const { P, s, tau, a, b, allow } = input;
  const f = fmtWeld;
  const throat = 0.707 * s;
  const perMm = throat * tau;
  const total = (P * 1000) / perMm;
  const la = (total * b) / (a + b);
  const lb = (total * a) / (a + b);
  const laLaid = la + allow;
  const lbLaid = lb + allow;
  const lines = [
    `Throat t = 0.707 × s = 0.707 × ${f(s)} = ${f(throat)} mm.`,
    `One millimetre of weld carries q = t × τ = ${f(throat)} × ${f(tau)} = ${f(perMm)} N.`,
    `Total effective length L = P/q = ${f(P * 1000)}/${f(perMm)} = ${f(total)} mm.`,
    `No moment about the centroid: la × ${f(a)} = lb × ${f(b)}, so la = L × b/(a + b) = ${f(la)} mm and lb = L × a/(a + b) = ${f(lb)} mm.`,
    allow > 0 ? `Add ${f(allow)} mm to each weld for the craters: lay ${f(laLaid)} mm and ${f(lbLaid)} mm.` : 'No crater allowance is added, so lay the effective lengths.',
  ];
  const answer = `Weld A (${f(a)} mm from the centroid) ${f(laLaid)} mm and weld B (${f(b)} mm) ${f(lbLaid)} mm: ${f(total)} mm of ${f(s)} mm fillet carries ${f(P)} kN.`;
  return { input, throat, perMm, total, la, lb, laLaid, lbLaid, lines, answer };
}
