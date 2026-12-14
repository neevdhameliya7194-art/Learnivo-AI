/**
 * Zener diode shunt regulator: a supply Vin feeds a series resistor Rs, with the Zener diode and the
 * load RL in parallel across the output. Checked at the smallest and the largest input voltage:
 * whether the diode conducts, the series, load and Zener currents, the Zener power, and whether it
 * stays between its least current Iz(min) and its power rating. Also the range of series
 * resistance and the smallest load that keep it regulating. Ideal Zener (no internal resistance).
 * Deterministic, no AI.
 */

export interface ZenerInput {
  /** Input voltage range, volts. */
  vinMin: number;
  vinMax: number;
  /** Zener (breakdown) voltage, volts. */
  vz: number;
  /** Series resistance and load, ohms. */
  rs: number;
  rl: number;
  /** Least Zener current to stay in breakdown, mA. */
  izMinMa: number;
  /** Power rating of the Zener, watts. */
  pzMax: number;
}

export type ZenerStatus = 'off' | 'low' | 'ok' | 'over';

export interface ZenerPoint {
  vin: number;
  /** Output (load) voltage, volts. */
  vl: number;
  /** Currents in mA. */
  is: number;
  il: number;
  iz: number;
  /** Zener power, watts. */
  pz: number;
  status: ZenerStatus;
  note: string;
}

export interface ZenerResult {
  input: ZenerInput;
  low: ZenerPoint;
  high: ZenerPoint;
  /** Largest Zener current the rating allows, mA. */
  izMaxMa: number;
  /** Series resistance range that regulates over the whole input range for this load (ohms); null if none. */
  rsRange: [number, number] | null;
  /** Smallest load resistance that still regulates at the lowest input (ohms); null if even no load fails. */
  rlMin: number | null;
  regulates: boolean;
  lines: string[];
  answer: string;
}

export const ZENER_LIMITS = { maxVolts: 1000, maxOhms: 1e7 } as const;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showZener = s4;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseZener(vinMin: string, vinMax: string, vz: string, rs: string, rl: string, izMin: string, pzMax: string): { values?: ZenerInput; error?: string } {
  const a = num(vinMin);
  const b = num(vinMax);
  if (!Number.isFinite(a) || a <= 0 || a > ZENER_LIMITS.maxVolts) return { error: `Type the smallest input voltage (above 0, up to ${ZENER_LIMITS.maxVolts} V).` };
  if (!Number.isFinite(b) || b <= 0 || b > ZENER_LIMITS.maxVolts) return { error: `Type the largest input voltage (above 0, up to ${ZENER_LIMITS.maxVolts} V).` };
  if (a > b) return { error: 'The smallest input voltage cannot be more than the largest.' };
  const z = num(vz);
  if (!Number.isFinite(z) || z <= 0) return { error: 'Type the Zener voltage in volts (above 0).' };
  if (z >= b) return { error: 'The Zener voltage must be below the largest input voltage, or the diode never conducts.' };
  const s = num(rs);
  if (!Number.isFinite(s) || s <= 0 || s > ZENER_LIMITS.maxOhms) return { error: 'Type the series resistance Rs in ohms (above 0).' };
  const l = num(rl);
  if (!Number.isFinite(l) || l <= 0 || l > ZENER_LIMITS.maxOhms) return { error: 'Type the load resistance RL in ohms (above 0).' };
  const i = num(izMin);
  if (!Number.isFinite(i) || i < 0) return { error: 'Type the least Zener current Iz(min) in mA (0 or more).' };
  const p = num(pzMax);
  if (!Number.isFinite(p) || p <= 0) return { error: 'Type the Zener power rating in watts (above 0).' };
  if (i / 1000 >= p / z) return { error: `Iz(min) must be below the largest current the rating allows (Pz ÷ Vz = ${s4((p / z) * 1000)} mA).` };
  return { values: { vinMin: a, vinMax: b, vz: z, rs: s, rl: l, izMinMa: i, pzMax: p } };
}

/** The regulator at one input voltage. */
export function zenerAt(input: ZenerInput, vin: number): ZenerPoint {
  const { vz, rs, rl, izMinMa, pzMax } = input;
  const open = (vin * rl) / (rs + rl);
  if (open < vz) {
    const i = (vin / (rs + rl)) * 1000;
    return { vin, vl: open, is: i, il: i, iz: 0, pz: 0, status: 'off', note: `Without the Zener the output would be Vin × RL ÷ (Rs + RL) = ${s4(open)} V, below Vz = ${s4(vz)} V, so the diode does not conduct and the output is not regulated.` };
  }
  const is = ((vin - vz) / rs) * 1000;
  const il = (vz / rl) * 1000;
  const iz = is - il;
  const pz = (vz * iz) / 1000;
  const status: ZenerStatus = pz > pzMax + 1e-12 ? 'over' : iz < izMinMa - 1e-12 ? 'low' : 'ok';
  const note =
    status === 'over'
      ? `Pz = ${s4(pz)} W is more than the ${s4(pzMax)} W rating: the diode overheats.`
      : status === 'low'
        ? `Iz = ${s4(iz)} mA is below Iz(min) = ${s4(izMinMa)} mA: the diode is near its knee and regulates poorly.`
        : `Iz = ${s4(iz)} mA lies between Iz(min) and the rating: the output is held at ${s4(vz)} V.`;
  return { vin, vl: vz, is, il, iz, pz, status, note };
}

