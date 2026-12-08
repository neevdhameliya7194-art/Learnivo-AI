import { describe, expect, it } from 'vitest';
import { CHECKSUM_WIDTHS, checksumHex, parseChecksumWords, solveChecksum } from '../src/checksum';

describe('Internet checksum', () => {
  it('the IPv4 header example: sender', () => {
    const words = parseChecksumWords('4500 0073 0000 4000 4011 0000 C0A8 0001 C0A8 00C7', 16).words!;
    const r = solveChecksum(16, 'send', words);
    expect(r.answer).toBe('Checksum = B861');
    expect(r.rows.map((x) => x.running)).toEqual(['4500', '4573', '4573', '8573', 'C584', 'C584', '862D', '862E', '46D7', '479E']);
    expect(r.rows.map((x) => x.wrapped)).toEqual([false, false, false, false, false, false, true, false, true, false]);
    expect(r.lines.map((l) => l.text)).toEqual([
      'Add the 10 words as ordinary numbers: 4500 + 0073 + 0000 + 4000 + 4011 + 0000 + C0A8 + 0001 + C0A8 + 00C7 = 2479C',
      'Wrap the carry round (add what overflowed past 16 bits back in at the bottom): 479C + 2 = 479E. Sum = 479E',
      'Checksum = complement of the sum (every bit flipped) = NOT 479E = B861',
      'The sender puts B861 in the checksum field. At the receiver the words and the checksum then add up to FFFF.',
    ]);
  });

  it('the same header at the receiver, intact and damaged', () => {
    const good = solveChecksum(16, 'receive', parseChecksumWords('4500 0073 0000 4000 4011 B861 C0A8 0001 C0A8 00C7', 16).words!);
    expect(good.ok).toBe(true);
    expect(good.answer).toBe('Result 0000: no error detected');
    expect(good.lines.map((l) => l.text).slice(1)).toEqual([
      'Wrap the carry round (add what overflowed past 16 bits back in at the bottom): FFFD + 2 = FFFF. Sum = FFFF',
      'Complement of the sum = NOT FFFF = 0000',
      'The result is 0000, so no error is detected and the message is accepted.',
    ]);
    const bad = solveChecksum(16, 'receive', parseChecksumWords('4500 0073 0000 4000 4011 B861 C0A8 0001 C0A8 00C6', 16).words!);
    expect(bad.ok).toBe(false);
    expect(bad.answer).toBe('Result 0001: error detected');
    expect(bad.lines[3]!.text).toBe('The result is not 0000, so the message was damaged on the way and is discarded.');
  });

  it('8-bit words, no carry, and all ones', () => {
    const r = solveChecksum(8, 'send', [0x4a, 0x6f, 0x21, 0x9c]);
    expect(r.answer).toBe('Checksum = 88');
    expect(r.lines[0]!.text).toBe('Add the 4 words as ordinary numbers: 4A + 6F + 21 + 9C = 176');
    expect(r.lines[1]!.text).toBe('Wrap the carry round (add what overflowed past 8 bits back in at the bottom): 76 + 1 = 77. Sum = 77');
    const plain = solveChecksum(16, 'send', [0x1234, 0x0001]);
    expect(plain.lines[1]!.text).toBe('The sum fits in 16 bits, so there is no carry to wrap round: sum = 1235');
    expect(plain.answer).toBe('Checksum = EDCA');
    expect(solveChecksum(8, 'send', [0xff, 0xff, 0xff]).answer).toBe('Checksum = 00');
    expect(solveChecksum(8, 'send', [0x12]).lines[0]!.text).toBe('There is only one word, so the sum is 12');
  });

  it('reading words', () => {
    expect(parseChecksumWords('0x4a, 6f', 8).words).toEqual([0x4a, 0x6f]);
    expect(parseChecksumWords('', 16).error).toBe('Type the 16-bit words in hexadecimal, such as 4500 0073.');
    expect(parseChecksumWords(' ', 8).error).toBe('Type the 8-bit words in hexadecimal, such as 4A 6F.');
    expect(parseChecksumWords('12G4', 16).error).toBe('"12G4" is not a hexadecimal number. Use the digits 0 to 9 and A to F.');
    expect(parseChecksumWords('12345', 16).error).toBe('"12345" does not fit in 16 bits (4 hexadecimal digits). Put a space between words.');
    expect(parseChecksumWords('123', 8).error).toBe('"123" does not fit in 8 bits (2 hexadecimal digits). Put a space between words.');
    expect(parseChecksumWords(Array(21).fill('1').join(' '), 16).error).toBe('That is 21 words; use 20 or fewer.');
    expect(CHECKSUM_WIDTHS).toEqual([8, 16]);
    expect([checksumHex(10, 8), checksumHex(10, 16)]).toEqual(['0A', '000A']);
  });

  it('random messages: the receiver accepts what the sender made, catches any single flipped bit, and the order of words does not matter', () => {
    let seed = 23;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const bits = t % 2 === 0 ? 16 : 8;
      const count = 1 + Math.floor(rnd() * 12);
      const words = Array.from({ length: count }, () => Math.floor(rnd() * 2 ** bits));
      const sent = solveChecksum(bits, 'send', words);
      // The running sum and the add-then-fold sum are the same thing.
      expect(sent.rows[sent.rows.length - 1]!.running).toBe(checksumHex(sent.sum, bits));
      expect(sent.result + sent.sum).toBe(2 ** bits - 1);
      const message = [...words, sent.result];
      expect(solveChecksum(bits, 'receive', message).ok).toBe(true);
      const at = Math.floor(rnd() * message.length);
      const flipped = [...message];
      flipped[at] = flipped[at]! ^ (1 << Math.floor(rnd() * bits));
      expect(solveChecksum(bits, 'receive', flipped).ok).toBe(false);
      expect(solveChecksum(bits, 'send', [...words].reverse()).result).toBe(sent.result);
    }
  });
});
