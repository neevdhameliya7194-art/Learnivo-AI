/**
 * Mutation testing of three one-line programs. Each mutant is the program with one small change
 * made by a standard mutation operator (relational operator replacement ROR, logical connector
 * replacement LCR, constant replacement CRP, operand replacement OPR, arithmetic operator
 * replacement AOR). A test kills a mutant when the mutant's output differs from the original's.
 * A mutant is equivalent when no input in the domain (whole numbers 0 to 100 for both inputs)
 * tells it apart from the original; it is found by trying all 101 × 101 inputs and left out of
 * the score. Mutation score = killed ÷ (all mutants − equivalent). Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const MUTATION_LIMITS = { maxTests: 10, lo: 0, hi: 100 } as const;

type Out = number | boolean;

export interface MutationMutant {
  id: string;
  op: 'ROR' | 'LCR' | 'CRP' | 'OPR' | 'AOR';
  /** The change, such as "m >= 40 → m > 40". */
  change: string;
  run: (a: number, b: number) => Out;
}

export interface MutationProgram {
  id: string;
  name: string;
  /** Names of the two inputs. */
  inputs: [string, string];
  code: string;
  run: (a: number, b: number) => Out;
  mutants: MutationMutant[];
}

const mu = (id: string, op: MutationMutant['op'], change: string, run: MutationMutant['run']): MutationMutant => ({ id, op, change, run });

export const MUTATION_PROGRAMS: readonly MutationProgram[] = [
  {
    id: 'pass',
    name: 'Pass rule',
    inputs: ['m', 'att'],
    code: 'pass = m >= 40 && att >= 75',
    run: (m, a) => m >= 40 && a >= 75,
    mutants: [
      mu('M1', 'ROR', 'm >= 40 → m > 40', (m, a) => m > 40 && a >= 75),
      mu('M2', 'ROR', 'm >= 40 → m <= 40', (m, a) => m <= 40 && a >= 75),
      mu('M3', 'ROR', 'm >= 40 → m == 40', (m, a) => m === 40 && a >= 75),
      mu('M4', 'ROR', 'att >= 75 → att > 75', (m, a) => m >= 40 && a > 75),
      mu('M5', 'ROR', 'att >= 75 → att < 75', (m, a) => m >= 40 && a < 75),
      mu('M6', 'LCR', '&& → ||', (m, a) => m >= 40 || a >= 75),
      mu('M7', 'CRP', '40 → 39', (m, a) => m >= 39 && a >= 75),
      mu('M8', 'CRP', '75 → 76', (m, a) => m >= 40 && a >= 76),
      mu('M9', 'CRP', 'm >= 40 → m > 39', (m, a) => m > 39 && a >= 75),
    ],
  },
  {
    id: 'max',
    name: 'Larger of two',
    inputs: ['a', 'b'],
    code: 'return a > b ? a : b',
    run: (a, b) => (a > b ? a : b),
    mutants: [
      mu('M1', 'ROR', 'a > b → a >= b', (a, b) => (a >= b ? a : b)),
      mu('M2', 'ROR', 'a > b → a < b', (a, b) => (a < b ? a : b)),
      mu('M3', 'ROR', 'a > b → a <= b', (a, b) => (a <= b ? a : b)),
      mu('M4', 'ROR', 'a > b → a == b', (a, b) => (a === b ? a : b)),
      mu('M5', 'ROR', 'a > b → a != b', (a, b) => (a !== b ? a : b)),
      mu('M6', 'OPR', '? a : b → ? b : a', (a, b) => (a > b ? b : a)),
      mu('M7', 'OPR', ': b → : a', (a, b) => (a > b ? a : a)),
      mu('M8', 'OPR', '? a → ? b', (a, b) => (a > b ? b : b)),
    ],
  },
  {
    id: 'absdiff',
    name: 'Absolute difference',
    inputs: ['a', 'b'],
    code: 'd = a > b ? a - b : b - a',
    run: (a, b) => (a > b ? a - b : b - a),
    mutants: [
      mu('M1', 'ROR', 'a > b → a >= b', (a, b) => (a >= b ? a - b : b - a)),
      mu('M2', 'ROR', 'a > b → a < b', (a, b) => (a < b ? a - b : b - a)),
      mu('M3', 'ROR', 'a > b → a != b', (a, b) => (a !== b ? a - b : b - a)),
      mu('M4', 'ROR', 'a > b → a == b', (a, b) => (a === b ? a - b : b - a)),
      mu('M5', 'AOR', 'a - b → a + b', (a, b) => (a > b ? a + b : b - a)),
      mu('M6', 'AOR', 'b - a → b + a', (a, b) => (a > b ? a - b : b + a)),
      mu('M7', 'OPR', 'a - b → b - a', (a, b) => (a > b ? b - a : b - a)),
    ],
  },
];

export interface MutationInput {
  program: string;
  tests: [number, number][];
}

export interface MutationRow {
  id: string;
  op: MutationMutant['op'];
  change: string;
  status: 'killed' | 'live' | 'equivalent';
  /** Indexes of the tests that kill it. */
  killers: number[];
  /** The mutant's output for each test. */
  outputs: string[];
  /** For a mutant that is not equivalent: the first input (in order a, then b) that kills it. */
  witness: [number, number] | null;
}

export interface MutationResult {
  input: MutationInput;
  program: MutationProgram;
  /** The original program's output for each test. */
  expected: string[];
  rows: MutationRow[];
  killed: number;
  live: number;
  equivalent: number;
  /** Mutants that can be killed: all minus the equivalent ones. */
  killable: number;
  /** Mutation score in per cent (100 when every mutant is equivalent). */
  score: number;
  /** For each test: how many mutants it kills. */
  killsPerTest: number[];
  steps: string[];
  answer: string;
}

