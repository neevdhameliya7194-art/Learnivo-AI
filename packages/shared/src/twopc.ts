/**
 * The two-phase commit protocol for one distributed transaction T, as in the usual DBMS textbook:
 *   Phase 1: the coordinator C logs <prepare T> and sends PREPARE; each participant logs <ready T>
 *            and answers READY, or logs <no T> and answers NO (and aborts at once).
 *   Phase 2: if every participant answered READY, C logs <commit T> and sends COMMIT, otherwise it
 *            logs <abort T> and sends ABORT; each participant logs the decision and sends ACK; after
 *            every ACK, C logs <complete T>.
 * Four failure cases: none, a participant that crashes before voting (C times out and aborts), and the
 * coordinator crashing before or after it logs its decision (READY participants are blocked until it
 * recovers). Messages are never lost and every site recovers. Deterministic, no AI.
 */

export const TWO_PC_LIMITS = { minSites: 2, maxSites: 5 } as const;

export type TpcFailure = 'none' | 'participant' | 'before' | 'after';

export interface TpcInput {
  /** true = READY (yes), false = NO, for P1…Pn. */
  votes: boolean[];
  failure: TpcFailure;
  /** 1-based participant that crashes, only for failure 'participant'. */
  crashed: number;
}

/** Site 0 is the coordinator C; site i is participant Pi. */
export type TpcState = 'working' | 'waiting' | 'ready' | 'committed' | 'aborted' | 'crashed' | 'blocked' | 'done';

export interface TpcMessage {
  from: number;
  to: number;
  label: string;
}

export interface TpcStep {
  step: number;
  messages: TpcMessage[];
  logs: { site: number; record: string }[];
  states: TpcState[];
  note: string;
}

export interface TpcResult {
  input: TpcInput;
  steps: TpcStep[];
  decision: 'commit' | 'abort';
  messages: number;
  logRecords: number;
  /** Participants that were blocked (in doubt) while the coordinator was down. */
  blocked: number[];
  answer: string;
}

export const siteName = (i: number) => (i === 0 ? 'C' : `P${i}`);

