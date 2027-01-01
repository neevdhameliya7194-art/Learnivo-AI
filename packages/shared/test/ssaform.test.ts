import { describe, expect, it } from 'vitest';
import { parseSsa, solveSsa, ssaPhiText, ssaSource, type SsaResult } from '../src/ssaform';

const run = (text: string) => {
  const p = parseSsa(text);
  if (!p.values) throw new Error(p.error);
  return solveSsa(p.values);
};
const LOOP = 'A: i = 0; s = 0 -> B\nB: if i < n -> C D\nC: s = s + i; i = i + 1 -> B\nD: print s';

/** Runs a program along one path, before and after the change, and compares every value read or set. */
function sameOnPath(r: SsaResult, path: number[]) {
  const old = new Map<string, string>();
  const now = new Map<string, string>();
  let tick = 0;
  const get = (m: Map<string, string>, k: string, v: string) => m.get(k) ?? `start of ${v}`;
  path.forEach((b, at) => {
    if (at) {
      const from = r.preds[b]!.indexOf(path[at - 1]!);
      const values = r.phis[b]!.map((p) => get(now, p.args[from]!, p.variable));
      r.phis[b]!.forEach((p, i) => {
        // A φ must pick just the value that the old variable has.
        expect(values[i]).toBe(get(old, p.variable, p.variable));
        now.set(p.target, values[i]!);
      });
    }
    r.blocks[b]!.code.forEach((s, i) => {
      const text = r.code[b]![i]!;
      const right = (s.target ? text.slice(text.indexOf('=') + 2) : text).match(/[A-Za-z][A-Za-z0-9]*/g) ?? [];
      const reads = s.tokens.filter((t) => /^[A-Za-z]/.test(t));
      reads.forEach((v, k) => v !== 'print' && v !== 'if' && expect(get(now, right[k]!, v)).toBe(get(old, v, v)));
      if (s.target) {
        const v = `value ${tick++}`;
        old.set(s.target, v);
        now.set(text.slice(0, text.indexOf(' ')), v);
      }
    });
  });
}

describe('SSA form', () => {
  it('a counting loop', () => {
    const r = run(LOOP);
    expect(r.idom).toEqual([-1, 0, 1, 1]);
    expect(r.frontier).toEqual([[], [1], [1], []]);
    expect(r.phis[1]!.map(ssaPhiText)).toEqual(['i2 = φ(i1, i3)', 's2 = φ(s1, s3)']);
    expect(r.code).toEqual([['i1 = 0', 's1 = 0'], ['if i2 < n0'], ['s3 = s2 + i2', 'i3 = i2 + 1'], ['print s2']]);
    expect(r.answer).toBe('2 φ functions: i and s in B.');
    expect(ssaSource(r.blocks[2]!)).toEqual(['s = s + i', 'i = i + 1']);
  });

  it('an if with two arms, and no φ for a value nobody reads', () => {
    const r = run('A: if p -> B C\nB: x = 1; y = 1 -> D\nC: x = 2; y = 2 -> D\nD: print x');
    expect(r.phis[3]!.map(ssaPhiText)).toEqual(['x3 = φ(x1, x2)']);
    expect(r.variables.find((v) => v.name === 'y')!.at).toEqual([]);
  });

  it('is right on 400 random programs', () => {
    let seed = 77;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const int = (k: number) => Math.floor(rnd() * k);
    let done = 0;
    let phis = 0;
    while (done < 400) {
      const n = 3 + int(6);
      const stmt = () => {
        const v = 'xyz'[int(3)]!;
        return rnd() < 0.3 ? `print ${v}` : `${v} = ${'xyz'[int(3)]} + ${int(9)}`;
      };
      const text = Array.from({ length: n }, (_, i) => {
        const to = new Set<number>();
        for (let k = int(3); k >= 0; k--) if (to.size < 2) to.add(1 + int(n - 1));
        return `B${i}: ${Array.from({ length: int(3) }, stmt).join('; ')} -> ${[...to].map((t) => `B${t}`).join(' ')}`;
      }).join('\n');
      const p = parseSsa(text);
      if (!p.values) continue;
      done++;
      const r = solveSsa(p.values);
      phis += r.phis.flat().length;
      // Dominance, checked by taking the block away and looking what is cut off.
      for (let d = 0; d < n; d++) {
        const seen = new Set(d === 0 ? [] : [0]);
        for (const b of seen) for (const t of r.blocks[b]!.next) if (t !== d) seen.add(t);
        for (let b = 0; b < n; b++) expect(r.dom[b]!.includes(d)).toBe(b === d || !seen.has(b));
      }
      // Every name is set in one place only.
      const set = [...r.phis.flat().map((x) => x.target), ...r.code.flat().filter((s) => /^\w+ = /.test(s)).map((s) => s.split(' ')[0]!)];
      expect(new Set(set).size).toBe(set.length);
      for (let k = 0; k < 12; k++) {
        const path = [0];
        while (path.length < 25 && r.blocks[path.at(-1)!]!.next.length) path.push(r.blocks[path.at(-1)!]!.next[int(r.blocks[path.at(-1)!]!.next.length)]!);
        sameOnPath(r, path);
      }
    }
    expect(phis).toBeGreaterThan(200);
  });

  it('clear mistakes', () => {
    const e = (t: string) => parseSsa(t).error;
    expect(e('A: x = 1')).toBe('Type at least two blocks, one on each line, such as A: i = 0 -> B.');
    expect(e('A: x = 1 -> B\nx = 2')).toBe('"x = 2" has no block name. Begin with a short name and a colon, such as A:.');
    expect(e('A: -> B\nB: x = 1\nB: x = 2')).toBe('Block B is there twice.');
    expect(e('A: -> B -> C\nB:\nC:')).toBe('Block A: use one arrow and list the next blocks after it, such as -> B C.');
    expect(e('A: -> B B\nB:')).toBe('Block A names the same next block twice.');
    expect(e('A: -> B C D\nB:\nC:\nD:')).toBe('Block A: a block has at most two next blocks.');
    expect(e('A: jump -> B\nB:')).toBe('Block A: "jump" is not a statement. Write x = …, if … or print ….');
    expect(e('A: if = 2 -> B\nB:')).toBe('Block A: if cannot be a variable.');
    expect(e(`A: ${Array(7).fill('x = 1').join(';')} -> B\nB:`)).toBe('Block A: use at most 6 statements.');
    expect(e('A: -> C\nB:')).toBe('Block A goes to C, but there is no block C.');
    expect(e('A: -> B\nB: -> A')).toBe('Nothing may go back to the first block, A. Put an empty block before it.');
    expect(e('A: -> B\nB:\nC: x = 1')).toBe('Block C can never be reached from A.');
    expect(e(Array.from({ length: 11 }, (_, i) => `B${i}: -> B${i + 1}`).join('\n'))).toBe('Use at most 10 blocks.');
  });
});
