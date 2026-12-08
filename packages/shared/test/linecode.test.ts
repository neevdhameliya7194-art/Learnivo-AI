import { describe, expect, it } from 'vitest';
import { HDLC_FLAG, LINE_SCHEMES, encodeLine, parseLineBits, showLevel, stuffBits, unstuffBits, type LineScheme } from '../src/linecode';

describe('line coding', () => {
  it('01001110 in every scheme', () => {
    expect(encodeLine('nrzl', '01001110').signal).toBe('LL HH LL LL HH HH HH LL');
    expect(encodeLine('nrzi', '01001110').signal).toBe('LL HH HH HH LL HH LL LL');
    expect(encodeLine('manchester', '01001110').signal).toBe('HL LH HL HL LH LH LH HL');
    expect(encodeLine('diffman', '01001110').signal).toBe('HL LH LH LH HL LH HL HL');
    expect(encodeLine('ami', '01001110').signal).toBe('00 HH 00 00 LL HH LL 00');
  });

  it('the summary lines for Manchester and NRZ-L', () => {
    const m = encodeLine('manchester', '0111');
    expect(m.signal).toBe('HL LH LH LH');
    expect(m.transitions).toBe(6);
    expect(m.longestFlat).toBe(1);
    expect(m.lines.map((l) => l.text)).toEqual([
      'The signal changes level 6 times in 4 bits.',
      'Longest stretch with no change: 1 bit time.',
      'Self-clocking: there is a change in the middle of every bit, so the receiver can recover the clock from the signal however long the data is.',
      'Up to two signal changes per bit, so the signal rate (baud) can be twice the bit rate and the bandwidth needed is about double that of NRZ.',
      'Time high and time low are equal (2 bit times each), so this signal has no DC component.',
    ]);
    const n = encodeLine('nrzl', '0111');
    expect(n.transitions).toBe(1);
    expect(n.longestFlat).toBe(3);
    expect(n.lines[0]!.text).toBe('The signal changes level 1 time in 4 bits.');
    expect(n.lines[1]!.text).toBe('Longest stretch with no change: 3 bit times.');
    expect(n.lines[4]!.text).toBe('The signal is high for 3 bit times and low for 1, so this signal has a DC component.');
    expect(encodeLine('nrzl', '1').lines[1]!.text).toBe('Longest stretch with no change: 1 bit time.');
    expect(encodeLine('nrzl', '1').lines[0]!.text).toBe('The signal changes level 0 times in 1 bit.');
    expect(m.cells[0]).toEqual({ bit: '0', first: 'H', second: 'L', why: 'high to low' });
    expect([showLevel('H'), showLevel('L'), showLevel('0')]).toEqual(['+V', '−V', '0']);
  });

  it('reading bits', () => {
    expect(parseLineBits(' 1011 0010 ')).toEqual({ bits: '10110010' });
    expect(parseLineBits('').error).toBe('Type the data as 0s and 1s, such as 10110010.');
    expect(parseLineBits('10210').error).toBe('"2" is not a bit. Use only 0 and 1.');
    expect(parseLineBits('1'.repeat(25)).error).toBe('That is 25 bits; use 24 or fewer.');
    expect(parseLineBits('1'.repeat(25), 64)).toEqual({ bits: '1'.repeat(25) });
  });

  it('random data: every scheme can be decoded again and keeps its defining property', () => {
    let seed = 99;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const len = 1 + Math.floor(rnd() * 24);
      let bits = '';
      for (let i = 0; i < len; i++) bits += rnd() < 0.5 ? '0' : '1';
      const ones = bits.split('').filter((b) => b === '1').length;
      for (const s of LINE_SCHEMES) {
        const r = encodeLine(s.id as LineScheme, bits);
        const pairs = r.signal.split(' ');
        expect(pairs.length).toBe(len);
        let back = '';
        let prev = 'L';
        for (const p of pairs) {
          if (s.id === 'nrzl') back += p === 'HH' ? '1' : '0';
          else if (s.id === 'nrzi') back += p[0] !== prev ? '1' : '0';
          else if (s.id === 'manchester') back += p === 'LH' ? '1' : '0';
          else if (s.id === 'diffman') back += p[0] === prev ? '1' : '0';
          else back += p === '00' ? '0' : '1';
          prev = p[1]!;
          if (s.id === 'manchester' || s.id === 'diffman') expect(p[0]).not.toBe(p[1]);
          else expect(p[0]).toBe(p[1]);
        }
        expect(back).toBe(bits);
        if (s.id === 'manchester' || s.id === 'diffman') {
          expect(r.high).toBe(r.low);
          expect(r.longestFlat).toBeLessThanOrEqual(1);
          expect(r.transitions).toBeGreaterThanOrEqual(len);
        } else expect(r.transitions).toBeLessThanOrEqual(len);
        if (s.id === 'ami') expect(Math.abs(r.high - r.low)).toBe(ones % 2 === 0 ? 0 : 2);
      }
    }
  });
});

