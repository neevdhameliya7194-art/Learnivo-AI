import { describe, expect, it } from 'vitest';
import { memChipLocate, parseMemChip, parseWords, showWords, solveMemChip } from '../src/memchip';

const run = (m: string, c: string) => {
  const p = parseMemChip(m, c);
  if (!p.values) throw new Error(p.error);
  return solveMemChip(p.values);
};

describe('Memory chips and decoding', () => {
  it('textbook 16K × 16 from 1K × 8 chips', () => {
    const r = run('16K x 16', '1K x 8');
    expect([r.chips, r.banks, r.perBank, r.addrLines, r.chipLines, r.decoderIn]).toEqual([32, 16, 2, 14, 10, 4]);
    expect(r.answer).toBe('32 chips (16 × 2), 14 address lines with a 4-to-16 decoder, 16 data lines.');
    expect(r.lines[1]).toBe('16 banks (rows) with 2 chips side by side, which together give 16 bits');
    expect(r.banksList[3]).toEqual({ index: 3, start: 3072, end: 4095, select: '0011' });
  });

  it('wider chips only, one bank, and no decoder', () => {
    const r = run('4K × 8', '4K × 4');
    expect(r.decoderIn).toBe(0);
    expect(r.lines[3]).toBe('One bank, so no decoder is needed: chip select can be tied to the memory request');
    expect(run('64K x 8', '16K x 8').lines[1]).toBe('4 banks (rows) with one chip each, which gives the whole word');
    expect(run('1K x 8', '1K x 8').lines[1]).toBe('1 bank (row) with one chip each, which gives the whole word');
  });

  it('sizes with K, M and G round-trip', () => {
    expect(parseWords('16K')).toBe(16384);
    expect(parseWords('2m')).toBe(2 ** 21);
    expect(showWords(2 ** 21)).toBe('2M');
    expect(showWords(512)).toBe('512');
    expect(run('2G x 8', '512M x 8').banks).toBe(4);
  });

  it('banks cover every address once and the decoder picks the bank from the high bits, on random memories', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const cw = 2 ** (4 + Math.floor(rnd() * 8));
      const W = cw * 2 ** Math.floor(rnd() * 6);
      const c = [1, 4, 8][Math.floor(rnd() * 3)]!;
      const b = c * [1, 2, 4][Math.floor(rnd() * 3)]!;
      const r = run(`${W} x ${b}`, `${cw} x ${c}`);
      // Total bits are conserved.
      expect(r.chips * cw * c).toBe(W * b);
      expect(r.banksList[0]!.start).toBe(0);
      expect(r.banksList.at(-1)!.end).toBe(W - 1);
      r.banksList.forEach((k, i) => i && expect(k.start).toBe(r.banksList[i - 1]!.end + 1));
      for (let j = 0; j < 20; j++) {
        const addr = Math.floor(rnd() * W);
        const loc = memChipLocate(r, addr);
        const bank = r.banksList[loc.bank]!;
        expect(addr >= bank.start && addr <= bank.end).toBe(true);
        // High bits of the address are the decoder input; the low bits are the address inside the chip.
        if (r.decoderIn) expect(addr.toString(2).padStart(r.addrLines, '0').slice(0, r.decoderIn)).toBe(bank.select);
        expect(loc.offset).toBe(addr & (cw - 1));
      }
    }
  });

  it('clear mistakes', () => {
    expect(parseMemChip('16K', '1K x 8').error).toBe('Write the memory as words × bits, such as 16K × 8.');
    expect(parseMemChip('12K x 8', '1K x 8').error).toBe('The number of words in the memory must be a power of 2 (such as 1K, 4K or 64K).');
    expect(parseMemChip('16K x 8', '1K x 0').error).toBe('Use 1 to 64 bits per word in the chip.');
    expect(parseMemChip('8G x 8', '1G x 8').error).toBe('Keep the memory at most 4G words.');
    expect(parseMemChip('1K x 8', '4K x 8').error).toBe('A chip holds more words than the whole memory: use a smaller chip or a larger memory.');
    expect(parseMemChip('16K x 12', '1K x 8').error).toBe("The word length 12 must be a whole multiple of the chip's 8 bits.");
    expect(parseMemChip('4G x 64', '16K x 1').error).toBe('That needs more than 4096 chips. Use bigger chips.');
  });
});
