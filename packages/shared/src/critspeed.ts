/**
 * Critical (whirling) speed of a shaft on two end bearings with discs on it.
 *   influence coefficient δ(x, a): sag at x for 1 N at a on a simply supported beam;
 *   Rayleigh:  ω² = g Σ m·y / Σ m·y², y = static sag under all discs (a little high);
 *   Dunkerley: 1/ω² = Σ 1/ω_i² with each disc alone (a little low); the shaft's own mass is
 *              one more term, ω_s² = π⁴EI / (ρ A L⁴);
 *   exact for a weightless shaft: 1/ω² is the largest eigenvalue of the matrix δ_ij·m_j.
 * SI inside, mm and rpm outside. Deterministic, no AI.
 */

export const CRITSPEED_LIMITS = { loads: 4, g: 9.81, density: 7850 } as const;

export interface CritSpeedInput {
  /** Diameter in mm, span in m, Young's modulus in GPa, running speed in rpm. */
  diameter: number;
  span: number;
  modulus: number;
  speed: number;
  discs: { mass: number; at: number }[];
}

export interface CritSpeedResult {
  input: CritSpeedInput;
  /** EI, N·m². */
  stiffness: number;
  /** Static sag under each disc with all discs on, mm, and with that disc alone. */
  sag: number[];
  alone: { sag: number; rpm: number }[];
  exact: number;
  rayleigh: number;
  dunkerley: number;
  /** The bare shaft, rpm, and Dunkerley with the shaft's own mass added. */
  bare: number;
  withShaft: number;
  /** Speeds to keep out of, rpm: 0.8 × the lowest estimate to 1.2 × the highest. */
  band: [number, number];
  verdict: 'below' | 'close' | 'above';
  answer: string;
}

export interface CritSpeedFields {
  diameter: string;
  span: string;
  modulus: string;
  speed: string;
  discs: string;
}

export const CRITSPEED_EXAMPLES: { label: string; fields: CritSpeedFields }[] = [
  { label: 'One disc in the middle', fields: { diameter: '25', span: '1', modulus: '200', speed: '600', discs: '20@0.5' } },
  { label: 'Two pulleys', fields: { diameter: '40', span: '1.2', modulus: '200', speed: '1500', discs: '30@0.3 50@0.8' } },
  { label: 'Three discs', fields: { diameter: '60', span: '2', modulus: '200', speed: '3000', discs: '40@0.5 60@1 40@1.5' } },
];

/** Four significant figures. */
export function fmtCritSpeed(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function parseCritSpeed(f: CritSpeedFields): { values?: CritSpeedInput; error?: string } {
  const read = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const [diameter, span, modulus, speed] = [f.diameter, f.span, f.modulus, f.speed].map(read) as [number, number, number, number];
  if (!(diameter >= 1 && diameter <= 1000)) return { error: 'The diameter is 1 to 1000 mm.' };
  if (!(span >= 0.05 && span <= 20)) return { error: 'The length between the bearings is 0.05 to 20 m.' };
  if (!(modulus >= 1 && modulus <= 1000)) return { error: 'Young’s modulus is 1 to 1000 GPa (steel: about 200).' };
  if (!(speed >= 0 && speed <= 200000)) return { error: 'The running speed is 0 to 200000 rpm.' };
  const words = f.discs.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 1 || words.length > CRITSPEED_LIMITS.loads) return { error: `Type 1 to ${CRITSPEED_LIMITS.loads} discs as kg@m, such as 30@0.3 50@0.8.` };
  const discs: { mass: number; at: number }[] = [];
  for (const w of words) {
    const [m, a, more] = w.split('@');
    const [mass, at] = [read(m ?? ''), read(a ?? '')];
    if (more !== undefined || Number.isNaN(mass) || Number.isNaN(at)) return { error: `"${w}" is not a disc. Write its mass in kg, @ and its place in m, such as 30@0.3.` };
    if (!(mass >= 0.1 && mass <= 10000)) return { error: 'Each disc has 0.1 to 10000 kg.' };
    if (!(at > 0 && at < span)) return { error: `The disc at ${a} m is not between the bearings (0 to ${span} m).` };
    if (discs.some((d) => d.at === at)) return { error: `Two discs sit at ${a} m. Add their masses into one.` };
    discs.push({ mass, at });
  }
  discs.sort((p, q) => p.at - q.at);
  return { values: { diameter, span, modulus, speed, discs } };
}

/** Sag at x, in m, for 1 N at a on a beam of length L with bending stiffness EI. */
export function shaftInfluence(x: number, a: number, L: number, EI: number): number {
  if (x > a) return shaftInfluence(a, x, L, EI);
  const b = L - a;
  return (b * x * (L * L - b * b - x * x)) / (6 * L * EI);
}

export function solveCritSpeed(input: CritSpeedInput): CritSpeedResult {
  const { diameter, span: L, modulus, speed, discs } = input;
  const g = CRITSPEED_LIMITS.g;
  const d = diameter / 1000;
  const EI = (modulus * 1e9 * Math.PI * d ** 4) / 64;
  const rpm = (w2: number) => (60 * Math.sqrt(w2)) / (2 * Math.PI);
  const delta = discs.map((p) => discs.map((q) => shaftInfluence(p.at, q.at, L, EI)));
  const y = delta.map((row) => row.reduce((s, v, j) => s + v * discs[j]!.mass * g, 0));
  const rayleigh = rpm((g * discs.reduce((s, p, i) => s + p.mass * y[i]!, 0)) / discs.reduce((s, p, i) => s + p.mass * y[i]! ** 2, 0));
  const inverse = discs.reduce((s, p, i) => s + p.mass * delta[i]![i]!, 0);

  // Largest eigenvalue of δ·m by power iteration: every entry is positive, so it always settles.
  let v = discs.map(() => 1);
  let lambda = 0;
  for (let k = 0; k < 400; k++) {
    const next = delta.map((row) => row.reduce((s, c, j) => s + c * discs[j]!.mass * v[j]!, 0));
    lambda = Math.max(...next);
    v = next.map((q) => q / lambda);
  }
  const area = (Math.PI * d * d) / 4;
  const bare2 = (Math.PI ** 4 * EI) / (CRITSPEED_LIMITS.density * area * L ** 4);
  const [exact, dunkerley, withShaft] = [rpm(1 / lambda), rpm(1 / inverse), rpm(1 / (inverse + 1 / bare2))];
  const band: [number, number] = [0.8 * withShaft, 1.2 * rayleigh];
  const verdict = speed < band[0] ? 'below' : speed > band[1] ? 'above' : 'close';
  const f = fmtCritSpeed;
  const methods = discs.length === 1 ? 'With one disc all methods agree.' : `Dunkerley gives ${f(dunkerley)} rpm (low side) and Rayleigh ${f(rayleigh)} rpm (high side).`;
  return {
    input,
    stiffness: EI,
    sag: y.map((q) => q * 1000),
    alone: discs.map((p, i) => ({ sag: 1000 * delta[i]![i]! * p.mass * g, rpm: rpm(1 / (delta[i]![i]! * p.mass)) })),
    exact,
    rayleigh,
    dunkerley,
    bare: rpm(bare2),
    withShaft,
    band,
    verdict,
    answer: `The first critical speed is ${f(exact)} rpm. ${methods}`,
  };
}
