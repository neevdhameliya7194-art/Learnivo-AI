/**
 * Analytic hierarchy process (AHP) for choosing a technology: weights of the criteria from
 * pairwise judgements (principal eigenvector), Saaty's consistency ratio, the judgement that
 * fits worst, and a weighted score for every option. Deterministic, no AI.
 */

export const AHP_LIMITS = { minCriteria: 2, maxCriteria: 6, maxOptions: 6 } as const;
/** Saaty's random index for 1 to 6 criteria. */
export const AHP_RANDOM_INDEX = [0, 0, 0.58, 0.9, 1.12, 1.24] as const;

export interface AhpInput {
  criteria: string[];
  /** Full matrix: how many times more important row is than column. */
  matrix: number[][];
  options: { name: string; scores: number[] }[];
}

export interface AhpResult {
  input: AhpInput;
  weights: number[];
  lambda: number;
  ci: number;
  /** Consistency ratio, or 0 for two criteria, which are always consistent. */
  cr: number;
  consistent: boolean;
  /** The judgement furthest from the ratio of the weights. */
  worst: { row: number; col: number; given: number; implied: number };
  totals: number[];
  /** Best first; ties keep the typed order. */
  ranking: number[];
  lines: string[];
  answer: string;
}

export const showAhp = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toFixed(3))).replace('-', '−');
/** 3, 0.3333 → 1/3, and so on. */
export const showJudgement = (x: number): string => (x >= 0.9995 ? showAhp(x) : `1/${showAhp(1 / x)}`);

export function parseAhp(f: { criteria: string; judgements: string; options: string }): { values?: AhpInput; error?: string } {
  const L = AHP_LIMITS;
  const criteria = f.criteria.split(/[\s,]+/).filter(Boolean);
  const n = criteria.length;
  if (n < L.minCriteria || n > L.maxCriteria) return { error: `Name ${L.minCriteria} to ${L.maxCriteria} criteria, one word each, such as Cost Speed Support.` };
  if (new Set(criteria.map((c) => c.toLowerCase())).size < n) return { error: 'Two criteria have the same name.' };
  if (criteria.some((c) => c.length > 10)) return { error: 'Keep the names of the criteria to 10 letters.' };
  const judge = (s: string) => {
    const m = /^(\d+(?:\.\d+)?)(?:\/(\d+(?:\.\d+)?))?$/.exec(s);
    return m ? Number(m[1]) / Number(m[2] ?? 1) : NaN;
  };
  const rows = f.judgements.split(/\n+/).map((l) => l.split(/[\s,]+/).filter(Boolean)).filter((l) => l.length);
  if (rows.length !== n - 1) return { error: `${n} criteria need ${n - 1} line${n === 2 ? '' : 's'} of judgements, one for each criterion but the last.` };
  const matrix: number[][] = criteria.map((_, i) => criteria.map((_c, j) => (i === j ? 1 : 0)));
  for (const [i, row] of rows.entries()) {
    if (row.length !== n - 1 - i) return { error: `Line ${i + 1} compares ${criteria[i]} with ${criteria.slice(i + 1).join(', ')}, so it needs ${n - 1 - i} number${n - 1 - i === 1 ? '' : 's'}.` };
    for (const [k, s] of row.entries()) {
      const v = judge(s);
      if (!(v >= 1 / 9 - 1e-9 && v <= 9)) return { error: `"${s}" is not a judgement from 1/9 to 9. Write 3, or 1/3 for the other way round.` };
      matrix[i]![i + 1 + k] = v;
      matrix[i + 1 + k]![i] = 1 / v;
    }
  }
  const lines = f.options.split(/\n+/).map((l) => l.split(/[\s,]+/).filter(Boolean)).filter((l) => l.length);
  if (lines.length < 2 || lines.length > L.maxOptions) return { error: `Type 2 to ${L.maxOptions} options, one on each line: a name and a score from 0 to 10 for every criterion.` };
  const options: AhpInput['options'] = [];
  for (const [i, w] of lines.entries()) {
    const scores = w.slice(1).map((s) => (/^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN));
    if (scores.length !== n || scores.some((x) => !(x <= 10))) return { error: `Option ${i + 1} needs a one-word name and ${n} scores from 0 to 10.` };
    if (w[0]!.length > 12) return { error: `Keep the name of option ${i + 1} to 12 letters.` };
    if (options.some((o) => o.name === w[0])) return { error: `The option ${w[0]} is listed twice.` };
    options.push({ name: w[0]!, scores });
  }
  return { values: { criteria, matrix, options } };
}

