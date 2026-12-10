import { describe, expect, it } from 'vitest';
import { parseSemaphore, solveSemaphore } from '../src/semaphore';

const run = (...a: Parameters<typeof parseSemaphore>) => {
  const p = parseSemaphore(...a);
  if (!p.values) throw new Error(p.error);
  return solveSemaphore(p.values);
};

describe('Producer–consumer with semaphores', () => {
  it('fills, blocks a producer when full, and wakes it on a consume', () => {
    const r = run('2', 'P1 P1 P2 C1');
    expect(r.rows.map((x) => [x.empty, x.full, x.buffer.join(','), x.waitingEmpty.join(',')])).toEqual([
      [1, 1, 'i1', ''],
      [0, 2, 'i1,i2', ''],
      [0, 2, 'i1,i2', 'P2'],
      [0, 2, 'i2,i3', ''],
    ]);
    expect(r.rows[2]!.note).toBe('P2: wait(empty) with empty = 0, so P2 blocks: the buffer is full.');
    expect(r.rows[3]!.note).toBe('C1: wait(full) passes, takes i1, then signal(empty) wakes P2, which puts i3 and signals full.');
    expect(r.answer).toBe('3 items produced, 1 consumed; 2 left in the buffer. No process is blocked.');
  });

  it('a consumer blocks on an empty buffer and a blocked process cannot act', () => {
    const r = run('3', 'C1 C1 P1');
    expect(r.rows[0]!.note).toBe('C1: wait(full) with full = 0, so C1 blocks: the buffer is empty.');
    expect(r.rows[1]!.note).toBe('C1 is still blocked, so it cannot start another operation. Nothing changes.');
    expect(r.rows[2]!.note).toBe('P1: wait(empty) passes, puts i1, then signal(full) wakes C1, which takes i1 and signals empty.');
    expect(r.rows[2]).toMatchObject({ empty: 3, full: 0, buffer: [], waitingFull: [] });
  });

  it('keeps the invariants empty + full = size and full = items in the buffer on random scripts', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 80; t++) {
      const size = 1 + Math.floor(rnd() * 4);
      const steps = Array.from({ length: 25 }, () => `${rnd() < 0.5 ? 'P' : 'C'}${1 + Math.floor(rnd() * 3)}`);
      const r = run(String(size), steps.join(' '));
      for (const row of r.rows) {
        expect(row.empty + row.full).toBe(size);
        expect(row.full).toBe(row.buffer.length);
        expect(row.waitingEmpty.length === 0 || row.waitingFull.length === 0).toBe(true);
      }
      expect(r.produced - r.consumed).toBe(r.rows.at(-1)!.buffer.length);
    }
  });

  it('clear mistakes', () => {
    expect(parseSemaphore('0', 'P1').error).toBe('The buffer holds 1 to 8 items (a whole number).');
    expect(parseSemaphore('2', '').error).toBe('Type the order the processes run in, such as P1 P1 C1 P2.');
    expect(parseSemaphore('2', 'P1 X3').error).toBe('"X3" is not a process. Name producers P1, P2… and consumers C1, C2…');
  });
});
