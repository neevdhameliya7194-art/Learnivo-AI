import { describe, expect, it } from 'vitest';
import { CFS_WEIGHTS, cfsSig, cfsWeight, parseCfs, solveCfs } from '../src/cfs';

const run = (...a: Parameters<typeof parseCfs>) => {
  const p = parseCfs(...a);
  if (!p.values) throw new Error(p.error);
  return solveCfs(p.values);
};

describe('Completely Fair Scheduler', () => {
  it('uses the kernel nice-to-weight table: 1024 at nice 0, about 1.25× per step', () => {
    expect(CFS_WEIGHTS.length).toBe(40);
    expect(cfsWeight(0)).toBe(1024);
    expect(cfsWeight(5)).toBe(335);
    expect(cfsWeight(-5)).toBe(3121);
    expect(cfsWeight(-20)).toBe(88761);
    expect(cfsWeight(19)).toBe(15);
    for (let i = 1; i < 40; i++) {
      const ratio = CFS_WEIGHTS[i - 1]! / CFS_WEIGHTS[i]!;
      // The smallest weights are rounded to whole numbers (18 ÷ 15 = 1.2 exactly).
      expect(ratio).toBeGreaterThanOrEqual(1.2);
      expect(ratio).toBeLessThan(1.3);
    }
  });

  it('nice 0 against nice 5: slices in proportion to weight, equal vruntime after each round', () => {
    const r = run('A 0 0 100\nB 5 0 100', '48', '6');
    expect(cfsSig(r.slices[0]!.slice)).toBe('36.17');
    expect(cfsSig(r.slices[1]!.slice)).toBe('11.83');
    expect(r.slices[1]!.vrAfter).toBeCloseTo(r.slices[0]!.vrAfter, 9);
    expect(r.slices.map((s) => r.input.tasks[s.task]!.name).join('')).toBe('ABABABB');
    expect(r.slices[0]!.note).toBe('A, B joined at min_vruntime 0. A has the smallest vruntime (0), a tie, so the first listed: 2 runnable, Σw = 1359; period = 48 ms; slice = 48 × 1024 ÷ 1359 = 36.17 ms. It runs 0–36.17 ms; vruntime 0 + 36.17 × 1024 ÷ 1024 = 36.17.');
    expect(r.answer).toBe('All 2 tasks finish by 200 ms in 7 slices: A at 123.7, B at 200. Average turnaround 161.8 ms, average waiting 61.83 ms.');
  });

  it('a late task joins at min_vruntime instead of 0, and the period stretches past latency ÷ granularity', () => {
    const r = run('A 0 0 120\nB 0 0 120\nC 0 40 60', '48', '6');
    expect(r.slices[2]!.note.startsWith('C joined at min_vruntime 24.')).toBe(true);
    expect(r.slices[2]!.queue.map((q) => q.vruntime)).toEqual([24, 24, 24]);
    expect(r.answer).toBe('All 3 tasks finish by 300 ms in 18 slices: A at 292, B at 300, C at 236. Average turnaround 262.7 ms, average waiting 162.7 ms.');
    const many = run('T1 0 0 30\nT2 0 0 30\nT3 0 0 30\nT4 0 0 30\nT5 0 0 30\nT6 0 0 30', '24', '6');
    expect(many.slices[0]!.period).toBe(36);
    expect(many.slices[0]!.slice).toBe(6);
  });

  it('idles until the first arrival', () => {
    const r = run('A 0 10 5', '20', '4');
    expect(r.idle).toBe(10);
    expect(r.rows[0]).toMatchObject({ finish: 15, turnaround: 5, waiting: 0, slices: 1 });
  });

  it('equal nice values, all at time 0: the same as round robin with quantum latency ÷ n while n stays fixed', () => {
    // Bursts that are multiples of the quantum keep n constant until everyone finishes in the same round.
    const r = run('A 0 0 32\nB 0 0 32\nC 0 0 32\nD 0 0 32', '32', '4');
    const rr: string[] = [];
    for (let round = 0; round < 4; round++) rr.push('A', 'B', 'C', 'D');
    expect(r.slices.map((s) => r.input.tasks[s.task]!.name)).toEqual(rr);
    expect(r.rows.map((x) => x.finish)).toEqual([104, 112, 120, 128]);
  });

  it('on random workloads: always runs the smallest vruntime, conserves work and keeps vruntime consistent', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let trial = 0; trial < 80; trial++) {
      const n = 1 + Math.floor(rnd() * 5);
      const lines = Array.from({ length: n }, (_, i) => `P${i} ${Math.floor(rnd() * 21) - 10} ${Math.floor(rnd() * 60)} ${1 + Math.floor(rnd() * 80)}`);
      const r = run(lines.join('\n'), String(10 + Math.floor(rnd() * 40)), String(1 + Math.floor(rnd() * 5)));
      const busy = r.slices.reduce((s, x) => s + (x.end - x.start), 0);
      expect(busy).toBeCloseTo(r.input.tasks.reduce((s, x) => s + x.burst, 0), 6);
      expect(busy + r.idle).toBeCloseTo(r.makespan, 6);
      for (const s of r.slices) {
        expect(s.queue[0]!.task).toBe(s.task);
        for (const q of s.queue) expect(q.vruntime).toBeGreaterThanOrEqual(s.vrBefore - 1e-9);
        expect(s.end - s.start).toBeLessThanOrEqual(s.slice + 1e-9);
        expect(s.vrAfter - s.vrBefore).toBeCloseTo(((s.end - s.start) * 1024) / cfsWeight(r.input.tasks[s.task]!.nice), 9);
      }
      for (const row of r.rows) {
        expect(row.finish).toBeGreaterThanOrEqual(row.arrival + row.burst - 1e-9);
        expect(row.waiting).toBeGreaterThanOrEqual(-1e-9);
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseCfs('', '48', '6').error).toBe('Type one task per line: name, nice, arrival and burst, such as A 0 0 100.');
    expect(parseCfs('A 0 0', '48', '6').error).toBe('"A 0 0" needs four parts: name, nice, arrival and burst, such as A 0 0 100.');
    expect(parseCfs('1A 0 0 5', '48', '6').error).toBe('"1A" is not a task name. Use a letter, then up to 7 letters or digits.');
    expect(parseCfs('A 0 0 5\na 0 0 5', '48', '6').error).toBe('Task a is listed twice.');
    expect(parseCfs('A 25 0 5', '48', '6').error).toBe('Task A: nice must be a whole number from −20 to 19.');
    expect(parseCfs('A 0 −1 5', '48', '6').error).toBe('Task A: arrival must be from 0 to 1000 ms.');
    expect(parseCfs('A 0 0 0', '48', '6').error).toBe('Task A: burst must be more than 0 and at most 1000 ms.');
    expect(parseCfs(Array.from({ length: 9 }, (_, i) => `T${i} 0 0 5`).join('\n'), '48', '6').error).toBe('Use at most 8 tasks.');
    expect(parseCfs('A 0 0 5', '0', '6').error).toBe('Target latency (sched_latency) must be from 1 to 200 ms.');
    expect(parseCfs('A 0 0 5', '48', '60').error).toBe('Minimum granularity must be from 0.1 ms up to the target latency.');
    expect(parseCfs('A −5 0 5', '48', '6').values!.tasks[0]!.nice).toBe(-5);
  });
});
