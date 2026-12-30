/**
 * The circuit breaker pattern: one call a second to a service that is up or down. Closed: calls go
 * through, and `limit` failures in a row open the breaker. Open: calls are refused at once until
 * `rest` seconds have passed. Half-open: the next call is a trial; `trials` successes in a row close
 * the breaker, one failure opens it again. Deterministic, no AI.
 */

export type BreakerState = 'closed' | 'open' | 'half-open';

export interface BreakerInput {
  /** Is the service up when call i is made (second i)? */
  up: boolean[];
  limit: number;
  rest: number;
  trials: number;
  /** Seconds a caller waits before giving up on a dead service. */
  timeout: number;
}

export interface BreakerRow {
  t: number;
  up: boolean;
  /** State in which the call was handled, and afterwards. */
  state: BreakerState;
  after: BreakerState;
  result: 'ok' | 'failed' | 'refused';
  note: string;
}

export interface BreakerResult {
  input: BreakerInput;
  rows: BreakerRow[];
  ok: number;
  failed: number;
  refused: number;
  /** Refused although the service was up again. */
  missed: number;
  opened: number;
  waited: number;
  waitedWithout: number;
  answer: string;
}

export const BREAKER_LIMITS = { maxCalls: 30 } as const;

export const BREAKER_EXAMPLES: { label: string; pattern: string; limit: string; rest: string; trials: string; timeout: string }[] = [
  { label: 'Outage, then recovery', pattern: 'UUUDDDDDDDDDDUUUUUUU', limit: '3', rest: '5', trials: '1', timeout: '10' },
  { label: 'Single failures', pattern: 'UUDUUDDUUUDUUU', limit: '3', rest: '5', trials: '1', timeout: '10' },
  { label: 'Unsteady recovery', pattern: 'UDDDDDDUDUUUUUUUUUUU', limit: '2', rest: '4', trials: '2', timeout: '10' },
  { label: 'Rests too long', pattern: 'UUDDDUUUUUUUUUUUUUUU', limit: '3', rest: '12', trials: '1', timeout: '10' },
];

export function parseBreaker(pattern: string, limitText: string, restText: string, trialsText: string, timeoutText: string): { values?: BreakerInput; error?: string } {
  const text = pattern.replace(/[\s,]+/g, '').toUpperCase();
  if (!text) return { error: 'Type U for each second the service is up and D for each second it is down, such as UUDDDUU.' };
  const bad = [...text].find((ch) => ch !== 'U' && ch !== 'D');
  if (bad) return { error: `"${bad}" is not U (up) or D (down).` };
  if (text.length > BREAKER_LIMITS.maxCalls) return { error: `Use at most ${BREAKER_LIMITS.maxCalls} calls.` };
  const whole = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [limit, rest, trials, timeout] = [whole(limitText), whole(restText), whole(trialsText), whole(timeoutText)];
  if (!(limit >= 1 && limit <= 10)) return { error: 'The failure limit is a whole number from 1 to 10.' };
  if (!(rest >= 1 && rest <= 20)) return { error: 'The rest time is a whole number from 1 to 20 seconds.' };
  if (!(trials >= 1 && trials <= 5)) return { error: 'The number of good trials is a whole number from 1 to 5.' };
  if (!(timeout >= 1 && timeout <= 60)) return { error: 'The timeout is a whole number from 1 to 60 seconds.' };
  return { values: { up: [...text].map((ch) => ch === 'U'), limit, rest, trials, timeout } };
}

export function solveBreaker(input: BreakerInput): BreakerResult {
  const { limit, rest, trials, timeout } = input;
  let state: BreakerState = 'closed';
  let [streak, good, openedAt, opened] = [0, 0, 0, 0];
  const rows: BreakerRow[] = [];
  input.up.forEach((up, t) => {
    let note: string;
    if (state === 'open' && t - openedAt >= rest) {
      state = 'half-open';
      good = 0;
    }
    const during: BreakerState = state;
    let result: BreakerRow['result'];
    if (state === 'open') {
      result = 'refused';
      const left = rest - (t - openedAt);
      note = `Open: refused at once. The next trial is in ${left} second${left === 1 ? '' : 's'}.`;
    } else if (state === 'closed') {
      result = up ? 'ok' : 'failed';
      streak = up ? 0 : streak + 1;
      if (streak >= limit) {
        [state, openedAt] = ['open', t];
        opened++;
        note = `Failed: ${streak} in a row reaches the limit of ${limit}, so the breaker opens.`;
      } else note = up ? 'Closed: the call goes through and works.' : `Failed: ${streak} in a row, below the limit of ${limit}.`;
    } else {
      result = up ? 'ok' : 'failed';
      if (up) {
        good++;
        if (good >= trials) {
          [state, streak] = ['closed', 0];
          note = `Half-open: the trial works (${good} of ${trials}), so the breaker closes.`;
        } else note = `Half-open: the trial works (${good} of ${trials}). One more is let through.`;
      } else {
        [state, openedAt] = ['open', t];
        opened++;
        note = `Half-open: the trial fails, so the breaker opens for another ${rest} second${rest === 1 ? '' : 's'}.`;
      }
    }
    rows.push({ t, up, state: during, after: state, result, note });
  });
  const count = (x: BreakerRow['result']) => rows.filter((r) => r.result === x).length;
  const [ok, failed, refused] = [count('ok'), count('failed'), count('refused')];
  const missed = rows.filter((r) => r.result === 'refused' && r.up).length;
  const waited = failed * timeout;
  const waitedWithout = input.up.filter((u) => !u).length * timeout;
  const answer = `${ok} call${ok === 1 ? '' : 's'} worked, ${failed} failed slowly and ${refused} ${refused === 1 ? 'was' : 'were'} refused at once. Callers waited ${waited} s for timeouts instead of ${waitedWithout} s without a breaker.`;
  return { input, rows, ok, failed, refused, missed, opened, waited, waitedWithout, answer };
}
