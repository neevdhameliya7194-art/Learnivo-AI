/**
 * Pairwise (all-pairs) combinatorial testing: a small set of test cases in which every value of
 * every parameter meets every value of every other parameter at least once. Built with the
 * IPOG strategy (in-parameter-order: start with every combination of the first two parameters,
 * then add one parameter at a time by horizontal growth and vertical growth). Deterministic, no AI.
 */

export const PAIRWISE_LIMITS = { params: 6, minParams: 2, values: 5, nameLength: 16 } as const;

export interface PairwiseParam {
  name: string;
  values: string[];
}

export interface PairwiseInput {
  params: PairwiseParam[];
}

/** One parameter per line: "Name: value, value, value". */
export function parsePairwise(text: string): { values?: PairwiseInput; error?: string } {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type one parameter per line, such as "Browser: Chrome, Firefox, Safari".' };
  if (lines.length < PAIRWISE_LIMITS.minParams) return { error: 'Pairwise testing needs at least 2 parameters, one per line.' };
  if (lines.length > PAIRWISE_LIMITS.params) return { error: `Use at most ${PAIRWISE_LIMITS.params} parameters.` };
  const params: PairwiseParam[] = [];
  for (let i = 0; i < lines.length; i++) {
    const m = /^([^:]+):(.*)$/.exec(lines[i]!);
    if (!m) return { error: `Line ${i + 1} needs a name, a colon and its values, such as "OS: Windows, Linux".` };
    const name = m[1]!.trim();
    if (!name || name.length > PAIRWISE_LIMITS.nameLength) return { error: `Line ${i + 1}: give the parameter a name of 1 to ${PAIRWISE_LIMITS.nameLength} characters before the colon.` };
    if (params.some((p) => p.name.toLowerCase() === name.toLowerCase())) return { error: `The parameter ${name} is listed twice.` };
    const values = m[2]!.split(',').map((v) => v.trim()).filter(Boolean);
    if (values.length < 2) return { error: `${name} needs at least 2 values, separated by commas.` };
    if (values.length > PAIRWISE_LIMITS.values) return { error: `${name} has more than ${PAIRWISE_LIMITS.values} values.` };
    if (values.some((v) => v.length > PAIRWISE_LIMITS.nameLength)) return { error: `A value of ${name} is too long. Keep values to ${PAIRWISE_LIMITS.nameLength} characters.` };
    if (new Set(values.map((v) => v.toLowerCase())).size !== values.length) return { error: `${name} has the same value twice.` };
    params.push({ name, values });
  }
  return { values: { params } };
}

export interface PairwiseStep {
  param: string;
  /** Values chosen for the existing tests, by horizontal growth. */
  horizontal: number;
  /** Tests added by vertical growth. */
  added: number;
  note: string;
}

export interface PairwiseResult {
  input: PairwiseInput;
  /** Each test is one value index per parameter. */
  tests: number[][];
  /** Value indexes that were free ("don't care") and filled with the first value. */
  filled: boolean[][];
  exhaustive: number;
  totalPairs: number;
  /** The product of the two largest value counts: no pairwise set can be smaller. */
  lowerBound: number;
  steps: PairwiseStep[];
  /** For each pair of parameters (i < j): which test first covers each value pair, [a][b] → test number (1-based). */
  coverBy: (i: number, j: number) => number[][];
  answer: string;
}

