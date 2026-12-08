import { describe, expect, it } from 'vitest';
import { parseSecond, solveSecond, stepResponse, type SecondMode } from '../src/secondorder';

const blank = { a: '', b: '', c: '', zeta: '', wn: '', gain: '' };
const run = (mode: SecondMode, over: Partial<typeof blank>) => solveSecond(parseSecond(mode, { ...blank, ...over }).input!);
const get = (r: ReturnType<typeof run>, id: string) => r.lines.find((l) => l.id === id)!;

describe('second-order step response', () => {
  it('the textbook case 25/(s² + 6s + 25)', () => {
    const p = parseSecond('coeff', { ...blank, a: '6', b: '25', c: '25' }).input!;
    expect(p.wn).toBe(5);
    expect(p.zeta).toBeCloseTo(0.6, 12);
    expect(p.from).toEqual(['Compare s² + 6s + 25 with s² + 2ζωn·s + ωn².', 'ωn² = 25, so ωn = 5 rad/s.', '2ζωn = 6, so ζ = 6/(2 × 5) = 0.6.', 'DC gain K = numerator/ωn² = 25/25 = 1.']);
    const r = solveSecond(p);
    expect(r.kind).toBe('underdamped');
    expect(r.polesText).toBe('Complex poles: s = −ζωn ± jωd = −3 ± j4');
    expect(get(r, 'wd').text).toBe('4 rad/s');
    expect(get(r, 'tp').text).toBe('0.7854 s');
    expect(get(r, 'mp').text).toBe('9.478%');
    expect(get(r, 'tr').value).toBeCloseTo((Math.PI - Math.acos(0.6)) / 4, 12);
    expect(get(r, 'tr').text).toBe('0.55357 s');
    expect(get(r, 'ts2').text).toBe('1.3333 s');
    expect(get(r, 'ts5').text).toBe('1 s');
    expect(get(r, 'peak').text).toBe('1.0948');
    expect(r.finalText).toBe('Final value for a unit step = K = 1');
  });
  it('undamped, critically damped and overdamped systems', () => {
    const u = run('zeta', { zeta: '0', wn: '2', gain: '3' });
    expect(u.kind).toBe('undamped');
    expect(u.polesText).toBe('Poles on the imaginary axis: s = ±j2');
    expect(u.finalText).toBe('The output swings between 0 and 6 for ever, about the value 3');
    const c = run('coeff', { a: '10', b: '25', c: '50' });
    expect(c.kind).toBe('critical');
    expect(c.polesText).toBe('Two equal real poles: s = −5, −5');
    expect(get(c, 'ts2').text).toBe('1.1668 s');
    expect(c.finalText).toBe('Final value for a unit step = K = 2');
    const o = run('coeff', { a: '11', b: '10', c: '10' });
    expect(o.kind).toBe('overdamped');
    expect(o.polesText).toBe('Two real poles: s = −ωn(ζ ∓ √(ζ² − 1)) = −1, −10');
    expect(get(o, 'ts2').text).toBe('4 s');
    expect(o.note).toContain('the other is at least 5 times faster');
    expect(run('zeta', { zeta: '1.1', wn: '2' }).note).toContain('rough estimate because the two poles are close');
  });
  it('reading mistakes', () => {
    const p = (mode: SecondMode, over: Partial<typeof blank>) => parseSecond(mode, { ...blank, a: '6', b: '25', c: '25', zeta: '0.5', wn: '5', ...over }).error;
    expect(p('coeff', { a: '-1' })).toContain('A negative value means an unstable system.');
    expect(p('coeff', { a: '' })).toContain('coefficient of s');
    expect(p('coeff', { b: '0' })).toBe('Type the constant term of the denominator as a positive number, like 25.');
    expect(p('coeff', { c: '0' })).toBe('Type the numerator as a number that is not 0, like 25.');
    expect(p('zeta', { zeta: 'x' })).toContain('damping ratio');
    expect(p('zeta', { wn: '0' })).toContain('natural frequency');
    expect(p('zeta', { gain: '0' })).toContain('gain K');
    expect(p('zeta', { gain: '' })).toBeUndefined();
    expect(p('zeta', { a: 'ignored' })).toBeUndefined();
  });
  it('the formulas agree with the response itself, for random underdamped systems', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const input = { zeta: 0.05 + rnd() * 0.9, wn: 0.5 + rnd() * 20, gain: 0.5 + rnd() * 4, from: [] };
      const r = solveSecond(input);
      const tp = get(r, 'tp').value;
      const tr = get(r, 'tr').value;
      // The peak is where the formula says, at the height it says, and is a maximum.
      expect(stepResponse(input, tp)).toBeCloseTo(get(r, 'peak').value, 9);
      expect(stepResponse(input, tp)).toBeGreaterThan(stepResponse(input, tp * 0.99));
      expect(stepResponse(input, tp)).toBeGreaterThan(stepResponse(input, tp * 1.01));
      // The response first reaches its final value at the rise time.
      expect(stepResponse(input, tr)).toBeCloseTo(input.gain, 9);
      expect(stepResponse(input, tr * 0.98)).toBeLessThan(input.gain);
      // Overshoot is (peak − final)/final.
      expect(get(r, 'mp').value).toBeCloseTo(((get(r, 'peak').value - input.gain) / input.gain) * 100, 9);
      // The envelope has fallen to e⁻⁴ ≈ 1.8% of its start at the 2% settling time.
      expect(Math.exp(-input.zeta * input.wn * get(r, 'ts2').value)).toBeCloseTo(Math.exp(-4), 12);
    }
  });
  it('the closed-form response satisfies the differential equation (checked by Runge–Kutta) in every damping case', () => {
    for (const [zeta, wn, gain] of [[0, 3, 2], [0.2, 4, 1], [0.7, 2, 5], [1, 3, 1.5], [1.5, 2, 1], [4, 6, 0.5]] as const) {
      const input = { zeta, wn, gain, from: [] };
      // y'' + 2ζωn·y' + ωn²·y = K·ωn², y(0) = y'(0) = 0.
      const f = (y: number, v: number) => gain * wn * wn - 2 * zeta * wn * v - wn * wn * y;
      let y = 0;
      let v = 0;
      const h = 0.0005;
      for (let i = 1; i <= 8000; i++) {
        const k1y = v, k1v = f(y, v);
        const k2y = v + (h / 2) * k1v, k2v = f(y + (h / 2) * k1y, v + (h / 2) * k1v);
        const k3y = v + (h / 2) * k2v, k3v = f(y + (h / 2) * k2y, v + (h / 2) * k2v);
        const k4y = v + h * k3v, k4v = f(y + h * k3y, v + h * k3v);
        y += (h / 6) * (k1y + 2 * k2y + 2 * k3y + k4y);
        v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
        if (i % 1000 === 0) expect(stepResponse(input, i * h)).toBeCloseTo(y, 7);
      }
    }
    // Critical damping: the quoted settling constants solve (1 + x)e^(−x) = 0.02 and 0.05.
    const c = solveSecond({ zeta: 1, wn: 2, gain: 1, from: [] });
    expect(1 - stepResponse(c.input, get(c, 'ts2').value)).toBeCloseTo(0.02, 4);
    expect(1 - stepResponse(c.input, get(c, 'ts5').value)).toBeCloseTo(0.05, 4);
  });
});
