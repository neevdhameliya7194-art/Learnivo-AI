/**
 * Thévenin and Norton equivalents of a common one-port: a source Vs with R1 in series, R2 across,
 * then R3 in series to the output terminals A and B. Then a load RL on A–B: its current, voltage
 * and power, and the maximum power transfer. Deterministic, no AI.
 *
 *   Vs ──R1──┬──R3── A
 *            R2
 *   ─────────┴────── B
 */

export interface TheveninInput {
  vs: number;
  r1: number;
  r2: number;
  /** 0 allowed: A connects straight to the R2 node. */
  r3: number;
  /** Load resistance; 0 allowed (short circuit). */
  rl: number;
}

export interface TheveninResult {
  input: TheveninInput;
  vth: number;
  rth: number;
  /** Norton current = short-circuit current. */
  inorton: number;
  il: number;
  vl: number;
  pl: number;
  pmax: number;
  /** Load power over a range of RL, for a curve (RL from 0 to 4·Rth). */
  curve: { rl: number; p: number }[];
  lines: string[];
  answer: string;
}

export const THEVENIN_LIMITS = { maxVolts: 1000, maxOhms: 1e7 } as const;

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));

export function showOhms(r: number): string {
  if (r >= 1e6) return `${s4(r / 1e6)} MΩ`;
  if (r >= 1e3) return `${s4(r / 1e3)} kΩ`;
  return `${s4(r)} Ω`;
}

function showA(a: number): string {
  const m = Math.abs(a);
  if (m >= 1 || m === 0) return `${s4(a)} A`;
  if (m >= 1e-3) return `${s4(a * 1e3)} mA`;
  return `${s4(a * 1e6)} µA`;
}

function showW(w: number): string {
  const m = Math.abs(w);
  if (m >= 1 || m === 0) return `${s4(w)} W`;
  if (m >= 1e-3) return `${s4(w * 1e3)} mW`;
  return `${s4(w * 1e6)} µW`;
}

export const showTheveninVolts = (v: number) => `${s4(v)} V`;
const showVolts = showTheveninVolts;
export const showTheveninAmps = showA;
export const showWatts = showW;

function num(text: string, what: string, max: number, allowZero: boolean): { value?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: `Enter ${what}.` };
  if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { error: `${what[0]!.toUpperCase()}${what.slice(1)} "${t}" is not a number.` };
  const v = Number(t);
  if (!allowZero && v <= 0) return { error: `${what[0]!.toUpperCase()}${what.slice(1)} must be more than 0.` };
  if (v > max) return { error: `${what[0]!.toUpperCase()}${what.slice(1)} is above the limit of ${max}.` };
  return { value: v };
}

export function parseThevenin(vs: string, r1: string, r2: string, r3: string, rl: string): { values?: TheveninInput; error?: string } {
  const a = num(vs, 'the source voltage Vs', THEVENIN_LIMITS.maxVolts, false);
  if (a.error) return { error: a.error };
  const b = num(r1, 'R1', THEVENIN_LIMITS.maxOhms, false);
  if (b.error) return { error: b.error };
  const c = num(r2, 'R2', THEVENIN_LIMITS.maxOhms, false);
  if (c.error) return { error: c.error };
  const d = num(r3, 'R3', THEVENIN_LIMITS.maxOhms, true);
  if (d.error) return { error: d.error };
  const e = num(rl, 'the load RL', THEVENIN_LIMITS.maxOhms, true);
  if (e.error) return { error: e.error };
  return { values: { vs: a.value!, r1: b.value!, r2: c.value!, r3: d.value!, rl: e.value! } };
}

export function solveThevenin(input: TheveninInput): TheveninResult {
  const { vs, r1, r2, r3, rl } = input;
  const vth = (vs * r2) / (r1 + r2);
  const par = (r1 * r2) / (r1 + r2);
  const rth = par + r3;
  const inorton = vth / rth;
  const il = vth / (rth + rl);
  const vl = il * rl;
  const pl = il * il * rl;
  const pmax = (vth * vth) / (4 * rth);
  const curve = Array.from({ length: 81 }, (_, i) => {
    const r = (i / 80) * 4 * rth;
    const cur = vth / (rth + r);
    return { rl: r, p: cur * cur * r };
  });
  const lines = [
    `Vth (open circuit, no current in R3) = Vs × R2 ÷ (R1 + R2) = ${showVolts(vs)} × ${showOhms(r2)} ÷ (${showOhms(r1)} + ${showOhms(r2)}) = ${showVolts(vth)}`,
    `Rth (source replaced by a wire) = R1 ∥ R2 + R3 = ${showOhms(par)} + ${showOhms(r3)} = ${showOhms(rth)}`,
    `Norton current In = Vth ÷ Rth = ${showA(inorton)}, with the same Rth in parallel`,
    `Load current IL = Vth ÷ (Rth + RL) = ${showVolts(vth)} ÷ (${showOhms(rth)} + ${showOhms(rl)}) = ${showA(il)}`,
    `Load voltage VL = IL × RL = ${showVolts(vl)}; load power PL = IL² × RL = ${showW(pl)}`,
    `Maximum power transfer when RL = Rth = ${showOhms(rth)}: Pmax = Vth² ÷ (4 Rth) = ${showW(pmax)}`,
  ];
  const answer = `Thévenin equivalent: ${showVolts(vth)} in series with ${showOhms(rth)}. With RL = ${showOhms(rl)}, IL = ${showA(il)}.`;
  return { input, vth, rth, inorton, il, vl, pl, pmax, curve, lines, answer };
}
