import { describe, expect, it } from 'vitest';
import { CalcError, calculate, engineering, formatNumber } from '../src/calc';

const ev = (s: string, mode: 'deg' | 'rad' = 'deg', ans?: number) => calculate(s, { mode, ans });

describe('calculate', () => {
  it('follows operator precedence and associativity', () => {
    expect(ev('2 + 3 * 4')).toBe(14);
    expect(ev('(2 + 3) * 4')).toBe(20);
    expect(ev('2^3^2')).toBe(512);
    expect(ev('-2^2')).toBe(-4);
    expect(ev('2^-1')).toBe(0.5);
    expect(ev('10 - 4 - 3')).toBe(3);
    expect(ev('100 / 10 / 5')).toBe(2);
  });

  it('multiplies implicitly', () => {
    expect(ev('2pi')).toBeCloseTo(2 * Math.PI, 12);
    expect(ev('3(4)')).toBe(12);
    expect(ev('(1+2)(3+4)')).toBe(21);
    expect(ev('2 sqrt(9)')).toBe(6);
  });

  it('reads numbers with exponents and separators, and typographic symbols', () => {
    expect(ev('1.5e3')).toBe(1500);
    expect(ev('2E-3')).toBe(0.002);
    expect(ev('.5')).toBe(0.5);
    expect(ev('1_000')).toBe(1000);
    expect(ev('6 × 7 ÷ 2 − 1')).toBe(20);
    expect(ev('√(16) + 3²')).toBe(13);
    expect(ev('2e')).toBeCloseTo(2 * Math.E, 12);
  });

  it('handles degrees and radians, with exact special angles', () => {
    expect(ev('sin(30)')).toBeCloseTo(0.5, 14);
    expect(ev('sin(180)')).toBe(0);
    expect(ev('cos(90)')).toBe(0);
    expect(ev('sin(pi/2)', 'rad')).toBe(1);
    expect(ev('asin(1)')).toBeCloseTo(90, 12);
    expect(ev('atan(1)', 'rad')).toBeCloseTo(Math.PI / 4, 14);
    expect(() => ev('tan(90)')).toThrow(/undefined/);
    expect(() => ev('tan(-270)')).toThrow(/undefined/);
  });

  it('computes factorials, combinations and number theory', () => {
    expect(ev('5!')).toBe(120);
    expect(ev('0!')).toBe(1);
    expect(ev('3!!')).toBe(720);
    expect(ev('nCr(5, 2)')).toBe(10);
    expect(ev('nCr(52, 5)')).toBe(2_598_960);
    expect(ev('nPr(5, 2)')).toBe(20);
    expect(ev('nCr(3, 5)')).toBe(0);
    expect(ev('gcd(84, 36)')).toBe(12);
    expect(ev('lcm(4, 6)')).toBe(12);
    expect(() => ev('2.5!')).toThrow(CalcError);
    expect(() => ev('nCr(5.5, 2)')).toThrow(/whole numbers/);
  });

  it('supports logs, roots, percent and multi-argument functions', () => {
    expect(ev('log(1000)')).toBeCloseTo(3, 14);
    expect(ev('ln(e)')).toBe(1);
    expect(ev('log2(1024)')).toBe(10);
    expect(ev('logb(81, 3)')).toBeCloseTo(4, 12);
    expect(ev('root(-8, 3)')).toBeCloseTo(-2, 14);
    expect(ev('root(16, 4)')).toBe(2);
    expect(ev('50%')).toBe(0.5);
    expect(ev('max(3, 9, 4)')).toBe(9);
    expect(ev('hypot(3, 4)')).toBe(5);
  });

  it('knows physical constants and the previous answer', () => {
    expect(ev('c')).toBe(299_792_458);
    expect(ev('h c / (500e-9)')).toBeCloseTo(3.9728917e-19, 25);
    expect(ev('ans * 2', 'deg', 21)).toBe(42);
    expect(() => ev('ans')).toThrow(/no previous answer/);
  });

  it('explains errors in plain language', () => {
    expect(() => ev('')).toThrow(/Type an expression/);
    expect(() => ev('1/0')).toThrow(/Division by zero/);
    expect(() => ev('(1+2')).toThrow(/closing bracket/);
    expect(() => ev('1+2)')).toThrow(/without a matching/);
    expect(() => ev('sqrt(-1)')).toThrow(/not a real number/);
    expect(() => ev('foo(2)')).toThrow(/no function called/);
    expect(() => ev('xyz')).toThrow(/isn’t a known/);
    expect(() => ev('sin 30')).toThrow(/needs brackets/);
    expect(() => ev('2 $ 3')).toThrow(/isn’t something/);
    expect(() => ev('1 +')).toThrow(/ends too early/);
    expect(() => ev('10^400')).toThrow(/too large/);
    expect(() => ev('sin(1, 2)')).toThrow(/one value/);
  });

  it('never runs code and bounds input size and nesting', () => {
    expect(() => ev('constructor')).toThrow(CalcError);
    expect(() => ev('alert(1)')).toThrow(/no function called/);
    expect(() => ev('1+'.repeat(200) + '1')).toThrow(/under 300/);
    expect(() => ev('('.repeat(100) + '1' + ')'.repeat(100))).toThrow(/nested too deeply/);
  });
});

describe('formatting', () => {
  it('shows 12 significant digits and switches to powers of ten at the extremes', () => {
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
    expect(formatNumber(1 / 3)).toBe('0.333333333333');
    expect(formatNumber(-42)).toBe('-42');
    expect(formatNumber(6.02214076e23)).toBe('6.02214076 × 10^23');
    expect(formatNumber(1.602176634e-19)).toBe('1.602176634 × 10^-19');
    expect(formatNumber(0)).toBe('0');
  });

  it('gives engineering notation with SI prefixes', () => {
    expect(engineering(0.0047)).toEqual({ mantissa: '4.7', exponent: -3, prefix: 'm' });
    expect(engineering(47_000)).toEqual({ mantissa: '47', exponent: 3, prefix: 'k' });
    expect(engineering(-2.2e-6)).toEqual({ mantissa: '-2.2', exponent: -6, prefix: 'µ' });
    expect(engineering(999.99999999999)).toEqual({ mantissa: '1', exponent: 3, prefix: 'k' });
    expect(engineering(5)).toEqual({ mantissa: '5', exponent: 0, prefix: '' });
    expect(engineering(1e30)?.prefix).toBeNull();
    expect(engineering(0)).toBeNull();
  });
});
