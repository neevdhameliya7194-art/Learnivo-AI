import { describe, expect, it } from 'vitest';
import { opPrecRelation, parseOpPrec, solveOpPrec } from '../src/opprec';

const run = (text: string) => {
  const p = parseOpPrec(text);
  if (!p.values) throw new Error(p.error);
  return solveOpPrec(p.values);
};

/** Independent check: a recursive-descent parser that returns the operators in postfix order, or null. */
function postfixOps(tokens: string[]): string[] | null {
  let i = 0;
  const out: string[] = [];
  const level: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '^': 3 };
  const primary = (): boolean => {
    const t = tokens[i];
    if (t === '(') {
      i++;
      if (!expr(1)) return false;
      if (tokens[i] !== ')') return false;
      i++;
      return true;
    }
    if (t && /^[a-z0-9]+$/i.test(t)) {
      i++;
      return true;
    }
    return false;
  };
  const expr = (min: number): boolean => {
    if (!primary()) return false;
    for (;;) {
      const op = tokens[i];
      if (!op || level[op] === undefined || level[op]! < min) return true;
      i++;
      if (!expr(op === '^' ? level[op]! : level[op]! + 1)) return false;
      out.push(op);
    }
  };
  return expr(1) && i === tokens.length ? out : null;
}

describe('Operator-precedence parsing', () => {
  it('parses id + id * id, reducing * before +', () => {
    const r = run('id + id * id');
    expect(r.rows.map((x) => x.action)).toEqual(['shift', 'reduce', 'shift', 'shift', 'reduce', 'shift', 'shift', 'reduce', 'reduce', 'reduce', 'accept']);
    expect(r.reductions).toEqual(['E → id', 'E → id', 'E → id', 'E → E * E', 'E → E + E']);
    expect(r.rows[5]!.note).toBe('+ ⋖ *, so shift *.');
    expect(r.rows[8]!.note).toBe('* ⋗ $, so reduce the handle E * E by E → E * E.');
    expect(r.rows[8]!.handleFrom).toBe(3);
    expect(r.answer).toBe('Accepted in 11 steps: 5 shifts and 5 reductions.');
  });

  it('left and right associativity, and brackets', () => {
    expect(run('a - b - c').reductions.filter((x) => x.startsWith('E → E '))).toEqual(['E → E − E', 'E → E − E']);
    const pow = run('a ^ b ^ c');
    expect(pow.reductions.slice(-2)).toEqual(['E → E ^ E', 'E → E ^ E']);
    // Right-associative: all three ids are shifted before the first ^ reduction.
    expect(pow.rows.findIndex((x) => x.production === 'E → E ^ E')).toBeGreaterThan(pow.rows.findIndex((x) => x.action === 'shift' && x.input[0]!.text === 'c'));
    const br = run('(a + b) * c');
    expect(br.reductions).toContain('E → ( E )');
    expect(br.reductions.at(-1)).toBe('E → E * E');
    expect(br.rows.find((x) => x.input[0]!.text === ')' && x.rel === '≐')?.note).toBe('( ≐ ), so shift ).');
  });

  it('rejects badly formed expressions with a reason', () => {
    expect(run('a b').answer).toBe('Rejected at step 2: there is no relation between id and id, so the expression is not well formed.');
    expect(run('a +').answer).toBe('Rejected at step 4: + ⋗ $, but the handle E + matches no production.');
    expect(run('( )').accepted).toBe(false);
    expect(run('(a').accepted).toBe(false);
  });

  it('the relation table', () => {
    expect(opPrecRelation('+', '*')).toBe('⋖');
    expect(opPrecRelation('*', '+')).toBe('⋗');
    expect(opPrecRelation('+', '+')).toBe('⋗');
    expect(opPrecRelation('^', '^')).toBe('⋖');
    expect(opPrecRelation('id', 'id')).toBe('');
    expect(opPrecRelation('(', ')')).toBe('≐');
    expect(opPrecRelation('$', 'id')).toBe('⋖');
    expect(opPrecRelation(')', '$')).toBe('⋗');
  });

  it('agrees with a recursive-descent parser on random expressions, valid or not', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const pool = ['a', 'b', 'c', '+', '-', '*', '/', '^', '(', ')'];
    let valid = 0;
    for (let t = 0; t < 600; t++) {
      const n = 1 + Math.floor(rnd() * 11);
      const tokens = Array.from({ length: n }, () => pool[Math.floor(rnd() * (rnd() < 0.5 ? 3 : pool.length))]!);
      const want = postfixOps(tokens);
      const r = run(tokens.join(' '));
      expect(r.accepted, tokens.join(' ')).toBe(want !== null);
      if (want) {
        valid++;
        const ops = r.reductions.filter((x) => / E [-−+*/^] E$/.test(x)).map((x) => x.split(' ')[3]!.replace('−', '-'));
        expect(ops, tokens.join(' ')).toEqual(want);
        expect(r.shifts).toBe(n);
      }
    }
    expect(valid).toBeGreaterThan(30);
  });

  it('clear mistakes', () => {
    expect(parseOpPrec('  ').error).toBe('Type an expression, such as id + id * id.');
    expect(parseOpPrec('a % b').error).toBe('"%" is not allowed. Use names or numbers, + − * / ^ and brackets.');
    expect(parseOpPrec('a+b+c+d+e+f+g+h+i').error).toBe('Use at most 15 tokens (names, numbers, operators and brackets).');
    expect(parseOpPrec('x1 × 2 − y').values?.tokens.map((t) => t.kind)).toEqual(['id', '*', 'id', '-', 'id']);
  });
});
