import { describe, expect, it } from 'vitest';
import { parseSdt, solveSdt } from '../src/sdt';

const run = (text: string) => {
  const p = parseSdt(text);
  if (!p.values) throw new Error(p.error);
  return solveSdt(p.values);
};

/** Postfix evaluated with a stack, independently of the tree. */
function evalPostfix(postfix: string): number {
  const st: number[] = [];
  for (const t of postfix.split(' ')) {
    if (/^−?\d+$/.test(t)) st.push(Number(t.replace('−', '-')));
    else {
      const b = st.pop()!;
      const a = st.pop()!;
      st.push(t === '+' ? a + b : t === '−' ? a - b : a * b);
    }
  }
  return st[0]!;
}

describe('Syntax-directed translation', () => {
  it('3 * 5 + 4, the textbook annotated parse tree', () => {
    const r = run('3 * 5 + 4');
    expect(r.value).toBe(19);
    expect(r.postfix).toBe('3 5 * 4 +');
    expect(r.nodes).toHaveLength(13);
    expect(r.leaves).toBe(5);
    expect(r.height).toBe(5);
    expect(r.steps.map((s) => s.production)).toEqual(['F → num', 'T → F', 'F → num', 'T → T * F', 'E → T', 'F → num', 'T → F', 'E → E + T']);
    expect(r.steps[3]!.rule).toBe('T.val = T₁.val × F.val = 3 × 5 = 15');
    expect(r.steps[3]!.printed).toBe('3 5 *');
    expect(r.steps[7]!.rule).toBe('E.val = E₁.val + T.val = 15 + 4 = 19');
    expect(r.answer).toBe('3 * 5 + 4 has a parse tree of 13 nodes; evaluating val bottom-up gives E.val = 19 at the root, and the postfix translation prints 3 5 * 4 +.');
    const root = r.nodes[r.root]!;
    expect(root.sym).toBe('E');
    expect(root.children.map((c) => r.nodes[c]!.sym)).toEqual(['E', '+', 'T']);
  });

  it('brackets, subtraction is left-associative, and negatives use −', () => {
    const b = run('(2 + 3) * 4');
    expect(b.value).toBe(20);
    expect(b.postfix).toBe('2 3 + 4 *');
    expect(b.steps.some((s) => s.production === 'F → ( E )' && s.rule === 'F.val = E.val = 5')).toBe(true);
    const s = run('9 - 4 - 3');
    expect(s.value).toBe(2);
    expect(s.postfix).toBe('9 4 − 3 −');
    const n = run('2 − 7*1');
    expect(n.value).toBe(-5);
    expect(n.answer).toContain('E.val = −5');
    expect(n.steps.at(-1)!.rule).toBe('E.val = E₁.val − T.val = 2 − 7 = −5');
    expect(run('((7))').nodes).toHaveLength(14);
    expect(run('6 × 7').value).toBe(42);
  });

  it('parents sit over their children and every val agrees with a direct evaluation', () => {
    let seed = 5;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    for (let t = 0; t < 300; t++) {
      const count = 1 + rnd(5);
      let text = String(rnd(10));
      for (let i = 1; i < count; i++) text += ` ${'+-*'[rnd(3)]} ${rnd(10)}`;
      if (rnd(2) && count > 2) {
        const parts = text.split(' ');
        text = `(${parts.slice(0, 3).join(' ')}) ${parts.slice(3).join(' ')}`;
      }
      const r = run(text);
      const expected = Function(`return ${text}`)() as number;
      expect(r.value).toBe(expected);
      expect(evalPostfix(r.postfix)).toBe(expected);
      expect(r.leaves).toBe(r.input.tokens.length);
      for (const n of r.nodes) for (const c of n.children) expect(r.nodes[c]!.depth).toBe(n.depth + 1);
      for (const n of r.nodes.filter((x) => x.children.length)) {
        const xs = n.children.map((c) => r.nodes[c]!.x);
        expect(n.x).toBeGreaterThanOrEqual(Math.min(...xs));
        expect(n.x).toBeLessThanOrEqual(Math.max(...xs));
      }
      expect(r.steps).toHaveLength(r.nodes.filter((x) => ['E', 'T', 'F'].includes(x.sym)).length);
    }
  });

  it('rejects bad expressions with friendly messages', () => {
    expect(parseSdt('  ').error).toBe('Type an expression such as 3 * 5 + 4.');
    expect(parseSdt('3 / 4').error).toBe('"/" cannot be read. Use whole numbers 0 to 99, + − * and brackets.');
    expect(parseSdt('100 + 1').error).toBe('Numbers go from 0 to 99 here.');
    expect(parseSdt('1+1+1+1+1+1+1+1+1').error).toBe('Use at most 15 symbols (numbers, operators and brackets).');
    expect(parseSdt('3 +').error).toBe('Something is missing after "+".');
    expect(parseSdt('(3 + 4').error).toBe('A bracket is not closed.');
    expect(parseSdt('3 + 4)').error).toBe('There is a ) without its (.');
    expect(parseSdt('()').error).toBe('There is a ) without its (, or nothing inside the brackets.');
    expect(parseSdt('3 4').error).toBe('"4" is in the wrong place.');
    expect(parseSdt('* 3').error).toBe('"*" is in the wrong place.');
    expect(parseSdt('99*99*99*99*99*99*99').error).toBe('A value grows past a trillion; use smaller numbers.');
    expect(parseSdt('99*99*99*99*99*99').error).toBeUndefined();
  });
});
