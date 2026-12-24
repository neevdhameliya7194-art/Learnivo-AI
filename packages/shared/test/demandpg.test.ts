import { describe, expect, it } from 'vitest';
import { DEMANDPG_LIMITS, demandpgEat, demandpgShow, demandpgTime, parseDemandpg, solveDemandpg } from '../src/demandpg';
import { practiceSet } from '../src/labPractice';

const run = (access: string, fault: string, every: string, slower: string) => {
  const p = parseDemandpg(access, fault, every, slower);
  if (!p.values) throw new Error(p.error);
  return solveDemandpg(p.values);
};

describe('Demand paging: cost of a page fault', () => {
  it('textbook (Silberschatz): 200 ns access, 8 ms fault, one fault in 1000 gives 8.2 µs and a slowdown of about 40', () => {
    const r = run('200', '8', '1000', '10');
    expect(r.faultNs).toBe(8_000_000);
    expect(r.eat).toBeCloseTo(8199.8, 6);
    expect(r.slowdown).toBeCloseTo(40.999, 6);
    expect(r.faultShare).toBeCloseTo(8000 / 8199.8, 10);
    // 220 > 200 + 7,999,800 p gives p < 0.0000025.
    expect(r.maxRate).toBeCloseTo(0.0000025, 9);
    expect(r.minEvery).toBe(399990);
    expect(r.within).toBe(false);
    expect(r.answer).toBe('With one page fault in every 1000 accesses, the effective access time is 8.2 µs: 41 times the 200 ns memory access, with 97.56% of the time spent on page faults. To stay within 10% slower there must be at most one fault in every 399990 accesses, so this rate is too high.');
    expect(r.steps).toEqual([
      'Page-fault rate p = 1 / 1000',
      'Page-fault service time = 8 ms = 8000000 ns',
      'EAT = (1 − p) × memory access + p × fault time = (1 − 1/1000) × 200 + (1/1000) × 8000000 = 199.8 + 8000 = 8199.8 ns',
      'Slowdown = EAT / memory access = 8199.8 / 200 = 41',
      'Part of the time spent on page faults = 8000 / 8199.8 = 97.56%',
      'For at most 10% slower: p × (8000000 − 200) ≤ 0.1 × 200, so p ≤ 20 / 7999800: no more than one fault in every 399990 accesses',
    ]);
  });

  it('a rate at or below the limit is within the tolerance, and one fault more often is not', () => {
    const ok = run('200', '8', '399990', '10');
    expect(ok.within).toBe(true);
    expect(ok.eat).toBeLessThanOrEqual(220 + 1e-9);
    expect(ok.answer).toContain('which this rate meets');
    const over = run('200', '8', '399989', '10');
    expect(over.within).toBe(false);
    expect(over.eat).toBeGreaterThan(220);
  });

  it('independent check: minEvery is the smallest whole N whose EAT is within the tolerance (random inputs)', () => {
    let seed = 20261225;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 400; i++) {
      const accessNs = 10 + Math.floor(rnd() * 500);
      const faultMs = (1 + Math.floor(rnd() * 200)) / 10;
      const slowerPercent = 1 + Math.floor(rnd() * 60);
      const every = 1 + Math.floor(rnd() * 100000);
      const r = solveDemandpg({ accessNs, faultMs, every, slowerPercent });
      const allowed = accessNs * (1 + slowerPercent / 100);
      const eatAt = (n: number) => demandpgEat(accessNs, faultMs * 1e6, 1 / n);
      expect(eatAt(r.minEvery)).toBeLessThanOrEqual(allowed * (1 + 1e-12));
      expect(eatAt(r.minEvery - 1)).toBeGreaterThan(allowed);
      // The weighted average always lies between the two times and matches a direct sum over N accesses.
      const direct = ((every - 1) * accessNs + faultMs * 1e6) / every;
      expect(r.eat).toBeCloseTo(direct, 6);
      expect(r.eat).toBeGreaterThanOrEqual(accessNs);
      expect(r.eat).toBeLessThanOrEqual(faultMs * 1e6);
      expect(r.within).toBe(r.eat <= allowed * (1 + 1e-12));
    }
  });

  it('more faults never make memory faster', () => {
    let before = Infinity;
    for (const n of [1, 2, 10, 1000, 1e6, 1e9]) {
      const r = solveDemandpg({ accessNs: 100, faultMs: 5, every: n, slowerPercent: 10 });
      expect(r.eat).toBeLessThan(before);
      before = r.eat;
    }
  });

  it('edge: a fault on every access costs the full fault time', () => {
    const r = run('100', '4', '1', '10');
    expect(r.eat).toBe(4_000_000);
    expect(r.faultShare).toBe(1);
    expect(r.answer).toBe('With a page fault on every access, the effective access time is 4 ms: 40000 times the 100 ns memory access, with 100% of the time spent on page faults. To stay within 10% slower there must be at most one fault in every 399990 accesses, so this rate is too high.');
  });

  it('edge: a tolerance so wide that any fault rate is acceptable', () => {
    const r = run('1000', '0.002', '3', '100');
    expect(r.maxRate).toBeGreaterThanOrEqual(1);
    expect(r.minEvery).toBe(1);
    expect(r.within).toBe(true);
    expect(r.steps[5]).toBe('For at most 100% slower the EAT may reach 2000 ns, which is at least the fault time, so any fault rate is acceptable');
    expect(r.answer).toBe('With one page fault in every 3 accesses, the effective access time is 1.333 µs: 1.333 times the 1 µs memory access, with 50% of the time spent on page faults. Even a fault on every access stays within 100% slower.');
  });

  it('edge: faults so rare that the slowdown cannot be seen', () => {
    const r = run('200', '8', '1000000000', '10');
    expect(r.answer).toContain('the effective access time is 200 ns: almost the same as the 200 ns memory access');
    expect(r.steps[2]).not.toMatch(/e-/);
  });

  it('display helpers', () => {
    expect(demandpgShow(0.00000012345678, 6)).toBe('0.000000123457');
    expect(demandpgShow(-1.5)).toBe('−1.5');
    expect(demandpgShow(399990)).toBe('399990');
    expect(demandpgTime(999)).toBe('999 ns');
    expect(demandpgTime(8199.8)).toBe('8.2 µs');
    expect(demandpgTime(4_000_000)).toBe('4 ms');
  });

  it('accepts a percent sign and spaces', () => {
    expect(parseDemandpg(' 200 ', ' 8 ', ' 1000 ', ' 10 % ').values).toEqual({ accessNs: 200, faultMs: 8, every: 1000, slowerPercent: 10 });
  });

  it('every error message', () => {
    const access = `Type the memory access time in nanoseconds as a number above 0 and up to ${DEMANDPG_LIMITS.maxAccessNs}, such as 200.`;
    for (const bad of ['', 'abc', '0', '-5', '10001', '1e3']) expect(parseDemandpg(bad, '8', '1000', '10').error).toBe(access);
    const fault = 'Type the page-fault service time in milliseconds as a number from 0.001 to 1000, such as 8.';
    for (const bad of ['', 'x', '0', '0.0001', '1001']) expect(parseDemandpg('200', bad, '1000', '10').error).toBe(fault);
    expect(parseDemandpg('2000', '0.002', '1000', '10').error).toBe('The page-fault service time must be longer than the memory access time.');
    expect(parseDemandpg('5000', '0.001', '1000', '10').error).toBe('The page-fault service time must be longer than the memory access time.');
    const every = 'Type how many accesses there are for each page fault as a whole number from 1 to 1000000000, such as 1000.';
    for (const bad of ['', '0', '2.5', '-3', '1000000001', 'many']) expect(parseDemandpg('200', '8', bad, '10').error).toBe(every);
    const slower = 'Type the slowdown you can accept as a percentage above 0 and up to 1000, such as 10.';
    for (const bad of ['', '0', '-1', '1001', 'ten']) expect(parseDemandpg('200', '8', '1000', bad).error).toBe(slower);
  });

  it('practice questions are solvable and agree with the solver', () => {
    for (let seed = 1; seed <= 40; seed++) {
      for (const q of practiceSet(seed, 3, ['demandpg'])) {
        expect(q.kind).toBe('number');
        expect(Number.isFinite(Number(q.answer))).toBe(true);
        expect(q.working.length).toBeGreaterThan(0);
        expect(q.value).toBeDefined();
        expect(Math.abs(Number(q.answer) - (q.value ?? NaN))).toBeLessThanOrEqual(q.tolerance ?? 0);
      }
    }
  });
});
