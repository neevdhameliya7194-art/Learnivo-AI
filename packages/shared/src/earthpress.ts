/**
 * Earth pressure on a retaining wall by Rankine's theory: smooth vertical wall, level dry sand or
 * gravel behind it, a uniform load on the surface and a water table. Gives the pressure diagram,
 * the total thrust and where it acts. Deterministic, no AI.
 */

export const EARTH_WATER = 9.81;

export type EarthState = 'active' | 'rest' | 'passive';
export const EARTH_STATES: { id: EarthState; name: string; about: string }[] = [
  { id: 'active', name: 'Active', about: 'the wall moves away from the soil a little' },
  { id: 'rest', name: 'At rest', about: 'the wall does not move at all' },
  { id: 'passive', name: 'Passive', about: 'the wall is pushed into the soil' },
];

export interface EarthInput {
  state: EarthState;
  /** Wall height, m. */
  height: number;
  /** Friction angle of the soil, degrees. */
  phi: number;
  /** Unit weight above the water table, kN/m³. */
  gamma: number;
  /** Load on the surface, kPa. */
  surcharge: number;
  /** Depth of the water table behind the wall, m, or null for none. */
  water: number | null;
  /** Saturated unit weight, kN/m³; used below the water table. */
  gammaSat: number;
}

export interface EarthPart {
  /** What causes it. */
  name: string;
  /** Force on 1 m of wall, kN. */
  force: number;
  /** Height of its line of action above the base, m. */
  arm: number;
}

export interface EarthResult {
  input: EarthInput;
  k: number;
  /** Depth, effective vertical stress, soil pressure on the wall, water pressure; all in kPa. */
  points: { z: number; vertical: number; soil: number; water: number }[];
  parts: EarthPart[];
  /** kN per metre of wall. */
  thrust: number;
  /** Height of the resultant above the base, m. */
  arm: number;
  /** Moment about the base, kN·m per metre. */
  moment: number;
  lines: string[];
  answer: string;
}

export const showEarth = (x: number): string => (Math.abs(x) < 1e-9 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
const s4 = showEarth;
const sine = (deg: number) => Math.sin((deg * Math.PI) / 180);

/** Rankine's coefficients, and Jaky's 1 − sin φ for soil at rest. */
export function earthK(state: EarthState, phi: number): number {
  const s = sine(phi);
  return state === 'active' ? (1 - s) / (1 + s) : state === 'passive' ? (1 + s) / (1 - s) : 1 - s;
}

export function parseEarth(f: { state: EarthState; height: string; phi: string; gamma: string; surcharge: string; water: string; gammaSat: string }): { values?: EarthInput; error?: string } {
  const num = (t: string) => Number(t.trim() || NaN);
  const [height, phi, gamma] = [num(f.height), num(f.phi), num(f.gamma)];
  if (!(height >= 0.5 && height <= 30)) return { error: 'The wall must be 0.5 to 30 m high.' };
  if (!(phi >= 10 && phi <= 50)) return { error: 'The friction angle must be 10° to 50°.' };
  if (!(gamma >= 10 && gamma <= 25)) return { error: 'The unit weight must be 10 to 25 kN/m³.' };
  const surcharge = f.surcharge.trim() ? num(f.surcharge) : 0;
  if (!(surcharge >= 0 && surcharge <= 500)) return { error: 'The surface load must be 0 to 500 kPa.' };
  if (!f.water.trim()) return { values: { state: f.state, height, phi, gamma, surcharge, water: null, gammaSat: gamma } };
  const water = num(f.water);
  if (!(water >= 0 && water < height)) return { error: `The water table must be 0 or more and less than ${s4(height)} m deep. Leave it empty for dry soil.` };
  const gammaSat = num(f.gammaSat);
  if (!(gammaSat >= gamma && gammaSat <= 26)) return { error: `The saturated unit weight must be from ${s4(gamma)} to 26 kN/m³.` };
  return { values: { state: f.state, height, phi, gamma, surcharge, water, gammaSat } };
}

export function solveEarth(input: EarthInput): EarthResult {
  const { state, height: H, phi, gamma, surcharge: q, water, gammaSat } = input;
  const k = earthK(state, phi);
  const dry = water ?? H;
  const wet = H - dry;
  const buoyant = gammaSat - EARTH_WATER;
  const depths = [...new Set([0, dry, H])];
  const points = depths.map((z) => {
    const vertical = q + gamma * Math.min(z, dry) + buoyant * Math.max(0, z - dry);
    return { z, vertical, soil: k * vertical, water: EARTH_WATER * Math.max(0, z - dry) };
  });
  const parts: EarthPart[] = [
    { name: 'the surface load', force: k * q * H, arm: H / 2 },
    { name: wet ? 'the soil above the water' : 'the soil', force: (k * gamma * dry * dry) / 2, arm: wet + dry / 3 },
    { name: 'the weight of that soil on the part below', force: k * gamma * dry * wet, arm: wet / 2 },
    { name: 'the soil under water', force: (k * buoyant * wet * wet) / 2, arm: wet / 3 },
    { name: 'the water', force: (EARTH_WATER * wet * wet) / 2, arm: wet / 3 },
  ].filter((p) => p.force > 0);
  const thrust = parts.reduce((s, p) => s + p.force, 0);
  const moment = parts.reduce((s, p) => s + p.force * p.arm, 0);
  const arm = moment / thrust;
  const sin = s4(sine(phi));
  const last = points[points.length - 1]!;
  const drained = wet ? (k * gamma * H * H) / 2 + k * q * H : null;
  return {
    input,
    k,
    points,
    parts,
    thrust,
    arm,
    moment,
    lines: [
      state === 'active' ? `Ka = (1 − sin φ) ÷ (1 + sin φ) = (1 − ${sin}) ÷ (1 + ${sin}) = ${s4(k)}.` : state === 'passive' ? `Kp = (1 + sin φ) ÷ (1 − sin φ) = (1 + ${sin}) ÷ (1 − ${sin}) = ${s4(k)}.` : `K0 = 1 − sin φ = 1 − ${sin} = ${s4(k)} (Jaky).`,
      `At the base: effective vertical stress ${s4(last.vertical)} kPa, so soil pressure ${s4(k)} × ${s4(last.vertical)} = ${s4(last.soil)} kPa${wet ? `, plus water ${s4(EARTH_WATER)} × ${s4(wet)} = ${s4(last.water)} kPa` : ''}.`,
      ...parts.map((p) => `Force from ${p.name}: ${s4(p.force)} kN/m, acting ${s4(p.arm)} m above the base.`),
      `Total ${s4(thrust)} kN/m. Moments about the base add up to ${s4(moment)} kN·m/m, so the thrust acts ${s4(moment)} ÷ ${s4(thrust)} = ${s4(arm)} m up.`,
      ...(drained === null || state === 'passive' ? [] : [`With the same soil fully drained it would be ${s4(drained)} kN/m. That is why walls have weep holes.`]),
    ],
    answer: `The ${state === 'rest' ? 'at-rest' : state} thrust is ${s4(thrust)} kN on each metre of wall, acting ${s4(arm)} m above the base.`,
  };
}
