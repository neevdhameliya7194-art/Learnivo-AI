/**
 * Star–delta (Y–Δ) transformation of resistors, and its classic use: the resistance of an
 * unbalanced bridge. Δ → Y: Ra = Rab·Rca/ΣR and so on; Y → Δ: Rab = (RaRb + RbRc + RcRa)/Rc and so
 * on. For the bridge (R1 A–C, R2 A–D, R3 C–B, R4 D–B, R5 C–D) the delta A–C–D becomes a star,
 * leaving series and parallel resistors; with a source the current in every resistor follows.
 * Resistances in ohms, voltage in volts. Deterministic, no AI.
 */

export type SdMode = 'd2y' | 'y2d' | 'bridge';

export const SD_MODES: { id: SdMode; name: string }[] = [
  { id: 'd2y', name: 'Delta to star' },
  { id: 'y2d', name: 'Star to delta' },
  { id: 'bridge', name: 'Unbalanced bridge' },
];

export interface SdInput {
  mode: SdMode;
  /** Δ → Y: Rab, Rbc, Rca. Y → Δ: Ra, Rb, Rc. Bridge: R1 to R5. */
  r: number[];
  /** Bridge supply voltage (0 = no source). */
  volts: number;
}

export interface SdBridge {
  /** Star from the delta A–C–D: arms at A, C and D. */
  starA: number;
  starC: number;
  starD: number;
  req: number;
  balanced: boolean;
  /** Currents in R1 to R5 (R5 from C to D), node voltages at C and D, total current; all 0 when volts = 0. */
  currents: number[];
  vc: number;
  vd: number;
  total: number;
}

