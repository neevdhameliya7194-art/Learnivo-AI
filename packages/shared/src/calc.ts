/**
 * Scientific calculator (ADR-152). A small recursive-descent parser: no eval, no code execution.
 *
 *   expr    := term (('+' | '-') term)*
 *   term    := unary (('*' | '/') unary | implicit-multiplication unary)*
 *   unary   := ('+' | '-') unary | power
 *   power   := postfix ('^' unary)?          right-associative; -2^2 = -4
 *   postfix := primary '!'*
 *   primary := number | name | name '(' args ')' | '(' expr ')'
 */

export type AngleMode = 'deg' | 'rad';

export interface CalcConstant {
  name: string;
  value: number;
  label: string;
  unit: string;
}

/** CODATA 2018 exact or recommended values (SI). Names are case-sensitive. */
export const CALC_CONSTANTS: readonly CalcConstant[] = [
  { name: 'pi', value: Math.PI, label: 'π', unit: '' },
  { name: 'e', value: Math.E, label: 'Euler’s number', unit: '' },
  { name: 'g', value: 9.80665, label: 'Standard gravity', unit: 'm/s²' },
  { name: 'c', value: 299_792_458, label: 'Speed of light', unit: 'm/s' },
  { name: 'h', value: 6.626_070_15e-34, label: 'Planck constant', unit: 'J·s' },
  { name: 'k', value: 1.380_649e-23, label: 'Boltzmann constant', unit: 'J/K' },
  { name: 'q', value: 1.602_176_634e-19, label: 'Elementary charge', unit: 'C' },
  { name: 'NA', value: 6.022_140_76e23, label: 'Avogadro constant', unit: '1/mol' },
  { name: 'R', value: 8.314_462_618, label: 'Gas constant', unit: 'J/(mol·K)' },
  { name: 'eps0', value: 8.854_187_8128e-12, label: 'Vacuum permittivity', unit: 'F/m' },
  { name: 'mu0', value: 1.256_637_062_12e-6, label: 'Vacuum permeability', unit: 'H/m' },
];

export const CALC_FUNCTIONS: readonly { name: string; args: string; desc: string }[] = [
  { name: 'sin', args: 'x', desc: 'sine (uses the angle mode)' },
  { name: 'cos', args: 'x', desc: 'cosine' },
  { name: 'tan', args: 'x', desc: 'tangent' },
  { name: 'asin', args: 'x', desc: 'inverse sine (answer in the angle mode)' },
  { name: 'acos', args: 'x', desc: 'inverse cosine' },
  { name: 'atan', args: 'x', desc: 'inverse tangent' },
  { name: 'sinh', args: 'x', desc: 'hyperbolic sine' },
  { name: 'cosh', args: 'x', desc: 'hyperbolic cosine' },
  { name: 'tanh', args: 'x', desc: 'hyperbolic tangent' },
  { name: 'sqrt', args: 'x', desc: 'square root' },
  { name: 'cbrt', args: 'x', desc: 'cube root' },
  { name: 'root', args: 'x, n', desc: 'n-th root' },
  { name: 'ln', args: 'x', desc: 'natural log' },
  { name: 'log', args: 'x', desc: 'log base 10' },
  { name: 'log2', args: 'x', desc: 'log base 2' },
  { name: 'logb', args: 'x, b', desc: 'log base b' },
  { name: 'exp', args: 'x', desc: 'e to the x' },
  { name: 'abs', args: 'x', desc: 'absolute value' },
  { name: 'floor', args: 'x', desc: 'round down' },
  { name: 'ceil', args: 'x', desc: 'round up' },
  { name: 'round', args: 'x', desc: 'nearest whole number' },
  { name: 'nCr', args: 'n, r', desc: 'combinations' },
  { name: 'nPr', args: 'n, r', desc: 'permutations' },
  { name: 'gcd', args: 'a, b', desc: 'greatest common divisor' },
  { name: 'lcm', args: 'a, b', desc: 'least common multiple' },
  { name: 'min', args: 'a, b, …', desc: 'smallest' },
  { name: 'max', args: 'a, b, …', desc: 'largest' },
  { name: 'hypot', args: 'a, b, …', desc: '√(a² + b² + …)' },
];

