import { describe, expect, it } from 'vitest';
import { DCF_TIMES, dcfWindow, parseDcf, solveDcf } from '../src/dcf';

const run = (...a: Parameters<typeof parseDcf>) => {
  const p = parseDcf(...a);
  if (!p.values) throw new Error(p.error);
  return solveDcf(p.values);
};

describe('Wi-Fi backoff (802.11 DCF)', () => {
  it('counts down, freezes and goes on from the frozen value', () => {
    const r = run('A: 3 6\nB: 5\nC: 9', '15', '200');
    expect(r.rounds.map((x) => [x.idle, x.senders.join(), x.after.join()])).toEqual([
      [3, '0', '0,2,6'],
      [2, '1', '4,0,4'],
      [4, '0,2', '0,,0'],
    ]);
    expect(r.rounds[0]!.note).toBe('A reaches 0 after 3 idle slots and sends alone: success. Frozen: B at 2 and C at 6. For its next frame A draws 6 from 0 to 15.');
    expect(r.rounds[2]!.note).toBe('A and C reach 0 together after 4 idle slots: collision, nobody gets an ACK. The window doubles: A has no number left and C has no number left.');
    // 3 rounds of DIFS + 200 + SIFS + ACK, plus 9 slots.
    expect(r.total).toBe(3 * (34 + 200 + 16 + 44) + 9 * 9);
    expect(r.answer).toBe('2 frames delivered and 1 collision in 963 µs. 41.5% of the time carries data that arrives. Not delivered: the last frame of A and C.');
  });

  it('doubles the window after each collision, up to 1023, and resets it after success', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((k) => dcfWindow(15, k))).toEqual([15, 31, 63, 127, 255, 511, 1023, 1023]);
    const r = run('A: 2 20 4\nB: 2 31', '15', '100');
    expect(r.rounds.map((x) => x.ok)).toEqual([false, true, true, true]);
    expect(parseDcf('A: 2 32\nB: 2 5', '15', '100').error).toBe('A: number 2 is 32, but the window is 0 to 31 after 1 collision.');
    expect(parseDcf('A: 2 16\nB: 5', '15', '100').error).toBe('A: number 2 is 16, but the window is 0 to 15 for a new frame.');
  });

  it('agrees with a slot-by-slot simulation on random runs', () => {
    let seed = 3;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 400; t++) {
      const st = Array.from({ length: 1 + rnd(5) }, (_, i) => ({ name: `S${i}`, draws: Array.from({ length: 1 + rnd(6) }, () => rnd(8)) }));
      const r = solveDcf({ stations: st, cwMin: 7, data: 150 });
      // One microsecond-free model: walk idle slots one at a time.
      const left = st.map((s) => s.draws.slice());
      const c: (number | undefined)[] = left.map((d) => d.shift());
      let time = DCF_TIMES.difs;
      let ok = 0;
      let hit = 0;
      while (c.some((v) => v !== undefined)) {
        const zero = c.flatMap((v, i) => (v === 0 ? [i] : []));
        if (!zero.length) {
          c.forEach((v, i) => v !== undefined && (c[i] = v - 1));
          time += DCF_TIMES.slot;
          continue;
        }
        if (zero.length === 1) ok++;
        else hit++;
        for (const i of zero) c[i] = left[i]!.shift();
        time += 150 + DCF_TIMES.sifs + DCF_TIMES.ack + DCF_TIMES.difs;
      }
      expect([r.delivered.reduce((a, b) => a + b, 0), r.collisions, r.total]).toEqual([ok, hit, time - DCF_TIMES.difs]);
      expect(r.useful).toBeCloseTo((ok * 150) / r.total, 12);
    }
  });

  it('clear mistakes', () => {
    const e = (...a: Parameters<typeof parseDcf>) => parseDcf(...a).error;
    expect(e('', '15', '200')).toBe('Type one station per line, such as A: 3 7.');
    expect(e('A:1\nB:1\nC:1\nD:1\nE:1\nF:1\nG:1', '15', '200')).toBe('Use at most 6 stations.');
    expect(e('A: 1', '16', '200')).toBe('The first window CWmin must be 1, 3, 7, 15 or 31.');
    expect(e('A: 1', '15', '5')).toBe('The data frame lasts 20 to 6000 µs (a whole number).');
    expect(e('A 1', '15', '200')).toBe('"A 1" is not a station. Write a short name, a colon and its numbers, such as A: 3 7.');
    expect(e('A: 1\nA: 2', '15', '200')).toBe('Station A is there twice.');
    expect(e('A: x', '15', '200')).toBe('A needs 1 to 8 whole numbers, 0 or more.');
  });
});
