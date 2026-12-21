import { describe, expect, it } from 'vitest';
import { parseDabble, solveDabble, toBcd } from '../src/dabble';

const run = (t: string) => {
  const p = parseDabble(t);
  if (!p.values) throw new Error(p.error);
  return solveDabble(p.values);
};

describe('Double dabble (binary to BCD)', () => {
  it('converts 255 with the textbook corrections', () => {
    const r = run('11111111');
    expect(r.value).toBe(255);
    expect(r.digitCount).toBe(3);
    expect(r.bcd).toBe('0010 0101 0101');
    expect(r.rows.filter((x) => x.action === 'shift')).toHaveLength(8);
    // After 3 shifts the ones digit is 111 = 7, so 3 is added before shift 4.
    const first = r.rows.find((x) => x.action === 'add')!;
    expect(first.shift).toBe(4);
    expect(first.note).toBe('Before shift 4: the ones digit was 7 (5 or more), so add 3 → 1010.');
    expect(r.answer).toBe(`11111111 (255) becomes BCD 0010 0101 0101 after 8 shifts and ${r.corrections} add-3 corrections.`);
  });

  it('matches the decimal digits for every 12-bit number and some 16-bit ones', () => {
    for (let v = 0; v < 4096; v++) {
      const bits = v.toString(2).padStart(12, '0');
      expect(solveDabble({ bits }).bcd).toBe(toBcd(v, 4));
    }
    for (const v of [9999, 10000, 12345, 40000, 65535]) {
      const r = solveDabble({ bits: v.toString(2).padStart(16, '0') });
      expect(r.bcd).toBe(toBcd(v, 5));
      expect(r.rows.at(-1)!.digits.every((d) => d <= 9)).toBe(true);
    }
  });

  it('never leaves a digit above 9 after a shift and only corrects digits of 5 or more', () => {
    const r = run('1011010011');
    for (const row of r.rows) {
      if (row.action === 'shift') expect(row.digits.every((d) => d <= 9)).toBe(true);
      else expect(row.added.every((i) => row.digits[i]! >= 8 && row.digits[i]! <= 12)).toBe(true);
    }
    expect(r.bcd).toBe(toBcd(723, 4));
  });

  it('handles small numbers with no correction', () => {
    const r = run('0100');
    expect(r.answer).toBe('0100 (4) becomes BCD 0000 0100 after 4 shifts and 0 add-3 corrections.');
    expect(run('1').answer).toBe('1 (1) becomes BCD 0001 after 1 shift and 0 add-3 corrections.');
    expect(run('1010').corrections).toBe(1);
  });

  it('ignores spaces and underscores', () => {
    expect(run('1111 1111').value).toBe(255);
    expect(run('1_0000').value).toBe(16);
  });

  it('rejects bad input', () => {
    expect(parseDabble(' ').error).toBe('Type a binary number, such as 11111111.');
    expect(parseDabble('1021').error).toBe('Use only the digits 0 and 1.');
    expect(parseDabble('1'.repeat(17)).error).toBe('Use at most 16 bits.');
  });
});
