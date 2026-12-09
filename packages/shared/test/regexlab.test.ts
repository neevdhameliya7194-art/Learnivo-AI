import { describe, expect, it } from 'vitest';
import { nfaAccepts, parseRegex, parseTests, solveRegex } from '../src/regexlab';

const run = (re: string, tests = '') => {
  const p = parseRegex(re);
  return solveRegex(p.tree, p.regex!, parseTests(tests).tests!).result!;
};

describe('regular expression to ε-NFA', () => {
  it("Thompson's construction for (a+b)*abb", () => {
    const r = run('(a+b)*abb', 'abb aabb ab ε');
    expect(r.answer).toBe('ε-NFA with 14 states and 16 moves; 2 of 4 test strings accepted');
    expect(r.regex).toBe('(a + b)*abb');
    expect(r.alphabet).toEqual(['a', 'b']);
    expect([r.nfa.start, r.nfa.accept]).toEqual([0, 13]);
    expect(r.table).toEqual([
      'q0 ε → q1, q2',
      'q1 ε → q3, q4',
      'q2 ε → q5',
      'q3 a → q6',
      'q4 b → q7',
      'q5 a → q8',
      'q6 ε → q9',
      'q7 ε → q9',
      'q8 ε → q10',
      'q9 ε → q1, q2',
      'q10 b → q11',
      'q11 ε → q12',
      'q12 b → q13',
    ]);
    expect(r.tests).toEqual([
      { text: 'abb', accepted: true },
      { text: 'aabb', accepted: true },
      { text: 'ab', accepted: false },
      { text: 'ε', accepted: false },
    ]);
    expect(r.shortest).toEqual(['abb', 'aabb', 'babb', 'aaabb', 'ababb', 'baabb', 'bbabb', 'aaaabb']);
    expect(r.steps[2]).toBe('a + b: a new start state with ε-moves into both machines, and ε-moves from both ends to a new final state.');
    expect(r.steps.at(-1)).toBe('(a + b)*abb: join the two machines with an ε-move from the end of the first to the start of the second.');
  });

  it('star, union with |, and ε', () => {
    const stars = run('a*b*', 'aabb ba ε');
    expect(stars.answer).toBe('ε-NFA with 8 states and 11 moves; 2 of 3 test strings accepted');
    expect(stars.shortest).toEqual(['ε', 'a', 'b', 'aa', 'ab', 'bb', 'aaa', 'aab']);
    const bar = run('ab|c', 'ab c abc');
    expect(bar.regex).toBe('ab + c');
    expect(bar.shortest).toEqual(['c', 'ab']);
    const eps = run('(a+ε)b');
    expect(eps.answer).toBe('ε-NFA with 8 states and 8 moves');
    expect(eps.shortest).toEqual(['b', 'ab']);
  });

  it('every state count follows the construction: 2 per symbol, 2 per union, 2 per star', () => {
    for (const [re, symbols, unions, stars] of [['(a+b)*abb', 5, 1, 1], ['a*b*', 2, 0, 2], ['(0+1)*00(0+1)*', 6, 2, 2], ['a', 1, 0, 0]] as const) {
      expect(run(re).nfa.states).toBe(2 * (symbols + unions + stars));
    }
  });

  it('agrees with the JavaScript regular expression engine on random strings', () => {
    let seed = 12345;
    const rnd = (n: number) => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed % n);
    for (const re of ['(a+b)*abb', 'a*b*', '(ab+ba)*', 'a(a+b)*b', '(a+ε)(b+ε)', '((a+b)(a+b))*', 'a*ba*ba*', '(aa+b)*a']) {
      const r = run(re);
      const js = new RegExp(`^(?:${re.replace(/\+/g, '|').replace(/ε/g, '(?:)')})$`);
      for (let k = 0; k < 400; k++) {
        const len = rnd(8);
        let s = '';
        for (let i = 0; i < len; i++) s += 'ab'[rnd(2)];
        expect([re, s, nfaAccepts(r.nfa, s)]).toEqual([re, s, js.test(s)]);
      }
      // Every listed shortest string really is in the language.
      for (const s of r.shortest) expect(js.test(s === 'ε' ? '' : s)).toBe(true);
    }
  });

  it('mistakes are explained', () => {
    expect(parseRegex('').error).toBe('Type a regular expression, such as (a+b)*abb.');
    expect(parseRegex('a+').error).toBe('Nothing after "+": write the second alternative, or ε for the empty string.');
    expect(parseRegex('+a').error).toBe('Nothing before "+": write the first alternative, or ε for the empty string.');
    expect(parseRegex('*a').error).toBe('A star * has nothing before it to repeat.');
    expect(parseRegex('(ab').error).toBe('A bracket "(" is never closed.');
    expect(parseRegex('ab)').error).toBe('A bracket ")" has no matching "(".');
    expect(parseRegex('a()b').error).toBe('Empty brackets (): write ε for the empty string.');
    expect(parseRegex('a.b').error).toBe('"." is not allowed. Use letters and digits as symbols, + or | for or, * for repetition, brackets and ε.');
    expect(parseRegex('a'.repeat(41)).error).toBe('Use 40 characters or fewer.');
    expect(parseTests('a-b').error).toBe('Test string "a-b" has a character that is not a letter or digit. Write ε for the empty string.');
    expect(parseTests('a b c d e f g h i').error).toBe('Test 8 strings or fewer at a time.');
    expect(parseTests('ab, ε ba').tests).toEqual(['ab', '', 'ba']);
    // The longest allowed expression that uses the most states stays within the limit.
    const big = parseRegex('(a+b)*(a+b)*(a+b)*(a+b)*(a+b)*(a+b)*');
    expect(solveRegex(big.tree, big.regex!, []).result!.nfa.states).toBe(48);
    const most = parseRegex('a*b*a*b*a*b*a*b*a*b*a*b*a*b*a*b*a*b*a*b*');
    expect(solveRegex(most.tree, most.regex!, []).result!.nfa.states).toBe(80);
  });
});