export function solveAhp(input: AhpInput): AhpResult {
  const { criteria, matrix, options } = input;
  const n = criteria.length;
  const s = showAhp;
  let weights: number[] = criteria.map(() => 1 / n);
  let lambda = n;
  // A matrix of positive numbers has one dominant eigenvector, and repeated multiplication finds it.
  for (let k = 0; k < 500; k++) {
    const next = matrix.map((row) => row.reduce((t, a, j) => t + a * weights[j]!, 0));
    lambda = next.reduce((t, x) => t + x, 0);
    weights = next.map((x) => x / lambda);
  }
  const ci = n > 1 ? Math.max(0, (lambda - n) / (n - 1)) : 0;
  const ri = AHP_RANDOM_INDEX[n - 1]!;
  const cr = ri ? ci / ri : 0;
  const consistent = cr <= 0.1 + 1e-9;
  let worst = { row: 0, col: 1, given: matrix[0]![1]!, implied: weights[0]! / weights[1]! };
  const off = (w: { given: number; implied: number }) => Math.abs(Math.log(w.given / w.implied));
  for (let i = 0; i < n; i++)
    for (let j = i + 1; j < n; j++) {
      const w = { row: i, col: j, given: matrix[i]![j]!, implied: weights[i]! / weights[j]! };
      if (off(w) > off(worst) + 1e-9) worst = w;
    }
  const totals = options.map((o) => o.scores.reduce((t, x, j) => t + x * weights[j]!, 0));
  const ranking = options.map((_, i) => i).sort((a, b) => (Math.abs(totals[a]! - totals[b]!) < 1e-9 ? a - b : totals[b]! - totals[a]!));
  const [first, second] = [ranking[0]!, ranking[1]!];
  const tie = Math.abs(totals[first]! - totals[second]!) < 1e-9;
  const most = Math.max(...weights);
  const heavy = criteria.filter((_, i) => weights[i]! > most - 1e-9);
  const percent = (x: number) => `${Number((x * 100).toFixed(1))}%`;
  return {
    input,
    weights,
    lambda,
    ci,
    cr,
    consistent,
    worst,
    totals,
    ranking,
    lines: [
      `Weights: ${criteria.map((c, i) => `${c} ${s(weights[i]!)}`).join(', ')}. They add up to 1.`,
      n === 2 ? 'Two criteria need only one judgement, so it cannot contradict anything.' : `λmax = ${s(lambda)}. CI = (λmax − n)/(n − 1) = (${s(lambda)} − ${n})/${n - 1} = ${s(ci)}. CR = CI/RI = ${s(ci)}/${ri} = ${s(cr)}, ${consistent ? 'within the usual limit of 0.1' : 'above the usual limit of 0.1'}.`,
      off(worst) < 1e-6 ? 'Every judgement agrees exactly with the weights.' : `The judgement that fits worst: ${criteria[worst.row]} against ${criteria[worst.col]} was given as ${showJudgement(worst.given)}, while the weights say ${showJudgement(worst.implied)}.`,
      ...options.map((o, i) => `${o.name}: ${o.scores.map((x, j) => `${s(x)}×${s(weights[j]!)}`).join(' + ')} = ${s(totals[i]!)}.`),
    ],
    answer: `${tie ? `${options[first]!.name} and ${options[second]!.name} tie at ${s(totals[first]!)} out of 10` : `Choose ${options[first]!.name}: it scores ${s(totals[first]!)} out of 10, ahead of ${options[second]!.name} at ${s(totals[second]!)}`}. ${heavy.length === n ? `All criteria count equally, ${percent(most)} each` : heavy.length > 1 ? `${heavy.join(' and ')} count most, ${percent(most)} each` : `${heavy[0]} counts most, ${percent(most)}`}.${consistent ? '' : ' The judgements contradict each other, so check them first.'}`,
  };
}
