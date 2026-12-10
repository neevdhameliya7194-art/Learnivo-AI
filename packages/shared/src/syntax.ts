/**
 * Code colouring, like a code editor: splits source into tokens (keyword, function, string, …).
 *
 * A small hand-written scanner instead of a library: it only has to colour code readably, never
 * to parse it. Every character of the input appears in exactly one token, in order, so joining the
 * token texts always gives back the original code (tested). Unknown languages get the shared
 * C-style rules. Very long input is coloured up to `SYNTAX_MAX_CHARS` and the rest left plain, so
 * typing stays fast on phones.
 */

export type SyntaxKind = 'plain' | 'keyword' | 'function' | 'type' | 'string' | 'number' | 'comment' | 'meta' | 'operator' | 'punctuation' | 'constant';
export type SyntaxToken = { text: string; kind: SyntaxKind };
export type SyntaxLang = 'python' | 'c' | 'cpp' | 'java' | 'javascript' | 'typescript' | 'sql' | 'go' | 'rust' | 'kotlin' | 'csharp' | 'bash' | 'generic';

export const SYNTAX_MAX_CHARS = 20_000;

const words = (s: string) => new Set(s.split(/\s+/).filter(Boolean));

const C_KW = 'if else for while do switch case default break continue return goto sizeof typedef struct union enum static const volatile extern register inline auto signed unsigned';
const KEYWORDS: Record<Exclude<SyntaxLang, 'generic'>, Set<string>> = {
  python: words('def class return if elif else for while in not and or is lambda import from as with try except finally raise pass break continue yield global nonlocal assert del async await match case print'),
  c: words(C_KW),
  cpp: words(`${C_KW} class public private protected virtual override template typename namespace using new delete this friend operator try catch throw nullptr constexpr noexcept explicit mutable std cout cin endl`),
  java: words('class interface extends implements public private protected static final abstract new return if else for while do switch case default break continue try catch finally throw throws this super import package instanceof synchronized volatile transient native enum record var yield'),
  javascript: words('function return if else for while do switch case default break continue const let var new this class extends super import export from as try catch finally throw typeof instanceof in of async await yield delete void static get set'),
  typescript: words('function return if else for while do switch case default break continue const let var new this class extends super import export from as try catch finally throw typeof instanceof in of async await yield delete void static get set interface type implements enum namespace declare readonly public private protected abstract keyof infer satisfies'),
  sql: words('select from where and or not insert into values update set delete create table drop alter add primary key foreign references join inner left right outer full on group by order having limit offset distinct as union all exists in between like is null index view case when then else end asc desc count sum avg min max default constraint unique check'),
  go: words('func package import return if else for range switch case default break continue go defer select chan map struct interface type var const fallthrough goto'),
  rust: words('fn let mut const static struct enum impl trait for in while loop if else match return break continue use mod pub crate self super as where move ref unsafe async await dyn type'),
  kotlin: words('fun val var class object interface return if else for while do when in is as break continue try catch finally throw import package this super override open data sealed companion private public protected internal'),
  csharp: words('class struct interface enum namespace using public private protected internal static readonly const new return if else for foreach in while do switch case default break continue try catch finally throw this base virtual override abstract var async await'),
  bash: words('if then else elif fi for in do done while until case esac function return exit echo export local read source'),
};
const TYPES = words('int long short char float double bool boolean void string String byte size_t uint8_t int32_t int64_t uint32_t uint64_t auto vector map set list dict tuple str Integer List Map Set ArrayList HashMap Object number any unknown never bigint symbol i32 i64 u8 u32 u64 f32 f64 usize isize Vec Option Result Box');
const CONSTANTS = words('true false null nullptr None True False undefined NULL nil NaN Infinity');
const C_COMMENT_LANGS: SyntaxLang[] = ['c', 'cpp', 'java', 'javascript', 'typescript', 'go', 'rust', 'kotlin', 'csharp', 'generic'];

/** Maps a label such as "C++", "py" or "JavaScript" (from a code fence or a picker) to a language. */
export function syntaxLang(label: string | null | undefined): SyntaxLang {
  const l = (label ?? '').trim().toLowerCase();
  if (['python', 'py', 'python3'].includes(l)) return 'python';
  if (['c', 'h'].includes(l)) return 'c';
  if (['c++', 'cpp', 'cc', 'hpp', 'cxx'].includes(l)) return 'cpp';
  if (l === 'java') return 'java';
  if (['javascript', 'js', 'jsx', 'node', 'mjs'].includes(l)) return 'javascript';
  if (['typescript', 'ts', 'tsx'].includes(l)) return 'typescript';
  if (['sql', 'mysql', 'postgresql', 'postgres', 'sqlite', 'plsql'].includes(l)) return 'sql';
  if (['go', 'golang'].includes(l)) return 'go';
  if (['rust', 'rs'].includes(l)) return 'rust';
  if (['kotlin', 'kt'].includes(l)) return 'kotlin';
  if (['c#', 'csharp', 'cs'].includes(l)) return 'csharp';
  if (['bash', 'sh', 'shell', 'zsh', 'console', 'powershell', 'ps1'].includes(l)) return 'bash';
  return 'generic';
}

const isIdentStart = (ch: string) => /[A-Za-z_$]/.test(ch);
const isIdent = (ch: string) => /[A-Za-z0-9_$]/.test(ch);
const OPERATORS = '+-*/%=<>!&|^~?:';

