/**
 * Radiation heat exchange between two grey, diffuse surfaces that see only each other: infinite
 * parallel plates, long concentric cylinders, concentric spheres, and a small body in a large
 * enclosure, with radiation shields between parallel plates. Uses the surface and space
 * resistances of the radiation network: Q = σ(T1⁴ − T2⁴) ÷ ΣR. Deterministic, no AI.
 */

export type RadGeometry = 'plates' | 'cylinders' | 'spheres' | 'enclosure';

export const RAD_GEOMETRY_NAMES: Record<RadGeometry, string> = {
  plates: 'parallel plates',
  cylinders: 'concentric cylinders',
  spheres: 'concentric spheres',
  enclosure: 'small body in a large enclosure',
};

export const STEFAN_BOLTZMANN = 5.67e-8;

export interface RadInput {
  geometry: RadGeometry;
  /** Kelvin. */
  t1: number;
  t2: number;
  e1: number;
  e2: number;
  /** Inner and outer radius in metres (r2 unused for the enclosure, both unused for plates). */
  r1: number;
  r2: number;
  /** Shields between parallel plates (0 for other shapes) and their emissivity (both sides). */
  shields: number;
  es: number;
}

export interface RadResult {
  input: RadInput;
  /** Area of surface 1 the answer is for: 1 m² (plates), 2πr1 per metre (cylinders), 4πr1² (spheres, enclosure). */
  a1: number;
  /** Unit of the answer: W/m², W/m or W. */
  unit: string;
  /** Sum of resistances, per unit A1 (dimensionless multiplier of 1/A1). */
  rTotal: number;
  /** Net heat from 1 to 2 (in `unit`), and the same without shields. */
  q: number;
  qNoShield: number;
  /** Shield temperatures, K, from surface 1 towards surface 2. */
  shieldTemps: number[];
  /** Radiation heat transfer coefficient per unit area of surface 1, W/m²K (null when T1 = T2). */
  hr: number | null;
  /** Each resistance, as a share of ΣR, with a label, for the network drawing. */
  network: { label: string; value: number }[];
  lines: string[];
  answer: string;
}

export const RADIATION_LIMITS = { maxT: 5000, maxShields: 5, maxRadius: 100 } as const;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showRadiation = s4;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseRadiation(geometry: RadGeometry, t1: string, t2: string, e1: string, e2: string, r1: string, r2: string, shields: string, es: string): { values?: RadInput; error?: string } {
  const T1 = num(t1);
  if (!Number.isFinite(T1) || T1 <= 0 || T1 > RADIATION_LIMITS.maxT) return { error: `Type T1 in kelvin (above 0, up to ${RADIATION_LIMITS.maxT} K).` };
  const T2 = num(t2);
  if (!Number.isFinite(T2) || T2 <= 0 || T2 > RADIATION_LIMITS.maxT) return { error: `Type T2 in kelvin (above 0, up to ${RADIATION_LIMITS.maxT} K).` };
  const E1 = num(e1);
  if (!Number.isFinite(E1) || E1 <= 0 || E1 > 1) return { error: 'Emissivity ε1 must be above 0 and at most 1.' };
  const E2 = num(e2);
  if (!Number.isFinite(E2) || E2 <= 0 || E2 > 1) return { error: 'Emissivity ε2 must be above 0 and at most 1.' };
  let R1 = 0;
  let R2 = 0;
  if (geometry !== 'plates') {
    R1 = num(r1);
    if (!Number.isFinite(R1) || R1 <= 0 || R1 > RADIATION_LIMITS.maxRadius) return { error: `Type the inner radius r1 in metres (above 0, up to ${RADIATION_LIMITS.maxRadius}).` };
  }
  if (geometry === 'cylinders' || geometry === 'spheres') {
    R2 = num(r2);
    if (!Number.isFinite(R2) || R2 > RADIATION_LIMITS.maxRadius) return { error: `Type the outer radius r2 in metres (up to ${RADIATION_LIMITS.maxRadius}).` };
    if (R2 <= R1) return { error: 'The outer radius r2 must be larger than r1 (surface 2 encloses surface 1).' };
  }
  let N = 0;
  let ES = 1;
  if (geometry === 'plates') {
    N = num(shields);
    if (!Number.isInteger(N) || N < 0 || N > RADIATION_LIMITS.maxShields) return { error: `The number of shields must be a whole number from 0 to ${RADIATION_LIMITS.maxShields}.` };
    if (N > 0) {
      ES = num(es);
      if (!Number.isFinite(ES) || ES <= 0 || ES > 1) return { error: 'The shield emissivity must be above 0 and at most 1.' };
    }
  }
  return { values: { geometry, t1: T1, t2: T2, e1: E1, e2: E2, r1: R1, r2: R2, shields: N, es: ES } };
}

