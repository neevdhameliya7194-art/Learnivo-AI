/**
 * Optimistic (validation-based) concurrency control. Each transaction has a read phase from
 * Start to Validation (working on private copies), is validated at Validation (its timestamp),
 * then writes from Validation to Finish. Transactions are validated in order of their
 * validation times; Ti is checked against every earlier transaction Tj that committed:
 *   test 1: Finish(Tj) ≤ Start(Ti) (Tj ended before Ti began; an equal time counts as before);
 *   test 2: Start(Ti) < Finish(Tj) < Validation(Ti) and WS(Tj) ∩ RS(Ti) = ∅;
 *   test 3 (Kung–Robinson, also in Elmasri–Navathe; Silberschatz uses only tests 1 and 2):
 *           Finish(Tj) ≥ Validation(Ti) and WS(Tj) ∩ (RS(Ti) ∪ WS(Ti)) = ∅.
 * Ti commits when every such Tj passes one test; otherwise it is rolled back, and a rolled-back
 * transaction is ignored by later ones. Deterministic, no AI.
 */

export const OCC_LIMITS = { maxTxns: 8, maxItems: 8, maxTime: 999 } as const;

export type OccRules = 'two' | 'three';

export interface OccTxn {
  name: string;
  start: number;
  validation: number;
  finish: number;
  reads: string[];
  writes: string[];
}

export interface OccInput {
  txns: OccTxn[];
  rules: OccRules;
}

export interface OccCheck {
  /** The earlier transaction compared with. */
  other: string;
  /** The test passed (1, 2 or 3), or 0 for none. */
  test: 0 | 1 | 2 | 3;
  text: string;
}

export interface OccVerdict {
  txn: OccTxn;
  commit: boolean;
  checks: OccCheck[];
  text: string;
}

export interface OccResult {
  input: OccInput;
  /** In validation order. */
  verdicts: OccVerdict[];
  committed: string[];
  aborted: string[];
  answer: string;
}

const NAME = /^[A-Za-z][A-Za-z0-9]{0,3}$/;
const ITEM = /^[A-Za-z][A-Za-z0-9]{0,3}$/;

const setText = (xs: string[]) => (xs.length ? `{${xs.join(', ')}}` : '∅');

function parseSet(text: string, which: string, line: number): { items?: string[]; error?: string } {
  const t = text.trim();
  if (t === '' || t === '-' || t === '∅') return { items: [] };
  const items = t.split(',').map((x) => x.trim());
  if (items.some((x) => !ITEM.test(x))) return { error: `Line ${line}: ${which} items are names such as A or X1, separated by commas.` };
  const uniq = [...new Set(items)];
  if (uniq.length > OCC_LIMITS.maxItems) return { error: `Line ${line}: use at most ${OCC_LIMITS.maxItems} ${which} items.` };
  return { items: uniq };
}

/** One transaction per line: name start validation finish R:A,B W:A */
export function parseOcc(text: string, rules: OccRules): { values?: OccInput; error?: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one transaction per line: name, start, validation and finish times, then R: and W: sets, such as T1 1 4 6 R:A,B W:A.' };
  if (lines.length > OCC_LIMITS.maxTxns) return { error: `Use at most ${OCC_LIMITS.maxTxns} transactions.` };
  const txns: OccTxn[] = [];
  for (let i = 0; i < lines.length; i++) {
    const n = i + 1;
    const m = /^(\S+)\s+(\d+)\s+(\d+)\s+(\d+)\s+R:\s*(\S*)\s+W:\s*(\S*)$/i.exec(lines[i]!.replace(/\s*,\s*/g, ','));
    if (!m) return { error: `Line ${n}: write name, start, validation and finish times, then R: and W: sets, such as T1 1 4 6 R:A,B W:A (use R:- for an empty set).` };
    const name = m[1]!;
    if (!NAME.test(name)) return { error: `Line ${n}: a transaction name is a letter then up to 3 letters or digits, such as T1.` };
    if (txns.some((t) => t.name === name)) return { error: `Line ${n}: ${name} is listed twice.` };
    const [start, validation, finish] = [Number(m[2]), Number(m[3]), Number(m[4])];
    if (Math.max(start, validation, finish) > OCC_LIMITS.maxTime) return { error: `Line ${n}: times go from 0 to ${OCC_LIMITS.maxTime}.` };
    if (!(start < validation)) return { error: `Line ${n}: ${name} must start before it is validated.` };
    if (!(validation <= finish)) return { error: `Line ${n}: ${name} cannot finish before it is validated.` };
    const clash = txns.find((t) => t.validation === validation);
    if (clash) return { error: `Line ${n}: ${name} and ${clash.name} are both validated at ${validation}; validation times must differ.` };
    const r = parseSet(m[5]!, 'read', n);
    if (r.error) return { error: r.error };
    const w = parseSet(m[6]!, 'write', n);
    if (w.error) return { error: w.error };
    txns.push({ name, start, validation, finish, reads: r.items!, writes: w.items! });
  }
  return { values: { txns, rules } };
}

