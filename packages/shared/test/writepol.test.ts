import { describe, expect, it } from 'vitest';
import { parseWritePolicy, solveWritePolicy, type WriteHitPolicy, type WriteMissPolicy } from '../src/writepol';

const run = (...a: Parameters<typeof parseWritePolicy>) => {
  const p = parseWritePolicy(...a);
  if (!p.values) throw new Error(p.error);
  return solveWritePolicy(p.values);
};

const MIX = 'R1 W1 W5 R1 W1 R9 W2 R2';

/** A separate, compact model: counts only, written from the textbook rules. */
function reference(lines: number, bw: number, ops: [string, number][], hit: WriteHitPolicy, miss: WriteMissPolicy) {
  const tag = new Map<number, number>();
  const dirty = new Set<number>();
  let hits = 0;
  let reads = 0;
  let writes = 0;
  let words = 0;
  for (const [op, b] of ops) {
    const l = b % lines;
    const present = tag.get(l) === b;
    if (present) hits++;
    const bringIn = () => {
      if (dirty.has(l)) {
        writes++;
        words += bw;
        dirty.delete(l);
      }
      tag.set(l, b);
      reads++;
      words += bw;
    };
    if (op === 'R') {
      if (!present) bringIn();
      continue;
    }
    if (!present && miss === 'nwa') {
      writes++;
      words++;
      continue;
    }
    if (!present) bringIn();
    if (hit === 'wt') {
      writes++;
      words++;
    } else dirty.add(l);
  }
  return { hits, reads, writes, words, dirtyLeft: dirty.size };
}

describe('Cache write policies', () => {
  it('write-back with write-allocate on the mixed example', () => {
    const r = run('4', '4', MIX, 'wb', 'wa');
    expect(r.answer).toBe('Write-back, write-allocate: 3 hits and 5 misses in 8 accesses (hit ratio 37.5%). Memory: 5 block fetches and 3 writes, 32 words over the bus; 1 dirty block is still waiting to be written back.');
    expect(r.rows[2]!.note).toBe('W5: block 5 → line 1, but the line holds block 1: write miss, so write-allocate brings the block in; block 1 in that line is dirty, so it is written back first (4 words), then block 5 is fetched (4 words), then write-back updates only the cache and marks block 5 dirty.');
    expect(r.rows[2]).toMatchObject({ hit: false, fetched: true, wroteBack: 1, wordWrite: false, reads: 2, writes: 1, words: 12 });
    expect(r.rows.at(-1)!.note).toBe('R2: block 2 → line 2, there already: read hit, no memory traffic.');
    expect(r.rows.at(-1)!.cache).toEqual([
      { block: null, dirty: false },
      { block: 9, dirty: false },
      { block: 2, dirty: true },
      { block: null, dirty: false },
    ]);
  });

  it('write-through with no-write-allocate on the same accesses', () => {
    const r = run('4', '4', MIX, 'wt', 'nwa');
    expect(r.answer).toBe('Write-through, no-write-allocate: 3 hits and 5 misses in 8 accesses (hit ratio 37.5%). Memory: 3 block fetches and 4 writes, 16 words over the bus.');
    expect(r.rows[1]!.note).toBe('W1: block 1 → line 1, there already: write hit; write-through updates the cache and memory together (1 word).');
    expect(r.rows[2]!.note).toBe('W5: block 5 → line 1, but the line holds block 1: write miss; no-write-allocate writes the word straight to memory (1 word) and leaves the cache alone.');
    // The cache never holds dirty data under write-through.
    for (const row of r.rows) expect(row.cache.some((c) => c.dirty)).toBe(false);
  });

  it('compares all four pairs on the same accesses', () => {
    const r = run('4', '4', MIX, 'wb', 'wa');
    expect(r.compare.map((c) => [c.name, c.hits, c.reads, c.writes, c.words, c.dirtyLeft])).toEqual([
      ['Write-through, no-write-allocate', 3, 3, 4, 16, 0],
      ['Write-through, write-allocate', 3, 5, 4, 24, 0],
      ['Write-back, write-allocate', 3, 5, 3, 32, 1],
      ['Write-back, no-write-allocate', 3, 3, 3, 18, 0],
    ]);
  });

  it('write-back saves traffic when one block is written again and again', () => {
    const r = run('2', '1', 'W0 W0 W0 W0 R2', 'wb', 'wa');
    expect(r.answer).toBe('Write-back, write-allocate: 3 hits and 2 misses in 5 accesses (hit ratio 60%). Memory: 2 block fetches and 1 write, 3 words over the bus; no dirty block is left in the cache.');
    const wt = r.compare.find((c) => c.hit === 'wt' && c.miss === 'wa')!;
    expect(wt.writes).toBe(4);
  });

  it('matches a separate textbook model on random accesses for every policy pair', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const lines = 1 + Math.floor(rnd() * 6);
      const bw = 1 + Math.floor(rnd() * 8);
      const ops: [string, number][] = Array.from({ length: 1 + Math.floor(rnd() * 20) }, () => [rnd() < 0.5 ? 'R' : 'W', Math.floor(rnd() * 12)]);
      const text = ops.map(([o, b]) => `${o}${b}`).join(' ');
      for (const hit of ['wt', 'wb'] as const)
        for (const miss of ['wa', 'nwa'] as const) {
          const r = run(String(lines), String(bw), text, hit, miss);
          const ref = reference(lines, bw, ops, hit, miss);
          expect({ hits: r.summary.hits, reads: r.summary.reads, writes: r.summary.writes, words: r.summary.words, dirtyLeft: r.summary.dirtyLeft }).toEqual(ref);
          // Under write-through every write reaches memory exactly once.
          if (hit === 'wt') expect(r.summary.writes).toBe(ops.filter(([o]) => o === 'W').length);
          // Reads alone: every policy behaves the same.
          if (ops.every(([o]) => o === 'R')) expect(r.summary.writes).toBe(0);
          expect(r.summary.hits + r.summary.misses).toBe(ops.length);
        }
    }
  });

  it('accepts commas, lower case and one line', () => {
    const r = run('1', '2', 'r3, w3,r4', 'wb', 'wa');
    expect(r.rows.map((x) => x.hit)).toEqual([false, true, false]);
    expect(r.summary).toMatchObject({ reads: 2, writes: 1, words: 6, dirtyLeft: 0 });
  });

  it('clear mistakes', () => {
    expect(parseWritePolicy('0', '4', 'R1', 'wb', 'wa').error).toBe('The cache has 1 to 16 lines (a whole number).');
    expect(parseWritePolicy('', '4', 'R1', 'wb', 'wa').error).toBe('The cache has 1 to 16 lines (a whole number).');
    expect(parseWritePolicy('4', '2.5', 'R1', 'wb', 'wa').error).toBe('A block holds 1 to 16 words (a whole number).');
    expect(parseWritePolicy('4', '4', ' ', 'wb', 'wa').error).toBe('Type the accesses, such as R3 W3 R7: R reads a block, W writes to it.');
    expect(parseWritePolicy('4', '4', Array(31).fill('R1').join(' '), 'wb', 'wa').error).toBe('Use at most 30 accesses.');
    expect(parseWritePolicy('4', '4', 'R1 X5', 'wb', 'wa').error).toBe('"X5" is not an access. Write R or W and a block number from 0 to 99, such as R3 or W12.');
    expect(parseWritePolicy('4', '4', 'R100', 'wb', 'wa').error).toBe('"R100" is not an access. Write R or W and a block number from 0 to 99, such as R3 or W12.');
  });
});
