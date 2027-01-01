/**
 * Equal-area criterion for one generator on an infinite busbar. Power sent out is P·sin δ with a different
 * P before (p1), during (p2) and after (p3) the fault; the turbine power pm is constant and there is no damping.
 * Swing equation: (H / πf)·δ″ = pm − P·sin δ, δ in radians and power per unit. The rotor stays in step when
 * the area gained during the fault is at most the area available afterwards. Deterministic, no AI.
 */

export interface EqAreaInput {
  pm: number;
  p1: number;
  p2: number;
  p3: number;
  h: number;
  f: number;
  /** Clearing time in seconds. */
  tc: number;
}

export type EqAreaLimit = 'angle' | 'always' | 'never';

export interface EqAreaResult {
  input: EqAreaInput;
  /** Angles in radians. */
  delta0: number;
  deltaMax: number;
  /** 'angle': there is a critical angle. 'always': safe however long the fault lasts. 'never': lost even if cleared at once. */
  limit: EqAreaLimit;
  deltaCr: number | null;
  tCr: number | null;
  /** Rotor angle when the fault is cleared, and the area gained until then. */
  deltaC: number;
  gained: number;
  available: number;
  stable: boolean;
  /** Largest angle of the first swing when the machine stays in step. */
  peak: number | null;
  /** Swing curve: time in s, angle in radians. */
  swing: { t: number; d: number }[];
  answer: string;
}

export const EQAREA_SPAN = 1.5;
const DT = 0.0005;

export const showEqArea = (v: number, digits = 4): string => String(Number(v.toPrecision(digits)) + 0).replace('-', '−');
export const eqAreaDeg = (rad: number): string => `${showEqArea((rad * 180) / Math.PI)}°`;

/** Area between the turbine line and P·sin δ from a to b (positive where the rotor speeds up). */
export const eqAreaGain = (pm: number, p: number, a: number, b: number): number => pm * (b - a) + p * (Math.cos(b) - Math.cos(a));

/** One Runge–Kutta step of the swing equation; k = πf / H. */
function step(d: number, w: number, dt: number, pm: number, p: number, k: number): [number, number] {
  const acc = (x: number) => k * (pm - p * Math.sin(x));
  const [d1, w1] = [w, acc(d)];
  const [d2, w2] = [w + (dt / 2) * w1, acc(d + (dt / 2) * d1)];
  const [d3, w3] = [w + (dt / 2) * w2, acc(d + (dt / 2) * d2)];
  const [d4, w4] = [w + dt * w3, acc(d + dt * d3)];
  return [d + (dt / 6) * (d1 + 2 * d2 + 2 * d3 + d4), w + (dt / 6) * (w1 + 2 * w2 + 2 * w3 + w4)];
}

/** Critical clearing time when no power at all is sent during the fault. */
export const eqAreaTime = (h: number, f: number, pm: number, d0: number, dc: number): number => Math.sqrt((2 * h * (dc - d0)) / (Math.PI * f * pm));

