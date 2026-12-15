/**
 * IC engine performance from a test bed, as in thermal engineering:
 *   Swept volume per cylinder Vs = (π/4) D² L
 *   Power strokes per second = n N / 60 / k, k = 2 for a four-stroke engine and 1 for a two-stroke
 *   Indicated power IP = pm Vs × power strokes per second (pm = indicated mean effective pressure)
 *   Brake power BP = 2πNT/60, friction power FP = IP − BP, mechanical efficiency ηm = BP/IP
 *   Heat from the fuel = ṁf × CV; brake and indicated thermal efficiency = BP or IP over it
 *   BSFC = ṁf/BP (kg/kWh); BMEP = ηm × IMEP.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export interface EngineInput {
  /** Bore and stroke in mm. */
  D: number;
  L: number;
  /** Speed in rpm. */
  N: number;
  cylinders: number;
  strokes: 2 | 4;
  /** Indicated mean effective pressure in bar. */
  imep: number;
  /** Brake torque in N·m. */
  T: number;
  /** Fuel used in kg/h. */
  fuel: number;
  /** Calorific value in kJ/kg. */
  CV: number;
}

export interface EngineResult {
  input: EngineInput;
  /** Swept volume of one cylinder (m³). */
  Vs: number;
  powerStrokes: number;
  /** Powers in kW. */
  IP: number;
  BP: number;
  FP: number;
  heat: number;
  etaMech: number;
  etaBrake: number;
  etaInd: number;
  bsfc: number;
  bmep: number;
  steps: string[];
  answer: string;
}

export const ENGINE_EXAMPLES = [
  { label: 'Single cylinder', D: '100', L: '120', N: '1500', cylinders: '1', strokes: '4', imep: '7', T: '40', fuel: '2', CV: '42000' },
  { label: 'Four-cylinder car', D: '80', L: '90', N: '3000', cylinders: '4', strokes: '4', imep: '8', T: '85', fuel: '9', CV: '44000' },
  { label: 'Two-stroke', D: '60', L: '70', N: '4000', cylinders: '1', strokes: '2', imep: '5', T: '10', fuel: '1.5', CV: '43000' },
  { label: 'Truck diesel', D: '120', L: '140', N: '2200', cylinders: '6', strokes: '4', imep: '9', T: '600', fuel: '30', CV: '42500' },
] as const;

const S = (v: number) => sig4(v);

function num(t: string, what: string) {
  const s = t.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? { v: Number(s) } : { error: `${what} must be a number.` };
}

export function parseEngine(f: Record<'D' | 'L' | 'N' | 'cylinders' | 'strokes' | 'imep' | 'T' | 'fuel' | 'CV', string>): { values?: EngineInput; error?: string } {
  const read = (t: string, what: string, lo: number, hi: number, range: string) => {
    const x = num(t, what);
    if (x.error) return { error: x.error };
    if (!(x.v! > lo) || x.v! > hi) return { error: `${what} ${range}` };
    return { v: x.v! };
  };
  const D = read(f.D, 'The bore D', 0, 2000, 'is a positive number of mm, up to 2,000.');
  if (D.error) return { error: D.error };
  const L = read(f.L, 'The stroke L', 0, 3000, 'is a positive number of mm, up to 3,000.');
  if (L.error) return { error: L.error };
  const N = read(f.N, 'The speed N', 0, 20000, 'is a positive number of rpm, up to 20,000.');
  if (N.error) return { error: N.error };
  const n = num(f.cylinders, 'The number of cylinders');
  if (n.error) return { error: n.error };
  if (!Number.isInteger(n.v!) || n.v! < 1 || n.v! > 24) return { error: 'The number of cylinders is a whole number from 1 to 24.' };
  if (f.strokes !== '2' && f.strokes !== '4') return { error: 'Choose a four-stroke or a two-stroke engine.' };
  const imep = read(f.imep, 'The indicated mean effective pressure', 0, 100, 'is a positive number of bar, up to 100.');
  if (imep.error) return { error: imep.error };
  const T = read(f.T, 'The brake torque T', 0, 1e6, 'is a positive number of N·m.');
  if (T.error) return { error: T.error };
  const fuel = read(f.fuel, 'The fuel used', 0, 1e5, 'is a positive number of kg/h.');
  if (fuel.error) return { error: fuel.error };
  const CV = read(f.CV, 'The calorific value', 0, 1e6, 'is a positive number of kJ/kg, such as 42000 for diesel.');
  if (CV.error) return { error: CV.error };
  const values: EngineInput = { D: D.v!, L: L.v!, N: N.v!, cylinders: n.v!, strokes: f.strokes === '2' ? 2 : 4, imep: imep.v!, T: T.v!, fuel: fuel.v!, CV: CV.v! };
  const r = solveEngine(values);
  if (r.BP > r.IP * (1 + 1e-12)) return { error: `The brake power (${S(r.BP)} kW) is more than the indicated power (${S(r.IP)} kW), which would make friction power negative. Lower the torque or raise the mean effective pressure.` };
  if (r.IP > r.heat) return { error: `The indicated power (${S(r.IP)} kW) is more than the heat the fuel gives (${S(r.heat)} kW). Raise the fuel used or the calorific value.` };
  return { values };
}

