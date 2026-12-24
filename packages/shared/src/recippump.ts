/**
 * Reciprocating pump with simple harmonic piston motion: theoretical discharge, slip and
 * coefficient of discharge, the acceleration and friction heads in the suction pipe, the pressure
 * head in the cylinder during the suction stroke, the fastest speed without separation, and the
 * power. The delivery pipe is taken to have an air vessel close to the pump, so its flow is
 * steady and its losses are left out. Deterministic, no AI.
 */

export const RECIP_PUMP = { g: 9.81, rho: 1000, atm: 10.3, separation: 2.5 } as const;

export interface RecipPumpInput {
  /** Bore and stroke, mm. */
  bore: number;
  stroke: number;
  rpm: number;
  double: boolean;
  /** Suction and delivery lifts, m. */
  hs: number;
  hd: number;
  /** Suction pipe length (m), bore (mm) and Darcy coefficient f in 4fLv²/(2gd). */
  ls: number;
  ds: number;
  f: number;
  /** Measured discharge, L/s; 0 when not known. */
  actual: number;
}

export interface RecipPumpResult {
  input: RecipPumpInput;
  /** Theoretical discharge, L/s. */
  qth: number;
  cd?: number;
  slipPct?: number;
  omega: number;
  /** Largest acceleration and friction heads in the suction pipe, m. */
  ha: number;
  hf: number;
  /** Lowest absolute pressure head in the cylinder during suction, m of water, and the share of the stroke done then. */
  lowest: number;
  lowestAt: number;
  separates: boolean;
  /** Fastest speed without separation, rev/min; 0 if the lift alone is too much. */
  maxRpm: number;
  /** Theoretical power, kW. */
  power: number;
  /** Absolute suction head against share of the stroke. */
  suction: { x: number; h: number }[];
  steps: string[];
  answer: string;
}

export function recipPumpShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

type Key = 'bore' | 'stroke' | 'rpm' | 'hs' | 'hd' | 'ls' | 'ds' | 'f' | 'actual';
const RULES: { key: Key; name: string; lo: number; hi: number }[] = [
  { key: 'bore', name: 'Piston diameter in mm', lo: 10, hi: 1000 },
  { key: 'stroke', name: 'Stroke in mm', lo: 10, hi: 2000 },
  { key: 'rpm', name: 'Speed in rev/min', lo: 1, hi: 1000 },
  { key: 'hs', name: 'Suction lift in m', lo: 0, hi: 10 },
  { key: 'hd', name: 'Delivery lift in m', lo: 0, hi: 500 },
  { key: 'ls', name: 'Suction pipe length in m', lo: 0, hi: 100 },
  { key: 'ds', name: 'Suction pipe diameter in mm', lo: 10, hi: 1000 },
  { key: 'f', name: 'Friction coefficient f', lo: 0, hi: 0.1 },
];

export function parseRecipPump(t: Record<Key, string>, double: boolean): { values?: RecipPumpInput; error?: string } {
  const num = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : NaN);
  const out: Partial<RecipPumpInput> = { double };
  for (const r of RULES) {
    const v = num(t[r.key]);
    if (!(v >= r.lo && v <= r.hi)) return { error: `${r.name} must be a number from ${r.lo} to ${r.hi}.` };
    out[r.key] = v;
  }
  const actual = t.actual.trim() ? num(t.actual) : 0;
  if (!(actual >= 0 && actual <= 100000)) return { error: 'Measured discharge must be a number in L/s, or left empty.' };
  out.actual = actual;
  const values = out as RecipPumpInput;
  const q = recipPumpFlow(values);
  if (actual > 1.2 * q) return { error: `The measured discharge is far above the theoretical ${recipPumpShow(q)} L/s: check the units (L/s).` };
  return { values };
}

/** Theoretical discharge, L/s (the area of the piston rod is ignored). */
export function recipPumpFlow(p: Pick<RecipPumpInput, 'bore' | 'stroke' | 'rpm' | 'double'>): number {
  return ((((Math.PI / 4) * (p.bore / 1000) ** 2 * (p.stroke / 1000) * p.rpm) / 60) * (p.double ? 2 : 1)) * 1000;
}