export function solveZener(input: ZenerInput): ZenerResult {
  const { vinMin, vinMax, vz, rs, rl, izMinMa, pzMax } = input;
  const low = zenerAt(input, vinMin);
  const high = zenerAt(input, vinMax);
  const izMaxMa = (pzMax / vz) * 1000;
  const ilA = vz / rl;
  // Rs must pass at least Iz(min) + IL at the lowest input, and at most Iz(max) + IL at the highest.
  const rsHi = (vinMin - vz) / (izMinMa / 1000 + ilA);
  const rsLo = (vinMax - vz) / (izMaxMa / 1000 + ilA);
  const rsRange: [number, number] | null = vinMin > vz && rsLo <= rsHi ? [rsLo, rsHi] : null;
  // At the lowest input the load may take at most Is − Iz(min).
  const ilMaxA = (vinMin - vz) / rs - izMinMa / 1000;
  const rlMin = ilMaxA > 0 ? vz / ilMaxA : null;
  const regulates = low.status === 'ok' && high.status === 'ok';
  const pt = (p: ZenerPoint) =>
    p.status === 'off'
      ? `At Vin = ${s4(p.vin)} V: the Zener is off, VL = ${s4(p.vl)} V, I = ${s4(p.is)} mA. ${p.note}`
      : `At Vin = ${s4(p.vin)} V: Is = (Vin − Vz) ÷ Rs = ${s4(p.is)} mA, IL = Vz ÷ RL = ${s4(p.il)} mA, Iz = Is − IL = ${s4(p.iz)} mA, Pz = Vz × Iz = ${s4(p.pz)} W. ${p.note}`;
  const lines = [
    `Largest Zener current from the rating: Iz(max) = Pz ÷ Vz = ${s4(pzMax)} ÷ ${s4(vz)} = ${s4(izMaxMa)} mA`,
    pt(low),
    pt(high),
    rsRange
      ? `For RL = ${s4(rl)} Ω, Rs must lie between (Vin(max) − Vz) ÷ (Iz(max) + IL) = ${s4(rsRange[0])} Ω and (Vin(min) − Vz) ÷ (Iz(min) + IL) = ${s4(rsRange[1])} Ω; Rs = ${s4(rs)} Ω is ${rs >= rsRange[0] - 1e-9 && rs <= rsRange[1] + 1e-9 ? 'inside' : 'outside'} that range`
      : `No series resistance can regulate this load over ${s4(vinMin)} to ${s4(vinMax)} V with this diode`,
    rlMin !== null ? `With Rs = ${s4(rs)} Ω, the smallest load that still regulates at ${s4(vinMin)} V is RL = Vz ÷ (Is − Iz(min)) = ${s4(rlMin)} Ω` : `With Rs = ${s4(rs)} Ω, even with no load the Zener current at ${s4(vinMin)} V stays below Iz(min)`,
  ];
  let answer: string;
  if (regulates) answer = `Regulates at ${s4(vz)} V from ${s4(vinMin)} to ${s4(vinMax)} V: Iz goes from ${s4(low.iz)} to ${s4(high.iz)} mA, Pz up to ${s4(high.pz)} W.`;
  else if (high.status === 'over') answer = `Overloads at ${s4(vinMax)} V: Pz = ${s4(high.pz)} W is above the ${s4(pzMax)} W rating.`;
  else if (low.status === 'off') answer = `Drops out at ${s4(vinMin)} V: the output falls to ${s4(low.vl)} V because the Zener stops conducting.`;
  else if (low.status === 'low') answer = `Poor regulation at ${s4(vinMin)} V: Iz = ${s4(low.iz)} mA is below Iz(min) = ${s4(izMinMa)} mA.`;
  else if (high.status === 'off') answer = `The Zener never conducts: even at ${s4(vinMax)} V the output is only ${s4(high.vl)} V.`;
  else answer = `Poor regulation at ${s4(vinMax)} V: Iz = ${s4(high.iz)} mA is below Iz(min) = ${s4(izMinMa)} mA.`;
  return { input, low, high, izMaxMa, rsRange, rlMin, regulates, lines, answer };
}
