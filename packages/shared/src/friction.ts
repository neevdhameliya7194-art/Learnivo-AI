/**
 * Dry (Coulomb) friction on an inclined plane, as in engineering mechanics: a block of weight W on
 * a slope θ with coefficient μ, pulled by P at an angle α above the slope (up the slope).
 *   N = W cos θ − P sin α, friction ≤ μN, angle of friction φ = atan μ (= angle of repose).
 *   About to move up:   P = W (sin θ + μ cos θ)/(cos α + μ sin α) = W sin(θ + φ)/cos(α − φ)
 *   About to slide down: P = W (sin θ − μ cos θ)/(cos α − μ sin α), zero when θ ≤ φ (self-locking)
 *   Least pull: at α = φ, P = W sin(θ + φ).
 * For a given P the friction needed for balance is compared with μN. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export interface FrictionInput {
  W: number;
  theta: number;
  mu: number;
  alpha: number;
  /** A given pull, or null. */
  P: number | null;
}

export interface FrictionResult {
  input: FrictionInput;
  phi: number;
  selfLocking: boolean;
  /** Pull to start the block up the slope, or null when it would lift the block first. */
  up: number | null;
  /** Pull needed to stop it sliding down (0 when self-locking), or null when no pull at this angle can. */
  down: number | null;
  /** The pull that lifts the block off the slope at this angle (N = 0), or null when α = 0. */
  liftOff: number | null;
  best: { alpha: number; P: number };
  /** For the given pull. */
  state: { N: number; needed: number; available: number; verdict: 'rest' | 'up' | 'down' | 'lifts'; text: string } | null;
  steps: string[];
  answer: string;
}

export const FRICTION_EXAMPLES = [
  { label: 'Pull along the slope', W: '100', theta: '30', mu: '0.25', alpha: '0', P: '50' },
  { label: 'Pull at 20°', W: '500', theta: '25', mu: '0.3', alpha: '20', P: '' },
  { label: 'Self-locking', W: '200', theta: '15', mu: '0.35', alpha: '0', P: '0' },
  { label: 'Steep and smooth', W: '80', theta: '50', mu: '0.2', alpha: '10', P: '40' },
] as const;

const S = (v: number) => sig4(v);
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

function num(t: string, what: string) {
  const s = t.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? { v: Number(s) } : { error: `${what} must be a number.` };
}

export function parseFriction(W: string, theta: string, mu: string, alpha: string, P = ''): { values?: FrictionInput; error?: string } {
  const w = num(W, 'The weight W');
  if (w.error) return { error: w.error };
  if (!(w.v! > 0) || w.v! > 1e6) return { error: 'The weight W is a positive number of newtons, up to 1,000,000.' };
  const t = num(theta, 'The slope angle θ');
  if (t.error) return { error: t.error };
  if (!(t.v! > 0) || !(t.v! < 90)) return { error: 'The slope angle θ is between 0° and 90°.' };
  const m = num(mu, 'μ');
  if (m.error) return { error: m.error };
  if (!(m.v! > 0) || m.v! > 2) return { error: 'μ is between 0 and 2 (dry friction); use a small number such as 0.01 for a nearly smooth slope.' };
  const a = num(alpha, 'The pull angle α');
  if (a.error) return { error: a.error };
  if (!(a.v! >= 0) || !(a.v! < 90)) return { error: 'The pull angle α above the slope is from 0° to less than 90°.' };
  let p: number | null = null;
  if (P.trim()) {
    const q = num(P, 'The pull P');
    if (q.error) return { error: q.error };
    if (q.v! < 0) return { error: 'The pull P cannot be negative: it acts up the slope.' };
    p = q.v!;
  }
  return { values: { W: w.v!, theta: t.v!, mu: m.v!, alpha: a.v!, P: p } };
}