function list(names: string[]): string {
  if (names.length <= 1) return names.join('');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

export function parseTwoPc(votesText: string, failure: TpcFailure, crashedText: string): { values?: TpcInput; error?: string } {
  const toks = votesText
    .split(/[\s,]+/)
    .map((t) => t.trim().toUpperCase())
    .filter(Boolean);
  if (!toks.length) return { error: 'Type one vote per participant, such as Y Y N.' };
  const votes: boolean[] = [];
  for (const t of toks) {
    if (['Y', 'YES', 'READY'].includes(t)) votes.push(true);
    else if (['N', 'NO'].includes(t)) votes.push(false);
    else return { error: `"${t}" is not a vote. Use Y (ready to commit) or N (abort).` };
  }
  if (votes.length < TWO_PC_LIMITS.minSites || votes.length > TWO_PC_LIMITS.maxSites) return { error: `Use ${TWO_PC_LIMITS.minSites} to ${TWO_PC_LIMITS.maxSites} participants (one vote each).` };
  let crashed = 0;
  if (failure === 'participant') {
    crashed = Number(crashedText.trim());
    if (!Number.isInteger(crashed) || crashed < 1 || crashed > votes.length) return { error: `Choose the participant that crashes, from 1 to ${votes.length}.` };
  }
  return { values: { votes, failure, crashed } };
}

export function solveTwoPc(input: TpcInput): TpcResult {
  const { votes, failure, crashed } = input;
  const n = votes.length;
  const ps = Array.from({ length: n }, (_, i) => i + 1);
  const states: TpcState[] = ['working', ...ps.map((): TpcState => 'working')];
  const steps: TpcStep[] = [];
  const add = (messages: TpcMessage[], log: { site: number; record: string }[], note: string) => {
    steps.push({ step: steps.length + 1, messages, logs: log, states: [...states], note });
  };

  // Phase 1: prepare.
  states[0] = 'waiting';
  add(
    ps.map((p) => ({ from: 0, to: p, label: 'PREPARE' })),
    [{ site: 0, record: '<prepare T>' }],
    `Phase 1. C forces <prepare T> to its log and sends PREPARE to ${list(ps.map(siteName))}.`,
  );

  // Votes.
  const down = failure === 'participant' ? crashed : 0;
  const yes = ps.filter((p) => p !== down && votes[p - 1]);
  const no = ps.filter((p) => p !== down && !votes[p - 1]);
  for (const p of yes) states[p] = 'ready';
  for (const p of no) states[p] = 'aborted';
  if (down) states[down] = 'crashed';
  const voteParts: string[] = [];
  if (yes.length) voteParts.push(`${list(yes.map(siteName))} ${yes.length === 1 ? 'forces' : 'force'} <ready T> and ${yes.length === 1 ? 'answers' : 'answer'} READY`);
  if (no.length) voteParts.push(`${list(no.map(siteName))} ${no.length === 1 ? 'forces' : 'force'} <no T>, ${no.length === 1 ? 'answers' : 'answer'} NO and ${no.length === 1 ? 'aborts' : 'abort'} at once`);
  if (down) voteParts.push(`${siteName(down)} crashes before it can vote`);
  add(
    [...yes, ...no].sort((a, b) => a - b).map((p) => ({ from: p, to: 0, label: votes[p - 1] ? 'READY' : 'NO' })),
    [...yes.map((p) => ({ site: p, record: '<ready T>' })), ...no.map((p) => ({ site: p, record: '<no T>' }))].sort((a, b) => a.site - b.site),
    `${voteParts.join('; ')}.`,
  );

  const decision: 'commit' | 'abort' = failure !== 'before' && !down && no.length === 0 ? 'commit' : 'abort';
  const D = decision === 'commit' ? 'COMMIT' : 'ABORT';
  const rec = `<${decision} T>`;
  const why = down
    ? `C waits for ${siteName(down)}, times out and treats the missing vote as NO`
    : no.length
      ? `${list(no.map(siteName))} voted NO`
      : 'every participant voted READY';
  const finalState: TpcState = decision === 'commit' ? 'committed' : 'aborted';
  let blocked: number[] = [];
  const live = ps.filter((p) => p !== down);

  const acks = (from: number[]) => {
    for (const p of from) states[p] = finalState;
    add(
      from.map((p) => ({ from: p, to: 0, label: 'ACK' })),
      from.map((p) => ({ site: p, record: rec })),
      `${list(from.map(siteName))} ${from.length === 1 ? 'forces' : 'force'} ${rec} to ${from.length === 1 ? 'its log' : 'their logs'} and ${from.length === 1 ? 'sends' : 'send'} ACK.`,
    );
  };

  if (failure === 'none' || failure === 'participant') {
    states[0] = finalState;
    add(
      live.map((p) => ({ from: 0, to: p, label: D })),
      [{ site: 0, record: rec }],
      `Phase 2. ${why[0]!.toUpperCase()}${why.slice(1)}, so C forces ${rec} (T is now ${decision === 'commit' ? 'committed' : 'aborted'}) and sends ${D} to ${list(live.map(siteName))}.`,
    );
    acks(live);
    if (down) {
      states[down] = 'aborted';
      add(
        [
          { from: 0, to: down, label: 'ABORT' },
          { from: down, to: 0, label: 'ACK' },
        ],
        [{ site: down, record: '<abort T>' }],
        `${siteName(down)} recovers. Its log has no <ready T>, so it never promised to commit and aborts T on its own, logging <abort T>; it acknowledges the ABORT that C keeps resending.`,
      );
    }
  } else {
    const inDoubt = [...yes];
    blocked = inDoubt;
    if (failure === 'after') add([], [{ site: 0, record: rec }], `Phase 2. ${why[0]!.toUpperCase()}${why.slice(1)}, so C forces ${rec}, and then crashes before sending it to anyone.`);
    states[0] = 'crashed';
    for (const p of inDoubt) states[p] = 'blocked';
    const doubt = inDoubt.length
      ? ` ${list(inDoubt.map(siteName))} voted READY, so ${inDoubt.length === 1 ? 'it' : 'they'} may neither commit nor abort: blocked, in doubt and still holding locks.${no.length ? ` (Asking ${list(no.map(siteName))}, which voted NO, would tell ${inDoubt.length === 1 ? 'it' : 'them'} to abort.)` : ''}`
      : ' Every participant voted NO and has already aborted, so nobody is blocked.';
    if (failure === 'before') add([], [], `C crashes after collecting the votes but before logging any decision.${doubt}`);
    else {
      // Replace the last step's states with the crash (the decision was logged, then C went down).
      const last = steps.at(-1)!;
      last.states = [...states];
      last.note += doubt;
    }
    states[0] = finalState;
    add(
      ps.map((p) => ({ from: 0, to: p, label: D })),
      failure === 'before' ? [{ site: 0, record: rec }] : [],
      failure === 'before'
        ? `C recovers. Its log has <prepare T> but no <commit T>, so it decides to abort: it forces <abort T> and sends ABORT to ${list(ps.map(siteName))}.`
        : `C recovers. Its log already holds ${rec}, so it sends ${D} to ${list(ps.map(siteName))}.`,
    );
    acks(ps);
  }
  states[0] = 'done';
  add([], [{ site: 0, record: '<complete T>' }], 'Every ACK is in, so C writes <complete T> (not forced) and can forget T.');

  const messages = steps.reduce((s, x) => s + x.messages.length, 0);
  const logRecords = steps.reduce((s, x) => s + x.logs.length, 0);
  const tail = `${messages} messages and ${logRecords} log records in all.`;
  let answer: string;
  if (failure === 'none') answer = decision === 'commit' ? `All ${n} participants voted READY, so T commits everywhere: ${tail}` : `${list(no.map(siteName))} voted NO, so T aborts everywhere: ${tail}`;
  else if (failure === 'participant') answer = `${siteName(down)} crashed before voting, so C timed out and T aborts everywhere (${siteName(down)} aborts by itself when it recovers): ${tail}`;
  else {
    const b = blocked.length ? `${list(blocked.map(siteName))} ${blocked.length === 1 ? 'was' : 'were'} blocked until C recovered` : 'nobody was blocked, since everyone had voted NO';
    answer =
      failure === 'before'
        ? `C crashed before deciding: ${b}, and with no <commit T> in its log it aborts T: ${tail}`
        : `C crashed after logging ${rec}: ${b}, then C sent ${D} and T ${decision === 'commit' ? 'commits' : 'aborts'}: ${tail}`;
  }
  return { input, steps, decision, messages, logRecords, blocked, answer };
}
