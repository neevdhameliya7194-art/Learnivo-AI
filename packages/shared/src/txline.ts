/**
 * Performance of a three-phase overhead transmission line (per phase, star equivalent).
 *   Short line (up to about 80 km): A = D = 1, B = Z, C = 0.
 *   Nominal-π (medium line): A = D = 1 + YZ/2, B = Z, C = Y(1 + YZ/4).
 *   Nominal-T (medium line): A = D = 1 + YZ/2, B = Z(1 + YZ/4), C = Y.
 *   Vs = A·Vr + B·Ir, Is = C·Vr + D·Ir, with Vr = V_LL/√3 at 0° and Ir = P/(√3·V_LL·pf) at ∓ arccos(pf).
 *   Regulation = (|Vs|/|A| − |Vr|)/|Vr| (the no-load receiving voltage is |Vs|/|A|), efficiency = P/Ps.
 * Deterministic, no AI.
 */

export type TxModel = 'short' | 'pi' | 'tee';

export const TXLINE_MODELS: Record<TxModel, { name: string; abcd: string }> = {
  short: { name: 'Short line', abcd: 'A = D = 1, B = Z, C = 0 (shunt capacitance ignored)' },
  pi: { name: 'Nominal-π', abcd: 'A = D = 1 + YZ/2, B = Z, C = Y(1 + YZ/4) (half of Y at each end)' },
  tee: { name: 'Nominal-T', abcd: 'A = D = 1 + YZ/2, B = Z(1 + YZ/4), C = Y (all of Y at the middle)' },
};

export const TXLINE_LIMITS = { maxKv: 1200, maxMw: 5000, maxR: 1000, maxX: 2000, maxB: 10000 } as const;

export interface TxLineInput {
  model: TxModel;
  /** Receiving-end line voltage, kV. */
  kv: number;
  /** Load, MW (three-phase). */
  mw: number;
  pf: number;
  lead: boolean;
  /** Series resistance and reactance per phase, Ω. */
  r: number;
  x: number;
  /** Total shunt susceptance per phase, µS. */
  b: number;
}

/** A complex number as [re, im]. */
export type TxCx = [number, number];

export interface TxLineResult {
  input: TxLineInput;
  a: TxCx;
  bb: TxCx;
  c: TxCx;
  d: TxCx;
  /** Per-phase voltages in kV and currents in A. */
  vr: TxCx;
  ir: TxCx;
  vs: TxCx;
  is: TxCx;
  vsLine: number;
  vsAngle: number;
  isMag: number;
  isAngle: number;
  pfSend: number;
  sendLead: boolean;
  /** Three-phase sending power, MW and Mvar. */
  ps: number;
  qs: number;
  loss: number;
  efficiency: number;
  /** No-load receiving line voltage |Vs|/|A|, kV. */
  vrNoLoad: number;
  regulation: number;
  /** AD − BC, which should be 1. */
  det: TxCx;
  answer: string;
}

export function fmtTxLine(v: number): string {
  const n = Number(v.toPrecision(4));
  if (n !== 0 && Math.abs(n) < 1e-3) {
    const [m, e] = n.toExponential(3).split('e');
    return `${String(Number(m)).replace('-', '−')}×10^${e!.replace('+', '').replace('-', '−')}`;
  }
  const s = String(n);
  return s === '-0' ? '0' : s.replace('-', '−');
}

const add = (p: TxCx, q: TxCx): TxCx => [p[0] + q[0], p[1] + q[1]];
const mul = (p: TxCx, q: TxCx): TxCx => [p[0] * q[0] - p[1] * q[1], p[0] * q[1] + p[1] * q[0]];
const scale = (p: TxCx, k: number): TxCx => [p[0] * k, p[1] * k];
const abs = (p: TxCx) => Math.hypot(p[0], p[1]);
const deg = (p: TxCx) => (Math.atan2(p[1], p[0]) * 180) / Math.PI;

/** a + jb as text, e.g. "0.9875 + j0.002". */
export function fmtCx(p: TxCx): string {
  const re = fmtTxLine(p[0]);
  const im = fmtTxLine(Math.abs(p[1]));
  return `${re} ${p[1] < 0 ? '−' : '+'} j${im}`;
}

/** Magnitude ∠ angle in degrees. */
export function fmtPolar(p: TxCx): string {
  return `${fmtTxLine(abs(p))} ∠ ${fmtTxLine(deg(p))}°`;
}

function num(text: string): number {
  const t = text.trim().replace('−', '-');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(t) ? Number(t) : NaN;
}

