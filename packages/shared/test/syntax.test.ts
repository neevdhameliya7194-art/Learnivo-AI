import { describe, expect, it } from 'vitest';
import { SYNTAX_MAX_CHARS, syntaxLang, tokenizeCode, type SyntaxKind, type SyntaxLang } from '../src/syntax';

const kindOf = (code: string, lang: SyntaxLang, text: string): SyntaxKind | undefined => tokenizeCode(code, lang).find((t) => t.text === text)?.kind;
const join = (code: string, lang: SyntaxLang) => tokenizeCode(code, lang).map((t) => t.text).join('');

describe('syntaxLang', () => {
  it('maps common labels', () => {
    expect(syntaxLang('Python')).toBe('python');
    expect(syntaxLang('py')).toBe('python');
    expect(syntaxLang('C++')).toBe('cpp');
    expect(syntaxLang('C')).toBe('c');
    expect(syntaxLang('JavaScript')).toBe('javascript');
    expect(syntaxLang('ts')).toBe('typescript');
    expect(syntaxLang('SQL')).toBe('sql');
    expect(syntaxLang('c#')).toBe('csharp');
    expect(syntaxLang('')).toBe('generic');
    expect(syntaxLang(undefined)).toBe('generic');
    expect(syntaxLang('brainfuck')).toBe('generic');
  });
});

describe('tokenizeCode', () => {
  const samples: [string, SyntaxLang][] = [
    ['def binary_search(a, x):\n    lo, hi = 0, len(a) - 1  # inclusive\n    return -1\n', 'python'],
    ['#include <stdio.h>\nint main(void) {\n  printf("hi %d\\n", 42); /* done */\n  return 0;\n}\n', 'c'],
    ['public class A { @Override public String toString() { return "a"; } }', 'java'],
    ['const f = async (x) => `v=${x}`; // arrow\n', 'javascript'],
    ["SELECT name, COUNT(*) FROM users WHERE age >= 18 -- adults\nGROUP BY name;", 'sql'],
    ['"unterminated\nnext', 'python'],
    ['/* never closed', 'c'],
    ['x = 0xFF + 1e-9 + 1_000 + .5', 'python'],
    ['', 'generic'],
    ['émoji 🙂 ünïcode', 'generic'],
  ];
  it('always joins back to the original code', () => {
    for (const [code, lang] of samples) expect(join(code, lang)).toBe(code);
  });

  it('colours Python keywords, definitions, calls, strings, numbers and comments', () => {
    const code = 'def area(r):\n    return 3.14 * r ** 2  # circle\nprint("ok", area(2))';
    expect(kindOf(code, 'python', 'def')).toBe('keyword');
    expect(kindOf(code, 'python', 'area')).toBe('function');
    expect(kindOf(code, 'python', 'return')).toBe('keyword');
    expect(kindOf(code, 'python', '3.14')).toBe('number');
    expect(kindOf(code, 'python', '# circle')).toBe('comment');
    expect(kindOf(code, 'python', '"ok"')).toBe('string');
  });

  it('colours C types, preprocessor lines and function calls', () => {
    const code = '#include <stdio.h>\nint main() {\n  printf("%d", sum(1, 2));\n}';
    expect(kindOf(code, 'c', '#include <stdio.h>')).toBe('meta');
    expect(kindOf(code, 'c', 'int')).toBe('type');
    expect(kindOf(code, 'c', 'main')).toBe('function');
    expect(kindOf(code, 'c', 'printf')).toBe('function');
    expect(kindOf(code, 'c', 'sum')).toBe('function');
  });

  it('colours Java class names, annotations and constants', () => {
    const code = '@Override\npublic class Stack extends Base { static final int MAX_SIZE = 10; boolean ok = true; }';
    expect(kindOf(code, 'java', '@Override')).toBe('meta');
    expect(kindOf(code, 'java', 'Stack')).toBe('type');
    expect(kindOf(code, 'java', 'Base')).toBe('type');
    expect(kindOf(code, 'java', 'MAX_SIZE')).toBe('constant');
    expect(kindOf(code, 'java', 'true')).toBe('constant');
  });

  it('treats SQL keywords case-insensitively but keeps aggregate calls as functions', () => {
    const code = 'select COUNT(id) from t where x is null';
    expect(kindOf(code, 'sql', 'select')).toBe('keyword');
    expect(kindOf(code, 'sql', 'from')).toBe('keyword');
    expect(kindOf(code, 'sql', 'COUNT')).toBe('function');
  });

  it('keeps escaped quotes inside a string', () => {
    const toks = tokenizeCode('s = "a \\" b" + t', 'python');
    expect(toks.find((t) => t.kind === 'string')?.text).toBe('"a \\" b"');
  });

  it('keeps a Python triple-quoted string as one token across lines', () => {
    const code = 'x = """line 1\nline 2"""\ny = 1';
    expect(tokenizeCode(code, 'python').find((t) => t.kind === 'string')?.text).toBe('"""line 1\nline 2"""');
  });

  it('ends an unclosed string at the line break', () => {
    const toks = tokenizeCode('s = "open\nreturn 1', 'python');
    expect(toks.find((t) => t.kind === 'string')?.text).toBe('"open');
    expect(toks.find((t) => t.text === 'return')?.kind).toBe('keyword');
  });

  it('does not treat # as a comment in C-style code outside a preprocessor line', () => {
    expect(kindOf('int a = b; // c # d', 'cpp', '// c # d')).toBe('comment');
  });

  it('leaves code past the size limit plain, but keeps every character', () => {
    const code = 'x = 1\n'.repeat(Math.ceil((SYNTAX_MAX_CHARS + 100) / 6));
    const toks = tokenizeCode(code, 'python');
    expect(toks.map((t) => t.text).join('')).toBe(code);
    expect(toks[toks.length - 1]!.kind).toBe('plain');
  });

  it('merges neighbouring tokens of the same kind', () => {
    const toks = tokenizeCode('a;;b', 'generic');
    expect(toks.filter((t) => t.kind === 'punctuation')).toHaveLength(1);
  });

  it('colours a 20 000-character file quickly', () => {
    const code = 'for (int i = 0; i < n; i++) { total += f(a[i]); }\n'.repeat(400);
    const t0 = Date.now();
    tokenizeCode(code, 'cpp');
    expect(Date.now() - t0).toBeLessThan(500);
  });
});