export function solveRadiation(input: RadInput): RadResult {
  const { geometry, t1, t2, e1, e2, r1, r2, shields, es } = input;
  const eb1 = STEFAN_BOLTZMANN * t1 ** 4;
  const eb2 = STEFAN_BOLTZMANN * t2 ** 4;
  // Area ratio A1/A2 and the area the answer is per.
  const ratio = geometry === 'cylinders' ? r1 / r2 : geometry === 'spheres' ? (r1 / r2) ** 2 : geometry === 'enclosure' ? 0 : 1;
  const a1 = geometry === 'plates' ? 1 : geometry === 'cylinders' ? 2 * Math.PI * r1 : 4 * Math.PI * r1 * r1;
  const unit = geometry === 'plates' ? 'W/m²' : geometry === 'cylinders' ? 'W/m' : 'W';
  // Resistances multiplied by A1: surface 1, space (F12 = 1), surface 2 scaled by A1/A2.
  const network: { label: string; value: number }[] = [
    { label: 'Surface 1: (1 − ε1) ÷ ε1', value: (1 - e1) / e1 },
    { label: 'Space: 1 ÷ F12', value: 1 },
  ];
  for (let k = 0; k < shields; k++) {
    network.push({ label: `Shield ${k + 1}, both faces: 2(1 − εs) ÷ εs`, value: (2 * (1 - es)) / es });
    network.push({ label: 'Space: 1 ÷ F', value: 1 });
  }
  network.push({ label: geometry === 'plates' ? 'Surface 2: (1 − ε2) ÷ ε2' : 'Surface 2: (A1 ÷ A2)(1 − ε2) ÷ ε2', value: (ratio * (1 - e2)) / e2 });
  const rTotal = network.reduce((s, x) => s + x.value, 0);
  const rNoShield = (1 - e1) / e1 + 1 + (ratio * (1 - e2)) / e2;
  const q = (a1 * (eb1 - eb2)) / rTotal;
  const qNoShield = (a1 * (eb1 - eb2)) / rNoShield;
  const flux = (eb1 - eb2) / rTotal;
  const shieldTemps: number[] = [];
  for (let k = 0; k < shields; k++) {
    // Eb of shield k = Eb1 − flux × (resistances from surface 1 to the middle of shield k).
    const before = (1 - e1) / e1 + 1 + k * ((2 * (1 - es)) / es + 1) + (1 - es) / es;
    shieldTemps.push(((eb1 - flux * before) / STEFAN_BOLTZMANN) ** 0.25);
  }
  const hr = t1 === t2 ? null : flux / (t1 - t2);
  const shape = RAD_GEOMETRY_NAMES[geometry];
  const sumText = geometry === 'plates' ? (shields ? `1/ε1 + 1/ε2 − 1 + N(2/εs − 1) = ${s4(rTotal)}` : `1/ε1 + 1/ε2 − 1 = ${s4(rTotal)}`) : geometry === 'enclosure' ? `1/ε1 = ${s4(rTotal)} (A1 ÷ A2 ≈ 0)` : `1/ε1 + (A1/A2)(1/ε2 − 1) = ${s4(rTotal)}, with A1/A2 = ${geometry === 'cylinders' ? 'r1/r2' : '(r1/r2)²'} = ${s4(ratio)}`;
  const lines = [
    `Eb1 = σT1⁴ = 5.67×10⁻⁸ × ${s4(t1)}⁴ = ${s4(eb1)} W/m²; Eb2 = σT2⁴ = ${s4(eb2)} W/m²`,
    `Resistances × A1 for ${shape}: ${sumText}`,
    geometry === 'plates'
      ? `q = (Eb1 − Eb2) ÷ ΣR = ${s4(eb1 - eb2)} ÷ ${s4(rTotal)} = ${s4(q)} W/m²`
      : `A1 = ${geometry === 'cylinders' ? `2πr1 = ${s4(a1)} m² per metre of length` : `4πr1² = ${s4(a1)} m²`}; Q = A1(Eb1 − Eb2) ÷ ΣR = ${s4(q)} ${unit}`,
  ];
  if (shields) {
    lines.push(`Without shields ΣR = ${s4(rNoShield)} and q = ${s4(qNoShield)} W/m²; ${shields} shield${shields === 1 ? ' cuts' : 's cut'} it to ${s4((q / qNoShield) * 100)}%`);
    lines.push(`Shield temperatures (from surface 1): ${shieldTemps.map((t) => `${s4(t)} K`).join(', ')}`);
  }
  if (hr !== null) lines.push(`Radiation heat transfer coefficient hr = q ÷ (T1 − T2) = ${s4(hr)} W/m²K`);
  const dir = q >= 0 ? '1 to 2' : '2 to 1';
  const answer =
    t1 === t2
      ? 'No net radiation: both surfaces are at the same temperature.'
      : `Net radiation from ${dir}: ${s4(Math.abs(q))} ${unit}${shields ? `, ${s4((q / qNoShield) * 100)}% of the ${s4(Math.abs(qNoShield))} ${unit} without shields` : ''}.`;
  return { input, a1, unit, rTotal, q, qNoShield, shieldTemps, hr, network, lines, answer };
}
