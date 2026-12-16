/**
 * Friction clutches: single plate, multi-plate and cone. The friction torque under the two usual
 * assumptions (uniform pressure for a new clutch, uniform wear for a worn one), the friction radius,
 * the pressure on the lining and the power at a given speed. Deterministic, no AI.
 */

export interface ClutchInput {
  /** Outer and inner diameters of the friction surface, mm. */
  dOut: number;
  dIn: number;
  /** Axial force pressing the surfaces together, N. */
  w: number;
  mu: number;
  /** Number of pairs of contact surfaces (2 for a single plate with both sides working). */
  n: number;
  /** Semi-cone angle, degrees (90 = a flat plate). */
  alpha: number;
  /** Speed, rpm. */
  rpm: number;
}

export interface ClutchTheory {
  /** Friction (effective) radius, mm. */
  radius: number;
  /** Torque, N·m. */
  torque: number;
  /** Power, kW. */
  power: number;
  /** Largest and smallest normal pressure on the lining, N/mm² (MPa). */
  pMax: number;
  pMin: number;
}

export interface ClutchResult {
  input: ClutchInput;
  pressure: ClutchTheory;
  wear: ClutchTheory;
  /** Uniform-wear constant C = p·r, N/mm. */
  c: number;
  /** Width of the friction face along the surface, mm. */
  face: number;
  /** Torque under uniform pressure ÷ torque under uniform wear (always ≥ 1). */
  ratio: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showClutch = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseClutch(dOut: string, dIn: string, w: string, mu: string, n: string, alpha: string, rpm: string): { values?: ClutchInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [dOut, 'the outer diameter (mm)', 10, 3000],
    [dIn, 'the inner diameter (mm)', 0, 3000],
    [w, 'the axial force (N)', 1, 10000000],
    [mu, 'the coefficient of friction μ', 0.01, 1],
    [n, 'the number of contact surfaces', 1, 40],
    [alpha, 'the semi-cone angle (degrees)', 5, 90],
    [rpm, 'the speed (rpm)', 0, 50000],
  ];
  const vals: number[] = [];
  for (const [text, what, lo, hi] of fields) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    vals.push(r.value!);
  }
  const [a, b, ww, m, nn, al, sp] = vals as [number, number, number, number, number, number, number];
  if (!Number.isInteger(nn)) return { error: 'The number of contact surfaces must be a whole number.' };
  if (b >= a) return { error: 'The inner diameter must be smaller than the outer diameter.' };
  if (b === 0) return { error: 'Give an inner diameter above 0: under uniform wear the pressure at the centre would be infinite.' };
  return { values: { dOut: a, dIn: b, w: ww, mu: m, n: nn, alpha: al, rpm: sp } };
}

export function solveClutch(input: ClutchInput): ClutchResult {
  const { dOut, dIn, w, mu, n, alpha, rpm } = input;
  const R = dOut / 2;
  const r = dIn / 2;
  const sinA = Math.sin((alpha * Math.PI) / 180);
  const cone = alpha < 90;
  const omega = (2 * Math.PI * rpm) / 60;
  // Uniform pressure: p = W / π(R² − r²) everywhere, friction radius (2/3)(R³ − r³)/(R² − r²).
  const pU = w / (Math.PI * (R * R - r * r));
  const rfU = ((2 / 3) * (R ** 3 - r ** 3)) / (R * R - r * r);
  const tU = (n * mu * w * rfU) / sinA / 1000;
  // Uniform wear: p·r = C, W = 2πC(R − r), friction radius (R + r)/2.
  const c = w / (2 * Math.PI * (R - r));
  const rfW = (R + r) / 2;
  const tW = (n * mu * w * rfW) / sinA / 1000;
  const pressure: ClutchTheory = { radius: rfU, torque: tU, power: (tU * omega) / 1000, pMax: pU, pMin: pU };
  const wear: ClutchTheory = { radius: rfW, torque: tW, power: (tW * omega) / 1000, pMax: c / r, pMin: c / R };
  const face = (R - r) / sinA;
  const ratio = tU / tW;
  const k = cone ? ` ÷ sin ${s4(alpha)}°` : '';
  const lines = [
    `R = ${s4(R)} mm, r = ${s4(r)} mm, ${n} pair${n === 1 ? '' : 's'} of contact surfaces${cone ? `, semi-cone angle ${s4(alpha)}° (sin α = ${s4(sinA)}), face width b = (R − r)/sin α = ${s4(face)} mm` : ''}`,
    `Uniform pressure (new clutch): p = W/π(R² − r²) = ${s4(w)}/π(${s4(R)}² − ${s4(r)}²) = ${s4(pU)} N/mm²`,
    `Friction radius (2/3)(R³ − r³)/(R² − r²) = ${s4(rfU)} mm, so T = nμW·Rf${k} = ${n} × ${s4(mu)} × ${s4(w)} × ${s4(rfU)}${k} = ${s4(tU)} N·m`,
    `Uniform wear (worn clutch): p·r = C = W/2π(R − r) = ${s4(c)} N/mm; largest pressure at the inner edge C/r = ${s4(c / r)} N/mm², least at the outer edge C/R = ${s4(c / R)} N/mm²`,
    `Friction radius (R + r)/2 = ${s4(rfW)} mm, so T = ${n} × ${s4(mu)} × ${s4(w)} × ${s4(rfW)}${k} = ${s4(tW)} N·m`,
    rpm > 0
      ? `Power P = 2πNT/60 at ${s4(rpm)} rpm: ${s4(pressure.power)} kW (uniform pressure), ${s4(wear.power)} kW (uniform wear)`
      : 'Speed 0: no power is transmitted, but the torques above still hold when the clutch starts to slip.',
    `Uniform pressure gives ${s4((ratio - 1) * 100)}% more torque; designers use uniform wear because it is the safer (lower) value for a clutch in service`,
  ];
  const answer = `Uniform wear: T = ${s4(tW)} N·m${rpm > 0 ? `, ${s4(wear.power)} kW` : ''}; uniform pressure: T = ${s4(tU)} N·m${rpm > 0 ? `, ${s4(pressure.power)} kW` : ''}.`;
  return { input, pressure, wear, c, face, ratio, lines, answer };
}
