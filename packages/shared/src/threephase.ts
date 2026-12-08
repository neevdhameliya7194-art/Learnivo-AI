/**
 * Balanced three-phase loads: phase and line voltages and currents, power factor and the real,
 * reactive and apparent power of three equal impedances connected in star or in delta.
 * Deterministic, no AI.
 */

export type Connection = 'star' | 'delta';
export interface ThreePhaseInput {
  connection: Connection;
  /** Line voltage in volts (RMS). */
  vl: number;
  /** Resistance of each phase in ohms. */
  r: number;
  /** Reactance of each phase in ohms: positive inductive, negative capacitive. */
  x: number;
}
export interface ThreePhaseLine {
  id: 'z' | 'vph' | 'iph' | 'il' | 'pf' | 'p' | 'q' | 's' | 'check';
  text: string;
}
export interface ThreePhaseResult extends ThreePhaseInput {
  z: number;
  /** Phase angle of the load in degrees: positive when the current lags. */
  angle: number;
  vph: number;
  iph: number;
  il: number;
  pf: number;
  nature: 'lagging' | 'leading' | 'unity';
  /** Watts, VAR and VA. */
  p: number;
  q: number;
  s: number;
  lines: ThreePhaseLine[];
  /** The same three impedances connected the other way, for comparison. */
  other: { connection: Connection; il: number; p: number; line: string };
}

/** Five significant figures, with a proper minus sign. */
export const showAc = (x: number): string => String(Number(x.toPrecision(5))).replace('-', '−');
/** Power with the unit scaled to kilo when large: W, VAR or VA. */
export const showPower = (x: number, unit: 'W' | 'VAR' | 'VA'): string => (Math.abs(x) >= 1000 ? `${showAc(x / 1000)} k${unit}` : `${showAc(x)} ${unit}`);

export function parseThreePhase(vlText: string, rText: string, xText: string): { vl?: number; r?: number; x?: number; error?: string } {
  const numRe = /^[-−]?(\d+(\.\d+)?|\.\d+)$/;
  const v = vlText.trim();
  if (!numRe.test(v) || Number(v.replace('−', '-')) <= 0) return { error: 'Type the line voltage in volts as a positive number, like 400.' };
  if (Number(v) > 1e6) return { error: 'Use a line voltage of at most 1,000,000 V.' };
  const r = rText.trim();
  if (!numRe.test(r) || Number(r.replace('−', '-')) < 0) return { error: 'Type the resistance of each phase in ohms as zero or a positive number, like 8.' };
  const x = xText.trim() === '' ? '0' : xText.trim();
  if (!numRe.test(x)) return { error: 'Type the reactance of each phase in ohms, like 6. Use a minus sign for a capacitive load, or 0 for none.' };
  const rv = Number(r);
  const xv = Number(x.replace('−', '-'));
  if (rv === 0 && xv === 0) return { error: 'The impedance cannot be zero: give a resistance, a reactance or both.' };
  if (rv > 1e6 || Math.abs(xv) > 1e6) return { error: 'Use resistance and reactance of at most 1,000,000 Ω.' };
  return { vl: Number(v), r: rv, x: xv };
}

function figures(connection: Connection, vl: number, z: number) {
  const vph = connection === 'star' ? vl / Math.sqrt(3) : vl;
  const iph = vph / z;
  const il = connection === 'star' ? iph : Math.sqrt(3) * iph;
  return { vph, iph, il };
}

export function solveThreePhase(input: ThreePhaseInput): ThreePhaseResult {
  const { connection, vl, r, x } = input;
  const n = showAc;
  const z = Math.hypot(r, x);
  const angle = (Math.atan2(x, r) * 180) / Math.PI;
  const { vph, iph, il } = figures(connection, vl, z);
  const pf = r / z;
  const nature = x > 0 ? 'lagging' : x < 0 ? 'leading' : 'unity';
  const s = Math.sqrt(3) * vl * il;
  const p = s * pf;
  const q = s * (x / z);
  const star = connection === 'star';
  const otherConnection: Connection = star ? 'delta' : 'star';
  const o = figures(otherConnection, vl, z);
  const op = Math.sqrt(3) * vl * o.il * pf;
  return {
    ...input,
    z,
    angle,
    vph,
    iph,
    il,
    pf,
    nature,
    p,
    q,
    s,
    lines: [
      { id: 'z', text: x === 0 ? `Impedance of each phase: Z = R = ${n(z)} Ω (purely resistive, angle 0°)` : `Impedance of each phase: |Z| = √(R² + X²) = √(${n(r)}² + ${n(Math.abs(x))}²) = ${n(z)} Ω, angle ${n(angle)}°` },
      { id: 'vph', text: star ? `Phase voltage: Vph = VL/√3 = ${n(vl)}/√3 = ${n(vph)} V` : `Phase voltage: Vph = VL = ${n(vph)} V (each impedance is connected across two lines)` },
      { id: 'iph', text: `Phase current: Iph = Vph/|Z| = ${n(vph)}/${n(z)} = ${n(iph)} A` },
      { id: 'il', text: star ? `Line current: IL = Iph = ${n(il)} A (each line feeds one phase)` : `Line current: IL = √3 × Iph = √3 × ${n(iph)} = ${n(il)} A` },
      { id: 'pf', text: nature === 'unity' ? 'Power factor: cos φ = R/|Z| = 1 (unity)' : `Power factor: cos φ = R/|Z| = ${n(r)}/${n(z)} = ${n(pf)} ${nature}` },
      { id: 'p', text: `Real power: P = √3 × VL × IL × cos φ = √3 × ${n(vl)} × ${n(il)} × ${n(pf)} = ${showPower(p, 'W')}` },
      { id: 'q', text: x === 0 ? 'Reactive power: Q = 0, because the load has no reactance' : `Reactive power: Q = √3 × VL × IL × sin φ = √3 × ${n(vl)} × ${n(il)} × ${n(Math.abs(x) / z)} = ${showPower(Math.abs(q), 'VAR')} ${x > 0 ? '(absorbed by the inductive load)' : '(supplied by the capacitive load)'}` },
      { id: 's', text: `Apparent power: S = √3 × VL × IL = √3 × ${n(vl)} × ${n(il)} = ${showPower(s, 'VA')}` },
      { id: 'check', text: `Check: P = 3 × Iph² × R = 3 × ${n(iph)}² × ${n(r)} = ${showPower(3 * iph * iph * r, 'W')}` },
    ],
    other: {
      connection: otherConnection,
      il: o.il,
      p: op,
      line: star
        ? `Connected in delta instead, the same impedances would draw a line current of ${n(o.il)} A and ${showPower(op, 'W')}: three times as much.`
        : `Connected in star instead, the same impedances would draw a line current of ${n(o.il)} A and ${showPower(op, 'W')}: one third as much.`,
    },
  };
}
