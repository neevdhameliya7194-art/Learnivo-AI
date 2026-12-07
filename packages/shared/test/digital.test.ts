import { describe, expect, it } from 'vitest';
import { boolTable, convertBase, fromTwosComplement, ieee754Single, kmapLayout, minimise, parseBoolExpr, parseMinterms, twosComplement, type BoolFunction } from '../src/digital';

const M = (ones: string, n: number, dc = '') => parseMinterms(ones, dc, n).fn!;
const E = (text: string) => parseBoolExpr(text).fn!;
/** The rows where a simplified answer is 1, read back through the expression parser. */
function onesOf(answer: string, vars: string[]): number[] {
  if (answer === '0') return [];
  if (answer === '1') return Array.from({ length: 1 << vars.length }, (_, i) => i);
  // Mention every variable so the table has the same width.
  const padded = `${answer} + (${vars.map((v) => `${v}${v}'`).join(' + ')})`;
  return parseBoolExpr(padded).fn!.ones;
}
function agrees(fn: BoolFunction) {
  const r = minimise(fn);
  for (const answer of [r.sop, r.pos]) {
    const got = onesOf(answer, fn.vars);
    // Must be 1 on every minterm and 0 on every zero; don't-cares may be either.
    expect(fn.ones.every((c) => got.includes(c))).toBe(true);
    expect(got.every((c) => fn.ones.includes(c) || fn.dontCares.includes(c))).toBe(true);
  }
  return r;
}

describe('parseBoolExpr', () => {
  it('reads AND by adjacency, postfix and prefix NOT, XOR and brackets', () => {
    expect(E("A'B + AB").ones).toEqual([1, 3]);
    expect(E('a.b').ones).toEqual([3]);
    expect(E('!A & B | A * !B').ones).toEqual([1, 2]);
    expect(E('A ^ B').ones).toEqual([1, 2]);
    expect(E("(A + B)'").ones).toEqual([0]);
    expect(E("(AB)'' C").ones).toEqual([7]);
    expect(E('A + 1').ones).toEqual([0, 1]);
    expect(E('X Z').vars).toEqual(['X', 'Z']);
    // AND binds tighter than XOR, XOR tighter than OR.
    expect(E('A + B ^ C D').ones).toEqual(E('A + (B ^ (CD))').ones);
  });
  it('explains mistakes', () => {
    expect(parseBoolExpr('').error).toMatch(/Write an expression/);
    expect(parseBoolExpr('A + ').error).toBe('The expression ends too early.');
    expect(parseBoolExpr('(A + B').error).toBe('A closing bracket ")" is missing.');
    expect(parseBoolExpr('A + B)').error).toBe('There is a ")" without a matching "(".');
    expect(parseBoolExpr('A # B').error).toMatch(/"#" is not understood/);
    expect(parseBoolExpr('A + B + C + D + E').error).toMatch(/at most 4 different variables/);
    expect(parseBoolExpr('1 + 0').error).toMatch(/at least one variable/);
    expect(parseBoolExpr('A + + B').error).toMatch(/where a variable was expected/);
  });
});