export function solveEngine(input: EngineInput): EngineResult {
  const { D, L, N, cylinders, strokes, imep, T, fuel, CV } = input;
  const Vs = (Math.PI / 4) * (D / 1000) ** 2 * (L / 1000);
  const perRev = strokes === 4 ? 2 : 1;
  const powerStrokes = (cylinders * N) / 60 / perRev;
  const IP = (imep * 1e5 * Vs * powerStrokes) / 1000;
  const BP = (2 * Math.PI * N * T) / 60 / 1000;
  const FP = IP - BP;
  const heat = (fuel / 3600) * CV;
  const etaMech = BP / IP;
  const etaBrake = BP / heat;
  const etaInd = IP / heat;
  const bsfc = fuel / BP;
  const bmep = etaMech * imep;
  const steps = [
    `Swept volume of one cylinder: Vs = (π/4) D² L = (π/4) × ${S(D / 1000)}² × ${S(L / 1000)} = ${S(Vs)} m³ (${S(Vs * 1e6)} cc).`,
    `A ${strokes === 4 ? 'four-stroke cylinder fires once every two revolutions' : 'two-stroke cylinder fires every revolution'}, so the power strokes per second are n N/(60 × ${perRev}) = ${cylinders} × ${S(N)}/${60 * perRev} = ${S(powerStrokes)}.`,
    `Indicated power IP = pm Vs × power strokes per second = ${S(imep * 1e5)} Pa × ${S(Vs)} m³ × ${S(powerStrokes)} = ${S(IP)} kW.`,
    `Brake power BP = 2πNT/60 = 2π × ${S(N)} × ${S(T)}/60 = ${S(BP)} kW.`,
    `Friction power FP = IP − BP = ${S(FP)} kW, and the mechanical efficiency ηm = BP/IP = ${S(etaMech * 100)}%.`,
    `Heat from the fuel = ṁf × CV = (${S(fuel)}/3600) kg/s × ${S(CV)} kJ/kg = ${S(heat)} kW. Brake thermal efficiency = BP/heat = ${S(etaBrake * 100)}%; indicated thermal efficiency = IP/heat = ${S(etaInd * 100)}%.`,
    `BSFC = ṁf/BP = ${S(fuel)}/${S(BP)} = ${S(bsfc)} kg/kWh, and BMEP = ηm × IMEP = ${S(bmep)} bar.`,
  ];
  const answer = `IP = ${S(IP)} kW and BP = ${S(BP)} kW, so ηm = ${S(etaMech * 100)}%, the brake thermal efficiency is ${S(etaBrake * 100)}% and the BSFC is ${S(bsfc)} kg/kWh.`;
  return { input, Vs, powerStrokes, IP, BP, FP, heat, etaMech, etaBrake, etaInd, bsfc, bmep, steps, answer };
}
