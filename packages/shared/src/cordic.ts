/**
 * CORDIC: sine, cosine, length and angle from additions and shifts only.
 *   x' = x − d·y·2⁻ⁱ,  y' = y + d·x·2⁻ⁱ,  z' = z − d·atan(2⁻ⁱ)
 * Rotation turns a start vector by a given angle (d = sign of z). Vectoring turns a given vector
 * onto the x-axis (d = the opposite of the sign of y). Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export const CORDIC_LIMITS = { maxSteps: 16 } as const;

export type CordicMode = 'rotate' | 'vector';

export interface CordicInput {
  mode: CordicMode;
  /** Degrees; only for rotation. */
  angle: number;
  /** The vector; only for vectoring. */
  x: number;
  y: number;
  steps: number;
}

export interface CordicRow {
  /** Shift of this step; −1 for the start. */
  i: number;
  /** atan(2⁻ⁱ) in degrees. */
  turn: number;
  /** +1 turns anticlockwise, −1 clockwise, 0 for the start. */
  d: number;
  x: number;
  y: number;
  z: number;
  note: string;
}

export interface CordicResult {
  input: CordicInput;
  rows: CordicRow[];
  /** Product of cos(atan 2⁻ⁱ) over the steps. */
  k: number;
  /** Rotation: cosine and sine. Vectoring: length and angle in degrees. */
  first: number;
  second: number;
  exactFirst: number;
  exactSecond: number;
  /** The angle that is left can never be larger than this, degrees. */
  bound: number;
  lines: string[];
  answer: string;
}

const DEG = 180 / Math.PI;
const s4 = showPlate;

/** Six decimals without trailing zeros, with a proper minus sign. */
export const cordicNum = (v: number): string => {
  const t = String(Number(v.toFixed(6)));
  return (t === '-0' ? '0' : t).replace('-', '−');
};

export const cordicTurn = (i: number): number => Math.atan(2 ** -i) * DEG;

export const cordicGain = (steps: number): number => {
  let k = 1;
  for (let i = 0; i < steps; i++) k /= Math.sqrt(1 + 4 ** -i);
  return k;
};

export function parseCordic(f: { mode: string; angle: string; x: string; y: string; steps: string }): { values?: CordicInput; error?: string } {
  const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
  const mode: CordicMode = f.mode === 'vector' ? 'vector' : 'rotate';
  const steps = num(f.steps);
  if (!(Number.isInteger(steps) && steps >= 1 && steps <= CORDIC_LIMITS.maxSteps)) return { error: `The number of steps must be a whole number from 1 to ${CORDIC_LIMITS.maxSteps}.` };
  if (mode === 'rotate') {
    const angle = num(f.angle);
    if (!(angle >= -90 && angle <= 90)) return { error: 'The angle must be −90° to 90°. Bring a larger one into this range with symmetry first.' };
    return { values: { mode, angle, x: 0, y: 0, steps } };
  }
  const [x, y] = [num(f.x), num(f.y)];
  if (!(x > 0 && x <= 1000)) return { error: 'x must be above 0 and at most 1000. A vector on the left side is mirrored first.' };
  if (!(Math.abs(y) <= 1000)) return { error: 'y must be −1000 to 1000.' };
  return { values: { mode, angle: 0, x, y, steps } };
}

export function solveCordic(input: CordicInput): CordicResult {
  const { mode, steps } = input;
  const rotate = mode === 'rotate';
  const k = cordicGain(steps);
  let [x, y, z] = rotate ? [k, 0, input.angle] : [input.x, input.y, 0];
  const rows: CordicRow[] = [
    {
      i: -1,
      turn: 0,
      d: 0,
      x,
      y,
      z,
      note: rotate ? `Start on the x-axis with x = K = ${cordicNum(k)}, y = 0, and the whole angle z = ${cordicNum(z)}° still to turn.` : `Start with the vector itself, x = ${cordicNum(x)} and y = ${cordicNum(y)}, and z = 0°.`,
    },
  ];
  for (let i = 0; i < steps; i++) {
    const turn = cordicTurn(i);
    // A zero counts as positive, as the sign bit of a register says.
    const d = rotate ? (z >= 0 ? 1 : -1) : y >= 0 ? -1 : 1;
    const why = rotate ? `z is ${z >= 0 ? 'not negative' : 'negative'}` : `y is ${y >= 0 ? 'not negative' : 'negative'}`;
    const [dx, dy] = [y * 2 ** -i, x * 2 ** -i];
    [x, y, z] = [x - d * dx, y + d * dy, z - d * turn];
    rows.push({
      i,
      turn,
      d,
      x,
      y,
      z,
      note: `i = ${i}: ${why}, so turn ${d > 0 ? 'anticlockwise' : 'clockwise'} by ${cordicNum(turn)}°. Shift x and y right by ${i} ${i === 1 ? 'bit' : 'bits'} and ${d > 0 ? 'subtract and add' : 'add and subtract'}: x = ${cordicNum(x)}, y = ${cordicNum(y)}, z = ${cordicNum(z)}°.`,
    });
  }
  const bound = cordicTurn(steps - 1);
  const [first, second] = rotate ? [x, y] : [x * k, z];
  const [exactFirst, exactSecond] = rotate ? [Math.cos(input.angle / DEG), Math.sin(input.angle / DEG)] : [Math.hypot(input.x, input.y), Math.atan2(input.y, input.x) * DEG];
  const n = `${steps} ${steps === 1 ? 'step' : 'steps'}`;
  const lines = rotate
    ? [
        `Every step makes the vector longer by √(1 + 2⁻²ⁱ). For ${n} the correction is K = ${cordicNum(k)}, so the start is x = K and nothing has to be multiplied at the end.`,
        `Turned so far: ${rows.slice(1).map((r) => `${r.d > 0 ? '+' : '−'}${cordicNum(r.turn)}°`).join(' ')} = ${cordicNum(input.angle - z)}°.`,
        `Left over: ${cordicNum(z)}°. It can never be more than the last turn, ${cordicNum(bound)}°.`,
        `True values: cos = ${cordicNum(exactFirst)} and sin = ${cordicNum(exactSecond)}. The errors are ${s4(Math.abs(first - exactFirst))} and ${s4(Math.abs(second - exactSecond))}.`,
      ]
    : [
        `The last x is ${cordicNum(x)}. It is too long by the stretch of ${n}, so multiply by K = ${cordicNum(k)}: length ${cordicNum(first)}.`,
        `The turns that brought the vector down to the x-axis add up to z = ${cordicNum(z)}°, the angle of the vector.`,
        `The vector is still off the axis by at most the last turn, ${cordicNum(bound)}°.`,
        `True values: length ${cordicNum(exactFirst)} and angle ${cordicNum(exactSecond)}°. The errors are ${s4(Math.abs(first - exactFirst))} and ${s4(Math.abs(second - exactSecond))}°.`,
      ];
  const answer = rotate ? `After ${n}: cos ${cordicNum(input.angle)}° ≈ ${cordicNum(first)} and sin ${cordicNum(input.angle)}° ≈ ${cordicNum(second)}.` : `After ${n}: length ≈ ${cordicNum(first)} and angle ≈ ${cordicNum(second)}°.`;
  return { input, rows, k, first, second, exactFirst, exactSecond, bound, lines, answer };
}
