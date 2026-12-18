import { describe, expect, it } from 'vitest';
import { parseDecoderFn, solveDecoderFn } from '../src/decoderfn';

const run = (...a: Parameters<typeof parseDecoderFn>) => {
  const p = parseDecoderFn(...a);
  if (!p.values) throw new Error(p.error);
  return solveDecoderFn(p.values);
};

describe('Functions on a decoder', () => {
  it('a full adder on a 3-to-8 decoder: sum = Σ(1, 2, 4, 7), carry = Σ(3, 5, 6, 7)', () => {
    const r = run('3', '1 2 4 7; 3 5 6 7', '011');
    expect(r.outs.map((o) => o.expr)).toEqual(['F1 = D1 + D2 + D4 + D7', 'F2 = D3 + D5 + D6 + D7']);
    expect(r.lines).toEqual(['A′B′C′', 'A′B′C', 'A′BC′', 'A′BC', 'AB′C′', 'AB′C', 'ABC′', 'ABC']);
    expect(r.answer).toBe('A 3-to-8 decoder with 2 gates (8 gate inputs). Input ABC = 011 makes D3 high, so F1 = 0, F2 = 1.');
    expect(r.outs[0]!.note).toBe('F1 has 4 of the 8 minterms, so OR those 4 outputs.');
  });

  it('uses NOR of the missing outputs when a function has more than half the minterms', () => {
    const r = run('3', '0 1 2 3 5 6; 0,1,2,3,4,5,6; 7; 0 1 2 3 4 5 6 7', '111');
    expect(r.outs.map((o) => [o.gate, o.expr, o.inputs, o.value])).toEqual([
      ['NOR', 'F1 = (D4 + D7)′', 2, 0],
      ['NOT', 'F2 = D7′', 1, 0],
      ['wire', 'F3 = D7', 0, 1],
      ['one', 'F4 = 1', 0, 1],
    ]);
    expect(r.outs[0]!.note).toBe('F1 has 6 of the 8 minterms, more than half, so NOR the 2 outputs it leaves out.');
    expect(r.outs[1]!.note).toBe('F2 has every minterm but 7, so F2 is NOT D7: one inverter.');
    expect(r.outs[2]!.note).toBe('F3 has one minterm, so it is output D7 itself: no gate is needed.');
    expect(r.outs[3]!.note).toBe('F4 has every minterm, so it is always 1: no gate is needed.');
    expect(r.answer).toBe('A 3-to-8 decoder with 2 gates (3 gate inputs). Input ABC = 111 makes D7 high, so F1 = 0, F2 = 0, F3 = 1, F4 = 1.');
  });

  it('the gate circuit agrees with the truth table for every input, and never uses more than half the outputs', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 60; t++) {
      const n = 2 + Math.floor(rnd() * 3);
      const size = 2 ** n;
      const ms = Array.from({ length: size }, (_, k) => k).filter(() => rnd() < 0.5);
      if (!ms.length) ms.push(0);
      for (let x = 0; x < size; x++) {
        const r = solveDecoderFn({ n, functions: [ms], test: x });
        const o = r.outs[0]!;
        const high = o.uses.includes(x) ? 1 : 0; // the decoder output x is the only one high
        const circuit = o.gate === 'one' ? 1 : o.gate === 'OR' || o.gate === 'wire' ? high : 1 - high;
        expect(circuit).toBe(ms.includes(x) ? 1 : 0);
        expect(o.value).toBe(circuit);
        expect(o.uses.length * 2).toBeLessThanOrEqual(size);
      }
    }
  });

  it('a 4-to-16 decoder names its lines with four variables', () => {
    const r = run('4', '9', '1001');
    expect(r.lines[9]).toBe('AB′C′D');
    expect(r.answer).toBe('A 4-to-16 decoder with 0 gates (0 gate inputs). Input ABCD = 1001 makes D9 high, so F1 = 1.');
  });

  it('clear mistakes', () => {
    expect(parseDecoderFn('5', '1', '1').error).toBe('The decoder has 2, 3 or 4 inputs (a 2-to-4, 3-to-8 or 4-to-16 decoder).');
    expect(parseDecoderFn('3', ' ; 1', '000').error).toBe('Function F1 has no minterms. Give it at least one, or remove the extra semicolon.');
    expect(parseDecoderFn('3', '', '000').error).toBe('Type the minterms of at least one function, such as 1 2 4 7.');
    expect(parseDecoderFn('3', '1;2;3;4;5', '000').error).toBe('Use at most 4 functions, separated by semicolons.');
    expect(parseDecoderFn('3', '1 8', '000').error).toBe('"8" is not a minterm. Use whole numbers 0 to 7.');
    expect(parseDecoderFn('2', '1 x', '00').error).toBe('"x" is not a minterm. Use whole numbers 0 to 3.');
    expect(parseDecoderFn('3', '1; 2 2', '000').error).toBe('Minterm 2 is listed twice in F2.');
    expect(parseDecoderFn('3', '1', '10').error).toBe('The test input is 3 bits of 0s and 1s, such as 110.');
    expect(parseDecoderFn('3', '1 2;', '101').values?.functions).toEqual([[1, 2]]);
  });
});