export function solvePairwise(input: PairwiseInput): PairwiseResult {
  const P = input.params;
  const n = P.length;
  const sizes = P.map((p) => p.values.length);
  // null is a "don't care" slot left by vertical growth.
  const tests: (number | null)[][] = [];
  for (let a = 0; a < sizes[0]!; a++) for (let b = 0; b < sizes[1]!; b++) tests.push([a, b]);
  const steps: PairwiseStep[] = [{ param: `${P[0]!.name} and ${P[1]!.name}`, horizontal: 0, added: tests.length, note: `Start with every combination of ${P[0]!.name} and ${P[1]!.name}: ${sizes[0]} × ${sizes[1]} = ${tests.length} tests.` }];
  const key = (j: number, a: number, v: number) => `${j}:${a}:${v}`;
  for (let i = 2; i < n; i++) {
    const uncovered = new Set<string>();
    for (let j = 0; j < i; j++) for (let a = 0; a < sizes[j]!; a++) for (let v = 0; v < sizes[i]!; v++) uncovered.add(key(j, a, v));
    // Horizontal growth: give each existing test the value of the new parameter that covers the most new pairs.
    for (const t of tests) {
      let best = 0;
      let bestGain = -1;
      for (let v = 0; v < sizes[i]!; v++) {
        let gain = 0;
        for (let j = 0; j < i; j++) if (t[j] !== null && uncovered.has(key(j, t[j]!, v))) gain++;
        if (gain > bestGain) {
          best = v;
          bestGain = gain;
        }
      }
      t[i] = best;
      for (let j = 0; j < i; j++) if (t[j] !== null) uncovered.delete(key(j, t[j]!, best));
    }
    // Vertical growth: cover what is left, reusing any test whose slot for that parameter is still free.
    const before = tests.length;
    for (let j = 0; j < i; j++)
      for (let a = 0; a < sizes[j]!; a++)
        for (let v = 0; v < sizes[i]!; v++) {
          if (!uncovered.has(key(j, a, v))) continue;
          const slot = tests.find((t) => t[i] === v && t[j] === null);
          if (slot) slot[j] = a;
          else {
            const t: (number | null)[] = Array.from({ length: i + 1 }, () => null);
            t[j] = a;
            t[i] = v;
            tests.push(t);
          }
          uncovered.delete(key(j, a, v));
        }
    const added = tests.length - before;
    steps.push({ param: P[i]!.name, horizontal: before, added, note: `Add ${P[i]!.name}: choose its value for the ${before} existing tests to cover as many new pairs as possible, then ${added ? `add ${added} test${added === 1 ? '' : 's'} for the pairs still missing` : 'every pair is already covered'}.` });
  }
  const filled = tests.map((t) => t.map((v) => v === null));
  const full = tests.map((t) => t.map((v) => v ?? 0));
  const exhaustive = sizes.reduce((x, y) => x * y, 1);
  let totalPairs = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) totalPairs += sizes[i]! * sizes[j]!;
  const sorted = [...sizes].sort((x, y) => y - x);
  const lowerBound = sorted[0]! * sorted[1]!;
  const coverBy = (i: number, j: number) => {
    const grid = Array.from({ length: sizes[i]! }, () => Array.from({ length: sizes[j]! }, () => 0));
    full.forEach((t, k) => {
      if (!grid[t[i]!]![t[j]!]) grid[t[i]!]![t[j]!] = k + 1;
    });
    return grid;
  };
  const m = full.length;
  const answer = `${m} test${m === 1 ? '' : 's'} cover all ${totalPairs} value pairs, against ${exhaustive} for every combination${m === lowerBound ? ` (the fewest possible: ${sorted[0]} × ${sorted[1]})` : ` (no set can have fewer than ${lowerBound})`}.`;
  return { input, tests: full, filled, exhaustive, totalPairs, lowerBound, steps, coverBy, answer };
}

export const PAIRWISE_EXAMPLES = [
  { label: 'Three on/off options', text: 'Bold: on, off\nItalic: on, off\nUnderline: on, off' },
  { label: 'Web app on devices', text: 'Browser: Chrome, Firefox, Safari\nOS: Windows, Android, iOS\nNetwork: Wi-Fi, 4G\nLanguage: English, Hindi' },
  { label: 'Four 3-value options', text: 'A: a1, a2, a3\nB: b1, b2, b3\nC: c1, c2, c3\nD: d1, d2, d3' },
  { label: 'Six on/off switches', text: 'S1: 0, 1\nS2: 0, 1\nS3: 0, 1\nS4: 0, 1\nS5: 0, 1\nS6: 0, 1' },
] as const;
