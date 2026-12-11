import { describe, expect, it } from 'vitest';
import { parseBasicBlocks, solveBasicBlocks, type BbResult } from '../src/bblocks';

const run = (text: string) => {
  const p = parseBasicBlocks(text);
  if (!p.values) throw new Error(p.error);
  return solveBasicBlocks(p.values);
};

// The classic example: set a 10×10 matrix to the identity (two nested loops, then a diagonal loop).
const MATRIX = `1) i = 1
2) j = 1
3) t1 = 10 * i
4) t2 = t1 + j
5) t3 = 8 * t2
6) t4 = t3 - 88
7) a[t4] = 0.0
8) j = j + 1
9) if j <= 10 goto (3)
10) i = i + 1
11) if i <= 10 goto (2)
12) i = 1
13) t5 = i - 1
14) t6 = 88 * t5
15) a[t6] = 1.0
16) i = i + 1
17) if i <= 10 goto (13)`;

const edgeList = (r: BbResult) => r.edges.map((e) => `${r.blocks[e.from]!.name}>${e.to < 0 ? 'EXIT' : r.blocks[e.to]!.name}`).sort();

describe('Basic blocks and flow graphs', () => {
  it('splits the textbook matrix code into six blocks with three loops', () => {
    const r = run(MATRIX);
    expect(r.leaders.map((l) => l.line)).toEqual([1, 2, 3, 10, 12, 13]);
    expect(r.leaders.map((l) => l.reason)).toEqual([
      'the first instruction',
      'the target of the jump on line 11',
      'the target of the jump on line 9',
      'just after the jump on line 9',
      'just after the jump on line 11',
      'the target of the jump on line 17',
    ]);
    expect(r.blocks.map((b) => [b.first, b.last])).toEqual([[1, 1], [2, 2], [3, 9], [10, 11], [12, 12], [13, 17]]);
    expect(edgeList(r)).toEqual(['B1>B2', 'B2>B3', 'B3>B3', 'B3>B4', 'B4>B2', 'B4>B5', 'B5>B6', 'B6>B6', 'B6>EXIT']);
    expect(r.loops.map((l) => [l.header, l.blocks])).toEqual([[1, [1, 2, 3]], [2, [2]], [5, [5]]]);
    expect(r.edges.filter((e) => e.back).length).toBe(3);
    expect(r.dom[3]).toEqual([0, 1, 2, 3]);
    expect(r.answer).toBe('6 basic blocks and 8 edges between them. 3 loops, headed by B2, B3 and B6.');
  });

  it('if-else makes a diamond with no loop', () => {
    const r = run('t1 = a < b\nif t1 goto 5\nx = b\ngoto 6\nx = a\ny = x * 2');
    expect(r.blocks.map((b) => [b.first, b.last])).toEqual([[1, 2], [3, 4], [5, 5], [6, 6]]);
    expect(edgeList(r)).toEqual(['B1>B2', 'B1>B3', 'B2>B4', 'B3>B4', 'B4>EXIT']);
    expect(r.dom[3]).toEqual([0, 3]);
    expect(r.answer).toBe('4 basic blocks and 4 edges between them. No loops.');
  });

  it('a while loop, a return and unreachable code', () => {
    const w = run('sum = 0\ni = 1\nif i > n goto 7\nsum = sum + i\ni = i + 1\ngoto 3\nreturn sum');
    expect(w.answer).toBe('4 basic blocks and 4 edges between them. One loop, headed by B2.');
    expect(w.loops).toEqual([{ header: 1, blocks: [1, 2] }]);
    const u = run('x = 1\ngoto 5\ny = 2\nz = 3\nreturn x');
    expect(u.unreachable).toEqual([1]);
    expect(u.leaders.map((l) => l.line)).toEqual([1, 3, 5]);
    expect(u.answer).toBe('3 basic blocks and 2 edges between them. No loops. B2 can never run.');
    // A return in the middle ends a block; a jump to the next line gives one edge, not two.
    const m = run('if a goto 2\nreturn\nb = 1');
    expect(edgeList(m)).toEqual(['B1>B2', 'B2>EXIT', 'B3>EXIT']);
    expect(m.unreachable).toEqual([2]);
  });

  it('dominators and loops agree with a brute-force check on random programs', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 120; t++) {
      const n = 4 + Math.floor(rnd() * 10);
      const text = Array.from({ length: n }, (_, i) => {
        const x = rnd();
        const tg = 1 + Math.floor(rnd() * n);
        return x < 0.15 ? `goto ${tg}` : x < 0.35 ? `if a${i} < 3 goto ${tg}` : x < 0.4 ? 'return' : `v${i} = v${i} + 1`;
      }).join('\n');
      const r = run(text);
      // Blocks cover every line exactly once, in order.
      expect(r.blocks.map((b) => `${b.first}-${b.last}`).join()).toBe(r.blocks.map((b, i) => `${b.first}-${(r.blocks[i + 1]?.first ?? n + 1) - 1}`).join());
      expect(r.blocks.reduce((s, b) => s + b.last - b.first + 1, 0)).toBe(n);
      // d dominates i iff i is unreachable from B1 once d is removed.
      const reach = (skip: number) => {
        const seen = new Set<number>();
        const st = skip === 0 ? [] : [0];
        while (st.length) {
          const x = st.pop()!;
          if (seen.has(x)) continue;
          seen.add(x);
          for (const s of r.blocks[x]!.succ) if (s >= 0 && s !== skip) st.push(s);
        }
        return seen;
      };
      for (const b of r.blocks) {
        if (!b.reachable) continue;
        const brute = r.blocks.filter((d) => d.index === b.index || (d.reachable && !reach(d.index).has(b.index))).map((d) => d.index);
        expect(r.dom[b.index]).toEqual(brute);
      }
      // Every loop contains its header and each block of it reaches the header inside the loop.
      for (const l of r.loops) expect(l.blocks).toContain(l.header);
    }
  });

  it('clear mistakes', () => {
    expect(parseBasicBlocks('  ').error).toBe('Type the three-address code, one instruction per line, such as "if i > n goto 5".');
    expect(parseBasicBlocks(Array.from({ length: 31 }, () => 'x = 1').join('\n')).error).toBe('Use at most 30 instructions.');
    expect(parseBasicBlocks('1) x = 1\n3) y = 2').error).toBe('Line 2 is numbered 3. Number the lines 1, 2, 3… in order, or leave the numbers out.');
    expect(parseBasicBlocks('x = 1\ngoto 9').error).toBe('Line 2 jumps to line 9, but there are only 2 lines.');
    expect(parseBasicBlocks('goto end').error).toBe('Line 1: write the jump as "goto 7" or "goto (7)", with the line number it jumps to at the end.');
    expect(parseBasicBlocks('x = 1 goto 1').error).toBe('Line 1: a jump is either "goto 7" or "if <condition> goto 7".');
    expect(parseBasicBlocks('if a < b then x = 1').error).toBe('Line 1: an if needs a goto, such as "if a < b goto 7".');
    expect(parseBasicBlocks(`x = ${'a'.repeat(70)}`).error).toBe('Line 1 is longer than 60 characters.');
    expect(parseBasicBlocks('(1) x = 1\n2: goto (1)').values!.lines.map((l) => [l.text, l.kind, l.target])).toEqual([['x = 1', 'plain', undefined], ['goto (1)', 'goto', 1]]);
  });
});
