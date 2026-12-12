import { describe, expect, it } from 'vitest';
import { parseLexer, solveLexer, type LexKind } from '../src/lexer';

const run = (code: string) => {
  const p = parseLexer(code);
  if (!p.values) throw new Error(p.error);
  return solveLexer(p.values);
};

describe('Lexical analysis of C', () => {
  it('counts the 10 tokens of the classic printf statement', () => {
    const r = run('printf("i = %d, &i = %x", i, &i);');
    expect(r.tokens.map((t) => t.text)).toEqual(['printf', '(', '"i = %d, &i = %x"', ',', 'i', ',', '&', 'i', ')', ';']);
    expect(r.answer).toBe('10 tokens: 3 identifiers, 1 string literal, 1 operator, 5 punctuators.');
    expect(r.symbols).toEqual([
      { name: 'printf', uses: 1, lines: [1] },
      { name: 'i', uses: 2, lines: [1] },
    ]);
  });

  it('a small program: keywords, comments dropped, symbol table with lines', () => {
    const r = run('int main() {\n  int a = 10, b = 20; // two numbers\n  printf("%d", a+b);\n  return 0;\n}');
    expect(r.tokens).toHaveLength(27);
    expect(r.counts).toEqual({ keyword: 3, identifier: 6, constant: 3, string: 1, operator: 3, punctuator: 11 });
    expect(r.answer).toBe('27 tokens: 3 keywords, 6 identifiers, 3 constants, 1 string literal, 3 operators, 11 punctuators. 1 comment dropped.');
    expect(r.symbols.find((s) => s.name === 'a')).toEqual({ name: 'a', uses: 2, lines: [2, 3] });
    expect(r.tokens.find((t) => t.text === 'printf')).toMatchObject({ line: 3, col: 3 });
  });

  it('takes the longest match: a+++b is a ++ + b, and <<= is one token', () => {
    const r = run('x = a+++b;\ny = x<<=2;');
    expect(r.tokens.map((t) => t.text)).toEqual(['x', '=', 'a', '++', '+', 'b', ';', 'y', '=', 'x', '<<=', '2', ';']);
    expect(r.tokens[3]!.munch).toBe('+');
    expect(r.tokens[10]!.munch).toBe('<<');
    expect(r.tokens[4]!.munch).toBeUndefined();
  });

  it('numbers, character constants, # lines and block comments', () => {
    const r = run("#include <stdio.h>\n/* scale */\nfloat r = 1.5e3f * .5 + 0x1F + 10UL;\nchar c = '\\n';");
    expect(r.tokens.filter((t) => t.kind === 'constant').map((t) => t.text)).toEqual(['1.5e3f', '.5', '0x1F', '10UL', "'\\n'"]);
    expect(r.comments).toBe(1);
    expect(r.directives).toBe(1);
    expect(r.tokens[0]).toMatchObject({ text: 'float', line: 3, col: 1 });
    expect(r.answer).toContain('1 comment and 1 # line dropped.');
  });

  it('round trip: random tokens separated by spaces come back exactly, with the right kinds', () => {
    const pool: [string, LexKind][] = [
      ['int', 'keyword'], ['while', 'keyword'], ['return', 'keyword'], ['sum', 'identifier'], ['_tmp2', 'identifier'], ['integer', 'identifier'],
      ['42', 'constant'], ['3.14', 'constant'], ["'a'", 'constant'], ['"hi there"', 'string'], ['++', 'operator'], ['>=', 'operator'], ['->', 'operator'],
      ['&&', 'operator'], ['%', 'operator'], ['>>=', 'operator'], ['(', 'punctuator'], [']', 'punctuator'], [';', 'punctuator'], ['...', 'punctuator'],
    ];
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 100; t++) {
      const picks = Array.from({ length: 1 + Math.floor(rnd() * 25) }, () => pool[Math.floor(rnd() * pool.length)]!);
      const r = run(picks.map((p) => p[0]).join(rnd() < 0.5 ? ' ' : '\n'));
      expect(r.tokens.map((x) => [x.text, x.kind])).toEqual(picks);
      expect(Object.values(r.counts).reduce((a, b) => a + b, 0)).toBe(picks.length);
      // Comments between tokens never change the tokens.
      const withComments = run(picks.map((p) => p[0]).join(' /* c */ '));
      expect(withComments.tokens.map((x) => x.text)).toEqual(picks.map((p) => p[0]));
      expect(withComments.comments).toBe(picks.length - 1);
    }
  });

  it('clear mistakes', () => {
    expect(parseLexer('  ').error).toBe('Type a few lines of C code, such as int x = a + 5;');
    expect(parseLexer('// only a comment').error).toBe('There are no tokens: everything is whitespace, comments or # lines.');
    expect(parseLexer('x'.repeat(601)).error).toBe('Use at most 600 characters.');
    expect(parseLexer('; '.repeat(201)).error).toBe('That makes more than 200 tokens. Use a shorter piece of code.');
    expect(parseLexer('int 9lives = 1;').error).toBe('9lives on line 1 is not a valid number or name: a name cannot start with a digit.');
    expect(parseLexer('a = b @ c;').error).toBe('"@" on line 1, column 7 is not part of any C token, so the scanner reports a lexical error.');
    expect(parseLexer('p = "open;').error).toBe('The string on line 1 has no closing ".');
    expect(parseLexer("c = 'x;").error).toBe("The character constant on line 1 has no closing '.");
    expect(parseLexer("c = '';").error).toBe("'' on line 1 is an empty character constant.");
    expect(parseLexer('x = 1;\n/* never').error).toBe('The comment that starts on line 2 is never closed with */.');
  });
});