export const MUTATION_EXAMPLES = [
  { label: 'Pass rule, weak tests', program: 'pass', tests: '50, 80; 20, 90' },
  { label: 'Pass rule, boundary tests', program: 'pass', tests: '40, 75; 39, 75; 40, 74; 41, 80' },
  { label: 'Larger of two', program: 'max', tests: '5, 3; 3, 5' },
  { label: 'Absolute difference', program: 'absdiff', tests: '7, 2; 2, 2' },
] as const;

export function showMutationOut(v: Out): string {
  return typeof v === 'boolean' ? (v ? 'true' : 'false') : String(v).replace('-', '−');
}

export function parseMutation(program: string, testsText: string): { values?: MutationInput; error?: string } {
  if (!MUTATION_PROGRAMS.some((p) => p.id === program)) return { error: 'Choose one of the three programs.' };
  const p = MUTATION_PROGRAMS.find((x) => x.id === program)!;
  const parts = testsText
    .split(/[;\n]/)
    .map((s) => s.trim().replace(/^\(|\)$/g, '').trim())
    .filter(Boolean);
  if (!parts.length) return { error: `Enter at least one test as "${p.inputs[0]}, ${p.inputs[1]}", separated by semicolons.` };
  if (parts.length > MUTATION_LIMITS.maxTests) return { error: `Use at most ${MUTATION_LIMITS.maxTests} tests.` };
  const tests: [number, number][] = [];
  for (const part of parts) {
    const nums = part.split(/[,\s]+/).filter(Boolean);
    if (nums.length !== 2) return { error: `"${part}" should be two numbers: ${p.inputs[0]}, ${p.inputs[1]}.` };
    const [x, y] = nums.map((n) => Number(n.replace('−', '-')));
    for (const v of [x!, y!])
      if (!Number.isInteger(v) || v < MUTATION_LIMITS.lo || v > MUTATION_LIMITS.hi) return { error: `In "${part}", each input must be a whole number from ${MUTATION_LIMITS.lo} to ${MUTATION_LIMITS.hi}.` };
    tests.push([x!, y!]);
  }
  return { values: { program, tests } };
}

/** The first input of the domain that tells the mutant apart from the original, or null if none does. */
function findWitness(p: MutationProgram, m: MutationMutant): [number, number] | null {
  for (let a = MUTATION_LIMITS.lo; a <= MUTATION_LIMITS.hi; a++) for (let b = MUTATION_LIMITS.lo; b <= MUTATION_LIMITS.hi; b++) if (m.run(a, b) !== p.run(a, b)) return [a, b];
  return null;
}

export function solveMutation(input: MutationInput): MutationResult {
  const p = MUTATION_PROGRAMS.find((x) => x.id === input.program)!;
  const expected = input.tests.map(([a, b]) => p.run(a, b));
  const rows: MutationRow[] = p.mutants.map((m) => {
    const outs = input.tests.map(([a, b]) => m.run(a, b));
    const killers = outs.flatMap((o, i) => (o !== expected[i] ? [i] : []));
    const witness = findWitness(p, m);
    const status = witness === null ? 'equivalent' : killers.length ? 'killed' : 'live';
    return { id: m.id, op: m.op, change: m.change, status, killers, outputs: outs.map(showMutationOut), witness };
  });
  const killed = rows.filter((r) => r.status === 'killed').length;
  const equivalent = rows.filter((r) => r.status === 'equivalent').length;
  const live = rows.length - killed - equivalent;
  const killable = rows.length - equivalent;
  const score = killable ? (100 * killed) / killable : 100;
  const killsPerTest = input.tests.map((_, i) => rows.filter((r) => r.killers.includes(i)).length);
  const t = (i: number) => `(${input.tests[i]![0]}, ${input.tests[i]![1]})`;
  const steps = [
    `Original: ${p.code}. ${input.tests.map((_, i) => `${t(i)} → ${showMutationOut(expected[i]!)}`).join('; ')}.`,
    ...rows.map((r) =>
      r.status === 'equivalent'
        ? `${r.id} (${r.op}, ${r.change}) is equivalent: no input from ${MUTATION_LIMITS.lo} to ${MUTATION_LIMITS.hi} gives a different output.`
        : r.status === 'killed'
          ? `${r.id} (${r.op}, ${r.change}) is killed by ${r.killers.map(t).join(', ')}: ${r.killers.length > 1 ? `with ${t(r.killers[0]!)} ` : ''}it gives ${r.outputs[r.killers[0]!]} instead of ${showMutationOut(expected[r.killers[0]!]!)}.`
          : `${r.id} (${r.op}, ${r.change}) is live: every test gives the same output. A test such as (${r.witness![0]}, ${r.witness![1]}) would kill it.`,
    ),
    `Mutation score = killed ÷ (mutants − equivalent) = ${killed} ÷ (${rows.length} − ${equivalent}) = ${sig4(score)}%.`,
  ];
  const names = (s: MutationRow['status']) =>
    rows
      .filter((r) => r.status === s)
      .map((r) => r.id)
      .join(', ');
  const eq = equivalent ? ` ${equivalent} equivalent (${names('equivalent')}) left out.` : '';
  const answer =
    live === 0
      ? `Mutation score ${sig4(score)}%: all ${killable} mutants that can be killed are killed.${eq}`
      : `Mutation score ${sig4(score)}%: ${killed} of ${killable} mutants killed, ${live} live (${names('live')}).${eq}`;
  return { input, program: p, expected: expected.map(showMutationOut), rows, killed, live, equivalent, killable, score, killsPerTest, steps, answer };
}