export const CALC_LIMITS = { maxLength: 300, maxDepth: 60 } as const;

export class CalcError extends Error {}

type Tok = { t: 'num'; v: number } | { t: 'name'; v: string } | { t: 'op'; v: string };

const NORMAL: Record<string, string> = { '×': '*', '·': '*', '÷': '/', '−': '-', '–': '-', 'π': 'pi', '√': 'sqrt', '²': '^2', '³': '^3', '[': '(', ']': ')' };

function tokenize(src: string): Tok[] {
  let s = '';
  for (const ch of src) s += NORMAL[ch] ?? ch;
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    const num = /^(?:\d+(?:_\d+)*(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/.exec(s.slice(i));
    if (num) {
      out.push({ t: 'num', v: Number(num[0].replace(/_/g, '')) });
      i += num[0].length;
      continue;
    }
    const name = /^[A-Za-z_][A-Za-z0-9_]*/.exec(s.slice(i));
    if (name) {
      out.push({ t: 'name', v: name[0] });
      i += name[0].length;
      continue;
    }
    if ('+-*/^()!,%'.includes(ch)) {
      out.push({ t: 'op', v: ch });
      i++;
      continue;
    }
    throw new CalcError(`“${ch}” isn’t something the calculator understands.`);
  }
  return out;
}

const factorial = (n: number) => {
  if (!Number.isInteger(n) || n < 0) throw new CalcError('Factorial needs a whole number 0 or more.');
  if (n > 170) return Infinity;
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
};

const whole = (x: number, what: string) => {
  if (!Number.isInteger(x) || x < 0) throw new CalcError(`${what} needs whole numbers 0 or more.`);
  return x;
};

function combinations(n: number, r: number, ordered: boolean): number {
  whole(n, ordered ? 'nPr' : 'nCr');
  whole(r, ordered ? 'nPr' : 'nCr');
  if (r > n) return 0;
  let out = 1;
  const k = ordered ? r : Math.min(r, n - r);
  for (let i = 1; i <= k; i++) out = ordered ? out * (n - r + i) : (out * (n - k + i)) / i;
  return Math.round(out);
}

const gcd2 = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

/** Trig results this close to a whole number are that number (so sin(180°) shows 0, not 1.2e-16). */
const snap = (x: number) => (Math.abs(x - Math.round(x)) < 1e-14 ? Math.round(x) : x);

function callFunction(name: string, a: number[], mode: AngleMode): number {
  const toRad = (x: number) => (mode === 'deg' ? (x * Math.PI) / 180 : x);
  const fromRad = (x: number) => (mode === 'deg' ? (x * 180) / Math.PI : x);
  const one = () => {
    if (a.length !== 1) throw new CalcError(`${name}() takes one value.`);
    return a[0]!;
  };
  const two = () => {
    if (a.length !== 2) throw new CalcError(`${name}() takes two values, separated by a comma.`);
    return a as [number, number];
  };
  const some = () => {
    if (!a.length) throw new CalcError(`${name}() needs at least one value.`);
    return a;
  };
  switch (name) {
    case 'sin':
      return snap(Math.sin(toRad(one())));
    case 'cos':
      return snap(Math.cos(toRad(one())));
    case 'tan': {
      const x = one();
      if (mode === 'deg' && Number.isInteger((x - 90) / 180)) throw new CalcError(`tan(${x}°) is undefined.`);
      return snap(Math.tan(toRad(x)));
    }
    case 'asin':
      return fromRad(Math.asin(one()));
    case 'acos':
      return fromRad(Math.acos(one()));
    case 'atan':
      return fromRad(Math.atan(one()));
    case 'sinh':
      return Math.sinh(one());
    case 'cosh':
      return Math.cosh(one());
    case 'tanh':
      return Math.tanh(one());
    case 'sqrt':
      return Math.sqrt(one());
    case 'cbrt':
      return Math.cbrt(one());
    case 'root': {
      const [x, n] = two();
      if (n === 0) throw new CalcError('A 0th root is undefined.');
      // Odd roots of negative numbers are real: root(-8, 3) = -2.
      if (x < 0 && Number.isInteger(n) && Math.abs(n) % 2 === 1) return -Math.pow(-x, 1 / n);
      return Math.pow(x, 1 / n);
    }
    case 'ln':
      return Math.log(one());
    case 'log':
      return Math.log10(one());
    case 'log2':
      return Math.log2(one());
    case 'logb': {
      const [x, b] = two();
      return Math.log(x) / Math.log(b);
    }
    case 'exp':
      return Math.exp(one());
    case 'abs':
      return Math.abs(one());
    case 'floor':
      return Math.floor(one());
    case 'ceil':
      return Math.ceil(one());
    case 'round':
      return Math.round(one());
    case 'nCr':
      return combinations(...two(), false);
    case 'nPr':
      return combinations(...two(), true);
    case 'gcd':
      return two().reduce(gcd2);
    case 'lcm': {
      const [x, y] = two();
      return x && y ? Math.abs(x * y) / gcd2(x, y) : 0;
    }
    case 'min':
      return Math.min(...some());
    case 'max':
      return Math.max(...some());
    case 'hypot':
      return Math.hypot(...some());
    default:
      throw new CalcError(`There is no function called “${name}”.`);
  }
}

const FUNCTION_NAMES = new Set(CALC_FUNCTIONS.map((f) => f.name));
const CONSTANTS = new Map(CALC_CONSTANTS.map((c) => [c.name, c.value]));

export interface CalcOptions {
  mode?: AngleMode;
  /** The previous answer, available as `ans`. */
  ans?: number;
}

/** Evaluates an expression. Throws CalcError with a plain-language message. */
export function calculate(src: string, opts: CalcOptions = {}): number {
  if (src.length > CALC_LIMITS.maxLength) throw new CalcError(`Keep expressions under ${CALC_LIMITS.maxLength} characters.`);
  const toks = tokenize(src);
  if (!toks.length) throw new CalcError('Type an expression, such as 2^10 or sin(30).');
  const mode = opts.mode ?? 'deg';
  let pos = 0;
  let depth = 0;
  const peek = () => toks[pos];
  const isOp = (v: string) => peek()?.t === 'op' && peek()!.v === v;
  const expect = (v: string) => {
    if (!isOp(v)) throw new CalcError(v === ')' ? 'A closing bracket “)” is missing.' : `Expected “${v}”.`);
    pos++;
  };
  const deeper = () => {
    if (++depth > CALC_LIMITS.maxDepth) throw new CalcError('That expression is nested too deeply.');
  };

  const expr = (): number => {
    deeper();
    let v = term();
    while (isOp('+') || isOp('-')) {
      const op = toks[pos++]!.v;
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    depth--;
    return v;
  };
  // Implicit multiplication starts with a number, a name or an opening bracket: 2pi, 3(4), (1+2)(3).
  const startsValue = () => {
    const t = peek();
    return !!t && (t.t === 'num' || t.t === 'name' || (t.t === 'op' && t.v === '('));
  };
  const term = (): number => {
    let v = unary();
    for (;;) {
      if (isOp('*') || isOp('/')) {
        const op = toks[pos++]!.v;
        const r = unary();
        if (op === '/' && r === 0) throw new CalcError('Division by zero.');
        v = op === '*' ? v * r : v / r;
      } else if (startsValue()) {
        v *= unary();
      } else return v;
    }
  };
  const unary = (): number => {
    if (isOp('-')) {
      pos++;
      return -unary();
    }
    if (isOp('+')) {
      pos++;
      return unary();
    }
    return power();
  };
  const power = (): number => {
    const base = postfix();
    if (isOp('^')) {
      pos++;
      deeper();
      const exp = unary();
      depth--;
      return Math.pow(base, exp);
    }
    return base;
  };
  const postfix = (): number => {
    let v = primary();
    for (;;) {
      if (isOp('!')) {
        pos++;
        v = factorial(v);
      } else if (isOp('%')) {
        pos++;
        v = v / 100;
      } else return v;
    }
  };
  const primary = (): number => {
    const t = peek();
    if (!t) throw new CalcError('The expression ends too early.');
    if (t.t === 'num') {
      pos++;
      return t.v;
    }
    if (t.t === 'name') {
      pos++;
      if (isOp('(')) {
        if (!FUNCTION_NAMES.has(t.v)) throw new CalcError(`There is no function called “${t.v}”.`);
        pos++;
        const args: number[] = [];
        if (!isOp(')')) {
          args.push(expr());
          while (isOp(',')) {
            pos++;
            args.push(expr());
          }
        }
        expect(')');
        return callFunction(t.v, args, mode);
      }
      if (t.v === 'ans') {
        if (opts.ans === undefined) throw new CalcError('There is no previous answer yet.');
        return opts.ans;
      }
      const c = CONSTANTS.get(t.v);
      if (c !== undefined) return c;
      if (FUNCTION_NAMES.has(t.v)) throw new CalcError(`${t.v} needs brackets, like ${t.v}(30).`);
      throw new CalcError(`“${t.v}” isn’t a known constant or function.`);
    }
    if (t.v === '(') {
      pos++;
      const v = expr();
      expect(')');
      return v;
    }
    throw new CalcError(t.v === ')' ? 'There is a “)” without a matching “(”.' : `“${t.v}” is in the wrong place.`);
  };

  const value = expr();
  if (pos < toks.length) {
    const t = toks[pos]!;
    throw new CalcError(t.t === 'op' && t.v === ')' ? 'There is a “)” without a matching “(”.' : `Unexpected “${t.v}”.`);
  }
  if (Number.isNaN(value)) throw new CalcError('The answer is not a real number (for example, the square root or log of a negative number).');
  if (!Number.isFinite(value)) throw new CalcError('The answer is too large to show.');
  return value;
}

/** Up to 12 significant digits; scientific notation for very large or small numbers. */
export function formatNumber(x: number): string {
  if (x === 0) return '0';
  const ax = Math.abs(x);
  if (ax >= 1e15 || ax < 1e-9) {
    const [m, e] = x.toExponential(11).split('e');
    return `${String(Number(m))} × 10^${Number(e)}`;
  }
  return String(Number(x.toPrecision(12)));
}

const PREFIXES: Record<number, string> = { [-15]: 'f', [-12]: 'p', [-9]: 'n', [-6]: 'µ', [-3]: 'm', 0: '', 3: 'k', 6: 'M', 9: 'G', 12: 'T' };

/** Engineering notation: exponent a multiple of 3, with the SI prefix, e.g. 0.0047 → { mantissa: '4.7', exponent: -3, prefix: 'm' }. */
export function engineering(x: number): { mantissa: string; exponent: number; prefix: string | null } | null {
  if (x === 0 || !Number.isFinite(x)) return null;
  let exponent = Math.floor(Math.log10(Math.abs(x)) / 3) * 3;
  let m = Number((x / 10 ** exponent).toPrecision(10));
  // Rounding can carry to 1000 (999.99999999999 → 1000): move to the next group.
  if (Math.abs(m) >= 1000) {
    exponent += 3;
    m = Number((m / 1000).toPrecision(10));
  }
  return { mantissa: String(m), exponent, prefix: PREFIXES[exponent] ?? null };
}
