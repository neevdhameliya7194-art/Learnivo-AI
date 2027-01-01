/**
 * Brooks's law with the textbook communication-path model: a team of n people has
 * n(n − 1)/2 two-person communication paths, and every path costs some output. Team output is
 *   people × output each − paths × loss per path,
 * so adding people late (newcomers produce less while they learn) can lower the total.
 * Deterministic, no AI.
 */

export const BROOKS_LIMITS = { minTeam: 2, maxTeam: 12, maxAdded: 8, maxRate: 100000 } as const;

export interface BrooksInput {
  /** People on the team now. */
  team: number;
  /** Output of one experienced person working alone, in LOC a year. */
  each: number;
  /** Output lost on every communication path, in LOC a year. */
  loss: number;
  /** People added (0 for none). */
  added: number;
  /** Output of each newcomer in the time that is left, in LOC a year. */
  newEach: number;
}

export interface BrooksSizeRow {
  size: number;
  paths: number;
  output: number;
}

export interface BrooksResult {
  input: BrooksInput;
  pathsBefore: number;
  pathsAfter: number;
  newPaths: number;
  outputBefore: number;
  outputAfter: number;
  /** outputAfter − outputBefore. */
  change: number;
  /** Output each newcomer needs to pay for the new paths (absent when nobody is added). */
  breakEven?: number;
  /** Smallest team of experienced people with the highest output. */
  bestTeam: number;
  bestOutput: number;
  /** Output of all-experienced teams from 1 person up to at most 20 people. */
  sizes: BrooksSizeRow[];
  steps: string[];
  answer: string;
}

/** Communication paths between n people: every pair is one path. */
export function brooksPaths(n: number): number {
  return (n * n - n) / 2;
}

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');
const people = (n: number) => (n === 1 ? '1 person' : `${n} people`);

function whole(text: string): number | undefined {
  const t = text.trim();
  return /^\d+$/.test(t) ? Number(t) : undefined;
}

function amount(text: string): number | undefined {
  const t = text.trim().replace(/,/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : undefined;
}

export function parseBrooks(team: string, each: string, loss: string, added: string, newEach: string): { values?: BrooksInput; error?: string } {
  const n = whole(team);
  if (n === undefined) return { error: 'Type the team size as a whole number, such as 4.' };
  if (n < BROOKS_LIMITS.minTeam || n > BROOKS_LIMITS.maxTeam) return { error: `Use a team of ${BROOKS_LIMITS.minTeam} to ${BROOKS_LIMITS.maxTeam} people.` };
  const p = amount(each);
  if (p === undefined || p <= 0) return { error: 'Type the output of one person as a number above 0, such as 5000.' };
  if (p > BROOKS_LIMITS.maxRate) return { error: `Keep the output of one person at ${BROOKS_LIMITS.maxRate} or less.` };
  const l = amount(loss);
  if (l === undefined || l <= 0) return { error: 'Type the loss on each path as a number above 0, such as 250.' };
  if (l > p) return { error: 'The loss on one path cannot be more than one person produces.' };
  const m = whole(added);
  if (m === undefined) return { error: 'Type the number of people added as a whole number; 0 for none.' };
  if (m > BROOKS_LIMITS.maxAdded) return { error: `Add at most ${BROOKS_LIMITS.maxAdded} people.` };
  const q = amount(newEach);
  if (q === undefined) return { error: 'Type the output of each newcomer as a number, such as 840; 0 if they only learn.' };
  if (q > p) return { error: 'A newcomer cannot produce more than an experienced person here.' };
  return { values: { team: n, each: p, loss: l, added: m, newEach: q } };
}

export function solveBrooks(input: BrooksInput): BrooksResult {
  const { team: n, each: p, loss: l, added: m, newEach: q } = input;
  const pathsBefore = brooksPaths(n);
  const pathsAfter = brooksPaths(n + m);
  const newPaths = pathsAfter - pathsBefore;
  const outputBefore = n * p - pathsBefore * l;
  const outputAfter = n * p + m * q - pathsAfter * l;
  const change = outputAfter - outputBefore;
  // One more experienced person on a team of k adds p and k new paths, so growth pays while k·l < p.
  const bestTeam = Math.max(1, Math.ceil(p / l - 1e-9));
  const bestOutput = bestTeam * p - brooksPaths(bestTeam) * l;
  const upTo = Math.max(n + m, Math.min(20, Math.max(8, bestTeam + 2)));
  const sizes: BrooksSizeRow[] = [];
  for (let k = 1; k <= upTo; k++) sizes.push({ size: k, paths: brooksPaths(k), output: k * p - brooksPaths(k) * l });

  const steps = [`Paths before = n(n − 1)/2 = ${n} × ${n - 1} / 2 = ${pathsBefore}`, `Output before = ${n} × ${show(p)} − ${pathsBefore} × ${show(l)} = ${show(outputBefore)} LOC a year`];
  let breakEven: number | undefined;
  let answer: string;
  if (m > 0) {
    breakEven = (newPaths * l) / m;
    steps.push(`Paths after = ${n + m} × ${n + m - 1} / 2 = ${pathsAfter}, so ${newPaths} new path${newPaths === 1 ? '' : 's'}`);
    steps.push(`Output after = ${n} × ${show(p)} + ${m} × ${show(q)} − ${pathsAfter} × ${show(l)} = ${show(outputAfter)} LOC a year`);
    steps.push(`Break-even: each newcomer must produce more than ${newPaths} × ${show(l)} / ${m} = ${show(breakEven)} LOC a year to pay for the new paths.`);
    const verdict = change < 0 ? `${show(-change)} lower` : change > 0 ? `${show(change)} higher` : 'no change';
    answer = `Adding ${people(m)} to a team of ${n} raises the communication paths from ${pathsBefore} to ${pathsAfter} and takes the team’s output from ${show(outputBefore)} to ${show(outputAfter)} LOC a year: ${verdict}. The newcomers add ${show(m * q)}, and the ${newPaths} new path${newPaths === 1 ? '' : 's'} cost ${show(newPaths * l)}.`;
  } else {
    answer = `A team of ${n} has ${pathsBefore} communication path${pathsBefore === 1 ? '' : 's'} and produces ${show(outputBefore)} LOC a year: ${show(n * p)} from its people less ${show(pathsBefore * l)} lost to communication.`;
  }
  steps.push(`With everyone at ${show(p)} LOC a year, output is highest at a team of ${bestTeam} (${show(bestOutput)} LOC a year); a bigger team produces no more.`);
  return { input, pathsBefore, pathsAfter, newPaths, outputBefore, outputAfter, change, ...(breakEven === undefined ? {} : { breakEven }), bestTeam, bestOutput, sizes, steps, answer };
}
