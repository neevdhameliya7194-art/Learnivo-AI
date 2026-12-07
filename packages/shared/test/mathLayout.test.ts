import { describe, expect, it } from 'vitest';
import { isTallMath, notePreview, latexToSpeech, MAX_MATH_LENGTH, MathParseError, mathHeight, parseMath, type MathNode } from '../src';

/** Compact text form of a layout tree, to keep expectations readable. */
function show(n: MathNode): string {
  switch (n.t) {
    case 'row':
      return n.items.map(show).join(' ');
    case 'sym':
      return n.bold ? `*${n.text}*` : n.text;
    case 'space':
      return '_';
    case 'frac':
      return `frac(${show(n.num)} | ${show(n.den)})`;
    case 'binom':
      return `binom(${show(n.top)} | ${show(n.bottom)})`;
    case 'sqrt':
      return n.index ? `root[${show(n.index)}](${show(n.body)})` : `sqrt(${show(n.body)})`;
    case 'scripts':
      return `${show(n.base)}${n.sub ? `_{${show(n.sub)}}` : ''}${n.sup ? `^{${show(n.sup)}}` : ''}`;
    case 'bigop':
      return `${n.op}${n.limits ? '!' : ''}${n.sub ? `_{${show(n.sub)}}` : ''}${n.sup ? `^{${show(n.sup)}}` : ''}`;
    case 'fenced':
      return `${n.open}<${show(n.body)}>${n.close}`;
    case 'accent':
      return `${n.mark}(${show(n.body)})`;
    case 'grid':
      return `${n.kind}${n.open}${n.rows.map((r) => r.map(show).join(' & ')).join(' ; ')}${n.close}`;
  }
}

const lay = (tex: string) => show(parseMath(tex));

