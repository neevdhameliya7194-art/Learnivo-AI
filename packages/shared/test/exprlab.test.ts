import { describe, expect, it } from 'vitest';
import { checkMaster, evalFix, fixTokens, infixTokens, infixToPostfix, masterTheorem, polyLog, postfixToTree, prefixToTree, subtractRecurrence, treeLines, treeToInfix, treeToPostfix, treeToPrefix, type ExprTree } from '../src/exprlab';

const post = (s: string) => infixToPostfix(infixTokens(s).tokens!).postfix.join(' ');
const pre = (s: string) => treeToPrefix(postfixToTree(infixToPostfix(infixTokens(s).tokens!).postfix)!).join(' ');

describe('infix to postfix and prefix', () => {
  it('textbook conversions', () => {
    expect(post('A + B * C')).toBe('A B C * +');
    expect(post('(A + B) * C')).toBe('A B + C *');
    expect(post('A + B * (C - D) / E')).toBe('A B C D - * E / +');
    expect(post('a+b*(c^d-e)^(f+g*h)-i')).toBe('a b c d ^ e - f g h * + ^ * + i -');
    expect(post('K + L - M * N + (O ^ P) * W / U / V * T + Q')).toBe('K L + M N * - O P ^ W * U / V / T * + Q +');
    expect(pre('A + B * C')).toBe('+ A * B C');
    expect(pre('(A + B) * (C - D)')).toBe('* + A B - C D');
    expect(pre('A * B + C / D')).toBe('+ * A B / C D');
  });
  it('^ groups from the right, the others from the left', () => {
    expect(post('A ^ B ^ C')).toBe('A B C ^ ^');
    expect(post('A - B - C')).toBe('A B - C -');
    expect(post('A / B * C')).toBe('A B / C *');
    expect(treeToInfix(postfixToTree(['A', 'B', 'C', '^', '^'])!)).toBe('A ^ (B ^ C)');
    expect(treeToInfix(postfixToTree(['A', 'B', '-', 'C', '-'])!)).toBe('(A - B) - C');
  });
  it('records the stack after every symbol', () => {
    const { rows } = infixToPostfix(infixTokens('A + B * (C - D)').tokens!);
    expect(rows.map((r) => [r.symbol, r.stack, r.output])).toEqual([
      ['A', '(empty)', 'A'],
      ['+', '+', 'A'],
      ['B', '+', 'A B'],
      ['*', '+ *', 'A B'],
      ['(', '+ * (', 'A B'],
      ['C', '+ * (', 'A B C'],
      ['-', '+ * ( -', 'A B C'],
      ['D', '+ * ( -', 'A B C D'],
      [')', '+ *', 'A B C D -'],
      ['end', '(empty)', 'A B C D - * +'],
    ]);
    expect(rows[8]!.action).toBe('Pop - to the output until (, then discard (');
    const r2 = infixToPostfix(infixTokens('A * B + C').tokens!).rows;
    expect(r2[3]!.action).toBe('Pop * (it has higher or equal precedence), then push +');
  });
  it('multi-character names, numbers and other bracket and operator signs', () => {
    expect(post('rate*12.5 + x1')).toBe('rate 12.5 * x1 +');
    expect(post('[a × {b − c}] ÷ d')).toBe('a b c - * d /');
  });
  it('explains malformed input', () => {
    expect(infixTokens('').error).toMatch(/Type an expression/);
    expect(infixTokens('A + ').error).toBe('The expression ends with an operator; a value is missing.');
    expect(infixTokens('A B').error).toBe('An operator is missing before "B".');
    expect(infixTokens('(A + B').error).toBe('1 opening bracket is never closed.');
    expect(infixTokens('A + B)').error).toBe('There is a closing bracket with no opening bracket.');
    expect(infixTokens('* A').error).toBe('The operator * has nothing on its left.');
    expect(infixTokens('-A + B').error).toMatch(/unary -.*Write \(0 - A\)/);
    expect(infixTokens('A + ()').error).toBe('A closing bracket comes where a value is expected.');
    expect(infixTokens('A & B').error).toMatch(/"&" cannot be used/);
    expect(infixTokens('2x + 1').error).toBe('"2x" is not a number or a name.');
    expect(infixTokens('A (B)').error).toBe('An operator is missing before "(".');
  });
  it('postfix, prefix and the tree agree for many expressions', () => {
    const value = (t: ExprTree, env: Record<string, number>): number => ('leaf' in t ? env[t.leaf]! : ({ '+': (a: number, b: number) => a + b, '-': (a: number, b: number) => a - b, '*': (a: number, b: number) => a * b, '/': (a: number, b: number) => a / b } as Record<string, (a: number, b: number) => number>)[t.op]!(value(t.left, env), value(t.right, env)));
    const env = { a: 7, b: 3, c: 5, d: 2, e: 11 };
    for (const [text, expected] of [
      ['a + b * c - d / e', 7 + 3 * 5 - 2 / 11],
      ['(a + b) * (c - d) / e', ((7 + 3) * (5 - 2)) / 11],
      ['a - (b - (c - (d - e)))', 7 - (3 - (5 - (2 - 11)))],
      ['a / b / c * d - e', (7 / 3 / 5) * 2 - 11],
    ] as const) {
      const postfix = infixToPostfix(infixTokens(text).tokens!).postfix;
      const tree = postfixToTree(postfix)!;
      expect(value(tree, env)).toBeCloseTo(expected, 10);
      expect(treeToPostfix(prefixToTree(treeToPrefix(tree))!)).toEqual(postfix);
      // The fully bracketed infix converts back to the same postfix.
      expect(post(treeToInfix(tree))).toBe(postfix.join(' '));
    }
  });
  it('tree lines', () => {
    expect(treeLines(postfixToTree(['A', 'B', 'C', '*', '+'])!)).toEqual([
      { depth: 0, text: '+' },
      { depth: 1, text: 'A' },
      { depth: 1, text: '*' },
      { depth: 2, text: 'B' },
      { depth: 2, text: 'C' },
    ]);
    expect(postfixToTree(['A', '+'])).toBeNull();
    expect(prefixToTree(['+', 'A'])).toBeNull();
    expect(prefixToTree(['+', 'A', 'B', 'C'])).toBeNull();
  });
});

