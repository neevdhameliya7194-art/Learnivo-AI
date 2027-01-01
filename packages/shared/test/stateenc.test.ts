import { describe, expect, it } from 'vitest';
import { parseStateEnc, solveStateEnc, type StateEncInput } from '../src/stateenc';

const run = (text: string) => {
  const p = parseStateEnc(text);
  if (!p.values) throw new Error(p.error);
  return solveStateEnc(p.values);
};

/** Evaluate a sum of products such as "Q1Q0′X + Q0X′" with the given values. */
function evalSop(rhs: string, val: Record<string, number>): number {
  if (rhs === '0') return 0;
  if (rhs === '1') return 1;
  return rhs.split(' + ').some((t) => {
    const lits = t.match(/(Q\d|X)′?/g)!;
    expect(lits.join('')).toBe(t);
    return lits.every((l) => (l.endsWith('′') ? val[l.slice(0, -1)] === 0 : val[l] === 1));
  })
    ? 1
    : 0;
}

describe('State encoding: binary, Gray and one-hot', () => {
  it('a 101 detector: binary needs the fewest literals', () => {
    const r = run('A: A B; B: C B; C: A D; D: C B');
    expect(r.bits).toBe(2);
    const [bin, gray, hot] = r.codings;
    expect(bin!.codes).toEqual(['00', '01', '10', '11']);
    expect(gray!.codes).toEqual(['00', '01', '11', '10']);
    expect(hot!.codes).toEqual(['1000', '0100', '0010', '0001']);
    expect(bin!.equations.map((e) => `${e.lhs} = ${e.rhs}`)).toEqual(['D1 = Q1Q0′X + Q0X′', 'D0 = X']);
    expect(bin!.equations[0]!.ones).toEqual([2, 5, 6]);
    expect(hot!.equations.map((e) => `${e.lhs} = ${e.rhs}`)).toEqual(['D_A = A·X′ + C·X′', 'D_B = A·X + B·X + D·X', 'D_C = B·X′ + D·X′', 'D_D = C·X']);
    expect(r.answer).toBe('Binary: 2 flip-flops, 6 literals. Gray: 2 flip-flops, 15 literals. One-hot: 4 flip-flops, 16 literals. Fewest literals: Binary (6).');
    expect(bin!.equations[0]!.note).toBe('Binary, D1 (next value of Q1) as a function of Q1, Q0, X: 1 in cells 2, 5, 6. Minimal: D1 = Q1Q0′X + Q0X′ (5 literals).');
  });

  it('an up/down counter in a ring: Gray codes make the logic XORs of neighbours', () => {
    const r = run('S0: S1 S3; S1: S2 S0; S2: S3 S1; S3: S0 S2');
    expect(r.codings[1]!.equations.map((e) => e.rhs)).toEqual(['Q0′X + Q0X′', 'Q1′X′ + Q1X']);
    expect(r.best).toEqual(['gray']);
    expect(r.codings[0]!.literals).toBe(13);
  });

  it('unused codes are don\u2019t-cares, and a long chain favours one-hot', () => {
    const three = run('A: A B; B: A C; C: A C');
    expect(three.codings[0]!.equations[0]!.dontCares).toEqual([6, 7]);
    expect(three.answer).toBe('Binary: 2 flip-flops, 7 literals. Gray: 2 flip-flops, 3 literals. One-hot: 3 flip-flops, 12 literals. Fewest literals: Gray (3).');
    const six = run('S0: S0 S1; S1: S2 S2; S2: S3 S3; S3: S3 S4; S4: S5 S5; S5: S0 S0');
    expect(six.bits).toBe(3);
    expect(six.best).toEqual(['onehot']);
    expect(six.codings[2]!.equations[0]!.rhs).toBe('S0·X′ + S5');
    expect(run('P: Q P; Q: P Q').answer).toBe('Binary: 1 flip-flop, 4 literals. Gray: 1 flip-flop, 4 literals. One-hot: 2 flip-flops, 8 literals. Fewest literals: Binary and Gray (4).');
  });

  it('every equation reproduces the state table on random machines, with honest literal counts', () => {
    let seed = 11;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let t = 0; t < 120; t++) {
      const n = 2 + (t % 7);
      const states = Array.from({ length: n }, (_, i) => `S${i}`);
      const input: StateEncInput = { states, next: states.map(() => [Math.floor(rnd() * n), Math.floor(rnd() * n)] as [number, number]) };
      const r = solveStateEnc(input);
      const k = r.bits;
      expect(k).toBe(Math.max(1, Math.ceil(Math.log2(n))));
      for (const c of r.codings.slice(0, 2)) {
        expect(new Set(c.codes).size).toBe(n);
        for (let s = 0; s < n; s++)
          for (let x = 0; x < 2; x++) {
            const val: Record<string, number> = { X: x };
            [...c.codes[s]!].forEach((b, i) => (val[`Q${k - 1 - i}`] = Number(b)));
            const got = c.equations.map((e) => evalSop(e.rhs, val)).join('');
            expect(got).toBe(c.codes[input.next[s]![x]!]);
          }
        for (const e of c.equations) expect(e.literals).toBe(e.rhs === '0' || e.rhs === '1' ? 0 : e.rhs.match(/Q\d|X/g)!.length);
      }
      // Gray neighbours differ in exactly one bit.
      const g = r.codings[1]!.codes;
      for (let i = 1; i < n; i++) expect([...g[i]!].filter((b, j) => b !== g[i - 1]![j]).length).toBe(1);
      // One-hot: D_S is 1 exactly when the machine moves into S.
      const hot = r.codings[2]!;
      for (let s = 0; s < n; s++)
        for (let x = 0; x < 2; x++) {
          const on = hot.equations.map((e) =>
            e.rhs === '0'
              ? 0
              : e.rhs.split(' + ').some((term) => {
                  const [st, lit] = term.split('·');
                  return st === states[s] && (lit === undefined || (lit === 'X' ? x === 1 : x === 0));
                })
                ? 1
                : 0,
          );
          expect(on.join('')).toBe(hot.codes[input.next[s]![x]!]);
        }
      expect(r.best.length).toBeGreaterThan(0);
    }
  });

  it('a state nobody enters is set only by reset in one-hot', () => {
    const r = run('R: A A; A: A B; B: A B');
    expect(r.codings[2]!.equations[0]!.rhs).toBe('0');
    expect(r.codings[2]!.equations[0]!.note).toBe('One-hot, D_R (flip-flop of state R): no transition enters R, so it is only ever set by reset. D_R = 0 (0 literals).');
  });

  it('clear mistakes', () => {
    expect(parseStateEnc(' ').error).toBe('Type one state per part, such as A: A B; B: C B — the next state for X = 0, then for X = 1.');
    expect(parseStateEnc('A: A').error).toBe('"A: A" should look like A: B C (state, then its next state for X = 0 and for X = 1).');
    expect(parseStateEnc('ABCD: A A').error).toBe('"ABCD" is too long; use state names of up to 3 letters or digits.');
    expect(parseStateEnc('A: A B; A: B A').error).toBe('State A is listed twice.');
    expect(parseStateEnc('A: A A').error).toBe('Give from 2 to 8 states (you gave 1).');
    expect(parseStateEnc('A: A B; B: A Z').error).toBe('State B goes to Z, which is not in the list.');
    expect(parseStateEnc(Array.from({ length: 9 }, (_, i) => `S${i}: S0 S0`).join('; ')).error).toBe('Give from 2 to 8 states (you gave 9).');
  });
});