/** Splits code into coloured tokens; the token texts always join back into `code`. */
export function tokenizeCode(code: string, lang: SyntaxLang = 'generic'): SyntaxToken[] {
  const out: SyntaxToken[] = [];
  const push = (text: string, kind: SyntaxKind) => {
    if (!text) return;
    const last = out[out.length - 1];
    if (last && last.kind === kind) last.text += text;
    else out.push({ text, kind });
  };
  const src = code.length > SYNTAX_MAX_CHARS ? code.slice(0, SYNTAX_MAX_CHARS) : code;
  const keywords = lang === 'generic' ? new Set([...KEYWORDS.javascript, ...KEYWORDS.python, ...KEYWORDS.java]) : KEYWORDS[lang];
  const sql = lang === 'sql';
  const hashComments = lang === 'python' || lang === 'bash';
  const cComments = C_COMMENT_LANGS.includes(lang) || sql;
  const n = src.length;
  let i = 0;
  // The word before the current one: a name after `def`, `class`, `function`, `fn` … is a definition.
  let prevWord = '';
  let lineStart = true;

  while (i < n) {
    const ch = src[i]!;
    const next = src[i + 1] ?? '';

    if (ch === '\n') {
      push(ch, 'plain');
      i++;
      lineStart = true;
      continue;
    }
    if (ch === ' ' || ch === '\t' || ch === '\r') {
      let j = i;
      while (j < n && (src[j] === ' ' || src[j] === '\t' || src[j] === '\r')) j++;
      push(src.slice(i, j), 'plain');
      i = j;
      continue;
    }

    // Comments.
    if ((hashComments && ch === '#') || (cComments && !sql && ch === '/' && next === '/') || (sql && ch === '-' && next === '-')) {
      let j = src.indexOf('\n', i);
      if (j < 0) j = n;
      push(src.slice(i, j), 'comment');
      i = j;
      continue;
    }
    if (cComments && ch === '/' && next === '*') {
      let j = src.indexOf('*/', i + 2);
      j = j < 0 ? n : j + 2;
      push(src.slice(i, j), 'comment');
      i = j;
      lineStart = false;
      continue;
    }

    // C/C++ preprocessor lines (#include, #define) and decorators/annotations (@Override, @lru_cache).
    if (lineStart && ch === '#' && (lang === 'c' || lang === 'cpp' || lang === 'csharp')) {
      let j = src.indexOf('\n', i);
      if (j < 0) j = n;
      push(src.slice(i, j), 'meta');
      i = j;
      continue;
    }
    if (ch === '@' && isIdentStart(next)) {
      let j = i + 1;
      while (j < n && (isIdent(src[j]!) || src[j] === '.')) j++;
      push(src.slice(i, j), 'meta');
      i = j;
      lineStart = false;
      continue;
    }

    // Strings, including Python triple quotes and JS template strings (kept as one token).
    if (ch === '"' || ch === "'" || ch === '`') {
      const triple = lang === 'python' && src.startsWith(ch.repeat(3), i);
      const close = triple ? ch.repeat(3) : ch;
      let j = i + close.length;
      while (j < n) {
        if (src[j] === '\\') {
          j += 2;
          continue;
        }
        if (src.startsWith(close, j)) {
          j += close.length;
          break;
        }
        // An unclosed ' or " string ends at the line break (a ` string may span lines).
        if (!triple && ch !== '`' && src[j] === '\n') break;
        j++;
      }
      push(src.slice(i, Math.min(j, n)), 'string');
      i = Math.min(j, n);
      lineStart = false;
      continue;
    }

    // Numbers: 42, 3.14, 1e-9, 0xFF, 0b1010, 1_000.
    if (/[0-9]/.test(ch) || (ch === '.' && /[0-9]/.test(next))) {
      const m = /^(0[xX][0-9a-fA-F_]+|0[bB][01_]+|(\d[\d_]*)?\.?\d[\d_]*([eE][+-]?\d+)?)[uUlLfF]*/.exec(src.slice(i, i + 64));
      const len = m && m[0].length > 0 ? m[0].length : 1;
      push(src.slice(i, i + len), 'number');
      i += len;
      lineStart = false;
      continue;
    }

    // Words: keywords, types, constants, function names.
    if (isIdentStart(ch)) {
      let j = i + 1;
      while (j < n && isIdent(src[j]!)) j++;
      const word = src.slice(i, j);
      const lower = word.toLowerCase();
      let k = j;
      while (k < n && (src[k] === ' ' || src[k] === '\t')) k++;
      const calls = src[k] === '(';
      let kind: SyntaxKind = 'plain';
      if (sql ? keywords.has(lower) && !calls : keywords.has(word)) kind = 'keyword';
      else if (CONSTANTS.has(word)) kind = 'constant';
      else if (['def', 'function', 'fn', 'func', 'fun'].includes(prevWord)) kind = 'function';
      else if (['class', 'struct', 'interface', 'enum', 'trait', 'type', 'record', 'object', 'extends', 'implements', 'new'].includes(prevWord) && /^[A-Za-z_]/.test(word)) kind = 'type';
      else if (calls) kind = 'function';
      else if (TYPES.has(word)) kind = 'type';
      else if (/^[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*$/.test(word) && lang !== 'python' && !sql) kind = 'type';
      else if (/^[A-Z][A-Z0-9_]{1,}$/.test(word)) kind = 'constant';
      push(word, kind);
      prevWord = word;
      i = j;
      lineStart = false;
      continue;
    }

    if (OPERATORS.includes(ch)) {
      let j = i + 1;
      while (j < n && OPERATORS.includes(src[j]!) && j - i < 3) j++;
      push(src.slice(i, j), 'operator');
      i = j;
      lineStart = false;
      continue;
    }

    push(ch, 'punctuation');
    i++;
    lineStart = false;
  }
  if (src.length < code.length) push(code.slice(src.length), 'plain');
  return out;
}