const meet = (a: string[], b: string[]) => a.filter((x) => b.includes(x));

/** Which test (if any) lets Ti validate against the earlier, committed Tj. */
export function occTest(ti: OccTxn, tj: OccTxn, rules: OccRules): OccCheck {
  if (tj.finish <= ti.start) return { other: tj.name, test: 1, text: `Test 1 against ${tj.name}: ${tj.name} finished at ${tj.finish}, ${tj.finish < ti.start ? 'before' : 'just as'} ${ti.name} started at ${ti.start}.` };
  const rw = meet(tj.writes, ti.reads);
  if (tj.finish < ti.validation) {
    if (!rw.length) return { other: tj.name, test: 2, text: `Test 2 against ${tj.name}: ${tj.name} finished at ${tj.finish}, before ${ti.name} validated at ${ti.validation}, and ${tj.name} wrote ${setText(tj.writes)}, nothing ${ti.name} read.` };
    return { other: tj.name, test: 0, text: `Fails against ${tj.name}: ${tj.name} wrote ${rw.join(', ')} while ${ti.name} was reading (${ti.name} started at ${ti.start}, ${tj.name} finished at ${tj.finish}), so ${ti.name} may have read an old value.` };
  }
  // Tj is still writing when Ti validates.
  if (rules === 'three') {
    const both = meet(tj.writes, [...new Set([...ti.reads, ...ti.writes])]);
    if (!both.length) return { other: tj.name, test: 3, text: `Test 3 against ${tj.name}: ${tj.name} is still writing (until ${tj.finish}) when ${ti.name} validates at ${ti.validation}, but ${tj.name} writes ${setText(tj.writes)}, nothing ${ti.name} reads or writes.` };
    return { other: tj.name, test: 0, text: `Fails against ${tj.name}: ${tj.name} is still writing (until ${tj.finish}) when ${ti.name} validates at ${ti.validation}, and both touch ${both.join(', ')}.` };
  }
  return { other: tj.name, test: 0, text: `Fails against ${tj.name}: ${tj.name} finishes at ${tj.finish}, not before ${ti.name} validates at ${ti.validation} (tests 1 and 2 both need ${tj.name} to have finished).` };
}

export function solveOcc(input: OccInput): OccResult {
  const order = [...input.txns].sort((a, b) => a.validation - b.validation);
  const verdicts: OccVerdict[] = [];
  for (const ti of order) {
    const earlier = verdicts.filter((v) => v.commit).map((v) => v.txn);
    const checks = earlier.map((tj) => occTest(ti, tj, input.rules));
    const commit = checks.every((c) => c.test > 0);
    const why = checks.find((c) => c.test === 0);
    const text = !earlier.length
      ? `${ti.name} is validated first (at ${ti.validation}): nothing to check against, so it commits.`
      : commit
        ? `${ti.name} passes against ${earlier.map((t) => t.name).join(', ')}, so it commits.`
        : `${ti.name} is rolled back. ${why!.text}`;
    verdicts.push({ txn: ti, commit, checks, text });
  }
  const committed = verdicts.filter((v) => v.commit).map((v) => v.txn.name);
  const aborted = verdicts.filter((v) => !v.commit).map((v) => v.txn.name);
  const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);
  const answer = !aborted.length
    ? `All ${committed.length} transactions commit; the equivalent serial order is the validation order ${committed.join(' → ')}.`
    : `${list(committed) || 'No transaction'} commit${committed.length === 1 ? 's' : ''}${committed.length ? ` (serial order ${committed.join(' → ')})` : ''}; ${list(aborted)} ${aborted.length === 1 ? 'is' : 'are'} rolled back. ${verdicts.find((v) => !v.commit)!.checks.find((c) => c.test === 0)!.text}`;
  return { input, verdicts, committed, aborted, answer };
}