describe('evaluating postfix and prefix', () => {
  it('textbook postfix: 2 3 1 * + 9 - = -4', () => {
    const r = evalFix(fixTokens('231*+9-').tokens!, 'postfix');
    expect(r.value).toBe(-4);
    expect(r.rows.map((x) => x.stack)).toEqual(['2', '2 3', '2 3 1', '2 3', '5', '5 9', '-4']);
    expect(r.rows[3]!.action).toBe('Pop 1 and 3; push 3 * 1 = 3');
    expect(evalFix(fixTokens('100 200 + 2 / 5 * 7 +').tokens!, 'postfix').value).toBe(757);
    expect(evalFix(fixTokens('5 6 2 + * 12 4 / -').tokens!, 'postfix').value).toBe(37);
    expect(evalFix(fixTokens('2 3 2 ^ ^').tokens!, 'postfix').value).toBe(512);
  });
  it('textbook prefix, scanned from the right', () => {
    expect(evalFix(fixTokens('-+7*45+20').tokens!, 'prefix').value).toBe(25);
    expect(evalFix(fixTokens('+ 9 * 2 6').tokens!, 'prefix').value).toBe(21);
    const r = evalFix(fixTokens('- 10 4').tokens!, 'prefix');
    expect(r.value).toBe(6);
    expect(r.rows[2]!.action).toBe('Pop 10 and 4; push 10 - 4 = 6');
    expect(evalFix(fixTokens('/ 7 2').tokens!, 'prefix').value).toBe(3.5);
  });
  it('explains invalid expressions', () => {
    expect(evalFix(['2', '+'], 'postfix').error).toMatch(/needs two values, but the stack holds 1/);
    expect(evalFix(['2', '3', '4', '+'], 'postfix').error).toMatch(/2 values are left on the stack/);
    expect(evalFix(['4', '0', '/'], 'postfix').error).toBe('Division by zero: 4 / 0.');
    expect(evalFix(['A', 'B', '+'], 'postfix')).toMatchObject({ symbolic: true });
    expect(fixTokens('2 3 $').error).toBe('"$" is not a value or one of + - * / % ^.');
    expect(fixTokens(' ').error).toMatch(/Type an expression/);
  });
});