export function solveEqArea(input: EqAreaInput): EqAreaResult {
  const { pm, p1, p2, p3, h, f, tc } = input;
  const k = (Math.PI * f) / h;
  const delta0 = Math.asin(pm / p1);
  const deltaMax = Math.PI - Math.asin(pm / p3);

  // During the fault the rotor turns back by itself if the gained area falls to 0 before the unstable point.
  const turnsBack = p2 > pm && eqAreaGain(pm, p2, delta0, Math.PI - Math.asin(pm / p2)) <= 0;
  let limit: EqAreaLimit = 'angle';
  if (eqAreaGain(pm, p3, delta0, deltaMax) > 0) limit = 'never';
  else if (turnsBack) limit = 'always';

  let deltaCr: number | null = null;
  let tCr: number | null = null;
  if (limit === 'angle') {
    deltaCr = Math.acos((pm * (deltaMax - delta0) + p3 * Math.cos(deltaMax) - p2 * Math.cos(delta0)) / (p3 - p2));
    if (p2 === 0) tCr = eqAreaTime(h, f, pm, delta0, deltaCr);
    else {
      let [d, w, t] = [delta0, 0, 0];
      while (t < 60) {
        const [nd, nw] = step(d, w, DT, pm, p2, k);
        if (nd >= deltaCr) {
          t += (DT * (deltaCr - d)) / (nd - d);
          break;
        }
        [d, w, t] = [nd, nw, t + DT];
      }
      tCr = t;
    }
  }

  // Swing curve: the last fault step is shortened so that the switch happens exactly at tc.
  const swing = [{ t: 0, d: delta0 }];
  let [d, w, t] = [delta0, 0, 0];
  const nFault = Math.ceil(tc / DT - 1e-9);
  for (let i = 1; i <= nFault; i++) {
    [d, w] = step(d, w, tc / nFault, pm, p2, k);
    t = (i * tc) / nFault;
    if (i % 20 === 0 && i < nFault) swing.push({ t, d });
  }
  const deltaC = d;
  swing.push({ t: tc, d });
  for (let i = 1; t < EQAREA_SPAN && d < 2 * Math.PI; i++) {
    [d, w] = step(d, w, DT, pm, p3, k);
    t += DT;
    if (i % 20 === 0) swing.push({ t, d });
  }

  const stable = limit === 'always' || (limit === 'angle' && deltaC <= deltaCr!);
  const gained = eqAreaGain(pm, p2, delta0, deltaC);
  const available = -eqAreaGain(pm, p3, deltaC, deltaMax);
  let peak: number | null = null;
  if (stable) {
    // Between the larger of the clearing angle and the new balance angle, and deltaMax, the area only falls.
    let [lo, hi] = [Math.max(deltaC, Math.asin(pm / p3)), deltaMax];
    for (let i = 0; i < 80; i++) {
      const m = (lo + hi) / 2;
      if (gained + eqAreaGain(pm, p3, deltaC, m) > 0) lo = m;
      else hi = m;
    }
    peak = (lo + hi) / 2;
  }

  const verdict = stable ? `Cleared after ${showEqArea(tc)} s the generator stays in step and swings out to ${eqAreaDeg(peak!)}.` : `Cleared after ${showEqArea(tc)} s the generator falls out of step.`;
  const rule =
    limit === 'angle'
      ? `Critical clearing angle ${eqAreaDeg(deltaCr!)}, critical clearing time ${showEqArea(tCr!, 3)} s.`
      : limit === 'always'
        ? 'There is no critical angle: the rotor turns back even while the fault lasts.'
        : 'No clearing time is short enough: the line after the fault is too weak.';
  return { input, delta0, deltaMax, limit, deltaCr, tCr, deltaC, gained, available, stable, peak, swing, answer: `${rule} ${verdict}` };
}

export function parseEqArea(t: Record<keyof EqAreaInput, string>): { values?: EqAreaInput; error?: string } {
  const num = (s: string) => (/^\d{1,4}(\.\d{1,4})?$|^\.\d{1,4}$/.test(s.trim()) ? Number(s) : NaN);
  const v = { pm: num(t.pm), p1: num(t.p1), p2: num(t.p2), p3: num(t.p3), h: num(t.h), f: num(t.f), tc: num(t.tc) };
  if (!(v.pm >= 0.05 && v.pm <= 10)) return { error: 'The turbine power must be 0.05 to 10 per unit.' };
  if (!(v.p1 > v.pm && v.p1 <= 20)) return { error: 'Before the fault the line must be able to carry more than the turbine power (at most 20 per unit).' };
  if (!(v.p3 > v.pm && v.p3 <= v.p1)) return { error: 'After the fault the peak must be above the turbine power and not above the peak before the fault.' };
  if (!(v.p2 >= 0 && v.p2 < v.p3)) return { error: 'During the fault the peak must be 0 or more, and below the peak after the fault.' };
  if (!(v.h >= 0.5 && v.h <= 20)) return { error: 'The inertia constant H must be 0.5 to 20 MJ/MVA.' };
  if (!(v.f >= 10 && v.f <= 100)) return { error: 'The frequency must be 10 to 100 Hz.' };
  if (!(v.tc >= 0.01 && v.tc <= 1)) return { error: 'The clearing time must be 0.01 to 1 s.' };
  return { values: v };
}