export function parseTxLine(model: TxModel, kvText: string, mwText: string, pfText: string, lead: boolean, rText: string, xText: string, bText: string): { values?: TxLineInput; error?: string } {
  const L = TXLINE_LIMITS;
  const kv = num(kvText);
  if (!(kv > 0 && kv <= L.maxKv)) return { error: `The receiving-end line voltage is a number of kV above 0 and up to ${L.maxKv}.` };
  const mw = num(mwText);
  if (!(mw > 0 && mw <= L.maxMw)) return { error: `The load is a number of MW above 0 and up to ${L.maxMw}.` };
  const pf = num(pfText);
  if (!(pf >= 0.1 && pf <= 1)) return { error: 'The power factor is a decimal from 0.1 to 1.' };
  const r = num(rText);
  if (!(r >= 0 && r <= L.maxR)) return { error: `The resistance per phase is a number of ohms from 0 to ${L.maxR}.` };
  const x = num(xText);
  if (!(x > 0 && x <= L.maxX)) return { error: `The reactance per phase is a number of ohms above 0 and up to ${L.maxX}.` };
  const b = model === 'short' ? 0 : num(bText);
  if (model !== 'short' && !(b > 0 && b <= L.maxB)) return { error: `The shunt susceptance is a number of µS above 0 and up to ${L.maxB} (the short-line model ignores it).` };
  const iA = (mw * 1000) / (Math.sqrt(3) * kv * pf);
  if (iA > 100000) return { error: 'That load draws more than 100 kA at this voltage; raise the voltage or lower the load.' };
  return { values: { model, kv, mw, pf, lead: pf < 1 && lead, r, x, b } };
}

export function solveTxLine(input: TxLineInput): TxLineResult {
  const f = fmtTxLine;
  const { model, kv, mw, pf, lead, r, x, b } = input;
  const z: TxCx = [r, x];
  const y: TxCx = [0, b * 1e-6];
  const yz = mul(y, z);
  const one: TxCx = [1, 0];
  let a: TxCx = one;
  let bb: TxCx = z;
  let c: TxCx = [0, 0];
  if (model === 'pi') {
    a = add(one, scale(yz, 0.5));
    c = mul(y, add(one, scale(yz, 0.25)));
  } else if (model === 'tee') {
    a = add(one, scale(yz, 0.5));
    bb = mul(z, add(one, scale(yz, 0.25)));
    c = y;
  }
  const d = a;
  // Per phase: volts and amps.
  const vrV: TxCx = [(kv * 1000) / Math.sqrt(3), 0];
  const iMag = (mw * 1e6) / (Math.sqrt(3) * kv * 1000 * pf);
  const phi = Math.acos(pf) * (lead ? 1 : -1);
  const ir: TxCx = [iMag * Math.cos(phi), iMag * Math.sin(phi)];
  const vsV = add(mul(a, vrV), mul(bb, ir));
  const is = add(mul(c, vrV), mul(d, ir));
  // Sending complex power S = 3·Vs·conj(Is).
  const s = scale(mul(vsV, [is[0], -is[1]]), 3e-6);
  const ps = s[0];
  const qs = s[1];
  const vsLine = (abs(vsV) * Math.sqrt(3)) / 1000;
  const angleDiff = ((deg(vsV) - deg(is)) * Math.PI) / 180;
  const pfSend = Math.abs(Math.cos(angleDiff));
  const sendLead = Math.sin(angleDiff) < -1e-12;
  const vrNoLoad = vsLine / abs(a);
  const regulation = ((vrNoLoad - kv) / kv) * 100;
  const efficiency = (mw / ps) * 100;
  // Rounded to 12 decimals so floating-point dust does not show as j8.7×10^−19.
  const raw = add(mul(a, d), scale(mul(bb, c), -1));
  const det: TxCx = [Number(raw[0].toFixed(12)), Number(raw[1].toFixed(12))];
  const answer =
    `${TXLINE_MODELS[model].name}: Vs = ${f(vsLine)} kV (line), Is = ${f(abs(is))} A at pf ${f(pfSend)} ${pfSend > 0.99999 ? '(unity)' : sendLead ? 'leading' : 'lagging'}; ` +
    `regulation ${f(regulation)}%, efficiency ${f(efficiency)}% (loss ${f(ps - mw)} MW).`;
  return {
    input,
    a,
    bb,
    c,
    d,
    vr: scale(vrV, 1e-3),
    ir,
    vs: scale(vsV, 1e-3),
    is,
    vsLine,
    vsAngle: deg(vsV),
    isMag: abs(is),
    isAngle: deg(is),
    pfSend,
    sendLead,
    ps,
    qs,
    loss: ps - mw,
    efficiency,
    vrNoLoad,
    regulation,
    det,
    answer,
  };
}
