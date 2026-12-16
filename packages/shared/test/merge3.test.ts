import { describe, expect, it } from 'vitest';
import { lcsMatch, parseMerge3, solveMerge3 } from '../src/merge3';

const run = (b: string, o: string, t: string) => {
  const p = parseMerge3(b, o, t);
  if (!p.values) throw new Error(p.error);
  return solveMerge3(p.values);
};

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const BASE = 'def total(items):\n    s = 0\n    for x in items:\n        s += x\n    return s';

describe('Three-way merge', () => {
  it('changes in different places merge cleanly', () => {
    const r = run(BASE, BASE.replace('def total(items):', 'def total(items):\n    """Add up the items."""'), BASE.replace('return s', 'return round(s, 2)'));
    expect(r.conflicts).toBe(0);
    expect(r.merged).toEqual(['def total(items):', '    """Add up the items."""', '    s = 0', '    for x in items:', '        s += x', '    return round(s, 2)']);
    expect(r.answer).toBe('Clean merge: 1 change from ours, 1 change from theirs.');
    expect(r.lines[2]).toBe('After base line 1 only ours added 1 line: take ours.');
    expect(r.lines[3]).toBe('At base line 5 only theirs changed it to 1 line: take theirs.');
  });

  it('the same line changed two ways is a conflict with Git-style markers', () => {
    const r = run('timeout = 30\nretries = 3\nlog = off', 'timeout = 60\nretries = 3\nlog = off', 'timeout = 45\nretries = 3\nlog = on');
    expect(r.conflicts).toBe(1);
    expect(r.merged).toEqual(['<<<<<<< ours', 'timeout = 60', '=======', 'timeout = 45', '>>>>>>> theirs', 'retries = 3', 'log = on']);
    expect(r.answer).toBe('1 conflict to resolve by hand; 1 change from theirs merged automatically.');
  });

  it('an identical change on both sides is taken once; edit against delete conflicts', () => {
    const r = run('apples\nbananas\ncherries\ndates', 'apples\nblueberries\ncherries\ndates\nelderberries', 'apples\nblueberries\ncherries');
    expect(r.fromBoth).toBe(1);
    expect(r.conflicts).toBe(1);
    expect(r.answer).toBe('1 conflict to resolve by hand; 1 change made the same way on both sides merged automatically.');
    expect(r.lines[3]).toBe('At base line 4 ours changed it to 2 lines and theirs deleted it, differently: conflict, marked for you to resolve.');
  });

  it('no change at all, and lines added to an empty base', () => {
    expect(run('a\nb', 'a\nb', 'a\nb').answer).toBe('Clean merge: neither side changed anything.');
    const r = run('', 'x', 'y');
    expect(r.conflicts).toBe(1);
    expect(r.lines[2]).toBe('At the start of the file ours added 1 line and theirs added 1 line, differently: conflict, marked for you to resolve.');
  });

  it('LCS matching keeps the longest common subsequence in order', () => {
    const a = 'ABCBDAB'.split('');
    const b = 'BDCABA'.split('');
    const m = lcsMatch(a, b);
    const pairs = m.map((j, i) => [i, j]).filter(([, j]) => j! >= 0);
    expect(pairs.length).toBe(4);
    for (let k = 1; k < pairs.length; k++) expect(pairs[k]![1]!).toBeGreaterThan(pairs[k - 1]![1]!);
    for (const [i, j] of pairs) expect(a[i!]).toBe(b[j!]);
  });

  it('random edits: one side unchanged gives the other side, equal sides give that side, separate edits merge to both', () => {
    const r = rng(17);
    for (let k = 0; k < 300; k++) {
      const n = 4 + Math.floor(r() * 12);
      const base = Array.from({ length: n }, (_, i) => `line ${i}`);
      const edit = (rows: string[], from: number, to: number, tag: string) => {
        const out = [...rows];
        const choice = r();
        if (choice < 0.33) out.splice(from, to - from, `${tag} new`);
        else if (choice < 0.66) out.splice(from, to - from);
        else out.splice(from, 0, `${tag} inserted`, `${tag} also`);
        return out;
      };
      const cut = 2 + Math.floor(r() * (n - 3));
      const ours = edit(base, Math.floor(r() * (cut - 1)), cut - 1, 'ours');
      const theirsOffset = cut + 1 + Math.floor(r() * Math.max(1, n - cut - 1));
      const theirs = edit(base, Math.min(theirsOffset, n), Math.min(theirsOffset + 1, n), 'theirs');
      expect(solveMerge3({ base, ours: base, theirs }).merged).toEqual(theirs);
      expect(solveMerge3({ base, ours, theirs: base }).merged).toEqual(ours);
      expect(solveMerge3({ base, ours, theirs: ours }).merged).toEqual(ours);
      // Edits on either side of an untouched base line merge cleanly into a file with both edits.
      const both = solveMerge3({ base, ours, theirs });
      expect(both.conflicts).toBe(0);
      const expected = [...ours.slice(0, ours.indexOf(base[cut - 1]!) + 1), ...theirs.slice(theirs.indexOf(base[cut - 1]!) + 1)];
      expect(both.merged).toEqual(expected);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseMerge3('', '', '').error).toBe('Type some lines in at least one version.');
    expect(parseMerge3(Array(41).fill('x').join('\n'), '', '').error).toBe('Keep base to 40 lines or fewer.');
    expect(parseMerge3('', Array(41).fill('x').join('\n'), '').error).toBe('Keep ours to 40 lines or fewer.');
    expect(parseMerge3('', '', 'x'.repeat(201)).error).toBe('Keep each line of theirs to 200 characters or fewer.');
    expect(parseMerge3('a\r\nb\n\n', 'a', 'a').values!.base).toEqual(['a', 'b']);
  });
});
