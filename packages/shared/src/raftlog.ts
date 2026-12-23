/**
 * Raft: which log may lead, and which entries are committed.
 *   Vote rule: a server votes for a candidate whose last entry has a higher term, or the same term and an index that is not lower.
 *   Commit rule: the leader commits index N when N is on a majority AND entry N was made in the leader's own term.
 *   Everything before a committed entry is committed too.
 * A log is written as the list of the terms of its entries. Deterministic, no AI.
 */

export const RAFT_LIMITS = { minServers: 3, maxServers: 7, entries: 12, term: 99 } as const;

export interface RaftServer {
  name: string;
  /** Term of each entry; index 1 is the first. */
  log: number[];
}

export interface RaftInput {
  servers: RaftServer[];
  leader: number;
  term: number;
}

export interface RaftVote {
  voter: number;
  yes: boolean;
  why: string;
}

export interface RaftElection {
  votes: RaftVote[];
  count: number;
  wins: boolean;
  note: string;
}

export interface RaftResult {
  input: RaftInput;
  majority: number;
  /** For each index of the leader's log: on how many servers the same entry is. */
  copies: number[];
  commit: number;
  /** Highest index that is on a majority, whatever its term. */
  onMajority: number;
  elections: RaftElection[];
  canWin: number[];
  answer: string;
  commitNote: string;
}

function listRaft(names: string[]): string {
  return names.length < 2 ? (names[0] ?? 'nobody') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
}

/** Same term at the same index means the same entry, so all entries before it must agree as well. */
function sameUpTo(a: number[], b: number[]): number {
  let k = 0;
  while (k < a.length && k < b.length && a[k] === b[k]) k++;
  return k;
}

/** A follower after the leader has sent it the first `upTo` entries: it drops its own only where they differ. */
export function raftCopy(follower: number[], own: number[], upTo: number): number[] {
  return sameUpTo(follower, own) >= upTo ? follower : own.slice(0, upTo);
}

export function parseRaft(logText: string, leaderText: string, termText: string): { values?: RaftInput; error?: string } {
  const lines = logText.split(/[\n;]/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < RAFT_LIMITS.minServers || lines.length > RAFT_LIMITS.maxServers) return { error: `Type ${RAFT_LIMITS.minServers} to ${RAFT_LIMITS.maxServers} servers, one per line, such as S1: 1 1 2.` };
  const servers: RaftServer[] = [];
  for (const l of lines) {
    const m = /^([A-Za-z][A-Za-z0-9]{0,3})\s*:\s*(.*)$/.exec(l);
    if (!m) return { error: `"${l}" is not a server. Write a short name, a colon and the terms of its entries, such as S1: 1 1 2.` };
    const name = m[1]!;
    if (servers.some((s) => s.name === name)) return { error: `Server ${name} is there twice.` };
    const parts = m[2]!.split(/[\s,]+/).filter(Boolean);
    if (parts.length > RAFT_LIMITS.entries) return { error: `${name}: use at most ${RAFT_LIMITS.entries} entries.` };
    if (parts.some((p) => !/^[1-9]\d?$/.test(p))) return { error: `${name}: every term must be a whole number from 1 to ${RAFT_LIMITS.term}.` };
    const log = parts.map(Number);
    if (log.some((t, i) => i > 0 && t < log[i - 1]!)) return { error: `${name}: terms can never go down inside a log.` };
    servers.push({ name, log });
  }
  for (const [i, a] of servers.entries()) {
    for (const b of servers.slice(i + 1)) {
      const same = sameUpTo(a.log, b.log);
      for (let k = same; k < Math.min(a.log.length, b.log.length); k++) if (a.log[k] === b.log[k]) return { error: `${a.name} and ${b.name} both have term ${a.log[k]} at index ${k + 1}, but differ before it. Raft never lets this happen.` };
    }
  }
  const leader = servers.findIndex((s) => s.name === leaderText.trim());
  if (leader < 0) return { error: 'The leader must be one of the servers.' };
  const term = /^[1-9]\d?$/.test(termText.trim()) ? Number(termText) : NaN;
  if (!Number.isFinite(term)) return { error: `The current term must be a whole number from 1 to ${RAFT_LIMITS.term}.` };
  for (const s of servers) {
    if ((s.log.at(-1) ?? 0) > term) return { error: `${s.name} has an entry of term ${s.log.at(-1)}, but the current term is only ${term}.` };
    const k = s.log.lastIndexOf(term);
    if (k >= 0 && servers[leader]!.log[k] !== term) return { error: `${s.name} has an entry of term ${term} that the leader ${servers[leader]!.name} does not have. Only the leader makes entries in its term.` };
  }
  return { values: { servers, leader, term } };
}

