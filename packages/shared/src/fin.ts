/**
 * Heat transfer from a fin of uniform cross-section (one-dimensional, steady, constant k and h).
 * Pin fins (round) and straight rectangular fins, with four tip conditions: infinitely long,
 * insulated (adiabatic) tip, convective tip, and the insulated tip with the corrected length
 * Lc = L + Ac/P. Gives m, the heat flow, fin efficiency and effectiveness, the tip temperature and
 * the temperature along the fin. Deterministic, no AI.
 */

export type FinShape = 'pin' | 'plate';
export type FinTip = 'infinite' | 'adiabatic' | 'convective' | 'corrected';

export const FIN_TIPS: { id: FinTip; name: string }[] = [
  { id: 'adiabatic', name: 'Insulated tip' },
  { id: 'convective', name: 'Convective tip' },
  { id: 'corrected', name: 'Corrected length' },
  { id: 'infinite', name: 'Infinitely long' },
];

export interface FinInput {
  shape: FinShape;
  tip: FinTip;
  /** Diameter (pin) or thickness (plate), m. */
  d: number;
  /** Width of a plate fin, m (unused for a pin). */
  w: number;
  /** Length, m. */
  L: number;
  /** Conductivity, W/(m·K). */
  k: number;
  /** Convection coefficient, W/(m²·K). */
  h: number;
  /** Base and surrounding temperatures, °C. */
  tb: number;
  tinf: number;
}