describe('recurrences', () => {
  it('master theorem, the standard algorithms', () => {
    expect(masterTheorem(2, 2, 1, 0)).toMatchObject({ answer: 'Θ(n log n)', caseName: 'Case 2: a = b^k' });
    expect(masterTheorem(1, 2, 0, 0).answer).toBe('Θ(log n)');
    expect(masterTheorem(7, 2, 2, 0)).toMatchObject({ answer: 'Θ(n^2.807)', caseName: 'Case 1: a > b^k' });
    expect(masterTheorem(3, 2, 1, 0).answer).toBe('Θ(n^1.585)');
    expect(masterTheorem(8, 2, 2, 0).answer).toBe('Θ(n^3)');
    expect(masterTheorem(4, 2, 2, 0).answer).toBe('Θ(n^2 log n)');
    expect(masterTheorem(2, 2, 2, 0)).toMatchObject({ answer: 'Θ(n^2)', caseName: 'Case 3: a < b^k' });
    expect(masterTheorem(3, 4, 1, 1).answer).toBe('Θ(n log n)');
    expect(masterTheorem(2, 4, 0.5, 0).answer).toBe('Θ(n^0.5 log n)');
    expect(masterTheorem(1, 2, 1, 0).answer).toBe('Θ(n)');
  });
  it('log factors (extended form)', () => {
    expect(masterTheorem(2, 2, 1, 1).answer).toBe('Θ(n log^2 n)');
    expect(masterTheorem(2, 2, 1, -1).answer).toBe('Θ(n log log n)');
    expect(masterTheorem(2, 2, 1, -2).answer).toBe('Θ(n)');
    expect(masterTheorem(1, 2, 0, -1).answer).toBe('Θ(log log n)');
    expect(masterTheorem(2, 2, 2, -1).answer).toBe('Θ(n^2)');
  });
  it('shows the comparison', () => {
    const r = masterTheorem(2, 2, 1, 0);
    expect(r.steps[0]).toBe('T(n) = 2T(n/2) + Θ(n), so a = 2, b = 2, k = 1, p = 0.');
    expect(r.steps[1]).toBe('Compare a with b^k: b^k = 2^1 = 2, and log_b a = log_2 2 = 1.');
    expect(masterTheorem(1, 2, 0, 0).steps[0]).toBe('T(n) = T(n/2) + Θ(1), so a = 1, b = 2, k = 0, p = 0.');
  });
  it('checks the numbers', () => {
    expect(checkMaster(2, 2, 1, 0)).toBeNull();
    expect(checkMaster(0, 2, 1, 0)).toMatch(/a .* must be 1 or more/);
    expect(checkMaster(2, 1, 1, 0)).toMatch(/b .* greater than 1/);
    expect(checkMaster(2, 2, -1, 0)).toMatch(/k .* 0 or more/);
    expect(checkMaster(2, 2, 1, NaN)).toMatch(/p /);
  });
  it('subtract and conquer', () => {
    expect(subtractRecurrence(1, 1, 0).answer).toBe('Θ(n)');
    expect(subtractRecurrence(1, 1, 1).answer).toBe('Θ(n^2)');
    expect(subtractRecurrence(2, 1, 0).answer).toBe('Θ(2^n)');
    expect(subtractRecurrence(2, 2, 1).answer).toBe('Θ(n · 2^(n/2))');
    expect(subtractRecurrence(0.5, 1, 2).answer).toBe('Θ(n^2)');
  });
  it('polyLog', () => {
    expect([polyLog(0, 0), polyLog(1, 0), polyLog(2, 1), polyLog(0, 2), polyLog(1.5, 0)]).toEqual(['1', 'n', 'n^2 log n', 'log^2 n', 'n^1.5']);
  });
});
