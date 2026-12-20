/**
 * Gambler's ruin: a player starts with i units and bets 1 unit a round, winning it with probability
 * p and losing it with q = 1 − p, until the money reaches 0 (ruin) or the target N.
 *   P(reach N from i) = (1 − r^i) / (1 − r^N) with r = q/p, or i/N when p = q = 1/2.
 *   Expected rounds D(i) = i/(q − p) − (N/(q − p))·(1 − r^i)/(1 − r^N), or i·(N − i) when fair.
 * Deterministic, no AI.
 */

export const RUIN_LIMITS = { maxTarget: 100 } as const;

export interface RuinInput {
  start: number;
  target: number;
  p: number;
}

export interface RuinPoint {
  k: number;
  win: number;
  rounds: number;
}

export interface RuinResult {
  input: RuinInput;
  q: number;
  /** q/p; 1 for a fair game. */
  ratio: number;
  fair: boolean;
  win: number;
  ruin: number;
  rounds: number;
  /** Expected money when the game stops, N·P(win). */
  expectedEnd: number;
  /** For each starting amount 0…N. */
  points: RuinPoint[];
  working: string;
  answer: string;
}

export function fmtRuin(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

function parseProb(text: string): number | undefined {
  const t = text.trim();
  const frac = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t);
  if (frac) {
    const d = Number(frac[2]);
    return d > 0 ? Number(frac[1]) / d : undefined;
  }
  if (!/^\d*\.?\d+$/.test(t)) return undefined;
  return Number(t);
}

export function parseRuin(startText: string, targetText: string, pText: string): { values?: RuinInput; error?: string } {
  const target = Number(targetText.trim());
  if (!targetText.trim() || !Number.isInteger(target) || target < 2 || target > RUIN_LIMITS.maxTarget) return { error: `The target N is a whole number from 2 to ${RUIN_LIMITS.maxTarget}.` };
  const start = Number(startText.trim());
  if (!startText.trim() || !Number.isInteger(start) || start < 1 || start >= target) return { error: `The starting money is a whole number from 1 to ${target - 1} (between ruin at 0 and the target ${target}).` };
  const p = parseProb(pText);
  if (p === undefined || !(p > 0 && p < 1)) return { error: 'The chance of winning a round is a number between 0 and 1, such as 0.45 or 18/38.' };
  return { values: { start, target, p } };
}

/** P(reach N) and the expected number of rounds from k, by the closed forms. */
function closed(k: number, N: number, p: number): { win: number; rounds: number } {
  const q = 1 - p;
  if (Math.abs(p - q) < 1e-12) return { win: k / N, rounds: k * (N - k) };
  const r = q / p;
  // (1 − r^k)/(1 − r^N), written to stay accurate when r^N is huge.
  const win = r > 1 ? (Math.pow(r, k - N) - Math.pow(r, -N)) / (1 - Math.pow(r, -N)) : (1 - Math.pow(r, k)) / (1 - Math.pow(r, N));
  const rounds = k / (q - p) - (N / (q - p)) * win;
  return { win, rounds };
}

export function solveRuin(input: RuinInput): RuinResult {
  const { start, target: N, p } = input;
  const q = 1 - p;
  const fair = Math.abs(p - q) < 1e-12;
  const ratio = q / p;
  const points: RuinPoint[] = [];
  for (let k = 0; k <= N; k++) {
    const c = closed(k, N, p);
    points.push({ k, win: k === 0 ? 0 : k === N ? 1 : c.win, rounds: k === 0 || k === N ? 0 : Math.max(0, c.rounds) });
  }
  const here = points[start]!;
  const win = here.win;
  const ruin = 1 - win;
  const rounds = here.rounds;
  const expectedEnd = N * win;
  const working = fair
    ? `p = q = 0.5, so P(win) = i/N = ${start}/${N} = ${fmtRuin(win)} and the expected length is i·(N − i) = ${start}·${N - start} = ${fmtRuin(rounds)} rounds.`
    : `r = q/p = ${fmtRuin(q)}/${fmtRuin(p)} = ${fmtRuin(ratio)}; P(win) = (1 − r^${start})/(1 − r^${N}) = ${fmtRuin(win)}; expected rounds = i/(q − p) − (N/(q − p))·P(win) = ${fmtRuin(rounds)}.`;
  const game = fair ? 'a fair game' : p < q ? 'a game that favours the house' : 'a game in your favour';
  const answer = `Starting with ${start} and betting 1 a round at p = ${fmtRuin(p)} (${game}), you reach ${N} with probability ${fmtRuin(win)} and are ruined with probability ${fmtRuin(ruin)}; the game lasts ${fmtRuin(rounds)} rounds on average and ends with ${fmtRuin(expectedEnd)} on average.`;
  return { input, q, ratio, fair, win, ruin, rounds, expectedEnd, points, working, answer };
}
