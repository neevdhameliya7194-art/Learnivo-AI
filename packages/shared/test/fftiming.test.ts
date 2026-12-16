import { describe, expect, it } from 'vitest';
import { parseFfTiming, solveFfTiming } from '../src/fftiming';

const run = (...a: Parameters<typeof parseFfTiming>) => {
  const p = parseFfTiming(...a);
  if (!p.values) throw new Error(p.error);
  return solveFfTiming(p.values);
};

/** Seeded random numbers so the cross-check is repeatable. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Flip-flop timing', () => {
  it('textbook path: tcq 1, logic 4, setup 0.5 gives Tmin 5.5 ns and 181.8 MHz', () => {
    const r = run('1', '0.5', '4', '1', '0.5', '0.3', '0', '10');
    expect(r.tMin).toBeCloseTo(5.5, 12);
    expect(r.fMax).toBeCloseTo(181.818, 3);
    expect(r.setupSlack).toBeCloseTo(4.5, 12);
    expect(r.holdSlack).toBeCloseTo(1.2, 12);
    expect(r.setupMet && r.holdMet).toBe(true);
    expect(r.answer).toBe('Tmin = 5.5 ns, fmax = 181.8 MHz; at 10 ns setup slack 4.5 ns (met), hold slack 1.2 ns (met).');
    expect(r.lines[1]).toBe('Setup: the latest data arrives at tcq + tpd = 1 + 4 = 5 ns and must be steady tsu before the next capturing edge at T + skew, so T ≥ tcq + tpd + tsu − skew = 5 + 0.5 = 5.5 ns');
  });

  it('setup violation: the period is too short, and the fix is a slower clock', () => {
    const r = run('2', '1', '9', '3', '1', '0.5', '0', '10');
    expect(r.tMin).toBe(12);
    expect(r.fMax).toBeCloseTo(83.333, 3);
    expect(r.setupSlack).toBe(-2);
    expect(r.setupMet).toBe(false);
    expect(r.holdMet).toBe(true);
    expect(r.answer).toBe('Tmin = 12 ns, fmax = 83.33 MHz; at 10 ns setup slack −2 ns (violated), hold slack 3.5 ns (met).');
    expect(r.lines[3]).toContain('a setup violation: slow the clock to at least 12 ns');
  });

  it('positive skew helps setup and causes a hold violation', () => {
    const r = run('1', '0.6', '3', '0.4', '0.5', '0.5', '1', '5');
    expect(r.tMin).toBeCloseTo(3.5, 12);
    expect(r.holdSlack).toBeCloseTo(-0.5, 12);
    expect(r.holdMet).toBe(false);
    expect(r.lines[2]).toBe('Highest clock frequency fmax = 1/Tmin = 1/3.5 ns = 285.7 MHz');
    expect(r.lines[5]).toBe('A hold violation cannot be fixed by slowing the clock: add at least 0.5 ns of delay (buffers) to the shortest path or reduce the skew.');
    // Without the skew the same path is fine for hold and needs a longer period.
    const r0 = run('1', '0.6', '3', '0.4', '0.5', '0.5', '0', '5');
    expect(r0.tMin).toBeCloseTo(4.5, 12);
    expect(r0.holdMet).toBe(true);
  });

  it('negative skew is written with a plus sign in the working', () => {
    const r = run('1', '1', '2', '1', '1', '0', '−0.5', '10');
    expect(r.tMin).toBeCloseTo(4.5, 12);
    expect(r.lines[1]).toContain('= 3 + 1 + 0.5 = 4.5 ns');
    expect(r.holdSlack).toBeCloseTo(2.5, 12);
  });

  it('exactly zero slack counts as met', () => {
    const r = run('1', '0.5', '4', '0.5', '1', '1', '0', '6');
    expect(r.setupSlack).toBe(0);
    expect(r.holdSlack).toBe(0);
    expect(r.setupMet && r.holdMet).toBe(true);
  });

  it('matches a step-by-step search for the least period and a direct hold test on random paths', () => {
    const r = rng(11);
    for (let k = 0; k < 300; k++) {
      const tcq = Math.round(r() * 50) / 10;
      const tccq = Math.round(r() * tcq * 10) / 10;
      const tpd = Math.round(r() * 100) / 10;
      const tcd = Math.round(r() * tpd * 10) / 10;
      const tsu = Math.round(r() * 20) / 10;
      const th = Math.round(r() * 20) / 10;
      const skew = Math.round((r() - 0.5) * 20) / 10;
      if (tcq + tpd + tsu - skew <= 0.05) continue;
      const out = run(String(tcq), String(tccq), String(tpd), String(tcd), String(tsu), String(th), String(skew), '10');
      // Smallest period on a 0.001 ns grid at which the data is ready tsu before the capturing edge.
      let t = 0;
      while (tcq + tpd > t + skew - tsu + 1e-9) t += 0.001;
      expect(Math.abs(t - out.tMin)).toBeLessThan(0.0011);
      // Hold: the earliest change must come no sooner than th after the (skewed) capturing edge.
      expect(out.holdMet).toBe(tccq + tcd >= skew + th - 1e-9);
      expect(out.setupMet).toBe(tcq + tpd <= 10 + skew - tsu + 1e-9);
    }
  });

  it('rejects bad input with friendly messages', () => {
    const ok = ['1', '0.5', '4', '1', '0.5', '0.3', '0', '10'];
    const bad = (i: number, v: string) => {
      const a = [...ok];
      a[i] = v;
      return parseFfTiming(...(a as Parameters<typeof parseFfTiming>)).error;
    };
    expect(bad(0, '')).toBe('Enter the clock-to-Q delay (ns) as a number.');
    expect(bad(1, 'x')).toBe('Enter the shortest clock-to-Q delay (ns) as a number.');
    expect(bad(2, '-1')).toBe('Keep the longest logic delay (ns) between 0 and 1000.');
    expect(bad(3, '2000')).toBe('Keep the shortest logic delay (ns) between 0 and 1000.');
    expect(bad(4, '-0.1')).toBe('Keep the setup time (ns) between 0 and 1000.');
    expect(bad(5, 'a')).toBe('Enter the hold time (ns) as a number.');
    expect(bad(6, '5000')).toBe('Keep the clock skew (ns) between −1000 and 1000.');
    expect(bad(7, '0')).toBe('Keep the clock period (ns) between 0.001 and 100000.');
    expect(bad(1, '2')).toBe('The shortest clock-to-Q delay cannot be more than the clock-to-Q delay.');
    expect(bad(3, '5')).toBe('The shortest logic delay cannot be more than the longest logic delay.');
    expect(bad(6, '6')).toBe('The skew is larger than the whole path delay plus setup time, so no clock period is limited by it. Use a smaller skew.');
  });
});
