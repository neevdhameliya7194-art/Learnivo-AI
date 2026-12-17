/**
 * Stability of floating bodies: the metacentric height GM.
 * A uniform rectangular block or an upright solid cylinder floats with draft d = H × S_body ÷ S_liquid.
 * KB = d/2, BM = I ÷ V (I of the waterplane about the tilt axis, V the displaced volume),
 * GM = KB + BM − KG; stable when GM > 0. The inclining (tilting) test gives
 * GM = w x ÷ (W tan θ) from moving a weight w across the deck. Deterministic, no AI.
 */

export type MetaKind = 'block' | 'cylinder' | 'test';

export interface MetaFields {
  /** Block: width (m), cylinder: diameter (m), test: total weight W (kN). */
  a: string;
  /** Block: length (m), test: moved weight w (kN); unused for a cylinder. */
  b: string;
  /** Block or cylinder: height H (m), test: distance moved x (m). */
  c: string;
  /** Specific gravity of the body (block or cylinder). */
  sb: string;
  /** Specific gravity of the liquid (block or cylinder). */
  sl: string;
  /** Height of G above the base (m); blank means H/2 for a uniform body. */
  kg: string;
  /** Heel angle (block, cylinder) or measured tilt (test), degrees. */
  angle: string;
}

export interface MetaInput {
  kind: MetaKind;
  a: number;
  b: number;
  c: number;
  sb: number;
  sl: number;
  /** null: uniform body, G at H/2. */
  kg: number | null;
  angle: number;
}

export interface MetaResult {
  input: MetaInput;
  /** Draft (depth immersed), m; 0 in the test. */
  draft: number;
  /** Displaced volume, m³; 0 in the test. */
  volume: number;
  /** Weight of the body, kN. */
  weight: number;
  kb: number;
  kgValue: number;
  /** Least second moment of area of the waterplane, m⁴. */
  inertia: number;
  bm: number;
  /** Height of the metacentre above the base, m. */
  km: number;
  gm: number;
  stability: 'stable' | 'unstable' | 'neutral';
  /** Righting moment W GM sin θ at the heel angle, kN·m (negative overturns). */
  moment: number;
  lines: string[];
  answer: string;
}

export const G_META = 9.81;
const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showMeta = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseMetacentre(kind: MetaKind, f: MetaFields): { values?: MetaInput; error?: string } {
  if (kind === 'test') {
    const W = num(f.a, 'the total weight W (kN)', 0.001, 1e7);
    if (W.error) return { error: W.error };
    const w = num(f.b, 'the moved weight w (kN)', 0.001, 1e6);
    if (w.error) return { error: w.error };
    if (w.value! >= W.value!) return { error: 'The moved weight must be less than the total weight.' };
    const x = num(f.c, 'the distance moved x (m)', 0.001, 1000);
    if (x.error) return { error: x.error };
    const t = num(f.angle, 'the tilt (degrees)', 0.1, 30);
    if (t.error) return { error: t.error };
    return { values: { kind, a: W.value!, b: w.value!, c: x.value!, sb: 0, sl: 0, kg: null, angle: t.value! } };
  }
  const a = num(f.a, kind === 'block' ? 'the width (m)' : 'the diameter (m)', 0.001, 1000);
  if (a.error) return { error: a.error };
  let b = 0;
  if (kind === 'block') {
    const l = num(f.b, 'the length (m)', 0.001, 1000);
    if (l.error) return { error: l.error };
    b = l.value!;
  }
  const h = num(f.c, 'the height (m)', 0.001, 1000);
  if (h.error) return { error: h.error };
  const sb = num(f.sb, 'the specific gravity of the body', 0.001, 30);
  if (sb.error) return { error: sb.error };
  const sl = num(f.sl, 'the specific gravity of the liquid', 0.01, 30);
  if (sl.error) return { error: sl.error };
  if (sb.value! >= sl.value!) return { error: 'A body as dense as the liquid or denser does not float: make it lighter than the liquid.' };
  let kg: number | null = null;
  if (f.kg.trim()) {
    const g = num(f.kg, 'KG, the height of G above the base (m)', 0, h.value!);
    if (g.error) return { error: g.error };
    kg = g.value!;
  }
  const t = num(f.angle, 'the heel angle (degrees)', 0, 30);
  if (t.error) return { error: t.error };
  return { values: { kind, a: a.value!, b, c: h.value!, sb: sb.value!, sl: sl.value!, kg, angle: t.value! } };
}

