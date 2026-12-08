import { describe, expect, it } from 'vitest';
import { parseQueueInput, showQueueNumber, solveQueue, type QueueModel } from '../src/queueing';

const run = (model: QueueModel, lambda: number, mu: number, extra = 1) => solveQueue({ model, lambda, mu, extra });
const get = (r: NonNullable<ReturnType<typeof run>['result']>, id: string) => r.lines.find((l) => l.id === id)!;

describe('queueing theory', () => {
  it('M/M/1 with λ = 4 and μ = 5', () => {
    const r = run('mm1', 4, 5).result!;
    expect(get(r, 'rho').text).toBe('0.8');
    expect(get(r, 'rho').formula).toBe('λ/μ = 4/5');
    expect(get(r, 'p0').text).toBe('0.2');
    expect(get(r, 'l').text).toBe('4');
    expect(get(r, 'lq').text).toBe('3.2');
    expect(get(r, 'w').text).toBe('1');
    expect(get(r, 'wq').text).toBe('0.8');
    expect(r.pn.slice(0, 3).map((x) => x.text)).toEqual(['0.2', '0.16', '0.128']);
    expect(r.littleLine).toBe("Check with Little's law: L = λ × W = 4 × 1 = 4.");
  });
  it('an overloaded queue has no steady state and says why', () => {
    expect(run('mm1', 5, 5).error).toContain('ρ = λ/μ = 1 ≥ 1');
    expect(run('mm1', 6, 5).error).toContain('there is no steady state');
    expect(run('mmc', 9, 2, 4).error).toContain('At least 5 servers are needed.');
    expect(run('mmc', 8, 2, 4).error).toContain('At least 5 servers are needed.');
    // A finite queue is fine even when overloaded.
    expect(run('mm1k', 6, 5, 3).result).toBeDefined();
  });
  it('M/M/2 with λ = 3 and μ = 2 (Erlang C)', () => {
    const r = run('mmc', 3, 2, 2).result!;
    expect(r.rho).toBeCloseTo(0.75, 12);
    expect(get(r, 'p0').value).toBeCloseTo(1 / 7, 12);
    expect(get(r, 'pw').value).toBeCloseTo(4.5 / 7, 12);
    expect(r.lq).toBeCloseTo(27 / 14, 12);
    expect(r.l).toBeCloseTo(27 / 14 + 1.5, 12);
    expect(get(r, 'l').text).toBe('3.4286');
    expect(r.title).toBe('M/M/2: 2 servers, unlimited queue');
  });
  it('M/M/1/K: the textbook case and ρ = 1', () => {
    const r = run('mm1k', 2, 4, 3).result!;
    // ρ = 0.5: P0 = 0.5/(1 − 1/16) = 8/15, P3 = 1/15, L = 11/15.
    expect(get(r, 'p0').value).toBeCloseTo(8 / 15, 12);
    expect(get(r, 'pk').value).toBeCloseTo(1 / 15, 12);
    expect(r.l).toBeCloseTo(11 / 15, 12);
    expect(r.effective).toBeCloseTo(2 * (14 / 15), 12);
    const same = run('mm1k', 3, 3, 4).result!;
    expect(get(same, 'p0').formula).toBe('1/(K + 1) = 1/5 (because ρ = 1)');
    expect(same.l).toBeCloseTo(2, 12);
    expect(same.pn.map((x) => x.text)).toEqual(['0.2', '0.2', '0.2', '0.2', '0.2']);
  });
  it('reading mistakes', () => {
    expect(parseQueueInput('mm1', '', '5', '').error).toContain('arrival rate');
    expect(parseQueueInput('mm1', '4', '0', '').error).toContain('service rate');
    expect(parseQueueInput('mm1', '-4', '5', '').error).toContain('arrival rate');
    expect(parseQueueInput('mmc', '4', '5', '').error).toContain('the number of servers c');
    expect(parseQueueInput('mmc', '4', '5', '0').error).toContain('from 1 to 50');
    expect(parseQueueInput('mm1k', '4', '5', '2.5').error).toContain('the system capacity K');
    expect(parseQueueInput('mm1k', '4', '5', '201').error).toContain('from 1 to 200');
    expect(parseQueueInput('mm1', ' 0.5 ', '.75', 'ignored').input).toEqual({ model: 'mm1', lambda: 0.5, mu: 0.75, extra: 1 });
    expect(showQueueNumber(0.00012345)).toBe('0.000123');
    expect(showQueueNumber(2.5)).toBe('2.5');
    expect(showQueueNumber(100)).toBe('100');
    expect(showQueueNumber(-1.25)).toBe('−1.25');
  });
  it('random queues: Little\'s law, probabilities that add up, and the three models agree where they should', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const mu = 1 + Math.floor(rnd() * 20);
      const c = 1 + Math.floor(rnd() * 6);
      const lambda = Math.max(0.1, Math.round(rnd() * c * mu * 0.95 * 10) / 10);
      if (lambda >= c * mu) continue;
      const m = run('mmc', lambda, mu, c).result!;
      expect(m.l).toBeCloseTo(lambda * m.w, 8);
      expect(m.lq).toBeCloseTo(lambda * m.wq, 8);
      expect(m.w - m.wq).toBeCloseTo(1 / mu, 10);
      expect(m.lq).toBeGreaterThanOrEqual(0);
      // Summing Pn far enough gives 1 and the mean gives L.
      const a = lambda / mu;
      let p = m.pn[0]!.p;
      let total = 0;
      let mean = 0;
      for (let n = 0; n < 4000; n++) {
        total += p;
        mean += n * p;
        p *= n + 1 <= c ? a / (n + 1) : a / c;
      }
      expect(total).toBeCloseTo(1, 6);
      expect(mean).toBeCloseTo(m.l, 4);
      if (c === 1) {
        const one = run('mm1', lambda, mu).result!;
        expect(one.l).toBeCloseTo(m.l, 9);
        expect(one.wq).toBeCloseTo(m.wq, 9);
        // A very large waiting room behaves like an unlimited one.
        if (lambda / mu < 0.8) expect(run('mm1k', lambda, mu, 200).result!.l).toBeCloseTo(one.l, 6);
      }
      const k = 1 + Math.floor(rnd() * 12);
      const f = run('mm1k', lambda, mu, k).result!;
      expect(f.l).toBeCloseTo(f.effective * f.w, 8);
      expect(f.lq).toBeCloseTo(f.effective * f.wq, 8);
      expect(f.l).toBeLessThanOrEqual(k + 1e-9);
      expect(f.lq).toBeGreaterThanOrEqual(-1e-12);
    }
  });
});
