import { describe, expect, it } from 'vitest';
import { parseTwoPc, siteName, solveTwoPc, type TpcFailure } from '../src/twopc';

const run = (...a: Parameters<typeof parseTwoPc>) => {
  const p = parseTwoPc(...a);
  if (!p.values) throw new Error(p.error);
  return solveTwoPc(p.values);
};

/** The textbook totals, counted by hand from the protocol rather than by simulating it. */
function expectedTotals(n: number, failure: TpcFailure) {
  // PREPARE, vote, decision and ACK per participant; a participant that crashes before voting sends
  // no vote and gets the decision only once, after it recovers.
  const messages = failure === 'participant' ? 4 * n - 1 : 4 * n;
  // C: <prepare>, decision, <complete>; each participant: its vote record and the decision record
  // (the crashed one only logs <abort T> when it recovers).
  const logRecords = failure === 'participant' ? 2 * n + 2 : 2 * n + 3;
  return { messages, logRecords };
}

describe('Two-phase commit', () => {
  it('everyone votes READY: commit in five steps', () => {
    const r = run('Y Y Y', 'none', '');
    expect(r.answer).toBe('All 3 participants voted READY, so T commits everywhere: 12 messages and 9 log records in all.');
    expect(r.decision).toBe('commit');
    expect(r.steps.map((s) => s.note)).toEqual([
      'Phase 1. C forces <prepare T> to its log and sends PREPARE to P1, P2 and P3.',
      'P1, P2 and P3 force <ready T> and answer READY.',
      'Phase 2. Every participant voted READY, so C forces <commit T> (T is now committed) and sends COMMIT to P1, P2 and P3.',
      'P1, P2 and P3 force <commit T> to their logs and send ACK.',
      'Every ACK is in, so C writes <complete T> (not forced) and can forget T.',
    ]);
    expect(r.steps.at(-1)!.states).toEqual(['done', 'committed', 'committed', 'committed']);
  });

  it('one NO vote aborts everywhere', () => {
    const r = run('y, no, ready', 'none', '');
    expect(r.answer).toBe('P2 voted NO, so T aborts everywhere: 12 messages and 9 log records in all.');
    expect(r.steps[1]!.note).toBe('P1 and P3 force <ready T> and answer READY; P2 forces <no T>, answers NO and aborts at once.');
    expect(r.steps[1]!.states).toEqual(['waiting', 'ready', 'aborted', 'ready']);
    expect(r.steps[2]!.messages.map((m) => m.label)).toEqual(['ABORT', 'ABORT', 'ABORT']);
  });

  it('a participant crashing before it votes: timeout, abort, and it aborts alone on recovery', () => {
    const r = run('Y Y Y', 'participant', '2');
    expect(r.answer).toBe('P2 crashed before voting, so C timed out and T aborts everywhere (P2 aborts by itself when it recovers): 11 messages and 8 log records in all.');
    expect(r.steps[1]!.messages.map((m) => m.from)).toEqual([1, 3]);
    expect(r.steps[2]!.note).toBe('Phase 2. C waits for P2, times out and treats the missing vote as NO, so C forces <abort T> (T is now aborted) and sends ABORT to P1 and P3.');
    expect(r.steps[4]!.note).toBe('P2 recovers. Its log has no <ready T>, so it never promised to commit and aborts T on its own, logging <abort T>; it acknowledges the ABORT that C keeps resending.');
  });

  it('the coordinator crashing before it decides blocks the READY participants, then aborts', () => {
    const r = run('Y Y Y', 'before', '');
    expect(r.decision).toBe('abort');
    expect(r.blocked).toEqual([1, 2, 3]);
    expect(r.answer).toBe('C crashed before deciding: P1, P2 and P3 were blocked until C recovered, and with no <commit T> in its log it aborts T: 12 messages and 9 log records in all.');
    expect(r.steps[2]!.states).toEqual(['crashed', 'blocked', 'blocked', 'blocked']);
    expect(r.steps[3]!.note).toBe('C recovers. Its log has <prepare T> but no <commit T>, so it decides to abort: it forces <abort T> and sends ABORT to P1, P2 and P3.');
    const mixed = run('Y N Y', 'before', '');
    expect(mixed.blocked).toEqual([1, 3]);
    expect(mixed.steps[2]!.note).toContain('(Asking P2, which voted NO, would tell them to abort.)');
    expect(run('N N', 'before', '').answer).toBe('C crashed before deciding: nobody was blocked, since everyone had voted NO, and with no <commit T> in its log it aborts T: 8 messages and 7 log records in all.');
  });

  it('the coordinator crashing after it logs commit: blocked, then COMMIT after recovery', () => {
    const r = run('Y Y', 'after', '');
    expect(r.answer).toBe('C crashed after logging <commit T>: P1 and P2 were blocked until C recovered, then C sent COMMIT and T commits: 8 messages and 7 log records in all.');
    expect(r.steps[2]!.note).toBe(
      'Phase 2. Every participant voted READY, so C forces <commit T>, and then crashes before sending it to anyone. P1 and P2 voted READY, so they may neither commit nor abort: blocked, in doubt and still holding locks.',
    );
    expect(r.steps[2]!.states).toEqual(['crashed', 'blocked', 'blocked']);
    expect(r.steps[3]!.note).toBe('C recovers. Its log already holds <commit T>, so it sends COMMIT to P1 and P2.');
    expect(run('Y N', 'after', '').answer).toBe('C crashed after logging <abort T>: P1 was blocked until C recovered, then C sent ABORT and T aborts: 8 messages and 7 log records in all.');
  });

  it('every vote pattern and failure: totals match the hand count, atomicity holds, nobody commits after a NO', () => {
    const failures: TpcFailure[] = ['none', 'participant', 'before', 'after'];
    for (let n = 2; n <= 5; n++) {
      for (let mask = 0; mask < 1 << n; mask++) {
        const votes = Array.from({ length: n }, (_, i) => ((mask >> i) & 1) === 1);
        for (const failure of failures) {
          for (let crashed = failure === 'participant' ? 1 : 0; crashed <= (failure === 'participant' ? n : 0); crashed++) {
            const r = solveTwoPc({ votes, failure, crashed });
            expect({ messages: r.messages, logRecords: r.logRecords }).toEqual(expectedTotals(n, failure));
            const allYes = votes.every(Boolean);
            expect(r.decision).toBe(allYes && (failure === 'none' || failure === 'after') ? 'commit' : 'abort');
            // Every site ends in the same outcome.
            const end = r.steps.at(-1)!.states;
            expect(end[0]).toBe('done');
            expect(new Set(end.slice(1))).toEqual(new Set([r.decision === 'commit' ? 'committed' : 'aborted']));
            // No participant ever commits before C has logged <commit T>.
            const cLogged = r.steps.findIndex((s) => s.logs.some((l) => l.site === 0 && l.record === '<commit T>'));
            r.steps.forEach((s, i) => s.logs.forEach((l) => (l.site > 0 && l.record === '<commit T>' ? expect(i).toBeGreaterThan(cLogged) : undefined)));
            // Only coordinator crashes block anyone, and only READY voters.
            if (failure === 'before' || failure === 'after') expect(r.blocked).toEqual(votes.flatMap((v, i) => (v ? [i + 1] : [])));
            else expect(r.blocked).toEqual([]);
          }
        }
      }
    }
  });

  it('names sites', () => {
    expect(siteName(0)).toBe('C');
    expect(siteName(4)).toBe('P4');
  });

  it('every error message', () => {
    expect(parseTwoPc(' ', 'none', '').error).toBe('Type one vote per participant, such as Y Y N.');
    expect(parseTwoPc('Y maybe', 'none', '').error).toBe('"MAYBE" is not a vote. Use Y (ready to commit) or N (abort).');
    expect(parseTwoPc('Y', 'none', '').error).toBe('Use 2 to 5 participants (one vote each).');
    expect(parseTwoPc('Y Y Y Y Y Y', 'none', '').error).toBe('Use 2 to 5 participants (one vote each).');
    expect(parseTwoPc('Y Y Y', 'participant', '4').error).toBe('Choose the participant that crashes, from 1 to 3.');
    expect(parseTwoPc('Y Y Y', 'participant', '1.5').error).toBe('Choose the participant that crashes, from 1 to 3.');
    expect(parseTwoPc('Y Y Y', 'before', 'x').values).toEqual({ votes: [true, true, true], failure: 'before', crashed: 0 });
  });
});
