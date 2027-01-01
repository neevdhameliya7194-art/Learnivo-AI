import { describe, expect, it } from 'vitest';
import { BREAKER_EXAMPLES, parseBreaker, solveBreaker } from '../src/circbreak';

const run = (...a: Parameters<typeof parseBreaker>) => {
  const p = parseBreaker(...a);
  if (!p.values) throw new Error(p.error);
  return solveBreaker(p.values);
};
const brief = (r: ReturnType<typeof run>) => r.rows.map((x) => ({ ok: '+', failed: 'x', refused: '-' })[x.result]).join('');

describe('Circuit breaker', () => {
  it('opens after 3 failures, tests the service and closes again', () => {
    const e = BREAKER_EXAMPLES[0]!;
    const r = run(e.pattern, e.limit, e.rest, e.trials, e.timeout);
    expect(brief(r)).toBe('+++xxx----x----+++++');
    expect(r.answer).toBe('8 calls worked, 4 failed slowly and 8 were refused at once. Callers waited 40 s for timeouts instead of 100 s without a breaker.');
    expect(r).toMatchObject({ opened: 2, missed: 2 });
    expect(r.rows[5]!.note).toBe('Failed: 3 in a row reaches the limit of 3, so the breaker opens.');
    expect(r.rows[10]!.note).toBe('Half-open: the trial fails, so the breaker opens for another 5 seconds.');
    expect(r.rows[15]!.note).toBe('Half-open: the trial works (1 of 1), so the breaker closes.');
  });

  it('a success between failures starts the count again', () => {
    expect(run('DDUDDU', '3', '5', '1', '10').opened).toBe(0);
    expect(run('DDD', '3', '5', '1', '10').opened).toBe(1);
  });

  it('needs several good trials when asked to', () => {
    const r = run('DUUUU', '1', '1', '3', '10');
    expect(r.rows.map((x) => x.after)).toEqual(['open', 'half-open', 'half-open', 'closed', 'closed']);
  });

  it('holds its rules on random service patterns', () => {
    let seed = 21;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const [limit, rest, trials] = [1 + Math.floor(rnd() * 4), 1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 3)];
      const bias = rnd();
      const pattern = Array.from({ length: 30 }, () => (rnd() < bias ? 'U' : 'D')).join('');
      const r = run(pattern, String(limit), String(rest), String(trials), '7');
      const s = brief(r);
      expect(r.ok + r.failed + r.refused).toBe(30);
      expect(r.waited).toBeLessThanOrEqual(r.waitedWithout);
      // Every full rest refuses exactly rest − 1 calls, one a second.
      for (const run1 of s.replace(/-+$/, '').match(/-+/g) ?? []) expect(run1.length).toBe(rest - 1);
      // Never more than `limit` failures in a row without a refusal or a rest of one second.
      if (rest > 1) for (const f of s.match(/x+/g) ?? []) expect(f.length).toBeLessThanOrEqual(limit);
      r.rows.forEach((x) => expect(x.result === 'ok' ? x.up : x.result === 'failed' ? !x.up : true).toBe(true));
    }
  });

  it('clear mistakes', () => {
    expect(parseBreaker('', '3', '5', '1', '10').error).toBe('Type U for each second the service is up and D for each second it is down, such as UUDDDUU.');
    expect(parseBreaker('UXD', '3', '5', '1', '10').error).toBe('"X" is not U (up) or D (down).');
    expect(parseBreaker('U'.repeat(31), '3', '5', '1', '10').error).toBe('Use at most 30 calls.');
    expect(parseBreaker('U', '0', '5', '1', '10').error).toBe('The failure limit is a whole number from 1 to 10.');
    expect(parseBreaker('U', '3', '0', '1', '10').error).toBe('The rest time is a whole number from 1 to 20 seconds.');
    expect(parseBreaker('U', '3', '5', '9', '10').error).toBe('The number of good trials is a whole number from 1 to 5.');
    expect(parseBreaker('U', '3', '5', '1', '0').error).toBe('The timeout is a whole number from 1 to 60 seconds.');
  });
});
