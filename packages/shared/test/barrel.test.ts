import { describe, expect, it } from 'vitest';
import { barrelDirect, parseBarrel, solveBarrel, type BarrelMode } from '../src/barrel';

const run = (word: string, amount: string, mode: BarrelMode) => {
  const p = parseBarrel({ word, amount, mode });
  if (!p.values) throw new Error(p.error);
  return solveBarrel(p.values);
};

describe('Barrel shifter', () => {
  it('shifts right arithmetically through the stages for 1 and 4', () => {
    const r = run('10110011', '5', 'asr');
    expect(r.answer).toBe(
      'Arithmetic right by 5 (101 in binary, so the stages shifting by 1 and 4 are used): 10110011 → 11111101. An 8-bit barrel shifter needs 3 stages of 8 two-input multiplexers, 24 in all, and every shift passes through 3 multiplexer levels.',
    );
    expect(r.stages.map((s) => s.note)).toEqual([
      'Stage 1 (by 1): amount bit 0 is 1, so every multiplexer takes the input 1 place away, filling with copies of the sign bit 1: 10110011 → 11011001.',
      'Stage 2 (by 2): amount bit 1 is 0, so the word passes straight through: 11011001.',
      'Stage 3 (by 4): amount bit 2 is 1, so every multiplexer takes the input 4 places away, filling with copies of the sign bit 1: 11011001 → 11111101.',
    ]);
    expect(r.meaning).toBe('Signed (two’s complement): −77 ÷ 32 = −3, rounded down (towards −∞, not towards 0).');
    expect(r.lost.join('')).toBe('10011');
    expect([r.signedIn, r.signedOut, r.unsignedOut]).toEqual([-77, -3, 253]);
  });

  it('explains multiplication, overflow, division and rotation', () => {
    expect(run('00010110', '2', 'lsl').meaning).toBe('Unsigned: 22 × 4 = 88, multiplying by 2^2.');
    expect(run('00010110', '2', 'lsl').answer).toContain('(010 in binary, so only the stage shifting by 2 is used)');
    expect(run('10110011', '3', 'lsl').meaning).toBe('Unsigned: 179 × 8 = 1432 does not fit in 8 bits, so the result is 1432 mod 256 = 152.');
    expect(run('10110011', '5', 'lsr').meaning).toBe('Unsigned: 179 ÷ 32 = 5, rounded down.');
    expect(run('01000000', '3', 'asr').meaning).toBe('Signed (two’s complement): 64 ÷ 8 = 8, rounded down (towards −∞).');
    expect(run('1011', '3', 'rol').out.join('')).toBe('1101');
    expect(run('1011', '3', 'rol').meaning).toBe('A rotation keeps every bit, so it is not a multiplication or a division.');
    expect(run('1011', '0', 'ror').answer).toBe('Rotate right by 0 (00 in binary, so no stage shifts): 1011 → 1011. A 4-bit barrel shifter needs 2 stages of 4 two-input multiplexers, 8 in all, and every shift passes through 2 multiplexer levels.');
    expect(run('1011', '0', 'ror').meaning).toBe('A shift by 0 leaves the word unchanged.');
    expect(run('1110000010100001', '9', 'ror').out.join('')).toBe('0101000011110000');
    expect(run('1110000010100001', '9', 'ror').muxes).toBe(64);
  });

  it('records where every output bit came from', () => {
    const r = run('1011', '1', 'ror');
    expect(r.stages[0]!.from).toEqual([3, 0, 1, 2]);
    expect(run('1011', '1', 'lsl').stages[0]!.from).toEqual([1, 2, 3, -1]);
    expect(run('1011', '1', 'asr').stages[0]!.out).toEqual([1, 1, 0, 1]);
    expect(r.stages[1]!.from).toEqual([0, 1, 2, 3]);
  });

  it('agrees with shifting the integer directly for every word, amount and mode of 4 and 8 bits, and random 16-bit words', () => {
    const modes: BarrelMode[] = ['lsl', 'lsr', 'asr', 'rol', 'ror'];
    for (const n of [4, 8])
      for (let v = 0; v < 2 ** n; v++)
        for (let a = 0; a < n; a++)
          for (const m of modes) {
            const w = v.toString(2).padStart(n, '0');
            expect(run(w, String(a), m).out.join(''), `${w} ${m} ${a}`).toBe(barrelDirect([...w].map(Number), a, m).join(''));
          }
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648), seed / 2147483648);
    for (let t = 0; t < 500; t++) {
      const w = Array.from({ length: 16 }, () => (rnd() < 0.5 ? '1' : '0')).join('');
      const a = Math.floor(rnd() * 16);
      const m = modes[Math.floor(rnd() * 5)]!;
      const r = run(w, String(a), m);
      expect(r.out.join('')).toBe(barrelDirect([...w].map(Number), a, m).join(''));
      // A rotation by a then by n − a gives the word back.
      if (m === 'rol') expect(run(r.out.join(''), String((16 - a) % 16), 'rol').out.join('')).toBe(w);
    }
  });

  it('explains every mistake', () => {
    const e = (word: string, amount = '1') => parseBarrel({ word, amount, mode: 'lsl' }).error;
    expect(e('')).toBe('Type the word in binary, such as 10110011.');
    expect(e('10201')).toBe('The word may contain only 0s and 1s.');
    expect(e('101')).toBe('Use a word of 4, 8 or 16 bits (this one has 3).');
    expect(e('1011', '-1')).toBe('The shift amount must be a whole number.');
    expect(e('1011', '4')).toBe('A 4-bit barrel shifter shifts by 0 to 3.');
    expect(parseBarrel({ word: '1011 0011', amount: '2', mode: 'ror' }).values!.bits).toHaveLength(8);
  });
});