function verdict(gm: number): MetaResult['stability'] {
  if (Math.abs(gm) < 1e-9) return 'neutral';
  return gm > 0 ? 'stable' : 'unstable';
}

const WORDS: Record<MetaResult['stability'], string> = {
  stable: 'stable (the metacentre is above the centre of gravity)',
  unstable: 'unstable (the metacentre is below the centre of gravity, so it capsizes)',
  neutral: 'neutral equilibrium (the metacentre is at the centre of gravity)',
};

export function solveMetacentre(input: MetaInput): MetaResult {
  const { kind, a, b, c, sb, sl, angle } = input;
  const rad = (angle * Math.PI) / 180;
  if (kind === 'test') {
    const W = a;
    const gm = (b * c) / (W * Math.tan(rad));
    const stability = verdict(gm);
    const moment = W * gm * Math.sin(rad);
    const lines = [
      `Moving w = ${s4(b)} kN through x = ${s4(c)} m makes an upsetting moment w x = ${s4(b * c)} kN·m`,
      `At equilibrium it equals the righting moment W GM tan θ = ${s4(W)} × GM × tan ${s4(angle)}° (tan θ = ${s4(Math.tan(rad))})`,
      `GM = w x ÷ (W tan θ) = ${s4(b * c)} ÷ ${s4(W * Math.tan(rad))} = ${s4(gm)} m`,
      `Righting moment at ${s4(angle)}°: W GM sin θ = ${s4(moment)} kN·m`,
    ];
    return {
      input, draft: 0, volume: 0, weight: W, kb: 0, kgValue: 0, inertia: 0, bm: 0, km: 0, gm, stability, moment, lines,
      answer: `GM = ${s4(gm)} m from the tilting test: ${WORDS[stability]}.`,
    };
  }
  const H = c;
  const draft = (H * sb) / sl;
  const area = kind === 'block' ? a * b : (Math.PI / 4) * a * a;
  const volume = area * draft;
  const weight = (sl * 1000 * G_META * volume) / 1000;
  const short = kind === 'block' ? Math.min(a, b) : a;
  const long = kind === 'block' ? Math.max(a, b) : a;
  const inertia = kind === 'block' ? (long * short ** 3) / 12 : (Math.PI * a ** 4) / 64;
  const bm = inertia / volume;
  const kb = draft / 2;
  const kgValue = input.kg ?? H / 2;
  const km = kb + bm;
  const gm = km - kgValue;
  const stability = verdict(gm);
  const moment = weight * gm * Math.sin(rad);
  const lines = [
    `Weight = buoyancy: ${s4(sb)} × H = ${s4(sl)} × d, so the draft d = ${s4(H)} × ${s4(sb)} ÷ ${s4(sl)} = ${s4(draft)} m`,
    kind === 'block'
      ? `Displaced volume V = ${s4(a)} × ${s4(b)} × ${s4(draft)} = ${s4(volume)} m³, weight ${s4(weight)} kN`
      : `Displaced volume V = π/4 × ${s4(a)}² × ${s4(draft)} = ${s4(volume)} m³, weight ${s4(weight)} kN`,
    kind === 'block'
      ? `Tilting about the long side (the smaller I): I = L B³/12 = ${s4(long)} × ${s4(short)}³ ÷ 12 = ${s4(inertia)} m⁴`
      : `I of the circular waterplane = π D⁴/64 = π × ${s4(a)}⁴ ÷ 64 = ${s4(inertia)} m⁴`,
    `BM = I ÷ V = ${s4(inertia)} ÷ ${s4(volume)} = ${s4(bm)} m`,
    `KB = d/2 = ${s4(kb)} m; KG = ${input.kg === null ? `H/2 = ${s4(kgValue)} m (uniform body)` : `${s4(kgValue)} m (given)`}`,
    `GM = KB + BM − KG = ${s4(kb)} + ${s4(bm)} − ${s4(kgValue)} = ${s4(gm)} m`,
    `Righting moment at ${s4(angle)}°: W GM sin θ = ${s4(moment)} kN·m${moment < -5e-10 ? ' (it overturns)' : ''}`,
  ];
  return {
    input, draft, volume, weight, kb, kgValue, inertia, bm, km, gm, stability, moment, lines,
    answer: `GM = ${s4(gm)} m: ${WORDS[stability]}.`,
  };
}