describe('parseMinterms', () => {
  it('reads plain lists and Σm(...) forms', () => {
    expect(M('Σm(0, 2, 5,7)', 3)).toEqual({ vars: ['A', 'B', 'C'], ones: [0, 2, 5, 7], dontCares: [] });
    expect(M('3 1 1', 2, 'd(0)')).toEqual({ vars: ['A', 'B'], ones: [1, 3], dontCares: [0] });
  });
  it('explains mistakes', () => {
    expect(parseMinterms('0, 9', '', 3).error).toBe('9 is too large: with 3 variables the minterms run from 0 to 7.');
    expect(parseMinterms('0, x', '', 3).error).toMatch(/whole numbers/);
    expect(parseMinterms('0, 1', '1', 3).error).toMatch(/both as a minterm and as a don't-care/);
  });
});

describe('minimise (textbook answers)', () => {
  it('Σm(0,2,5,7,8,10,13,15) = B\'D\' + BD, POS (B + D\')(B\' + D)', () => {
    const r = agrees(M('0,2,5,7,8,10,13,15', 4));
    expect(r.sop).toBe("B'D' + BD");
    expect(r.pos).toBe("(B + D')(B' + D)");
    expect(r.groups.map((g) => g.cells)).toEqual([[0, 2, 8, 10], [5, 7, 13, 15]]);
    expect(r.groups.every((g) => g.essential)).toBe(true);
    expect(r).toMatchObject({ literalsBefore: 32, literalsAfter: 4 });
  });
  it("uses don't-cares only when they help: Σm(1,3,7,11,15) + d(0,2,5) = A'B' + CD", () => {
    const r = agrees(M('1,3,7,11,15', 4, '0,2,5'));
    expect(r.sop).toBe("A'B' + CD");
    expect(r.steps.some((s) => /CD is essential: it is the only group that covers cell 11/.test(s))).toBe(true);
    expect(r.steps.some((s) => /Not needed.*A'D/.test(s))).toBe(true);
  });
  it('simplifies expressions', () => {
    expect(agrees(E("A'B + AB")).sop).toBe('B');
    expect(agrees(E("AB + A'C + BC")).sop).toBe("A'C + AB");
    expect(agrees(E('(A + B)(A + C)')).sop).toBe('A + BC');
    expect(agrees(E('(A + B)(A + C)')).pos).toBe('(A + B)(A + C)');
    expect(agrees(E('A ^ B')).sop).toBe("A'B + AB'");
    expect(agrees(E("A + A'B")).sop).toBe('A + B');
    expect(agrees(E("(A'B')'")).pos).toBe('(A + B)');
  });
  it('constants', () => {
    expect(minimise(E("A A'"))).toMatchObject({ sop: '0', pos: '0', groups: [] });
    expect(minimise(E("A + A'"))).toMatchObject({ sop: '1', pos: '1' });
    expect(minimise(M('0,1', 2, '2,3')).sop).toBe('1');
  });
  it('a cyclic map with no essential group still gets a 3-group answer', () => {
    const r = agrees(M('0,1,2,5,6,7', 3));
    expect(r.groups).toHaveLength(3);
    expect(r.literalsAfter).toBe(6);
    expect(r.steps.some((s) => /No group is essential/.test(s))).toBe(true);
  });
  it('is right for every 3-variable function and a spread of 4-variable ones', () => {
    for (let f = 0; f < 256; f++) agrees({ vars: ['A', 'B', 'C'], ones: Array.from({ length: 8 }, (_, i) => i).filter((i) => (f >> i) & 1), dontCares: [] });
    for (let f = 1; f < 65536; f += 97) {
      const ones = Array.from({ length: 16 }, (_, i) => i).filter((i) => (f >> i) & 1);
      const dc = Array.from({ length: 16 }, (_, i) => i).filter((i) => !ones.includes(i) && (f * 7 + i) % 5 === 0);
      agrees({ vars: ['A', 'B', 'C', 'D'], ones, dontCares: dc });
    }
  });
});

describe('kmapLayout and boolTable', () => {
  it('uses Gray-code order', () => {
    const k = kmapLayout(['A', 'B', 'C', 'D']);
    expect(k).toMatchObject({ rowVars: 'AB', colVars: 'CD', rowLabels: ['00', '01', '11', '10'], colLabels: ['00', '01', '11', '10'] });
    expect(k.cells).toEqual([[0, 1, 3, 2], [4, 5, 7, 6], [12, 13, 15, 14], [8, 9, 11, 10]]);
    expect(kmapLayout(['A', 'B', 'C']).cells).toEqual([[0, 1, 3, 2], [4, 5, 7, 6]]);
    expect(kmapLayout(['A', 'B'])).toMatchObject({ rowVars: 'A', colVars: 'B', cells: [[0, 1], [2, 3]] });
    expect(kmapLayout(['A'])).toMatchObject({ rowVars: 'A', colVars: '', cells: [[0], [1]] });
  });
  it('lists the truth table with X for don\'t-cares', () => {
    expect(boolTable(M('1', 2, '3'))).toEqual([{ inputs: '00', out: '0' }, { inputs: '01', out: '1' }, { inputs: '10', out: '0' }, { inputs: '11', out: 'X' }]);
  });
});

describe('convertBase', () => {
  const V = (t: string, from: 2 | 8 | 10 | 16, to: 2 | 8 | 10 | 16) => convertBase(t, from, to).result!;
  it('whole numbers', () => {
    expect(V('255', 10, 2).values).toEqual({ 2: '11111111', 8: '377', 10: '255', 16: 'FF' });
    expect(V('ff', 16, 10).values[10]).toBe('255');
    expect(V('0x1F', 16, 2).values[2]).toBe('11111');
    expect(V('0', 10, 2).values[2]).toBe('0');
    expect(V('13', 10, 2).steps[0]).toBe('Whole part to binary, dividing by 2 and keeping the remainders: 13 ÷ 2 = 6 remainder 1; 6 ÷ 2 = 3 remainder 0; 3 ÷ 2 = 1 remainder 1; 1 ÷ 2 = 0 remainder 1. Read the remainders from last to first: 1101.');
  });
  it('fractions, exact and repeating', () => {
    expect(V('1011.101', 2, 10).values[10]).toBe('11.625');
    expect(V('1011.101', 2, 10).steps[0]).toBe('To decimal, multiply each digit by its place value: 1×2^3 + 0×2^2 + 1×2^1 + 1×2^0 + 1×2^−1 + 0×2^−2 + 1×2^−3 = 11.625.');
    expect(V('25.375', 10, 2).values[2]).toBe('11001.011');
    expect(V('0.1', 10, 2).values[2]).toBe('0.000110011001…');
    expect(V('0.1', 10, 2).steps.some((s) => /it does not end/.test(s))).toBe(true);
    expect(V('A.8', 16, 8).values[8]).toBe('12.4');
    expect(V('.5', 10, 2).values[2]).toBe('0.1');
    expect(V('1101', 2, 16).steps.some((s) => /one hexadecimal digit is exactly 4 binary digits/.test(s))).toBe(true);
    expect(V('1101', 2, 16).steps.at(-1)).toBe('1101 in binary = D in hexadecimal.');
  });
  it('explains mistakes', () => {
    expect(convertBase('', 10, 2).error).toMatch(/Write a number/);
    expect(convertBase('102', 2, 10).error).toBe('2 is not a binary digit. Binary uses 0 to 1.');
    expect(convertBase('9', 8, 10).error).toBe('9 is not a octal digit. Octal uses 0 to 7.');
    expect(convertBase('-5', 10, 2).error).toMatch(/Write a decimal number/);
    expect(convertBase('1G', 16, 2).error).toMatch(/Write a hexadecimal number/);
    expect(convertBase('999999999999999999', 10, 2).error).toMatch(/too large/);
  });
});

describe("two's complement", () => {
  it('-37 in 8 bits is 1101 1011', () => {
    const r = twosComplement(-37, 8).result!;
    expect(r).toMatchObject({ bits: '1101 1011', hex: 'DB', onesComplement: '1101 1010', signMagnitude: '1010 0101', min: -128, max: 127 });
    expect(r.steps).toEqual(['Write +37 in 8 bits: 0010 0101.', "Invert every bit (one's complement): 1101 1010.", 'Add 1: 1101 1011.', 'Check: the leading bit is worth −128; adding the other set bits gives -37.']);
  });
  it('limits and other widths', () => {
    expect(twosComplement(-128, 8).result).toMatchObject({ bits: '1000 0000', onesComplement: null, signMagnitude: null });
    expect(twosComplement(127, 8).result!.bits).toBe('0111 1111');
    expect(twosComplement(128, 8).error).toBe('128 does not fit in 8 bits: the range is -128 to 127.');
    expect(twosComplement(-1, 16).result!.hex).toBe('FFFF');
    expect(twosComplement(-2147483648, 32).result!.hex).toBe('80000000');
    expect(twosComplement(-5, 4).result!.bits).toBe('1011');
    expect(twosComplement(1.5, 8).error).toMatch(/whole number/);
  });
  it('reads a pattern back', () => {
    expect(fromTwosComplement('1101 1011').value).toBe(-37);
    expect(fromTwosComplement('0111').value).toBe(7);
    expect(fromTwosComplement('1000').value).toBe(-8);
    expect(fromTwosComplement('12').error).toMatch(/only 0 and 1/);
    for (const v of [-128, -1, 0, 1, 99, 127]) expect(fromTwosComplement(twosComplement(v, 8).result!.bits).value).toBe(v);
  });
});

describe('IEEE 754 single precision', () => {
  it('-5.75 is C0B80000', () => {
    const r = ieee754Single(-5.75);
    expect(r).toMatchObject({ sign: '1', exponent: '10000001', mantissa: '01110000000000000000000', hex: 'C0B80000', exact: true, kind: 'normal' });
    expect(r.steps).toEqual(['Sign bit: 1 (negative).', '5.75 in binary is 101.11.', 'Move the point so one 1 is in front of it: 1.0111 × 2^2.', 'Exponent: 2 + 127 (the bias) = 129 = 10000001 in 8 bits.', 'Fraction: the digits after the point, padded to 23 bits (the leading 1 is not stored): 01110000000000000000000.']);
  });
  it('other values', () => {
    expect(ieee754Single(1).hex).toBe('3F800000');
    expect(ieee754Single(0.15625).hex).toBe('3E200000');
    const tenth = ieee754Single(0.1);
    expect(tenth).toMatchObject({ hex: '3DCCCCCD', exact: false });
    expect(tenth.steps.at(-1)).toMatch(/cannot be written exactly in 23 fraction bits/);
    expect(ieee754Single(0)).toMatchObject({ hex: '00000000', kind: 'zero' });
    expect(ieee754Single(1e-40).kind).toBe('subnormal');
    expect(ieee754Single(1e40)).toMatchObject({ kind: 'infinity', hex: '7F800000' });
    expect(ieee754Single(NaN).kind).toBe('nan');
  });
});