export interface FinResult {
  input: FinInput;
  /** Perimeter (m) and cross-section area (m²). */
  P: number;
  Ac: number;
  m: number;
  /** m·L (with Lc for the corrected tip). */
  mL: number;
  /** √(hPkAc)·θb, W: the heat flow of an infinitely long fin. */
  M: number;
  /** Length used for the tip formula (L, or Lc for the corrected tip), m. */
  Luse: number;
  /** Heat leaving the base, W (negative when the fin takes heat in). */
  q: number;
  /** Fin efficiency (null for the infinitely long fin). */
  eta: number | null;
  /** Heat flow ÷ heat flow from the bare base area. */
  effectiveness: number;
  /** Tip temperature, °C (null for the infinitely long fin). */
  tTip: number | null;
  /** Temperature along the drawn length L. */
  profile: { x: number; t: number }[];
  /** The infinitely long fin's profile over the same length, for comparison. */
  infinite: { x: number; t: number }[];
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showFin = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${String(lo).replace('-', '−')} and ${hi}.` };
  return { value: v };
}

/** Sizes in mm, k in W/(m·K), h in W/(m²·K), temperatures in °C. */
export function parseFin(shape: FinShape, tip: FinTip, d: string, w: string, L: string, k: string, h: string, tb: string, tinf: string): { values?: FinInput; error?: string } {
  const a = num(d, shape === 'pin' ? 'the diameter (mm)' : 'the thickness (mm)', 0.1, 50);
  if (a.error) return { error: a.error };
  let width = 0;
  if (shape === 'plate') {
    const b = num(w, 'the width (mm)', 1, 2000);
    if (b.error) return { error: b.error };
    if (b.value! < a.value!) return { error: 'A plate fin is wider than it is thick: make the width at least the thickness.' };
    width = b.value! / 1000;
  }
  const c = num(L, 'the length (mm)', 1, 2000);
  if (c.error) return { error: c.error };
  const e = num(k, 'the conductivity k', 0.1, 500);
  if (e.error) return { error: e.error };
  const f = num(h, 'the convection coefficient h', 1, 5000);
  if (f.error) return { error: f.error };
  const g = num(tb, 'the base temperature (°C)', -100, 1000);
  if (g.error) return { error: g.error };
  const i = num(tinf, 'the surrounding temperature (°C)', -100, 1000);
  if (i.error) return { error: i.error };
  if (g.value === i.value) return { error: 'The base and the surroundings are at the same temperature, so no heat flows.' };
  return { values: { shape, tip, d: a.value! / 1000, w: width, L: c.value! / 1000, k: e.value!, h: f.value!, tb: g.value!, tinf: i.value! } };
}

/** θ/θb at x for a fin of length len with the given tip (len is ignored for an infinite fin). */
function ratio(tip: FinTip, m: number, len: number, hmk: number, x: number): number {
  if (tip === 'infinite') return Math.exp(-m * x);
  if (tip === 'convective') {
    const u = m * (len - x);
    return (Math.cosh(u) + hmk * Math.sinh(u)) / (Math.cosh(m * len) + hmk * Math.sinh(m * len));
  }
  return Math.cosh(m * (len - x)) / Math.cosh(m * len);
}

export function solveFin(input: FinInput): FinResult {
  const { shape, tip, d, w, L, k, h, tb, tinf } = input;
  const P = shape === 'pin' ? Math.PI * d : 2 * (w + d);
  const Ac = shape === 'pin' ? (Math.PI * d * d) / 4 : w * d;
  const thetaB = tb - tinf;
  const m = Math.sqrt((h * P) / (k * Ac));
  const M = Math.sqrt(h * P * k * Ac) * thetaB;
  const Luse = tip === 'corrected' ? L + Ac / P : L;
  const mL = m * Luse;
  const hmk = h / (m * k);
  let q: number;
  let area: number | null;
  if (tip === 'infinite') {
    q = M;
    area = null;
  } else if (tip === 'convective') {
    q = (M * (Math.sinh(mL) + hmk * Math.cosh(mL))) / (Math.cosh(mL) + hmk * Math.sinh(mL));
    area = P * L + Ac;
  } else {
    q = M * Math.tanh(mL);
    area = P * Luse;
  }
  const eta = area === null ? null : q / (h * area * thetaB);
  const effectiveness = q / (h * Ac * thetaB);
  // The temperature at the real tip x = L (for the corrected length, the profile of the longer
  // insulated fin is read at x = L).
  const tTip = tip === 'infinite' ? null : tinf + thetaB * ratio(tip, m, Luse, hmk, L);
  const profile: { x: number; t: number }[] = [];
  const infinite: { x: number; t: number }[] = [];
  for (let i = 0; i <= 60; i++) {
    const x = (L * i) / 60;
    profile.push({ x, t: tinf + thetaB * ratio(tip, m, Luse, hmk, x) });
    infinite.push({ x, t: tinf + thetaB * Math.exp(-m * x) });
  }
  const gives = q >= 0 ? 'gives off' : 'takes in';
  const sizes = shape === 'pin' ? `P = πD = ${s4(P * 1000)} mm, Ac = πD²/4 = ${s4(Ac * 1e6)} mm²` : `P = 2(w + t) = ${s4(P * 1000)} mm, Ac = w·t = ${s4(Ac * 1e6)} mm²`;
  const lines = [
    `${sizes}; θb = Tb − T∞ = ${s4(thetaB)} K`,
    `m = √(hP ÷ kAc) = ${s4(m)} per m; √(hPkAc)·θb = ${s4(M)} W`,
  ];
  if (tip === 'infinite') {
    lines.push(`Infinitely long fin: q = √(hPkAc)·θb = ${s4(q)} W; θ/θb = e^(−mx)`);
    lines.push(`A real fin this thick acts as infinitely long when mL ≥ 2.65 (within 1%), that is L ≥ ${s4((2.65 / m) * 1000)} mm`);
  } else if (tip === 'convective') {
    lines.push(`mL = ${s4(mL)}, h ÷ mk = ${s4(hmk)}`);
    lines.push(`Convective tip: q = √(hPkAc)·θb × (sinh mL + (h/mk) cosh mL) ÷ (cosh mL + (h/mk) sinh mL) = ${s4(q)} W`);
  } else {
    lines.push(tip === 'corrected' ? `Corrected length Lc = L + Ac ÷ P = ${s4(Luse * 1000)} mm, so mLc = ${s4(mL)}` : `mL = ${s4(mL)}`);
    lines.push(`Insulated tip: q = √(hPkAc)·θb × tanh(m${tip === 'corrected' ? 'Lc' : 'L'}) = ${s4(M)} × ${s4(Math.tanh(mL))} = ${s4(q)} W`);
  }
  if (eta !== null) {
    lines.push(
      tip === 'convective'
        ? `Fin efficiency = q ÷ (h × (PL + Ac) × θb) = ${s4(eta * 100)}%`
        : `Fin efficiency = q ÷ (h × P${tip === 'corrected' ? 'Lc' : 'L'} × θb) = tanh(${s4(mL)}) ÷ ${s4(mL)} = ${s4(eta * 100)}%`,
    );
  } else {
    lines.push('Fin efficiency is not defined for an infinitely long fin (its surface is endless)');
  }
  lines.push(`Effectiveness = q ÷ (h × Ac × θb) = ${s4(effectiveness)}${effectiveness < 2 ? ' (below 2: this fin is hardly worth adding)' : ''}`);
  if (tTip !== null) lines.push(`Tip temperature T(L) = ${s4(tTip)} °C`);
  const answer =
    tip === 'infinite'
      ? `The fin ${gives} ${s4(Math.abs(q))} W as an infinitely long fin, effectiveness ${s4(effectiveness)}.`
      : `The fin ${gives} ${s4(Math.abs(q))} W, fin efficiency ${s4(eta! * 100)}%, effectiveness ${s4(effectiveness)}, tip at ${s4(tTip!)} °C.`;
  return { input, P, Ac, m, mL, M, Luse, q, eta, effectiveness, tTip, profile, infinite, lines, answer };
}