export function solveFriction(input: FrictionInput): FrictionResult {
  const { W, theta, mu, alpha } = input;
  const th = rad(theta);
  const al = rad(alpha);
  const phi = deg(Math.atan(mu));
  const selfLocking = theta <= phi + 1e-12;
  const liftOff = alpha > 0 ? (W * Math.cos(th)) / Math.sin(al) : null;
  let up: number | null = (W * (Math.sin(th) + mu * Math.cos(th))) / (Math.cos(al) + mu * Math.sin(al));
  if (liftOff !== null && up > liftOff) up = null;
  let down: number | null;
  if (selfLocking) down = 0;
  else {
    const den = Math.cos(al) - mu * Math.sin(al);
    down = den > 1e-12 ? (W * (Math.sin(th) - mu * Math.cos(th))) / den : null;
    if (down !== null && liftOff !== null && down > liftOff) down = null;
  }
  const bestP = W * Math.sin(th + Math.atan(mu));
  const best = { alpha: phi, P: bestP };
  const steps = [
    `Angle of friction φ = tan⁻¹ μ = tan⁻¹ ${S(mu)} = ${S(phi)}°. It is also the angle of repose: the steepest slope on which the block rests with no pull.`,
    `Resolve along and across the slope: N = W cos θ − P sin α, and the pull along the slope is P cos α against W sin θ = ${S(W * Math.sin(th))} N.`,
    up !== null
      ? `About to move up (friction down the slope, F = μN): P cos α = W sin θ + μ(W cos θ − P sin α), so P = W(sin θ + μ cos θ)/(cos α + μ sin α) = ${S(up)} N.`
      : `Moving it up at α = ${S(alpha)}° would need more than ${S(liftOff!)} N, which lifts the block off the slope first.`,
    selfLocking
      ? `θ = ${S(theta)}° is not more than φ, so the block is self-locking: friction alone holds it, with no pull.`
      : down !== null
        ? `About to slide down (friction up the slope): P cos α + μ(W cos θ − P sin α) = W sin θ, so P = W(sin θ − μ cos θ)/(cos α − μ sin α) = ${S(down)} N.`
        : `At α = ${S(alpha)}° a bigger pull takes away more friction than it adds along the slope (cos α ≤ μ sin α), so no pull at this angle can hold the block.`,
    `The least pull to start it up acts at α = φ = ${S(phi)}° and is W sin(θ + φ) = ${S(bestP)} N.`,
  ];

  let state: FrictionResult['state'] = null;
  if (input.P !== null) {
    const P = input.P;
    const N = W * Math.cos(th) - P * Math.sin(al);
    // Friction needed up the slope for balance (negative: it must act down the slope).
    const needed = W * Math.sin(th) - P * Math.cos(al);
    if (N < -1e-9) {
      state = { N, needed, available: 0, verdict: 'lifts', text: `With P = ${S(P)} N the normal reaction would be ${S(N)} N, so the block lifts off the slope.` };
    } else {
      const available = mu * N;
      const verdict: 'rest' | 'up' | 'down' = Math.abs(needed) <= available + 1e-9 ? 'rest' : needed > 0 ? 'down' : 'up';
      const dir = needed > 0 ? 'up the slope' : 'down the slope';
      state = {
        N,
        needed,
        available,
        verdict,
        text:
          verdict === 'rest'
            ? `With P = ${S(P)} N: N = ${S(N)} N, balance needs ${S(Math.abs(needed))} N of friction ${Math.abs(needed) < 1e-9 ? '' : dir}, and up to μN = ${S(available)} N is available, so the block stays at rest.`.replace(' of friction , and', ' of friction, and')
            : `With P = ${S(P)} N: N = ${S(N)} N, balance needs ${S(Math.abs(needed))} N of friction ${dir}, but only μN = ${S(available)} N is available, so the block slides ${verdict === 'up' ? 'up' : 'down'} the slope.`,
      };
    }
  }
  const parts = [up !== null ? `${S(up)} N starts it up the slope` : 'it cannot be pulled up at this angle without lifting it', selfLocking ? 'it is self-locking' : down !== null ? `${S(down)} N stops it sliding down` : 'no pull at this angle can hold it'];
  const answer = `φ = ${S(phi)}°. At α = ${S(alpha)}°, ${parts.join(' and ')}.${state ? ` ${state.verdict === 'rest' ? `Under P = ${S(input.P!)} N it stays at rest.` : state.verdict === 'lifts' ? `P = ${S(input.P!)} N lifts it off.` : `Under P = ${S(input.P!)} N it slides ${state.verdict}.`}` : ''}`;
  return { input, phi, selfLocking, up, down, liftOff, best, state, steps, answer };
}