describe('maths layout', () => {
  it('stacks fractions, raises powers and lowers subscripts', () => {
    expect(lay(String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`)).toBe('x = frac(− b ± sqrt(b^{2} − 4 a c) | 2 a)');
    expect(lay('x_i^2 + y_{n+1}')).toBe('x_{i}^{2} + y_{n + 1}');
    expect(lay(String.raw`e^{i\pi} + 1 = 0`)).toBe('e^{i π} + 1 = 0');
    expect(lay("f'(x)")).toBe('f ′ ( x )');
    expect(lay(String.raw`\sqrt[3]{27} = 3.0`)).toBe('root[3](27) = 3.0');
  });

  it('puts limits above and below sums, but beside integrals', () => {
    expect(lay(String.raw`\sum_{i=1}^{n} i = \frac{n(n+1)}{2}`)).toBe('Σ!_{i = 1}^{n} i = frac(n ( n + 1 ) | 2)');
    expect(lay(String.raw`\int_0^\infty e^{-x}\,dx`)).toBe('∫_{0}^{∞} e^{− x} _ d x');
    expect(lay(String.raw`\lim_{x \to 0} \frac{\sin x}{x}`)).toBe('lim!_{x → 0} frac(sin x | x)');
  });

  it('draws matrices, determinants, cases and aligned working', () => {
    expect(lay(String.raw`\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}`)).toBe('matrix[1 & 2 ; 3 & 4]');
    expect(lay(String.raw`\begin{vmatrix} a & b \\ c & d \end{vmatrix}`)).toBe('matrix|a & b ; c & d|');
    expect(lay(String.raw`\begin{pmatrix} x \\ y \\ \end{pmatrix}`)).toBe('matrix(x ; y)'); // trailing \\ adds no row
    expect(lay(String.raw`f(x) = \begin{cases} 1 & \text{if } x > 0 \\ 0 & \text{otherwise} \end{cases}`)).toBe('f ( x ) = cases{1 & if  x > 0 ; 0 & otherwise');
    const al = parseMath(String.raw`\begin{aligned} a &= b + c \\ &= d \end{aligned}`);
    expect(show(al)).toBe('linesa & = b + c ;  & = d');
    expect(al.t === 'grid' && al.align).toEqual(['right', 'left']);
    expect(lay(String.raw`\begin{array}{cc} 1 & 0 \\ 0 & 1 \end{array}`)).toBe('matrix1 & 0 ; 0 & 1');
  });

  it('stretches \\left…\\right brackets and keeps accents, fonts and units', () => {
    expect(lay(String.raw`\left( \frac{a}{b} \right)^2`)).toBe('(<frac(a | b)>)^{2}');
    expect(lay(String.raw`\left. \frac{dy}{dx} \right|_{x=0}`)).toBe('<frac(d y | d x)>|_{x = 0}');
    expect(lay(String.raw`\vec{F} = m\vec{a}`)).toBe('vec(F) = m vec(a)');
    expect(lay(String.raw`\mathbf{v} \in \mathbb{R}^n`)).toBe('*v* ∈ ℝ^{n}');
    expect(lay(String.raw`V = IR = 2\,\text{A} \times 5\,\Omega`)).toBe('V = I R = 2 _ A × 5 _ Ω');
    expect(lay(String.raw`\binom{n}{k}`)).toBe('binom(n | k)');
    expect(lay(String.raw`a \equiv b \pmod{m}`)).toBe('a ≡ b _ ( mod _ m )');
  });

  it('treats a leading sign as unary and a sign between terms as an operator', () => {
    const kinds = (tex: string) => {
      const n = parseMath(tex);
      return (n.t === 'row' ? n.items : [n]).map((x) => (x.t === 'sym' ? x.kind : x.t));
    };
    expect(kinds('-b + c')).toEqual(['other', 'ident', 'op', 'ident']);
    expect(kinds('x = -2')).toEqual(['ident', 'rel', 'other', 'num']);
    expect(kinds('(-1)')).toEqual(['open', 'other', 'num', 'close']);
  });

  it('never drops what it does not know, and survives broken input', () => {
    expect(lay(String.raw`\weird{x} + 1`)).toBe('\\weird x + 1');
    for (const bad of [String.raw`\frac{a`, String.raw`x^`, String.raw`\left( x`, String.raw`\begin{bmatrix} 1 & 2`, '}}}{{{', String.raw`\sqrt[`, String.raw`\right)`, '_', '^^']) {
      expect(() => parseMath(bad)).not.toThrow();
    }
    expect(lay(String.raw`\frac{a`)).toBe('frac(a | )');
  });

  it('refuses formulas that are too long or too deep, so the caller shows text', () => {
    expect(() => parseMath('x+'.repeat(MAX_MATH_LENGTH))).toThrow(MathParseError);
    expect(() => parseMath('{'.repeat(200) + 'x' + '}'.repeat(200))).toThrow(MathParseError);
    expect(() => parseMath(String.raw`\frac{`.repeat(60))).toThrow(MathParseError);
    expect(latexToSpeech('{'.repeat(200))).toBe('{'.repeat(200));
  });

  it('knows which formulas need more than one line of height', () => {
    expect(isTallMath(parseMath('x^2 + y_1'))).toBe(false);
    expect(isTallMath(parseMath(String.raw`O(n \log n)`))).toBe(false);
    expect(isTallMath(parseMath(String.raw`\sqrt{x}`))).toBe(false);
    expect(isTallMath(parseMath(String.raw`\frac{1}{2}`))).toBe(true);
    expect(isTallMath(parseMath(String.raw`\sum_{i=1}^n i`))).toBe(true);
    expect(isTallMath(parseMath(String.raw`\begin{pmatrix} x \\ y \end{pmatrix}`))).toBe(true);
    expect(mathHeight(parseMath(String.raw`\frac{\frac{a}{b}}{c}`))).toBeGreaterThan(mathHeight(parseMath(String.raw`\frac{a}{b}`)));
  });
});

describe('maths for screen readers', () => {
  it('reads formulas the way a teacher would say them', () => {
    expect(latexToSpeech(String.raw`\frac{a}{b}`)).toBe('a over b');
    expect(latexToSpeech('x^2 + y^3 = z^n')).toBe('x squared plus y cubed equals z to the power n');
    expect(latexToSpeech(String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`)).toBe(
      'x equals the fraction minus b plus or minus the square root of b squared minus 4 a c, end root, over 2 a, end fraction',
    );
    expect(latexToSpeech(String.raw`\sum_{i=1}^{n} i`)).toBe('the sum from i equals 1 to n, of i');
    expect(latexToSpeech(String.raw`\lim_{x \to 0} \frac{\sin x}{x} = 1`)).toBe('the limit as x tends to 0, of the fraction sin x, over x, end fraction equals 1');
    expect(latexToSpeech(String.raw`\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}`)).toBe('2 by 2 matrix: row 1: 1, 2; row 2: 3, 4; end matrix');
    expect(latexToSpeech(String.raw`\left| x \right| \geq 0`)).toBe('the absolute value of x, end absolute value is greater than or equal to 0');
    expect(latexToSpeech(String.raw`\alpha \leq \beta`)).toBe('alpha is less than or equal to beta');
    expect(latexToSpeech('A^T x_i')).toBe('A transpose x sub i');
  });
});

describe('note previews', () => {
  it('show formulas as readable text and drop Markdown marks', () => {
    expect(notePreview(String.raw`# Formulas

$$x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}$$

- **Mean**: $\bar{x}$ of all readings`)).toBe('Formulas x = (-b ± √(b² - 4ac))/2a Mean: x̄ of all readings');
    expect(notePreview('a'.repeat(300))).toHaveLength(180);
  });
});
