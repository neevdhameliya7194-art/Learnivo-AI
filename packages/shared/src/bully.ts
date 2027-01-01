/**
 * The bully election algorithm (Garcia-Molina). Processes P1…Pn; a higher number wins.
 * A process that notices the coordinator is gone holds an election: it sends ELECTION to every
 * higher-numbered process. Any live higher process answers OK (the lower one drops out) and holds
 * its own election. A process that gets no OK wins and sends COORDINATOR to every lower process.
 * Messages are counted as sent: a process cannot know which others have crashed, so ELECTION and
 * COORDINATOR messages to crashed processes still count. The elections overlap in real systems;
 * here they are shown one elector at a time, lowest first, which gives the same counts.
 * Deterministic, no AI.
 */

export const BULLY_LIMITS = { maxN: 12 } as const;

export interface BullyInput {
  n: number;
  /** Crashed process numbers, ascending. */
  crashed: number[];
  initiator: number;
}

export interface BullyStep {
  /** The process sending messages in this step. */
  from: number;
  kind: 'election' | 'coordinator';
  /** Every process it sends to. */
  to: number[];
  /** Live processes that answer OK (election steps only). */
  ok: number[];
  note: string;
}

export interface BullyResult {
  input: BullyInput;
  alive: number[];
  winner: number;
  /** Processes that held an election, in order. */
  electors: number[];
  steps: BullyStep[];
  election: number;
  ok: number;
  coordinator: number;
  total: number;
  /** Messages the ring algorithm would use with the same live processes: 2 × live. */
  ring: number;
  answer: string;
}

export function parseBully(nText: string, crashedText: string, initiatorText: string): { values?: BullyInput; error?: string } {
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < 2 || n > BULLY_LIMITS.maxN) return { error: `Use 2 to ${BULLY_LIMITS.maxN} processes (a whole number).` };
  const parts = crashedText
    .split(/[\s,]+/)
    .map((s) => s.trim().toUpperCase().replace(/^P/, ''))
    .filter(Boolean);
  const crashed = new Set<number>();
  for (const p of parts) {
    const k = Number(p);
    if (!/^\d+$/.test(p) || k < 1 || k > n) return { error: `"${p}" is not a process. Crashed processes are numbers from 1 to ${n}, such as 8 or P7.` };
    crashed.add(k);
  }
  const it = initiatorText.trim().toUpperCase().replace(/^P/, '');
  const initiator = Number(it);
  if (!/^\d+$/.test(it) || initiator < 1 || initiator > n) return { error: `The process that starts the election is a number from 1 to ${n}.` };
  if (crashed.has(initiator)) return { error: `P${initiator} has crashed, so it cannot start an election. Pick a live process.` };
  return { values: { n, crashed: [...crashed].sort((a, b) => a - b), initiator } };
}

const list = (xs: number[]) => xs.map((x) => `P${x}`).join(', ');

export function solveBully(input: BullyInput): BullyResult {
  const { n, crashed, initiator } = input;
  const dead = new Set(crashed);
  const all = Array.from({ length: n }, (_, i) => i + 1);
  const alive = all.filter((p) => !dead.has(p));
  const winner = Math.max(...alive);
  // Every live process above the initiator receives an ELECTION, answers and holds its own.
  const electors = alive.filter((p) => p >= initiator);
  const steps: BullyStep[] = [];
  let election = 0;
  let ok = 0;
  for (const e of electors) {
    const to = all.filter((p) => p > e);
    const oks = to.filter((p) => !dead.has(p));
    election += to.length;
    ok += oks.length;
    const silent = to.filter((p) => dead.has(p));
    const who = e === initiator ? `P${e} notices the coordinator is down and` : `P${e}, having answered OK,`;
    let note: string;
    if (!to.length) note = `${who} is the highest process, so it wins at once without sending any ELECTION.`;
    else if (oks.length)
      note = `${who} sends ELECTION to ${list(to)}. ${list(oks)} answer${oks.length === 1 ? 's' : ''} OK, so P${e} drops out and waits.${silent.length ? ` ${list(silent)} ${silent.length === 1 ? 'has' : 'have'} crashed and stay${silent.length === 1 ? 's' : ''} silent.` : ''}`;
    else note = `${who} sends ELECTION to ${list(to)}. No OK comes back before the timeout, so P${e} wins.`;
    steps.push({ from: e, kind: 'election', to, ok: oks, note });
  }
  const lower = all.filter((p) => p < winner);
  const coordinator = lower.length;
  const liveLower = lower.filter((p) => !dead.has(p));
  steps.push({
    from: winner,
    kind: 'coordinator',
    to: lower,
    ok: [],
    note: lower.length ? `P${winner} sends COORDINATOR to ${list(lower)}${liveLower.length < lower.length ? `; the ${liveLower.length} live one${liveLower.length === 1 ? '' : 's'} record P${winner} as the new coordinator` : ''}.` : `P${winner} is the only process left; there is no one to tell.`,
  });
  const total = election + ok + coordinator;
  const ring = 2 * alive.length;
  const answer = `P${winner} becomes the coordinator after ${electors.length} election${electors.length === 1 ? '' : 's'}: ${election} ELECTION, ${ok} OK and ${coordinator} COORDINATOR message${coordinator === 1 ? '' : 's'}, ${total} in all.`;
  return { input, alive, winner, electors, steps, election, ok, coordinator, total, ring, answer };
}
