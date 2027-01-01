/**
 * Two flows sharing one link, with the congestion rules compared by Chiu and Jain (1989).
 * Every round both flows hear the same signal: if x + y is above the capacity both slow down,
 * otherwise both speed up. Fairness is Jain's index (x + y)² ÷ (2(x² + y²)). Deterministic, no AI.
 */

export type AimdRule = 'aimd' | 'aiad' | 'mimd' | 'miad';

export const AIMD_ROUNDS = 40;

export interface AimdInput {
  rule: AimdRule;
  capacity: number;
  x: number;
  y: number;
  /** Added each good round, or multiplied by, depending on the rule. */
  up: number;
  /** Multiplied by after a loss, or taken away, depending on the rule. */
  down: number;
}

export interface AimdRow {
  round: number;
  x: number;
  y: number;
  sum: number;
  fairness: number;
  /** What happened to get here. */
  event: 'start' | 'up' | 'down';
  note: string;
}

export interface AimdResult {
  input: AimdInput;
  rows: AimdRow[];
  losses: number;
  firstLoss: number | null;
  /** Average share of the link used in the second half of the run, 0 to 1. */
  used: number;
  gapStart: number;
  gapEnd: number;
  answer: string;
}

export const AIMD_INFO: Record<AimdRule, { label: string; up: string; down: string; upMul: boolean; downMul: boolean; why: string }> = {
  aimd: { label: 'AIMD (as in TCP)', up: 'Add each round, Mbps', down: 'Multiply by after a loss', upMul: false, downMul: true, why: 'Adding keeps the gap between the flows the same, and every cut shrinks it. The rates move towards equal shares.' },
  aiad: { label: 'AIAD', up: 'Add each round, Mbps', down: 'Take away after a loss, Mbps', upMul: false, downMul: false, why: 'Both flows always change by the same amount, so the gap between them stays as it was at the start.' },
  mimd: { label: 'MIMD', up: 'Multiply by each round', down: 'Multiply by after a loss', upMul: true, downMul: true, why: 'Both flows always change by the same factor, so their ratio stays as it was at the start.' },
  miad: { label: 'MIAD', up: 'Multiply by each round', down: 'Take away after a loss, Mbps', upMul: true, downMul: false, why: 'Multiplying widens the gap and the equal cuts do not close it, so the slower flow is pushed out.' },
};

export const AIMD_EXAMPLES: { label: string; rule: AimdRule; capacity: string; x: string; y: string; up: string; down: string }[] = [
  { label: 'AIMD', rule: 'aimd', capacity: '50', x: '5', y: '35', up: '2', down: '0.5' },
  { label: 'AIAD', rule: 'aiad', capacity: '50', x: '5', y: '35', up: '2', down: '6' },
  { label: 'MIMD', rule: 'mimd', capacity: '50', x: '5', y: '35', up: '1.1', down: '0.5' },
  { label: 'MIAD', rule: 'miad', capacity: '50', x: '15', y: '20', up: '1.1', down: '6' },
];

export function fmtAimd(v: number): string {
  return Math.abs(v) < 1e-9 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−');
}

export function jainTwo(x: number, y: number): number {
  return x === 0 && y === 0 ? 1 : (x + y) ** 2 / (2 * (x * x + y * y));
}

export function parseAimd(rule: AimdRule, capText: string, xText: string, yText: string, upText: string, downText: string): { values?: AimdInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [capacity, x, y, up, down] = [capText, xText, yText, upText, downText].map(num) as [number, number, number, number, number];
  const info = AIMD_INFO[rule];
  if (!(capacity >= 1 && capacity <= 1000)) return { error: 'The link capacity is a number from 1 to 1000 Mbps.' };
  if (![x, y].every((v) => v > 0 && v <= capacity)) return { error: `Each starting rate is above 0 and at most ${fmtAimd(capacity)} Mbps.` };
  if (info.upMul && !(up >= 1.01 && up <= 2)) return { error: 'The increase factor is a number from 1.01 to 2.' };
  if (!info.upMul && !(up > 0 && up <= capacity / 4)) return { error: `The amount added is above 0 and at most ${fmtAimd(capacity / 4)}, a quarter of the link.` };
  if (info.downMul && !(down >= 0.1 && down <= 0.95)) return { error: 'The cut factor is a number from 0.1 to 0.95. TCP uses 0.5.' };
  if (!info.downMul && !(down > 0 && down <= capacity / 4)) return { error: `The amount taken away is above 0 and at most ${fmtAimd(capacity / 4)}, a quarter of the link.` };
  return { values: { rule, capacity, x, y, up, down } };
}

export function solveAimd(input: AimdInput): AimdResult {
  const { rule, capacity, up, down } = input;
  const info = AIMD_INFO[rule];
  const f = fmtAimd;
  const make = (round: number, x: number, y: number, event: AimdRow['event'], note: string): AimdRow => ({ round, x, y, sum: x + y, fairness: jainTwo(x, y), event, note });
  const rows = [make(0, input.x, input.y, 'start', `Start: ${f(input.x)} + ${f(input.y)} = ${f(input.x + input.y)} Mbps on a ${f(capacity)} Mbps link.`)];
  for (let i = 1; i <= AIMD_ROUNDS; i++) {
    const p = rows[i - 1]!;
    // A hair of tolerance, so that landing exactly on the capacity never counts as a loss.
    const over = p.sum > capacity * (1 + 1e-12);
    const step = (v: number) => (over ? (info.downMul ? v * down : Math.max(0, v - down)) : info.upMul ? v * up : v + up);
    const [x, y] = [step(p.x), step(p.y)];
    const how = over ? (info.downMul ? `both are multiplied by ${f(down)}` : `both lose ${f(down)}`) : info.upMul ? `both are multiplied by ${f(up)}` : `both gain ${f(up)}`;
    rows.push(make(i, x, y, over ? 'down' : 'up', `Total was ${f(p.sum)}, ${over ? 'above' : 'not above'} ${f(capacity)}, so ${how}: ${f(x)} and ${f(y)}.`));
  }
  const late = rows.slice(AIMD_ROUNDS / 2 + 1);
  const last = rows[AIMD_ROUNDS]!;
  const used = late.reduce((s, r) => s + Math.min(r.sum, capacity) / capacity, 0) / late.length;
  const loss = rows.find((r) => r.event === 'down');
  const answer = `After ${AIMD_ROUNDS} rounds the flows send ${f(last.x)} and ${f(last.y)} Mbps. Fairness went from ${f(rows[0]!.fairness)} to ${f(last.fairness)}, where 1 means equal shares.`;
  return { input, rows, losses: rows.filter((r) => r.event === 'down').length, firstLoss: loss ? loss.round : null, used, gapStart: Math.abs(input.x - input.y), gapEnd: Math.abs(last.x - last.y), answer };
}