export interface SdResult {
  input: SdInput;
  /** The three converted resistances (star arms a, b, c, or delta sides ab, bc, ca). */
  out: number[];
  bridge: SdBridge | null;
  steps: string[];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export const showSd = (x: number): string => {
  if (Math.abs(x) < 1e-12) return '0';
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${String(-v)}` : String(v);
};

export function parseStarDelta(mode: SdMode, texts: string[], voltsText: string): { values?: SdInput; error?: string } {
  const names = mode === 'd2y' ? ['Rab', 'Rbc', 'Rca'] : mode === 'y2d' ? ['Ra', 'Rb', 'Rc'] : ['R1', 'R2', 'R3', 'R4', 'R5'];
  const r: number[] = [];
  for (const [i, name] of names.entries()) {
    const t = (texts[i] ?? '').trim();
    if (!/^(\d+(\.\d+)?|\.\d+)$/.test(t) || Number(t) <= 0) return { error: `Type ${name} in ohms as a positive number, like 10.` };
    if (Number(t) > 1e9) return { error: `Use ${name} of at most 1,000,000,000 Ω.` };
    r.push(Number(t));
  }
  let volts = 0;
  if (mode === 'bridge') {
    const v = voltsText.trim();
    if (v !== '') {
      if (!/^(\d+(\.\d+)?|\.\d+)$/.test(v)) return { error: 'Type the supply voltage in volts as a number, like 12 (or leave it empty).' };
      volts = Number(v);
      if (volts > 1e6) return { error: 'Use a supply of at most 1,000,000 V.' };
    }
  }
  return { values: { mode, r, volts } };
}

export function deltaToStar(ab: number, bc: number, ca: number): [number, number, number] {
  const s = ab + bc + ca;
  return [(ab * ca) / s, (ab * bc) / s, (bc * ca) / s];
}

export function starToDelta(a: number, b: number, c: number): [number, number, number] {
  const p = a * b + b * c + c * a;
  return [p / c, p / a, p / b];
}

export function solveStarDelta(input: SdInput): SdResult {
  const { mode, r, volts } = input;
  const n = showSd;
  const steps: string[] = [];
  if (mode === 'd2y') {
    const [ab, bc, ca] = r as [number, number, number];
    const s = ab + bc + ca;
    const out = deltaToStar(ab, bc, ca);
    steps.push(`Sum of the delta: Rab + Rbc + Rca = ${n(ab)} + ${n(bc)} + ${n(ca)} = ${n(s)} Ω.`);
    steps.push(`Each star arm = product of the two delta sides that meet at its terminal ÷ the sum.`);
    steps.push(`Ra = Rab·Rca/ΣR = ${n(ab)} × ${n(ca)}/${n(s)} = ${n(out[0])} Ω.`);
    steps.push(`Rb = Rab·Rbc/ΣR = ${n(ab)} × ${n(bc)}/${n(s)} = ${n(out[1])} Ω.`);
    steps.push(`Rc = Rbc·Rca/ΣR = ${n(bc)} × ${n(ca)}/${n(s)} = ${n(out[2])} Ω.`);
    return { input, out, bridge: null, steps, answer: `Star: Ra = ${n(out[0])} Ω, Rb = ${n(out[1])} Ω, Rc = ${n(out[2])} Ω` };
  }
  if (mode === 'y2d') {
    const [a, b, c] = r as [number, number, number];
    const p = a * b + b * c + c * a;
    const out = starToDelta(a, b, c);
    steps.push(`Sum of products: RaRb + RbRc + RcRa = ${n(a * b)} + ${n(b * c)} + ${n(c * a)} = ${n(p)} Ω².`);
    steps.push('Each delta side = the sum of products ÷ the star arm opposite it.');
    steps.push(`Rab = ${n(p)}/Rc = ${n(p)}/${n(c)} = ${n(out[0])} Ω.`);
    steps.push(`Rbc = ${n(p)}/Ra = ${n(p)}/${n(a)} = ${n(out[1])} Ω.`);
    steps.push(`Rca = ${n(p)}/Rb = ${n(p)}/${n(b)} = ${n(out[2])} Ω.`);
    return { input, out, bridge: null, steps, answer: `Delta: Rab = ${n(out[0])} Ω, Rbc = ${n(out[1])} Ω, Rca = ${n(out[2])} Ω` };
  }
  const [r1, r2, r3, r4, r5] = r as [number, number, number, number, number];
  // The delta A–C–D has sides R1 (A–C), R5 (C–D) and R2 (D–A).
  const s = r1 + r2 + r5;
  const starA = (r1 * r2) / s;
  const starC = (r1 * r5) / s;
  const starD = (r2 * r5) / s;
  const upper = starC + r3;
  const lower = starD + r4;
  const par = (upper * lower) / (upper + lower);
  const req = starA + par;
  const balanced = Math.abs(r1 * r4 - r2 * r3) <= 1e-12 * Math.max(r1 * r4, r2 * r3);
  steps.push(`Balance check: R1·R4 = ${n(r1 * r4)} and R2·R3 = ${n(r2 * r3)}${balanced ? ', equal, so the bridge is balanced and no current flows in R5.' : ', not equal, so the bridge is unbalanced and R5 carries current.'}`);
  steps.push(`Turn the delta A–C–D (R1, R5, R2; sum ${n(s)} Ω) into a star: at A ${n(r1)} × ${n(r2)}/${n(s)} = ${n(starA)} Ω, at C ${n(r1)} × ${n(r5)}/${n(s)} = ${n(starC)} Ω, at D ${n(r2)} × ${n(r5)}/${n(s)} = ${n(starD)} Ω.`);
  steps.push(`Now the C path is ${n(starC)} + R3 = ${n(upper)} Ω and the D path is ${n(starD)} + R4 = ${n(lower)} Ω, in parallel: ${n(upper)} × ${n(lower)}/${n(upper + lower)} = ${n(par)} Ω.`);
  steps.push(`R_AB = ${n(starA)} + ${n(par)} = ${n(req)} Ω.`);
  let currents = [0, 0, 0, 0, 0];
  let vc = 0;
  let vd = 0;
  let total = 0;
  if (volts > 0) {
    total = volts / req;
    const ic = (total * lower) / (upper + lower);
    const id = total - ic;
    vc = ic * r3;
    vd = id * r4;
    currents = [(volts - vc) / r1, (volts - vd) / r2, vc / r3, vd / r4, (vc - vd) / r5];
    steps.push(`With ${n(volts)} V across A–B: total current I = ${n(volts)}/${n(req)} = ${n(total)} A; it splits ${n(ic)} A through the C path and ${n(id)} A through the D path.`);
    steps.push(`Taking B as 0 V: V_C = ${n(ic)} × R3 = ${n(vc)} V and V_D = ${n(id)} × R4 = ${n(vd)} V.`);
    steps.push(`Back in the real circuit: I1 = (V − V_C)/R1 = ${n(currents[0]!)} A, I2 = ${n(currents[1]!)} A, I3 = ${n(currents[2]!)} A, I4 = ${n(currents[3]!)} A, and I5 = (V_C − V_D)/R5 = ${n(currents[4]!)} A ${currents[4]! >= 0 ? 'from C to D' : 'from D to C'}.`);
  }
  const answer = `R_AB = ${n(req)} Ω${volts > 0 ? `; I = ${n(total)} A, and ${n(Math.abs(currents[4]!))} A flows in R5` : ''}${balanced ? ' (balanced bridge)' : ''}`;
  return { input, out: [starA, starC, starD], bridge: { starA, starC, starD, req, balanced, currents, vc, vd, total }, steps, answer };
}
