/**
 * Band brake: a band lies over a drum and both ends pull up on a lever below it.
 *   left end   a to the left of the pivot (a = 0: the end sits on the pivot, a simple band brake)
 *   right end  b to the right of the pivot, b > a;  hand force P down at L to the right
 *   T1 / T2 = e^(μθ),  torque = (T1 − T2) r
 *   turning clockwise the left end is the tight one:   P L = T2 b − T1 a
 *   turning anticlockwise the right end is tight:      P L = T1 b − T2 a
 * When the right side is zero or less, the drum pulls the brake on by itself: it locks.
 * Deterministic, no AI.
 */

export interface BandBrakeFields {
  find: 'force' | 'torque';
  drum: string;
  mu: string;
  wrap: string;
  a: string;
  b: string;
  lever: string;
  /** The wanted torque in N·m, or the hand force in N. */
  given: string;
}

export interface BandBrakeInput {
  find: 'force' | 'torque';
  /** Lengths in mm. */
  drum: number;
  mu: number;
  wrap: number;
  a: number;
  b: number;
  lever: number;
  given: number;
}

export interface BandBrakeSide {
  way: 'clockwise' | 'anticlockwise';
  locks: boolean;
  /** Tensions in N; null when the brake locks and the hand force does not set them. */
  tight: number | null;
  slack: number | null;
  force: number | null;
  torque: number | null;
  lines: string[];
}

export interface BandBrakeResult {
  input: BandBrakeInput;
  ratio: number;
  sides: [BandBrakeSide, BandBrakeSide];
  /** Smallest b that does not lock when the drum turns clockwise (mm). */
  limit: number;
  lines: string[];
  answer: string;
}

export function showBrake(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);

export function parseBandBrake(f: BandBrakeFields): { values?: BandBrakeInput; error?: string } {
  const [drum, mu, wrap, a, b, lever, given] = [f.drum, f.mu, f.wrap, f.a, f.b, f.lever, f.given].map(num) as [number, number, number, number, number, number, number];
  if (!(drum >= 50 && drum <= 5000)) return { error: 'The drum diameter must be 50 to 5000 mm.' };
  if (!(mu >= 0.05 && mu <= 0.8)) return { error: 'The friction coefficient must be 0.05 to 0.8.' };
  if (!(wrap >= 45 && wrap <= 330)) return { error: 'The band can touch 45° to 330° of the drum.' };
  if (!(a >= 0 && a <= 2000)) return { error: 'The left distance a must be 0 to 2000 mm.' };
  if (!(b >= 1 && b <= 2000)) return { error: 'The right distance b must be 1 to 2000 mm.' };
  if (b <= a) return { error: 'b must be larger than a. Otherwise pushing the lever down loosens the band.' };
  if (!(lever >= b && lever <= 5000)) return { error: 'The lever must reach at least to b, and be at most 5000 mm long.' };
  if (!(given >= 1 && given <= 1e6)) return { error: f.find === 'force' ? 'The torque must be 1 to 1000000 N·m.' : 'The hand force must be 1 to 1000000 N.' };
  return { values: { find: f.find, drum, mu, wrap, a, b, lever, given } };
}

export function solveBandBrake(input: BandBrakeInput): BandBrakeResult {
  const { find, drum, mu, wrap, a, b, lever, given } = input;
  const s = showBrake;
  const angle = (wrap * Math.PI) / 180;
  const ratio = Math.exp(mu * angle);
  // Torque in N·m, lengths in mm.
  const r = drum / 2000;
  const side = (way: BandBrakeSide['way']): BandBrakeSide => {
    const cw = way === 'clockwise';
    // P L = slack × arm
    const arm = cw ? b - ratio * a : ratio * b - a;
    const locks = arm <= 1e-9 * b;
    const balance = cw ? `P × ${s(lever)} = T2 × ${s(b)} − T1 × ${s(a)}` : `P × ${s(lever)} = T1 × ${s(b)} − T2 × ${s(a)}`;
    const ends = cw ? 'The left end is the tight one.' : 'The right end is the tight one.';
    if (find === 'force') {
      const slack = given / r / (ratio - 1);
      const tight = slack * ratio;
      const force = locks ? 0 : (slack * arm) / lever;
      const first = `${ends} T1 − T2 = ${s(given)} ÷ ${s(r)} = ${s(given / r)} N, so T2 = ${s(slack)} N and T1 = ${s(tight)} N.`;
      return {
        way, locks, tight, slack, force, torque: given,
        lines: [first, locks ? `${balance} is ${Math.abs(arm) <= 1e-9 * b ? 'zero' : 'negative'}: the tight end turns the lever harder than the slack end turns it back. The brake locks without a hand.` : `${balance}, so P = ${s(force)} N.`],
      };
    }
    if (locks) return { way, locks, tight: null, slack: null, force: given, torque: null, lines: [ends, `${balance} would need a negative T2. The band pulls itself tighter and tighter: the brake locks, and the hand force no longer sets the torque.`] };
    const slack = (given * lever) / arm;
    const tight = slack * ratio;
    const torque = (tight - slack) * r;
    return { way, locks, tight, slack, force: given, torque, lines: [`${ends} ${balance} with T1 = ${s(ratio)} T2 gives T2 = ${s(slack)} N and T1 = ${s(tight)} N.`, `Torque = (${s(tight)} − ${s(slack)}) × ${s(r)} = ${s(torque)} N·m.`] };
  };
  const cw = side('clockwise');
  const ccw = side('anticlockwise');
  const limit = a * ratio;
  const lines = [
    `Angle of contact: ${s(wrap)}° = ${s(angle)} rad. T1/T2 = e^(${s(mu)} × ${s(angle)}) = ${s(ratio)}.`,
    a === 0 ? 'The left end sits on the pivot, so it has no lever arm. A simple band brake never locks by itself.' : `Turning clockwise it locks when b is ${s(ratio)} × ${s(a)} = ${s(limit)} mm or less. Here b = ${s(b)} mm.`,
  ];
  let answer: string;
  if (find === 'force') answer = cw.locks ? `For ${s(given)} N·m: turning clockwise the brake locks by itself, with no force. Turning anticlockwise it needs ${s(ccw.force!)} N.` : `For ${s(given)} N·m the hand needs ${s(cw.force!)} N when the drum turns clockwise, and ${s(ccw.force!)} N when it turns anticlockwise.`;
  else answer = cw.locks ? `Turning clockwise the brake locks by itself. Turning anticlockwise ${s(given)} N gives ${s(ccw.torque!)} N·m.` : `${s(given)} N gives a torque of ${s(cw.torque!)} N·m when the drum turns clockwise, and ${s(ccw.torque!)} N·m when it turns anticlockwise.`;
  return { input, ratio, sides: [cw, ccw], limit, lines, answer };
}
