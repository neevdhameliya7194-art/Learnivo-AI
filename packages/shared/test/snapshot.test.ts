import { describe, expect, it } from 'vitest';
import { parseSnap, solveSnap } from '../src/snapshot';

const base = { start: 'P 100, Q 50', transfers: 'P > Q 20 at 1 takes 5\nQ > P 10 at 2 takes 6', first: 'P', at: '3', marker: '2' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseSnap({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveSnap(p.values);
};

describe('Chandy–Lamport snapshot', () => {
  it('two processes by hand', () => {
    const r = run();
    // P saves 80 at 3. Its marker cannot overtake the 20 (arrives at 6), so Q saves 50 − 10 + 20 = 60 at 6.
    expect(r.savedAt).toEqual([3, 6]);
    expect(r.saved).toEqual([80, 60]);
    // The 10 from Q reaches P at 8, before the marker of Q (8, after it in the channel).
    expect(r.channels).toEqual([{ from: 1, to: 0, amounts: [10] }]);
    expect(r.answer).toBe('The snapshot is consistent: 140 in the processes + 10 in the channels = 150.');
    expect(r.naive).toBe(120);
    expect(r.messages.find((m) => m.kind === 'marker')!.waited).toBe(true);
  });

  it('nothing on its way', () => {
    const r = run({ transfers: '' });
    expect(r.channels).toEqual([]);
    expect(r.naive).toBe(150);
    expect(r.lines[1]).toBe('No money was on its way: every channel is empty in the snapshot.');
  });

  it('500 random runs: the money is always complete and the cut is consistent', () => {
    let seed = 7;
    const int = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    let onWay = 0;
    let missed = 0;
    for (let k = 0; k < 500; k++) {
      const names = ['P', 'Q', 'R', 'S'].slice(0, 2 + int(3));
      const n = names.length;
      const transfers = Array.from({ length: int(10) }, () => {
        const a = int(n);
        return `${names[a]} > ${names[(a + 1 + int(n - 1)) % n]} ${1 + int(30)} at ${1 + int(15)} takes ${1 + int(9)}`;
      });
      const r = run({ start: names.map((x) => `${x} 400`).join(', '), transfers: transfers.join('\n'), first: names[int(n)], at: String(1 + int(12)), marker: String(1 + int(6)) });
      expect(r.saved.reduce((a, v) => a + v, 0) + r.inChannels).toBe(400 * n);
      expect(r.savedAt.every((t) => t > 0)).toBe(true);
      expect(r.events.at(-1)!.balance.reduce((a, v) => a + v, 0)).toBe(400 * n);
      for (const m of r.messages.filter((x) => x.kind === 'money')) {
        // Checked from the times alone. At equal times the events say who was first, so leave those out.
        if (m.sent === r.savedAt[m.from] || m.arrives === r.savedAt[m.to]) continue;
        const [sentBefore, gotBefore] = [m.sent < r.savedAt[m.from]!, m.arrives < r.savedAt[m.to]!];
        expect(gotBefore && !sentBefore).toBe(false);
        expect(m.side).toBe(!sentBefore ? 'after' : gotBefore ? 'before' : 'channel');
      }
      // No message overtakes another one in its channel.
      for (const a of r.messages) for (const b of r.messages) if (a.from === b.from && a.to === b.to && a.sent < b.sent) expect(a.arrives).toBeLessThanOrEqual(b.arrives);
      if (r.inChannels) onWay++;
      if (r.naive !== r.total) missed++;
    }
    expect(onWay).toBeGreaterThan(100);
    expect(missed).toBeGreaterThan(100);
  });

  it('clear mistakes', () => {
    const e = (f: Partial<typeof base>) => parseSnap({ ...base, ...f }).error;
    expect(e({ start: 'P 100' })).toBe('Give from 2 to 4 processes, such as P 100, Q 50.');
    expect(e({ start: 'P 100, Q' })).toBe('"Q" must be a short name and a whole amount, such as P 100.');
    expect(e({ start: 'P 100, P 5' })).toBe('Process P is there twice.');
    expect(e({ transfers: Array(11).fill('P > Q 1 at 1 takes 1').join('\n') })).toBe('Use at most 10 transfers.');
    expect(e({ transfers: 'P to Q 5' })).toBe('"P to Q 5" is not a transfer. Write it like P > Q 20 at 1 takes 4.');
    expect(e({ transfers: 'P > Z 5 at 1 takes 1' })).toBe('There is no process Z.');
    expect(e({ transfers: 'P > P 5 at 1 takes 1' })).toBe('P cannot send money to itself.');
    expect(e({ transfers: 'P > Q 0 at 1 takes 1' })).toBe('Every transfer must be from 1 to 999999.');
    expect(e({ transfers: 'P > Q 5 at 0 takes 1' })).toBe('Times must be from 1 to 60.');
    expect(e({ transfers: 'P > Q 500 at 1 takes 1' })).toBe('P has only 100 at time 1 and cannot send 500.');
    expect(e({ first: 'X' })).toBe('The snapshot must be started by one of P, Q.');
    expect(e({ at: '0' })).toBe('The start of the snapshot must be a whole number from 1 to 60.');
    expect(e({ marker: 'x' })).toBe('The travel time of a marker must be a whole number from 1 to 60.');
  });
});
