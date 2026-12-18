import { describe, expect, it } from 'vitest';
import { destuffBytes, parseByteStuff, solveByteStuff } from '../src/bytestuff';

const run = (...a: Parameters<typeof parseByteStuff>) => {
  const p = parseByteStuff(...a);
  if (!p.values) throw new Error(p.error);
  return solveByteStuff(p.values);
};

describe('Byte stuffing', () => {
  it('PPP escapes 7E and 7D with XOR 20 (RFC 1662)', () => {
    const r = run('41 7E 42 7D 43', 'ppp');
    expect(r.body).toEqual(['41', '7D', '5E', '42', '7D', '5D', '43']);
    expect(r.frame.join(' ')).toBe('7E 41 7D 5E 42 7D 5D 43 7E');
    expect(r.added).toEqual([1, 4]);
    expect(r.rows[1]!.note).toBe('7E looks like the flag, so send 7D then 7E XOR 20 = 5E.');
    expect(r.rows[3]!.note).toBe('7D looks like the escape byte, so send 7D then 7D XOR 20 = 5D.');
    expect(r.rows[0]!.note).toBe('41 is ordinary data, sent as it is.');
    expect(r.answer).toBe('The frame is 7E 41 7D 5E 42 7D 5D 43 7E: 9 bytes for 5 data bytes, 2 escape bytes added (40% overhead).');
    expect(r.recovered).toEqual(['41', '7E', '42', '7D', '43']);
    expect(r.worstFrame).toBe(12);
  });

  it('textbook stuffing puts the escape in front and keeps the byte', () => {
    const r = run('7d 7e 7e', 'textbook');
    expect(r.frame.join(' ')).toBe('7E 7D 7D 7D 7E 7D 7E 7E');
    expect(r.rows[0]!.note).toBe('7D looks like the escape byte, so put the escape byte 7D in front of it.');
    expect(r.answer).toBe('The frame is 7E 7D 7D 7D 7E 7D 7E 7E: 8 bytes for 3 data bytes, 3 escape bytes added (100% overhead).');
    expect(r.frame.length).toBe(r.worstFrame);
  });

  it('no special bytes means no overhead, and one in three gives 33.33%', () => {
    expect(run('0x01, 0x02', 'ppp').answer).toBe('The frame is 7E 01 02 7E: 4 bytes for 2 data bytes, 0 escape bytes added (0% overhead).');
    expect(run('7E 00 00', 'ppp').answer).toContain('1 escape byte added (33.33% overhead)');
    expect(run('5', 'ppp').answer).toBe('The frame is 7E 05 7E: 3 bytes for 1 data byte, 0 escape bytes added (0% overhead).');
  });

  it('the receiver always recovers the data, and no flag appears inside the frame', () => {
    let seed = 11;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (const mode of ['ppp', 'textbook'] as const) {
      for (let t = 0; t < 200; t++) {
        const bytes = Array.from({ length: 1 + Math.floor(rnd() * 24) }, () => (rnd() < 0.3 ? (rnd() < 0.5 ? 0x7e : 0x7d) : Math.floor(rnd() * 256)));
        const r = solveByteStuff({ bytes, mode });
        expect(r.recovered).toEqual(bytes.map((b) => b.toString(16).toUpperCase().padStart(2, '0')));
        if (mode === 'ppp') expect(r.body).not.toContain('7E');
        const specials = bytes.filter((b) => b === 0x7e || b === 0x7d).length;
        expect(r.inserted).toBe(specials);
        expect(r.body.length).toBe(bytes.length + specials);
        // Brute-force check: no 7E is ever sent unescaped.
        r.body.forEach((h, i) => {
          if (h === '7E') expect(r.body[i - 1]).toBe('7D');
        });
      }
    }
  });

  it('the receiver rejects broken frames', () => {
    expect(destuffBytes([0x41, 0x7d], 'ppp').error).toBe('The frame ends straight after an escape byte 7D.');
    expect(destuffBytes([0x41, 0x7e], 'ppp').error).toBe('A flag byte 7E at position 2 would end the frame early.');
    expect(destuffBytes([0x7d, 0x41], 'textbook').error).toBe('Escape byte 7D at position 1 is followed by 41, not 7E or 7D.');
    expect(destuffBytes([0x7d, 0x5e], 'ppp').bytes).toEqual([0x7e]);
  });

  it('clear mistakes', () => {
    expect(parseByteStuff('41', 'hdlc').error).toBe('Choose PPP or textbook byte stuffing.');
    expect(parseByteStuff('  ', 'ppp').error).toBe('Type the data bytes in hex, such as 41 7E 42.');
    expect(parseByteStuff('41 G2', 'ppp').error).toBe('"G2" is not a byte. Write each byte as two hex digits, 00 to FF.');
    expect(parseByteStuff('123', 'ppp').error).toBe('"123" is not a byte. Write each byte as two hex digits, 00 to FF.');
    expect(parseByteStuff(Array(25).fill('00').join(' '), 'ppp').error).toBe('Use at most 24 bytes.');
  });
});
