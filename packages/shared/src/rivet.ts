/**
 * Riveted joints: the strength of a lap or butt joint over one pitch length in tearing of the plate,
 * shearing of the rivets and crushing of the plate or rivets, the weakest of the three, the efficiency
 * against the solid plate, the pitch that balances tearing against the weaker of the other two, and
 * Unwin's rule for the rivet diameter. Deterministic, no AI.
 */

export interface RivetInput {
  /** Plate thickness, mm. */
  t: number;
  /** Rivet (hole) diameter, mm. */
  d: number;
  /** Pitch, mm. */
  p: number;
  /** Rivets in one pitch length (one per row). */
  n: number;
  /** Shear planes per rivet: 1 (single shear), 2 (double shear) or 1.875 (double shear by the Indian Boiler Regulations). */
  k: number;
  /** Permissible (or ultimate) tensile, shear and crushing stresses, N/mm² (MPa). */
  sigmaT: number;
  tau: number;
  sigmaC: number;
}

export type RivetMode = 'tearing' | 'shearing' | 'crushing';

export interface RivetResult {
  input: RivetInput;
  /** Resistances over one pitch length, N. */
  tearing: number;
  shearing: number;
  crushing: number;
  /** Strength of the solid plate over one pitch length, N. */
  solid: number;
  /** Strength of the joint (least of the three), N, and the modes that give it. */
  strength: number;
  modes: RivetMode[];
  /** Efficiency, %. */
  efficiency: number;
  /** Pitch at which tearing equals the weaker of shearing and crushing, mm. */
  balancedPitch: number;
  /** Unwin's rule d = 6√t, mm. */
  unwin: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showRivet = s4;
const kN = (x: number) => `${s4(x / 1000)} kN`;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim();
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${lo} and ${hi}.` };
  return { value: v };
}

export function parseRivet(t: string, d: string, p: string, n: string, k: string, sigmaT: string, tau: string, sigmaC: string): { values?: RivetInput; error?: string } {
  const fields: [string, string, number, number][] = [
    [t, 'the plate thickness (mm)', 0.5, 200],
    [d, 'the rivet diameter (mm)', 1, 200],
    [p, 'the pitch (mm)', 1, 2000],
    [n, 'the rivets per pitch length', 1, 10],
    [k, 'the shear planes per rivet', 1, 2],
    [sigmaT, 'the tensile stress (N/mm²)', 1, 5000],
    [tau, 'the shear stress (N/mm²)', 1, 5000],
    [sigmaC, 'the crushing stress (N/mm²)', 1, 5000],
  ];
  const vals: number[] = [];
  for (const [text, what, lo, hi] of fields) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    vals.push(r.value!);
  }
  const [tt, dd, pp, nn, kk, st, ta, sc] = vals as [number, number, number, number, number, number, number, number];
  if (!Number.isInteger(nn)) return { error: 'The rivets per pitch length must be a whole number.' };
  if (kk !== 1 && kk !== 2 && kk !== 1.875) return { error: 'Use 1 shear plane (lap joint or single-strap butt joint), 2 (double-strap butt joint) or 1.875 (double shear by the Indian Boiler Regulations).' };
  if (pp <= dd) return { error: 'The pitch must be larger than the rivet diameter, or the holes would overlap.' };
  return { values: { t: tt, d: dd, p: pp, n: nn, k: kk, sigmaT: st, tau: ta, sigmaC: sc } };
}

export function solveRivet(input: RivetInput): RivetResult {
  const { t, d, p, n, k, sigmaT, tau, sigmaC } = input;
  const area = (Math.PI / 4) * d * d;
  const tearing = (p - d) * t * sigmaT;
  const shearing = n * k * area * tau;
  const crushing = n * d * t * sigmaC;
  const solid = p * t * sigmaT;
  const strength = Math.min(tearing, shearing, crushing);
  const near = (x: number) => Math.abs(x - strength) <= 1e-9 * strength;
  const modes: RivetMode[] = [];
  if (near(tearing)) modes.push('tearing');
  if (near(shearing)) modes.push('shearing');
  if (near(crushing)) modes.push('crushing');
  const efficiency = (strength / solid) * 100;
  const other = Math.min(shearing, crushing);
  const balancedPitch = d + other / (t * sigmaT);
  const unwin = 6 * Math.sqrt(t);
  const shearWord = k === 1 ? 'single shear' : k === 2 ? 'double shear' : 'double shear taken as 1.875 × single (Indian Boiler Regulations)';
  const nWord = `${n} rivet${n === 1 ? '' : 's'}`;
  const modeText = modes.length === 1 ? `${modes[0]}` : `${modes.slice(0, -1).join(', ')} and ${modes[modes.length - 1]} together`;
  const lines = [
    `One pitch length p = ${s4(p)} mm of plate t = ${s4(t)} mm thick holds ${nWord} of diameter d = ${s4(d)} mm, ${n === 1 ? 'in' : 'each in'} ${shearWord}`,
    `Tearing of the plate between holes of one row: Pt = (p − d)·t·σt = (${s4(p)} − ${s4(d)}) × ${s4(t)} × ${s4(sigmaT)} = ${kN(tearing)}`,
    `Shearing of the rivets: Ps = n × ${s4(k)} × (π/4)d²·τ = ${n} × ${s4(k)} × ${s4(area)} × ${s4(tau)} = ${kN(shearing)}`,
    `Crushing of the plate or rivets: Pc = n·d·t·σc = ${n} × ${s4(d)} × ${s4(t)} × ${s4(sigmaC)} = ${kN(crushing)}`,
    `Strength of the joint = least of the three = ${kN(strength)}, so it fails by ${modeText}`,
    `Solid plate: P = p·t·σt = ${s4(p)} × ${s4(t)} × ${s4(sigmaT)} = ${kN(solid)}, so the efficiency η = ${kN(strength)} ÷ ${kN(solid)} = ${s4(efficiency)}%`,
    `Balanced pitch: tearing equals the weaker of shearing and crushing (${kN(other)}) when p = d + Pmin/(t·σt) = ${s4(d)} + ${s4(other)} N/(${s4(t)} × ${s4(sigmaT)}) = ${s4(balancedPitch)} mm${
      Math.abs(p - balancedPitch) <= 1e-9 * balancedPitch ? ', which is this pitch' : p < balancedPitch ? '; this pitch is smaller, so the plate tears first' : '; this pitch is larger, so the rivets give way before the plate tears'
    }`,
    `Unwin's rule for a plate over 8 mm: d = 6√t = 6√${s4(t)} = ${s4(unwin)} mm${p < 2 * d ? `; the pitch is below 2d = ${s4(2 * d)} mm, less than the usual least pitch for driving the rivets` : ''}`,
  ];
  const answer = `Strength ${kN(strength)} per pitch (${modeText}); efficiency ${s4(efficiency)}%.`;
  return { input, tearing, shearing, crushing, solid, strength, modes, efficiency, balancedPitch, unwin, lines, answer };
}
