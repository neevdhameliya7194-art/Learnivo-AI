/**
 * Test suite minimisation: keep the cheapest set of tests that still covers every requirement
 * the full suite covers. This is weighted set cover. The exact answer comes from trying every
 * set of tests; the greedy method picks the test with the most new requirements per minute.
 * Deterministic, no AI.
 */

export const SUITE_LIMITS = { tests: 12, requirements: 16, minutes: 999 } as const;

export interface SuiteTest {
  name: string;
  minutes: number;
  /** Indices into the list of requirements. */
  covers: number[];
}

export interface SuiteInput {
  requirements: string[];
  tests: SuiteTest[];
}

export interface SuitePick {
  test: number;
  fresh: number[];
  covered: number[];
  note: string;
}

export interface SuiteResult {
  input: SuiteInput;
  total: number;
  /** The cheapest set; among equals the one with fewer tests, then the first in the list. */
  best: number[];
  bestMinutes: number;
  greedy: SuitePick[];
  greedyMinutes: number;
  /** Tests that are the only one for some requirement, with those requirements. */
  essential: { test: number; only: number[] }[];
  answer: string;
}

export const SUITE_EXAMPLES: { label: string; text: string }[] = [
  { label: 'Web shop', text: 'T1 5: login search\nT2 8: login cart pay\nT3 4: search cart\nT4 6: pay refund\nT5 3: login\nT6 9: search cart refund' },
  { label: 'Greedy is fooled', text: 'A 4: a b c d\nB 3: a b e\nC 3: c d f' },
  { label: 'One test for all', text: 'Unit1 2: a b\nUnit2 2: b c\nUnit3 2: c d\nFull 5: a b c d' },
  { label: 'Nothing to drop', text: 'T1 3: r1 r2\nT2 3: r2 r3\nT3 3: r3 r4 r1\nT4 3: r5 r2' },
];

export function parseSuite(text: string): { values?: SuiteInput; error?: string } {
  const lines = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.length > SUITE_LIMITS.tests) return { error: `Type 2 to ${SUITE_LIMITS.tests} tests, one on each line.` };
  const requirements: string[] = [];
  const tests: SuiteTest[] = [];
  for (const line of lines) {
    const m = /^(\S+)\s+(\S+)\s*:(.*)$/.exec(line);
    if (!m) return { error: `"${line}" should be a name, the minutes, a colon and what it covers, such as T1 5: login search.` };
    const [name, min, rest] = [m[1]!, m[2]!, m[3]!];
    if (!/^[A-Za-z][A-Za-z0-9]{0,7}$/.test(name)) return { error: `"${name}" is not a test name. Use up to 8 letters and digits, starting with a letter.` };
    if (tests.some((t) => t.name.toLowerCase() === name.toLowerCase())) return { error: `${name} is there twice. Give every test its own name.` };
    const minutes = Number(min);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > SUITE_LIMITS.minutes) return { error: `${name} must take a whole number of minutes from 1 to ${SUITE_LIMITS.minutes}.` };
    const covers = new Set<number>();
    for (const w of rest.split(/[\s,]+/).filter(Boolean)) {
      if (!/^[A-Za-z0-9]{1,8}$/.test(w)) return { error: `"${w}" is not a requirement. Use up to 8 letters and digits.` };
      const at = requirements.findIndex((x) => x.toLowerCase() === w.toLowerCase());
      covers.add(at < 0 ? requirements.push(w) - 1 : at);
    }
    if (!covers.size) return { error: `${name} covers nothing. Type at least one requirement after the colon.` };
    tests.push({ name, minutes, covers: [...covers].sort((a, b) => a - b) });
  }
  if (requirements.length > SUITE_LIMITS.requirements) return { error: `Use at most ${SUITE_LIMITS.requirements} different requirements.` };
  return { values: { requirements, tests } };
}

/** Requirements that these tests leave uncovered. */
export function suiteMissing(input: SuiteInput, chosen: number[]): number[] {
  const have = new Set(chosen.flatMap((i) => input.tests[i]!.covers));
  return input.requirements.flatMap((_, i) => (have.has(i) ? [] : [i]));
}

export function solveSuite(input: SuiteInput): SuiteResult {
  const { requirements, tests } = input;
  const all = 2 ** requirements.length - 1;
  const masks = tests.map((t) => t.covers.reduce((a, r) => a | (1 << r), 0));
  const cost = (set: number[]) => set.reduce((a, i) => a + tests[i]!.minutes, 0);

  let best: number[] = tests.map((_, i) => i);
  let bestMinutes = cost(best);
  const total = bestMinutes;
  for (let set = 1; set < 2 ** tests.length; set++) {
    const chosen = tests.flatMap((_, i) => (set & (1 << i) ? [i] : []));
    if (chosen.reduce((a, i) => a | masks[i]!, 0) !== all) continue;
    const minutes = cost(chosen);
    const earlier = () => chosen.join().localeCompare(best.join(), 'en', { numeric: true }) < 0;
    if (minutes < bestMinutes || (minutes === bestMinutes && (chosen.length < best.length || (chosen.length === best.length && earlier())))) [best, bestMinutes] = [chosen, minutes];
  }

  const names = (v: number[]) => v.map((i) => requirements[i]).join(', ');
  const greedy: SuitePick[] = [];
  let covered: number[] = [];
  while (covered.length < requirements.length) {
    const options = tests.map((t, test) => ({ test, minutes: t.minutes, fresh: t.covers.filter((r) => !covered.includes(r)) })).filter((o) => o.fresh.length);
    // Compare new / minutes by cross-multiplying, so that equal ratios are really equal.
    const pick = options.reduce((a, b) => (b.fresh.length * a.minutes > a.fresh.length * b.minutes ? b : a));
    covered = [...covered, ...pick.fresh].sort((a, b) => a - b);
    const rate = Number((pick.fresh.length / pick.minutes).toPrecision(3));
    greedy.push({ test: pick.test, fresh: pick.fresh, covered, note: `Take ${tests[pick.test]!.name}: ${pick.fresh.length} new (${names(pick.fresh)}) in ${pick.minutes} min, ${rate} for each minute. No other test gives more.` });
  }
  const essential = tests.flatMap((t, test) => {
    const only = t.covers.filter((r) => tests.every((o, i) => i === test || !o.covers.includes(r)));
    return only.length ? [{ test, only }] : [];
  });
  const answer = best.length === tests.length ? `All ${tests.length} tests are needed: leaving out any of them loses a requirement.` : `${best.map((i) => tests[i]!.name).join(', ')} ${best.length === 1 ? 'covers' : 'cover'} everything in ${bestMinutes} minutes instead of ${total}. ${tests.length - best.length} of ${tests.length} tests can go.`;
  return { input, total, best, bestMinutes, greedy, greedyMinutes: cost(greedy.map((g) => g.test)), essential, answer };
}
