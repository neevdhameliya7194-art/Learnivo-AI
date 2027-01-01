/**
 * Requirements traceability matrix: which test checks which requirement. From the links it finds
 * requirements with no test, tests that trace to no listed requirement, the state of every
 * requirement after a run, the tests to run again when requirements change, and the smallest set
 * of tests that still touches every covered requirement (every subset tried, so it is exact).
 * Deterministic, no AI.
 */

export const TRACEMAT_LIMITS = { maxReqs: 12, maxTests: 10, maxName: 4 } as const;

export interface TraceInput {
  reqs: string[];
  tests: { name: string; links: string[] }[];
  failed: string[];
  changed: string[];
}

export type TraceState = 'passed' | 'failed' | 'untested';

export interface TraceReq {
  name: string;
  tests: string[];
  state: TraceState;
  changed: boolean;
}

export interface TraceResult {
  input: TraceInput;
  reqs: TraceReq[];
  covered: number;
  /** Percentage of requirements with at least one test. */
  coverage: number;
  /** Percentage of requirements whose tests all passed. */
  verified: number;
  uncovered: string[];
  /** Tests with no link to a listed requirement. */
  orphans: string[];
  /** Links to a requirement that is not in the list, such as "T4 → R9". */
  dangling: string[];
  rerun: string[];
  smallest: string[];
  answer: string;
}

export const TRACEMAT_EXAMPLES = [
  { label: 'Library app', reqs: 'R1 R2 R3 R4 R5 R6', tests: 'T1: R1 R2\nT2: R2\nT3: R3 R4\nT4: R4\nT5: R6\nT6:', failed: 'T4', changed: 'R2' },
  { label: 'Full coverage', reqs: 'R1 R2 R3 R4', tests: 'T1: R1 R2\nT2: R3\nT3: R3 R4\nT4: R1', failed: '', changed: 'R3' },
  { label: 'Deleted requirement', reqs: 'R1 R2 R3', tests: 'T1: R1\nT2: R2 R9\nT3: R9', failed: '', changed: 'R1 R2' },
] as const;

export function fmtTrace(v: number): string {
  return String(Number(v.toPrecision(4)));
}

/** "A", "A and B", "A, B and C". */
export function traceList(xs: readonly string[]): string {
  return xs.length < 2 ? (xs[0] ?? '') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`;
}

export function parseTrace(reqText: string, testText: string, failedText: string, changedText: string): { values?: TraceInput; error?: string } {
  const L = TRACEMAT_LIMITS;
  const words = (t: string) => t.toUpperCase().split(/[\s,]+/).filter(Boolean);
  const ok = (n: string) => /^[A-Z][A-Z0-9]*$/.test(n) && n.length <= L.maxName;
  const naming = `Use a letter first, then letters or digits, ${L.maxName} characters at most, such as R1.`;
  const reqs = words(reqText);
  if (!reqs.length) return { error: 'List the requirements, such as R1 R2 R3.' };
  if (reqs.length > L.maxReqs) return { error: `Use at most ${L.maxReqs} requirements.` };
  for (const [i, n] of reqs.entries()) {
    if (!ok(n)) return { error: `"${n}" is not a requirement name. ${naming}` };
    if (reqs.indexOf(n) !== i) return { error: `Requirement ${n} is listed twice.` };
  }
  const tests: TraceInput['tests'] = [];
  for (const line of testText.split(/[\n;]/).map((l) => l.trim()).filter(Boolean)) {
    const m = /^([^:]*):(.*)$/.exec(line);
    if (!m) return { error: `"${line}" needs a colon after the test name, such as T1: R1 R2.` };
    const name = m[1]!.trim().toUpperCase();
    if (!ok(name)) return { error: `"${name}" is not a test name. ${naming.replace('R1', 'T1')}` };
    if (tests.some((t) => t.name === name)) return { error: `Test ${name} is listed twice.` };
    const links = [...new Set(words(m[2]!))];
    const bad = links.find((n) => !ok(n));
    if (bad) return { error: `"${bad}" is not a requirement name. ${naming}` };
    tests.push({ name, links });
  }
  if (!tests.length) return { error: 'List the tests, one on each line, such as T1: R1 R2.' };
  if (tests.length > L.maxTests) return { error: `Use at most ${L.maxTests} tests.` };
  const failed = [...new Set(words(failedText))];
  for (const n of failed) if (!tests.some((t) => t.name === n)) return { error: `${n} is marked as failed, but it is not in the list of tests.` };
  const changed = [...new Set(words(changedText))];
  for (const n of changed) if (!reqs.includes(n)) return { error: `${n} is marked as changed, but it is not in the list of requirements.` };
  return { values: { reqs, tests, failed, changed } };
}

export function solveTrace(input: TraceInput): TraceResult {
  const { tests, failed, changed } = input;
  const n = input.reqs.length;
  const reqs = input.reqs.map((name): TraceReq => {
    const mine = tests.filter((t) => t.links.includes(name)).map((t) => t.name);
    return { name, tests: mine, state: !mine.length ? 'untested' : mine.some((t) => failed.includes(t)) ? 'failed' : 'passed', changed: changed.includes(name) };
  });
  const uncovered = reqs.filter((r) => r.state === 'untested').map((r) => r.name);
  const covered = n - uncovered.length;
  const orphans = tests.filter((t) => !t.links.some((l) => input.reqs.includes(l))).map((t) => t.name);
  const dangling = tests.flatMap((t) => t.links.filter((l) => !input.reqs.includes(l)).map((l) => `${t.name} → ${l}`));
  const rerun = tests.filter((t) => t.links.some((l) => changed.includes(l))).map((t) => t.name);

  // Each test as a bit mask of the requirements it touches; try every subset of tests.
  const masks = tests.map((t) => t.links.reduce((m, l) => (input.reqs.includes(l) ? m | (1 << input.reqs.indexOf(l)) : m), 0));
  const goal = masks.reduce((a, b) => a | b, 0);
  let best: number[] = tests.map((_, i) => i);
  for (let s = 0; s < 1 << tests.length; s++) {
    const chosen = tests.map((_, i) => i).filter((i) => s & (1 << i));
    if (chosen.length < best.length && chosen.reduce((m, i) => m | masks[i]!, 0) === goal) best = chosen;
  }
  const smallest = best.map((i) => tests[i]!.name);

  const coverage = (100 * covered) / n;
  const verified = (100 * reqs.filter((r) => r.state === 'passed').length) / n;
  const parts = [`${covered} of ${n} requirement${n === 1 ? '' : 's'} ${covered === 1 || n === 1 ? 'has' : 'have'} a test: ${fmtTrace(coverage)}% coverage.`];
  if (uncovered.length) parts.push(`${traceList(uncovered)} ${uncovered.length === 1 ? 'has' : 'have'} none.`);
  if (orphans.length) parts.push(`${traceList(orphans)} ${orphans.length === 1 ? 'traces' : 'trace'} to no listed requirement.`);
  if (changed.length) parts.push(rerun.length ? `After a change to ${traceList(changed)}, run ${traceList(rerun)} again.` : `No test checks ${traceList(changed)}, so the change would go untested.`);
  return { input, reqs, covered, coverage, verified, uncovered, orphans, dangling, rerun, smallest, answer: parts.join(' ') };
}
