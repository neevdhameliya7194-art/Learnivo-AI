/**
 * String of suspension insulators: the pins leak charging current to the tower, so the disc next to
 * the line carries the largest share of the voltage. String efficiency, flashover and the effect of a
 * guard ring. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface InsulatorInput {
  discs: number;
  /** Line voltage between two phases, kV. */
  line: number;
  /** Capacitance pin-to-tower, and pin-to-line (guard ring), each divided by the capacitance of one disc. */
  k: number;
  g: number;
  /** Highest voltage one disc stands, kV. */
  limit: number;
}

export interface InsulatorResult {
  input: InsulatorInput;
  phase: number;
  /** Voltage on every disc, kV, from the tower down to the line, and the same divided by the first one. */
  volts: number[];
  ratio: number[];
  worst: number;
  efficiency: number;
  /** Highest line voltage at which no disc passes its limit, kV. */
  maxLine: number;
  safe: boolean;
  /** Fewest discs that keep every disc within the limit, or null if 30 are not enough. */
  needed: number | null;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
export const INSULATOR_MOST = 12;

export function parseInsulator(f: { discs: string; line: string; k: string; g: string; limit: string }): { values?: InsulatorInput; error?: string } {
  const [discs, line, k, g, limit] = [f.discs, f.line, f.k, f.g, f.limit].map((t) => Number(t.trim() || NaN)) as [number, number, number, number, number];
  if (!(Number.isInteger(discs) && discs >= 1 && discs <= INSULATOR_MOST)) return { error: `The number of discs must be a whole number from 1 to ${INSULATOR_MOST}.` };
  if (!(line >= 1 && line <= 1200)) return { error: 'The line voltage must be 1 to 1200 kV.' };
  if (!(k >= 0 && k <= 1)) return { error: 'The pin-to-tower ratio must be 0 to 1.' };
  if (!(g >= 0 && g <= 1)) return { error: 'The guard-ring ratio must be 0 to 1.' };
  if (!(limit >= 1 && limit <= 100)) return { error: 'The limit of one disc must be 1 to 100 kV.' };
  return { values: { discs, line, k, g, limit } };
}

/**
 * Shares of the phase voltage on n discs, from the tower down. Kirchhoff's current law at pin i, whose
 * voltage to the tower is u(i): u(i+1) − u(i) = u(i) − u(i−1) + k·u(i) − g·(U − u(i)).
 */
export function insulatorShares(n: number, k: number, g: number): number[] {
  // u(i) = a(i)·v1 + b(i)·U is linear in the unknown first voltage v1, so one pass is enough.
  const a = [0, 1];
  const b = [0, 0];
  for (let i = 1; i < n; i++) {
    a.push(2 * a[i]! - a[i - 1]! + (k + g) * a[i]!);
    b.push(2 * b[i]! - b[i - 1]! + (k + g) * b[i]! - g);
  }
  const v1 = (1 - b[n]!) / a[n]!;
  const u = a.map((x, i) => x * v1 + b[i]!);
  return u.slice(1).map((x, i) => x - u[i]!);
}

export function solveInsulator(input: InsulatorInput): InsulatorResult {
  const { discs, line, k, g, limit } = input;
  const phase = line / Math.sqrt(3);
  const shares = insulatorShares(discs, k, g);
  const volts = shares.map((x) => x * phase);
  const ratio = shares.map((x) => x / shares[0]!);
  const top = Math.max(...shares);
  const worst = shares.findIndex((x) => x >= top - 1e-12);
  const efficiency = 1 / (discs * top);
  const maxLine = (limit / top) * Math.sqrt(3);
  const safe = volts[worst]! <= limit * (1 + 1e-9);
  let needed: number | null = null;
  for (let n = 1; n <= 30 && needed === null; n++) if (Math.max(...insulatorShares(n, k, g)) * phase <= limit * (1 + 1e-9)) needed = n;
  const list = (xs: number[]) => xs.map(s4).join(', ');
  const place = discs === 1 ? 'the only disc' : worst === discs - 1 ? 'the disc next to the line' : worst === 0 ? 'the disc next to the tower' : `disc ${worst + 1} from the tower`;
  const even = top - Math.min(...shares) < 1e-9;
  return {
    input,
    phase,
    volts,
    ratio,
    worst,
    efficiency,
    maxLine,
    safe,
    needed,
    lines: [
      `Voltage across the string: ${s4(line)} ÷ √3 = ${s4(phase)} kV, from the line to the tower.`,
      discs === 1
        ? 'One disc has no pin in between, so it carries all of it.'
        : g === 0
          ? `At each pin the current of the next disc is the current of this disc plus the leak to the tower: V(i+1) = V(i) + ${s4(k)} × (V1 + … + V(i)).`
          : `At each pin a part leaks to the tower and a part arrives from the guard ring: V(i+1) = V(i) + ${s4(k)} × (voltage from tower to pin) − ${s4(g)} × (voltage from pin to line).`,
      `Compared with the first disc: ${list(ratio)}. The sum is ${s4(ratio.reduce((x, y) => x + y, 0))}, so V1 = ${s4(phase)} ÷ ${s4(ratio.reduce((x, y) => x + y, 0))} = ${s4(volts[0]!)} kV.`,
      `Voltages from the tower down: ${list(volts)} kV.`,
      `String efficiency = ${s4(phase)} ÷ (${discs} × ${s4(volts[worst]!)}) = ${s4(efficiency * 100)}%.`,
      `Highest line voltage for a limit of ${s4(limit)} kV on each disc: √3 × ${discs} × ${s4(limit)} × ${s4(efficiency)} = ${s4(maxLine)} kV.`,
      needed === null ? 'Even 30 discs would not be enough: with this much leakage, extra discs near the tower hardly help.' : `Fewest discs for ${s4(line)} kV: ${needed}.`,
    ],
    answer: `${even && discs > 1 ? `Every disc carries ${s4(volts[0]!)} kV` : `${place[0]!.toUpperCase()}${place.slice(1)} carries ${s4(volts[worst]!)} kV`}, ${safe ? 'within' : 'more than'} its limit of ${s4(limit)} kV. String efficiency ${s4(efficiency * 100)}%.`,
  };
}
