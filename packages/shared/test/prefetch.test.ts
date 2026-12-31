import { describe, expect, it } from 'vitest';
import { PREFETCH_EXAMPLES, parsePrefetch, solvePrefetch, type PrefetchFields, type PrefetchKind } from '../src/prefetch';

const run = (f: PrefetchFields) => {
  const p = parsePrefetch(f);
  if (!p.values) throw new Error(p.error);
  return solvePrefetch(p.values);
};
const base = PREFETCH_EXAMPLES[0]!.fields;
const err = (f: Partial<PrefetchFields>) => parsePrefetch({ ...base, ...f }).error;
let seed = 41;
const rnd = (n: number) => Math.floor(((seed = (seed * 48271) % 2147483647) / 2147483647) * n);

describe('Hardware prefetching', () => {
  it('a matrix column: three misses to learn the step, then none', () => {
    const r = run(base);
    expect(r.steps.map((s) => s.outcome)).toEqual(['miss', 'miss', 'miss', 'early', 'early', 'early', 'early', 'early']);
    expect(r.answer).toBe('3 of 8 loads miss instead of 8. 6 blocks were fetched early: 5 used, 1 not used.');
    expect(r.all.map((k) => k.misses)).toEqual([8, 8, 3]);
    expect(r.all[1]).toMatchObject({ issued: 8, useful: 0, coverage: 0, accuracy: 0 });
  });

  it('any step of at least one block, up or down, costs exactly three misses', () => {
    for (const block of [16, 32, 64] as const)
      for (const k of [1, 2, 3, 5]) for (const sign of ['+', '-']) expect(run({ loads: `A: 30000 ${sign}${k * block}`, rounds: '12', block, kind: 'stride' }).now.misses).toBe(3);
  });

  it('in order through an array: the next block misses once', () => {
    for (const step of [4, 8, 16, 32]) expect(run({ loads: `A: 0 +${step}`, rounds: '12', block: 32, kind: 'next' }).now.misses).toBe(1);
    expect(run(PREFETCH_EXAMPLES[1]!.fields).now.misses).toBe(2);
  });

  it('pointers all over memory help nobody', () => {
    const r = run(PREFETCH_EXAMPLES[2]!.fields);
    expect(r.all.map((k) => [k.misses, k.useful])).toEqual([[8, 0], [8, 0], [8, 0]]);
    expect(r.all[2]!.issued).toBe(0);
  });

  it('on random loads: every new block is a miss or a useful prefetch, and prefetching never adds misses', () => {
    for (let t = 0; t < 500; t++) {
      const rounds = 3 + rnd(10);
      const loads = Array.from({ length: 1 + rnd(3) }, (_, i) => {
        const name = 'ABC'[i];
        return rnd(3) ? `${name}: ${8000 + rnd(500)} ${rnd(2) ? '+' : '-'}${rnd(200)}` : `${name}: ${Array.from({ length: rounds }, () => rnd(1500)).join(' ')}`;
      }).join('\n');
      const block = ([16, 32, 64] as const)[rnd(3)]!;
      for (const kind of ['none', 'next', 'stride'] as PrefetchKind[]) {
        const r = run({ loads, rounds: String(rounds), block, kind });
        const touched = new Set(r.steps.map((s) => s.block)).size;
        expect(r.now.misses + r.now.useful).toBe(touched);
        expect(r.now.misses).toBe(r.steps.filter((s) => s.outcome === 'miss').length);
        expect(r.now.issued).toBe(r.steps.filter((s) => s.fetched !== null).length);
        expect(r.now.useful).toBeLessThanOrEqual(r.now.issued);
        // A load counts as early exactly when its block was fetched before and not touched since.
        r.steps.forEach((s, i) => {
          const before = r.steps.slice(0, i);
          const known = before.some((q) => q.block === s.block);
          expect(s.outcome).toBe(known ? 'hit' : before.some((q) => q.fetched === s.block) ? 'early' : 'miss');
        });
      }
    }
  });

  it('two loads keep separate steps in the table', () => {
    const r = run({ loads: 'A: 0 +128\nB: 9000 -128', rounds: '10', block: 64, kind: 'stride' });
    expect(r.now.misses).toBe(6);
    expect(r.steps[3]!.note).toContain('The step is −128. Wait to see it again.');
  });

  it('clear mistakes', () => {
    expect(err({ rounds: '2' })).toBe('The loop runs 3 to 12 rounds (a whole number).');
    expect(err({ loads: '' })).toBe('Type 1 to 3 loads, one on each line, such as A: 0 +256.');
    expect(err({ loads: '12 +4' })).toBe('"12 +4" is not a load. Write a short name, a colon and the addresses.');
    expect(err({ loads: 'A: 0 +4\nA: 9 +4' })).toBe('There are two loads called A.');
    expect(err({ loads: 'A: 0 +9999' })).toBe('A: the step may be at most 4096 bytes.');
    expect(err({ loads: 'A: x' })).toBe('A: write a start and a step, such as 0 +256, or a list of addresses.');
    expect(err({ loads: 'A: 1 2 3' })).toBe('A has 3 addresses, but the loop runs 8 rounds.');
    expect(err({ loads: 'A: 100 -64' })).toBe('A: addresses must stay between 0 and 65535.');
  });
});
