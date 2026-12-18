import { describe, expect, it } from 'vitest';
import { cyclicMod, cyclicPolyText, parseCyclicCode, solveCyclicCode } from '../src/cycliccode';

const run = (...a: Parameters<typeof parseCyclicCode>) => {
  const p = parseCyclicCode(...a);
  if (!p.values) throw new Error(p.error);
  return solveCyclicCode(p.values);
};

describe('Cyclic codes', () => {
  it('textbook (7, 4) code with g(x) = x³ + x + 1: message 1001 gives 1001110', () => {
    const r = run('7', '1011', '1001', '');
    expect(r.k).toBe(4);
    expect(r.shifted).toBe('1001000');
    expect(r.parity).toBe('110');
    expect(r.codeword).toBe('1001110');
    expect(r.nonSystematic).toBe('1010011');
    expect(r.steps).toEqual([
      { value: '1001000', subtract: '1011000', result: '0010000' },
      { value: '0010000', subtract: '0010110', result: '0000110' },
    ]);
    expect(r.table.map((t) => t.syndrome)).toEqual(['101', '111', '110', '011', '100', '010', '001']);
    expect(r.dmin).toBe(3);
    expect(r.status).toBe('clean');
    expect(r.rotated).toBe('0011101');
    expect(r.answer).toBe('(7, 4) cyclic code with g(x) = x³ + x + 1. Systematic codeword: message 1001 followed by parity 110, the remainder of x³·m(x) ÷ g(x), giving 1001110. d_min = 3, so it detects 2 and corrects 1 bit error. Sent without errors, the syndrome is 000.');
  });

  it('corrects a single error from its syndrome', () => {
    const r = run('7', '1011', '1001', '1011110');
    expect(r.syndrome).toBe('110');
    expect(r.status).toBe('corrected');
    expect(r.flipBit).toBe(3);
    expect(r.decoded).toBe('1001110');
    expect(r.answer).toContain('Received 1011110: syndrome 110 matches a single error in bit 3 (the x⁴ term), so the decoder flips it to 1001110, message 1001.');
  });

  it('two errors are miscorrected by a d_min = 3 code, and only detected by a d_min = 4 code', () => {
    const a = run('7', '1011', '1001', '0101110');
    expect(a.status).toBe('corrected');
    expect(a.decodedWrong).toBe(true);
    expect(a.answer).toContain('That is wrong: 2 bits were flipped, more than the 1 this code can correct.');
    const b = run('7', '11101', '101', '0110011');
    expect(b.dmin).toBe(4);
    expect(b.errors).toBe(2);
    expect(b.status).toBe('detected');
    expect(b.answer).toContain('is not 0, so an error is detected, but no single-bit error gives this syndrome, so more than one bit is wrong; ask for the word again.');
  });

  it('an error pattern that is a codeword goes unnoticed; a d_min = 2 code only detects', () => {
    const a = run('7', '1011', '1001', '0011101'); // 1001110 XOR 1010011
    expect(a.syndrome).toBe('000');
    expect(a.answer).toContain('the error pattern 1010011 is itself a codeword, so the error goes unnoticed.');
    const b = run('6', '111', '1011', '101100');
    expect(b.dmin).toBe(2);
    expect(b.correct).toBe(0);
    expect(b.status).toBe('detected');
    expect(b.answer).toContain('with d_min = 2 the code cannot correct any error');
  });

  it('(15, 11) code with x⁴ + x + 1', () => {
    const r = run('15', '10011', '10110011101', '');
    expect(r.codeword).toBe('101100111011001');
    expect(r.dmin).toBe(3);
    expect(cyclicPolyText('10011')).toBe('x⁴ + x + 1');
  });

  it('agrees with plain definitions for every generator of every length up to 10', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const bits = (v: number, w: number) => v.toString(2).padStart(w, '0');
    const dist = (a: string, b: string) => [...a].filter((ch, i) => ch !== b[i]).length;
    let codes = 0;
    for (let n = 3; n <= 10; n++) {
      for (let g = 3; g < 2 ** n; g += 2) {
        const gs = g.toString(2);
        if (gs.length - 1 >= n || cyclicMod(2 ** n + 1, g) !== 0) continue;
        codes++;
        const k = n - (gs.length - 1);
        const words = new Set<string>();
        for (let m = 0; m < 2 ** k; m++) {
          const out = solveCyclicCode({ n, g: gs, msg: bits(m, k), received: '' });
          words.add(out.codeword);
          expect(out.codeword.slice(0, k)).toBe(bits(m, k));
          expect(cyclicMod(parseInt(out.codeword, 2), g)).toBe(0);
          expect(cyclicMod(parseInt(out.rotated, 2), g)).toBe(0);
          expect(cyclicMod(parseInt(out.nonSystematic, 2), g)).toBe(0);
        }
        // Systematic and non-systematic encodings give the same set of codewords, closed under rotation.
        const ns = new Set<string>();
        for (let m = 0; m < 2 ** k; m++) ns.add(solveCyclicCode({ n, g: gs, msg: bits(m, k), received: '' }).nonSystematic);
        expect([...ns].sort()).toEqual([...words].sort());
        const list = [...words];
        let dmin = n + 1;
        for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) dmin = Math.min(dmin, dist(list[i]!, list[j]!));
        const first = solveCyclicCode({ n, g: gs, msg: list[0]!.slice(0, k), received: '' });
        expect(first.dmin).toBe(list.length > 1 ? dmin : first.dmin);
        // Random received words: syndrome is that of the error pattern, and every single error is corrected when d_min ≥ 3.
        for (let t = 0; t < 4; t++) {
          const sent = list[Math.floor(rnd() * list.length)]!;
          const flip = Math.floor(rnd() * n);
          const recv = [...sent].map((ch, i) => (i === flip ? (ch === '1' ? '0' : '1') : ch)).join('');
          const out = solveCyclicCode({ n, g: gs, msg: sent.slice(0, k), received: recv });
          expect(out.syndrome).toBe(bits(cyclicMod(2 ** (n - 1 - flip), g), gs.length - 1));
          if (first.dmin >= 3) {
            expect(out.status).toBe('corrected');
            expect(out.flipBit).toBe(flip + 1);
            expect(out.decoded).toBe(sent);
          } else expect(out.status).not.toBe('corrected');
        }
      }
    }
    expect(codes).toBeGreaterThan(30);
  });

  it('clear mistakes', () => {
    expect(parseCyclicCode('2', '1011', '1001', '').error).toBe('The code length n is a whole number from 3 to 15.');
    expect(parseCyclicCode('16', '1011', '1001', '').error).toBe('The code length n is a whole number from 3 to 15.');
    expect(parseCyclicCode('7.5', '1011', '1001', '').error).toBe('The code length n is a whole number from 3 to 15.');
    expect(parseCyclicCode('7', '1010', '1001', '').error).toBe('The generator g(x) is a string of 0s and 1s, highest power first, that starts and ends with 1 (for example 1011 for x³ + x + 1).');
    expect(parseCyclicCode('7', '1x1', '1001', '').error).toBe('The generator g(x) is a string of 0s and 1s, highest power first, that starts and ends with 1 (for example 1011 for x³ + x + 1).');
    expect(parseCyclicCode('3', '1001', '1', '').error).toBe('The degree of g(x) must be less than n = 3, so that at least one message bit is left.');
    expect(parseCyclicCode('7', '111', '10010', '').error).toBe('g(x) = x² + x + 1 does not divide x⁷ + 1, so it does not generate a cyclic code of length 7. For n = 7 try 1011 or 1101.');
    expect(parseCyclicCode('7', '1011', '100', '').error).toBe('The message is k = n − deg g(x) = 4 bits of 0 and 1.');
    expect(parseCyclicCode('7', '1011', '1021', '').error).toBe('The message is k = n − deg g(x) = 4 bits of 0 and 1.');
    expect(parseCyclicCode('7', '1011', '1001', '101111').error).toBe('The received word is blank (sent without errors) or 7 bits of 0 and 1.');
    expect(parseCyclicCode(' 7 ', '10 11', '1 001', '1011 110').values).toEqual({ n: 7, g: '1011', msg: '1001', received: '1011110' });
  });
});