export function solveRaft(input: RaftInput): RaftResult {
  const { servers, leader, term } = input;
  const n = servers.length;
  const majority = Math.floor(n / 2) + 1;
  const own = servers[leader]!;
  const reach = servers.map((s) => sameUpTo(s.log, own.log));
  const copies = own.log.map((_, i) => reach.filter((k) => k > i).length);
  const onMajority = copies.filter((c) => c >= majority).length;
  let commit = 0;
  for (let i = 1; i <= onMajority; i++) if (own.log[i - 1] === term) commit = i;
  const say = (s: RaftServer) => (s.log.length ? `term ${s.log.at(-1)} at index ${s.log.length}` : 'nothing');
  const elections = servers.map((cand, ci): RaftElection => {
    const [ct, cl] = [cand.log.at(-1) ?? 0, cand.log.length];
    const votes = servers.map((v, vi): RaftVote => {
      const [vt, vl] = [v.log.at(-1) ?? 0, v.log.length];
      if (vi === ci) return { voter: vi, yes: true, why: 'its own vote' };
      if (ct !== vt) return { voter: vi, yes: ct > vt, why: ct > vt ? `last term ${ct} is newer than ${vt}` : `last term ${ct} is older than ${vt}` };
      return { voter: vi, yes: cl >= vl, why: cl >= vl ? `same last term, and not shorter (${cl} against ${vl})` : `same last term, but shorter (${cl} against ${vl})` };
    });
    const count = votes.filter((v) => v.yes).length;
    const wins = count >= majority;
    const no = votes.filter((v) => !v.yes).map((v) => servers[v.voter]!.name);
    return { votes, count, wins, note: `${cand.name} asks for votes. Its log ends with ${say(cand)}. Yes: ${listRaft(votes.filter((v) => v.yes).map((v) => servers[v.voter]!.name))}. ${no.length ? `No: ${listRaft(no)}. ` : ''}${count} of ${n} votes, ${majority} needed: ${wins ? `${cand.name} can win.` : `${cand.name} cannot win.`}` };
  });
  const canWin = elections.flatMap((e, i) => (e.wins ? [i] : []));
  const done = commit === 0 ? `${own.name} can commit nothing yet` : commit === 1 ? 'Entry 1 is committed' : commit === 2 ? 'Entries 1 and 2 are committed' : `Entries 1 to ${commit} are committed`;
  const answer = `${done}. If ${own.name} fails, ${canWin.length === n ? 'every server' : `only ${listRaft(canWin.map((i) => servers[i]!.name))}`} can be the next leader.`;
  let commitNote: string;
  // Someone who can win without the entry would replace it.
  const danger = canWin.filter((i) => reach[i]! < onMajority).map((i) => servers[i]!.name);
  if (commit === onMajority) commitNote = commit ? `Entry ${commit} is on ${copies[commit - 1]} of ${n} servers and was made in term ${term}, the term of ${own.name}. It is committed, with everything before it.` : `No entry of ${own.name} is on ${majority} servers.`;
  else commitNote = `Entry ${onMajority} is on ${copies[onMajority - 1]} of ${n} servers, but it was made in term ${own.log[onMajority - 1]}, not in term ${term}. ${own.name} must not commit it yet. ${danger.length ? `${listRaft(danger)} could still win an election and replace it.` : 'Here every possible winner has it, but the rule does not look at that: copies of older entries never count.'} As soon as an entry of term ${term} is on a majority, both are safe.`;
  return { input, majority, copies, commit, onMajority, elections, canWin, answer, commitNote };
}
