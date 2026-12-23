import { describe, expect, it } from 'vitest';
import { parseNagle, solveNagle, type NagleFields, type NagleInput } from '../src/nagle';

const base: NagleFields = { writes: '0:1, 30:1, 60:1, 90:1, 120:1, 150:1, 180:1, 210:1', mss: '1460', rtt: '100', timer: '0' };
const run = (f: Partial<NagleFields>) => {
  const p = parseNagle({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveNagle(p.values);
};
const error = (f: Partial<NagleFields>) => parseNagle({ ...base, ...f }).error;

/** The same rules, checked millisecond by millisecond instead of event by event. */
function ticks({ writes, mss, rtt, timer }: NagleInput, nagle: boolean) {
  const half = rtt / 2;
  const segs: { sent: number; bytes: number }[] = [];
  const acks: { at: number; upTo: number }[] = [];
  let [buf, sent, acked, got, pending, since] = [0, 0, 0, 0, 0, -1];
  const flush = (t: number) => {
    for (;;) {
      if (buf >= mss) { segs.push({ sent: t, bytes: mss }); buf -= mss; sent += mss; }
      else if (buf && (!nagle || sent === acked)) { segs.push({ sent: t, bytes: buf }); sent += buf; buf = 0; }
      else return;
    }
  };
  for (let t = 0; t < 12000; t++) {
    for (const w of writes) if (w.t === t) { buf += w.bytes; flush(t); }
    for (const s of segs) if (s.sent + half === t) {
      got += s.bytes;
      pending++;
      since = t;
      if (!timer || pending === 2) { acks.push({ at: t, upTo: got }); pending = 0; }
    }
    for (const a of acks) if (a.at + half === t) { acked = a.upTo; flush(t); }
    if (pending && t === since + timer) { acks.push({ at: t, upTo: got }); pending = 0; }
  }
  return { segs, acks };
}

describe('Nagle’s algorithm', () => {
  it('typing: single letters are collected during one round trip', () => {
    const r = run({});
    expect(r.on.segments.map((s) => [s.sent, s.bytes])).toEqual([[0, 1], [100, 3], [200, 3], [300, 1]]);
    expect(r.off.segments).toHaveLength(8);
    expect(r.off.headers).toBe(320);
    expect(r.answer).toBe('With Nagle: 4 segments, last byte at 350 ms. Without: 8 segments, last byte at 260 ms.');
  });

  it('two writes and a delayed ACK: the famous extra wait', () => {
    const r = run({ writes: '0:100, 0:200', rtt: '10', timer: '40' });
    expect(r.on.segments.map((s) => s.sent)).toEqual([0, 50]);
    expect(r.on.done).toBe(55);
    expect(r.off.done).toBe(5);
    expect(r.on.acks[0]!.why).toBe('timer of 40 ms ran out');
    expect(r.notes[3]).toContain('Both wait for each other');
  });

  it('a long write: full segments never wait, the rest does', () => {
    const r = run({ writes: '0:3000', rtt: '20', timer: '40' });
    expect(r.on.segments.map((s) => [s.sent, s.bytes])).toEqual([[0, 1460], [0, 1460], [20, 80]]);
    expect(run({ writes: '0:2000', rtt: '20', timer: '40' }).on.segments.map((s) => s.sent)).toEqual([0, 60]);
    expect(run({ writes: '0:2920' }).answer).toBe('Nagle changes nothing here: 2 segments, and the last byte arrives at 50 ms.');
  });

  it('random writes against a millisecond-by-millisecond run', () => {
    let seed = 4;
    const k = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let t = 0; t < 120; t++) {
      let at = 0;
      const writes = Array.from({ length: 1 + k(8) }, () => ({ t: (at += k(3) * k(40)), bytes: k(3) ? 1 + k(60) : 1 + k(400) }));
      const input = { writes, mss: 200, rtt: 2 * (1 + k(60)), timer: k(3) * 20 };
      const r = solveNagle(input);
      for (const [mine, nagle] of [[r.on, true], [r.off, false]] as const) {
        const want = ticks(input, nagle);
        expect(mine.segments.map(({ sent, bytes }) => ({ sent, bytes }))).toEqual(want.segs);
        expect(mine.acks.map((a) => ({ at: a.sent, upTo: a.upTo }))).toEqual(want.acks);
        // Nothing is lost: all bytes arrive and are acknowledged.
        expect(mine.acks.at(-1)!.upTo).toBe(r.data);
      }
      expect(r.on.segments.length).toBeLessThanOrEqual(r.off.segments.length);
      // With Nagle at most one small segment is on the way.
      r.on.segments.forEach((s, i) => {
        if (s.bytes < 200) for (const u of r.on.segments.slice(0, i)) expect(r.on.acks.some((a) => a.arrives <= s.sent && a.sent >= u.arrives)).toBe(true);
      });
    }
  });

  it('explains every mistake', () => {
    expect(error({ writes: ' ' })).toBe('Type at least one write, such as 0:1 for 1 byte at 0 ms.');
    expect(error({ writes: Array(13).fill('0:1').join(',') })).toBe('Use at most 12 writes.');
    expect(error({ writes: '0-1' })).toBe('"0-1" is not readable. Write time:bytes, such as 30:1.');
    expect(error({ writes: '6000:1' })).toBe('The times can be 0 to 5000 ms.');
    expect(error({ writes: '0:0' })).toBe('Each write can have 1 to 6000 bytes.');
    expect(error({ writes: '10:1, 5:1' })).toBe('Put the writes in the order of their times.');
    expect(error({ mss: '50' })).toBe('The largest segment (MSS) must be a whole number from 100 to 9000 bytes.');
    expect(error({ rtt: '0' })).toBe('The round-trip time must be 1 to 1000 ms.');
    expect(error({ timer: '600' })).toBe('The delayed-ACK timer must be 0 to 500 ms.');
    expect(error({ writes: '0:3000', mss: '100' })).toBe('That is more than 14 full segments. Write less data or use a larger MSS.');
  });
});
