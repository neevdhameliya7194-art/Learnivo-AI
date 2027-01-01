/**
 * Spectrum-based fault localisation. For each line count the failed tests that ran it (ef) and the
 * passed tests that ran it (ep); F and P are all failed and passed tests.
 *   Tarantula: (ef/F) / (ef/F + ep/P)   Ochiai: ef / √(F · (ef + ep))   Jaccard: ef / (F + ep)
 * A line that no failed test ran scores 0. Lines are ranked by score; equal scores share a place.
 * Deterministic, no AI.
 */

export const FAULTLOC_LIMITS = { lines: 12, tests: 10 } as const;

export type FaultLocFormula = 'tarantula' | 'ochiai' | 'jaccard';
export const FAULTLOC_FORMULAS: { id: FaultLocFormula; label: string }[] = [
  { id: 'tarantula', label: 'Tarantula' },
  { id: 'ochiai', label: 'Ochiai' },
  { id: 'jaccard', label: 'Jaccard' },
];

export interface FaultLocInput {
  lines: number;
  tests: { failed: boolean; ran: number[] }[];
  formula: FaultLocFormula;
  bug: number;
}

export interface FaultLocFields {
  lines: string;
  tests: string;
  formula: FaultLocFormula;
  bug: string;
}

export interface FaultLocLine {
  line: number;
  ef: number;
  ep: number;
  score: number;
  /** 1 for the most suspicious line; equal scores share a place. */
  place: number;
}

export interface FaultLocResult {
  input: FaultLocInput;
  failed: number;
  passed: number;
  lines: FaultLocLine[];
  top: number[];
  /** Lines read until the bug is found, when ties are met in the best and in the worst order. */
  best: number;
  worst: number;
  /** The same two counts for every formula. */
  compare: { formula: FaultLocFormula; label: string; score: number; best: number; worst: number }[];
  answer: string;
}

export const FAULTLOC_EXAMPLES: { label: string; fields: FaultLocFields }[] = [
  { label: 'Middle of three', fields: { lines: '8', tests: 'pass 1 2 3 4 8\npass 1 2 5 6 8\npass 1 2 3 8\npass 1 2 5 8\nfail 1 2 3 4 7 8\npass 1 2 5 6 7 8', formula: 'tarantula', bug: '4' } },
  { label: 'Formulas disagree', fields: { lines: '7', tests: 'fail 1 2 3 7\nfail 1 3 4 7\nfail 1 3 7\npass 1 3 5 7\npass 1 5 6 7\npass 1 6 7', formula: 'tarantula', bug: '3' } },
  { label: 'Always together', fields: { lines: '6', tests: 'fail 1 2 3 6\npass 1 4 5 6\npass 1 4 6\nfail 1 2 3 4 6', formula: 'ochiai', bug: '2' } },
];

export function fmtFaultLoc(v: number): string {
  return v === 0 ? '0' : v === 1 ? '1' : v.toFixed(3);
}

export function parseFaultLoc(f: FaultLocFields): { values?: FaultLocInput; error?: string } {
  const lines = Number(f.lines.trim());
  if (!/^\d+$/.test(f.lines.trim()) || lines < 2 || lines > FAULTLOC_LIMITS.lines) return { error: `The program has 2 to ${FAULTLOC_LIMITS.lines} lines (a whole number).` };
  const rows = f.tests.split(/[\n;]+/).map((l) => l.trim().toLowerCase()).filter(Boolean);
  if (rows.length < 2 || rows.length > FAULTLOC_LIMITS.tests) return { error: `Type 2 to ${FAULTLOC_LIMITS.tests} tests, one on each line, such as fail 1 2 5.` };
  const tests: FaultLocInput['tests'] = [];
  for (const [i, row] of rows.entries()) {
    const [word, ...rest] = row.split(/[\s,:]+/).filter(Boolean);
    if (word !== 'pass' && word !== 'fail') return { error: `Test ${i + 1} must start with pass or fail, not "${word}".` };
    if (!rest.length) return { error: `Test ${i + 1}: type the lines that it ran.` };
    for (const w of rest) if (!/^\d+$/.test(w) || Number(w) < 1 || Number(w) > lines) return { error: `Test ${i + 1}: "${w}" is not a line from 1 to ${lines}.` };
    tests.push({ failed: word === 'fail', ran: [...new Set(rest.map(Number))].sort((a, b) => a - b) });
  }
  if (!tests.some((t) => t.failed)) return { error: 'At least one test must fail. Without a failure there is nothing to look for.' };
  if (!tests.some((t) => !t.failed)) return { error: 'At least one test must pass. Otherwise no line looks better than another.' };
  const bug = Number(f.bug.trim());
  if (!/^\d+$/.test(f.bug.trim()) || bug < 1 || bug > lines) return { error: `The line with the bug must be from 1 to ${lines}.` };
  if (tests.some((t) => t.failed && !t.ran.includes(bug))) return { error: `Line ${bug} did not run in every failed test, so it cannot be the only bug.` };
  return { values: { lines, tests, formula: f.formula, bug } };
}

export function solveFaultLoc(input: FaultLocInput): FaultLocResult {
  const { tests, formula, bug } = input;
  const failed = tests.filter((t) => t.failed).length;
  const passed = tests.length - failed;
  const score = (ef: number, ep: number, kind: FaultLocFormula) => {
    if (!ef) return 0;
    if (kind === 'tarantula') return (ef * passed) / (ef * passed + ep * failed);
    return kind === 'ochiai' ? ef / Math.sqrt(failed * (ef + ep)) : ef / (failed + ep);
  };
  const counts = Array.from({ length: input.lines }, (_, i) => {
    const ran = tests.filter((t) => t.ran.includes(i + 1));
    const ef = ran.filter((t) => t.failed).length;
    return { line: i + 1, ef, ep: ran.length - ef };
  });
  const rank = (kind: FaultLocFormula) => {
    const s = counts.map((q) => score(q.ef, q.ep, kind));
    const above = (v: number) => s.filter((x) => x > v + 1e-9).length;
    const b = s[bug - 1]!;
    const best = above(b) + 1;
    return { s, above, best, worst: best - 1 + s.filter((x) => Math.abs(x - b) <= 1e-9).length };
  };
  const now = rank(formula);
  const lines = counts.map((q, i) => ({ ...q, score: now.s[i]!, place: now.above(now.s[i]!) + 1 }));
  const top = lines.filter((q) => q.place === 1).map((q) => q.line);
  const compare = FAULTLOC_FORMULAS.map((q) => {
    const k = rank(q.id);
    return { formula: q.id, label: q.label, score: k.s[bug - 1]!, best: k.best, worst: k.worst };
  });
  const { best, worst } = now;
  const list = top.length === 1 ? `Line ${top[0]} is` : `Lines ${top.slice(0, -1).join(', ')} and ${top.at(-1)} are`;
  const answer = `${list} the most suspicious, with a score of ${fmtFaultLoc(Math.max(...now.s))}. The bug in line ${bug} is found after reading ${best === worst ? `${best} line${best === 1 ? '' : 's'}` : `${best} to ${worst} lines`}.`;
  return { input, failed, passed, lines, top, best, worst, compare, answer };
}
