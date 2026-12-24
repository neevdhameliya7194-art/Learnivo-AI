import { describe, expect, it } from 'vitest';
import { merkleCompareCount, merkleHash, parseMerkle, solveMerkle } from '../src/merkle';

const run = (...a: Parameters<typeof parseMerkle>) => {
  const p = parseMerkle(...a);
  if (!p.values) throw new Error(p.error);
  return solveMerkle(p.values);
};

describe('Merkle tree anti-entropy', () => {
  it('the toy hash is 32-bit FNV-1a folded to 16 bits', () => {
    // FNV-1a("") = 811c9dc5 → 811c ^ 9dc5 = 1cd9; FNV-1a("a") = e40c292c → e40c ^ 292c = cd20.
    expect(merkleHash('')).toBe('1cd9');
    expect(merkleHash('a')).toBe('cd20');
    expect(merkleHash('k21')).toBe(merkleHash('k301'));
  });

  it('one changed block in eight: 7 comparisons down a single path', () => {
    const r = run('ana bob cy dev eli fay gus hal', 'ana bob cy dax eli fay gus hal', '4');
    expect(r.found).toEqual([4]);
    expect(r.actual).toEqual([4]);
    expect(r.comparisons).toBe(7);
    expect(r.steps.map((s) => s.node.label)).toEqual(['1–8', '1–4', '5–8', '1–2', '3–4', '3', '4']);
    expect(r.steps.map((s) => s.equal)).toEqual([false, false, true, true, false, true, false]);
    expect(r.levels[3]![0]!.hashA).toBe('5419');
    expect(r.answer).toBe('Block 4 differs: 1 of 8 to repair, found with 7 hash comparisons (comparing every block would take 8).');
    expect(r.steps[2]!.note).toBe('Node 5–8: A a9f6, B a9f6, equal. Skip blocks 5–8: nothing below can differ (unless two hashes collide).');
    expect(r.steps[6]!.note).toBe('Block 4: A 42e5, B c325, different. Block 4 must be repaired (A has "dev", B has "dax").');
    expect(r.proof.map((p) => [p.label, p.side, p.hash, p.combined])).toEqual([
      ['3', 'left', 'd798', '5364'],
      ['1–2', 'left', '648c', '0df8'],
      ['5–8', 'right', 'a9f6', '5419'],
    ]);
    expect(r.proofOk).toBe(true);
  });

  it('two changes in different halves need more comparisons than there are blocks', () => {
    const r = run('ana bob cy dev eli fay gus hal', 'ana bev cy dev eli fay gus hol', '2');
    expect(r.found).toEqual([2, 8]);
    expect(r.comparisons).toBe(11);
    expect(r.answer).toBe('Blocks 2 and 8 differ: 2 of 8 to repair, found with 11 hash comparisons (comparing every block would take 8).');
  });

  it('in sync after one comparison, and a collision that hides a change', () => {
    expect(run('x y z w', 'x y z w', '1').answer).toBe('The roots match (c18c): all 4 blocks are in sync after 1 hash comparison.');
    const c = run('k1 k21 k3 k4', 'k1 k301 k3 k4', '1');
    expect(c.found).toEqual([]);
    expect(c.actual).toEqual([2]);
    expect(c.comparisons).toBe(1);
    expect(c.answer).toBe('The roots match, but block 2 really differs: a hash collision hid it. Real systems use 256-bit hashes so this practically never happens.');
  });

  it('agrees with a block-by-block comparison and the shape-only count on random replicas', () => {
    let seed = 5;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let checked = 0;
    for (let t = 0; t < 300; t++) {
      const n = [2, 4, 8, 16][t % 4]!;
      const a = Array.from({ length: n }, (_, i) => `b${i}v${Math.floor(rnd() * 1000)}`);
      const b = a.map((x) => (rnd() < 0.2 ? `${x}*` : x));
      const r = run(a.join(' '), b.join(' '), String(1 + Math.floor(rnd() * n)));
      const truth = a.map((x, i) => (x !== b[i] ? i + 1 : 0)).filter(Boolean);
      expect(r.actual).toEqual(truth);
      expect(r.proofOk).toBe(true);
      expect(r.proof.length).toBe(Math.log2(n));
      expect(r.levels.reduce((s, l) => s + l.length, 0)).toBe(2 * n - 1);
      // A found block always really differs (equal blocks hash equally).
      for (const f of r.found) expect(truth).toContain(f);
      if (r.found.length === truth.length) {
        checked++;
        expect(r.comparisons).toBe(merkleCompareCount(n, truth));
        expect(r.comparisons).toBeLessThanOrEqual(1 + 2 * Math.log2(n) * truth.length);
      }
    }
    expect(checked).toBeGreaterThan(290);
  });

  it('shape-only counts: none, one and all blocks different', () => {
    expect(merkleCompareCount(8, [])).toBe(1);
    expect(merkleCompareCount(8, [5])).toBe(7);
    expect(merkleCompareCount(16, [1])).toBe(9);
    expect(merkleCompareCount(8, [1, 2, 3, 4, 5, 6, 7, 8])).toBe(15);
    expect(run('p q', 'p r', '2').comparisons).toBe(3);
  });

  it('clear mistakes', () => {
    expect(parseMerkle(' ', 'a b', '1').error).toBe('Type the blocks of replica A, separated by spaces, such as ana bob cy dev.');
    expect(parseMerkle('a b', '', '1').error).toBe('Type the blocks of replica B, separated by spaces.');
    expect(parseMerkle('a abcdefghijklmnopqrstu', 'a b', '1').error).toBe('"abcdefghijkl…" is too long; keep each block to 20 characters.');
    expect(parseMerkle('a b c', 'a b c', '1').error).toBe('Replica A has 3 blocks; use 2, 4, 8 or 16 so that the tree is full.');
    expect(parseMerkle('a', 'a', '1').error).toBe('Replica A has 1 block; use 2, 4, 8 or 16 so that the tree is full.');
    expect(parseMerkle('a b c d', 'a b c', '1').error).toBe('Replica B has 3 blocks but replica A has 4; both need the same number.');
    expect(parseMerkle('a b c d', 'a b c d', '5').error).toBe('The block to prove must be a whole number from 1 to 4.');
    expect(parseMerkle('a b c d', 'a b c d', '1.5').error).toBe('The block to prove must be a whole number from 1 to 4.');
  });
});