describe('bit stuffing', () => {
  it('the textbook stream', () => {
    const r = stuffBits('011111101111101111110');
    expect(r.stuffed).toBe('011111010111110011111010');
    expect(r.marked).toBe('011111[0]1011111[0]011111[0]10');
    expect(r.positions).toEqual([7, 15, 22]);
    expect(r.frame).toBe('01111110 011111010111110011111010 01111110');
    expect(r.lines).toEqual([
      'A 0 is inserted after each run of five 1s: 3 bits added, at positions 7, 15, 22 of the stuffed stream.',
      'Length: 21 data bits + 3 stuffed = 24 bits.',
      'With the flag 01111110 at each end the frame is 40 bits long.',
      'Six 1s in a row can now appear only inside a flag, so the receiver can always find where a frame starts and ends.',
    ]);
    expect(HDLC_FLAG).toBe('01111110');
  });

  it('a 0 is stuffed even when a 0 follows, and nothing when there is no run', () => {
    expect(stuffBits('111110').stuffed).toBe('1111100');
    expect(stuffBits('11111').stuffed).toBe('111110');
    expect(stuffBits('11111').lines[0]).toBe('A 0 is inserted after each run of five 1s: 1 bit added, at position 6 of the stuffed stream.');
    expect(stuffBits('1111011110').stuffed).toBe('1111011110');
    expect(stuffBits('1111011110').lines[0]).toBe('The data never has five 1s in a row, so nothing is inserted.');
    expect(stuffBits('1111111111').stuffed).toBe('111110111110');
  });

  it('the receiver removes the stuffed bits', () => {
    const r = unstuffBits('011111010111110011111010');
    expect(r.data).toBe('011111101111101111110');
    expect(r.marked).toBe('011111[0]1011111[0]011111[0]10');
    expect(r.lines).toEqual(['The 0 after each run of five 1s was stuffed by the sender and is removed: 3 bits, at positions 7, 15, 22.', 'Length: 24 received bits − 3 = 21 data bits.']);
    expect(unstuffBits('0101').lines[0]).toBe('The stream never has five 1s in a row, so nothing was stuffed and nothing is removed.');
    const bad = unstuffBits('0011111101');
    expect(bad.data).toBeUndefined();
    expect(bad.error).toBe('Bits 3 to 8 are six 1s in a row. Stuffed data never has that: it is a flag or an error, so type only the bits between the flags.');
    expect(unstuffBits('0011111').lines[2]).toBe('The stream ends with five 1s. The sender would have stuffed a 0 after them, so the last bit seems to be missing.');
  });

  it('random data: stuffing never leaves six 1s in a row and unstuffing gives the data back', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 500; t++) {
      const len = 1 + Math.floor(rnd() * 60);
      let bits = '';
      for (let i = 0; i < len; i++) bits += rnd() < 0.8 ? '1' : '0';
      const s = stuffBits(bits);
      expect(s.stuffed.includes('111111')).toBe(false);
      expect(s.stuffed.length).toBe(bits.length + s.positions.length);
      for (const p of s.positions) expect(s.stuffed.slice(p - 6, p)).toBe('111110');
      const u = unstuffBits(s.stuffed);
      expect(u.data).toBe(bits);
      expect(u.positions).toEqual(s.positions);
      expect(s.marked.replace(/\[0\]/g, '')).toBe(bits);
    }
  });
});