export function solveRecipPump(input: RecipPumpInput): RecipPumpResult {
  const { g, rho, atm, separation } = RECIP_PUMP;
  const s = recipPumpShow;
  const qth = recipPumpFlow(input);
  const omega = (2 * Math.PI * input.rpm) / 60;
  const r = input.stroke / 2000;
  const ratio = (input.bore / input.ds) ** 2;
  const ha = (input.ls / g) * ratio * omega * omega * r;
  const vMax = ratio * omega * r;
  const hf = (4 * input.f * input.ls * vMax * vMax) / (2 * g * (input.ds / 1000));
  // Extra suction head at crank angle θ is ha·cos θ + hf·sin² θ; its largest value is at θ = 0,
  // or at cos θ = ha/(2hf) when friction is the larger part.
  const inside = hf > ha / 2;
  const cos = inside ? ha / (2 * hf) : 1;
  const worst = inside ? hf + (ha * ha) / (4 * hf) : ha;
  const lowest = atm - input.hs - worst;
  const room = atm - separation - input.hs;
  const maxRpm = room <= 0 ? 0 : worst === 0 ? Infinity : input.rpm * Math.sqrt(room / worst);
  const separates = lowest < separation - 1e-9;
  const power = (rho * g * (qth / 1000) * (input.hs + input.hd + (2 / 3) * hf)) / 1000;
  const suction = Array.from({ length: 61 }, (_, i) => {
    const th = (Math.PI * i) / 60;
    return { x: (1 - Math.cos(th)) / 2, h: atm - input.hs - ha * Math.cos(th) - hf * Math.sin(th) ** 2 };
  });
  const cd = input.actual > 0 ? input.actual / qth : undefined;
  const slipPct = cd === undefined ? undefined : (1 - cd) * 100;

  const steps = [
    `Theoretical discharge Q = ${input.double ? '2' : ''}ALN/60 = ${s(qth)} L/s.`,
    ...(cd === undefined || slipPct === undefined
      ? []
      : [`Measured ${s(input.actual)} L/s: Cd = ${s(cd)} and slip = ${s(slipPct)}%.${slipPct < 0 ? ' Negative slip: with a long suction pipe and a fast pump the water’s momentum opens the delivery valve before the suction stroke ends.' : ''}`]),
    `ω = 2πN/60 = ${s(omega)} rad/s, crank radius r = ${s(r)} m, area ratio A/a = ${s(ratio)}.`,
    `Acceleration head at the start of the suction stroke: ha = (l/g)(A/a)ω²r = ${s(ha)} m.`,
    `Friction head at mid-stroke: v = (A/a)ωr = ${s(vMax)} m/s, hf = 4flv²/(2gd) = ${s(hf)} m.`,
    `Lowest pressure head in the cylinder: ${atm} − ${s(input.hs)} − ${s(worst)} = ${s(lowest)} m absolute, ${inside ? `${s(((1 - cos) / 2) * 100)}% of the way through the suction stroke` : 'at the start of the suction stroke'}.${lowest < 0 ? ' No water can be below 0 m absolute, so the column would already have parted.' : ''}`,
    room <= 0
      ? `The lift alone leaves ${s(atm - input.hs)} m, at or below ${separation} m: the pump cannot run at any speed.`
      : worst === 0
        ? 'With no suction pipe length there is no acceleration or friction head, so this model sets no speed limit.'
        : `Both heads grow with N², so separation starts at N = ${s(input.rpm)} × √(${s(room)}/${s(worst)}) = ${s(maxRpm)} rev/min.`,
    `Power = ρgQ(hs + hd + ⅔hf) = ${s(power)} kW.`,
  ];
  const limit = maxRpm === 0 ? 'no speed is safe with this lift' : maxRpm === Infinity ? 'no speed limit from separation' : `the limit is ${s(maxRpm)} rev/min`;
  return {
    input,
    qth,
    ...(cd === undefined ? {} : { cd, slipPct }),
    omega,
    ha,
    hf,
    lowest,
    lowestAt: (1 - cos) / 2,
    separates,
    maxRpm,
    power,
    suction,
    steps,
    answer: `Theoretical discharge ${s(qth)} L/s at ${s(power)} kW. ${separates ? 'The water separates in the suction stroke' : 'No separation'}: ${limit}.`,
  };
}
