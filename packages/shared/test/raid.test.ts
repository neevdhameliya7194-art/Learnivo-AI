import { describe, expect, it } from 'vitest';
import { RAID_LEVELS, parseBlocks, parseRaidInput, raidProblem, solveRaid, xorParity, type RaidLevel } from '../src/raid';

describe('RAID capacity and fault tolerance', () => {
  it('four 500 GB disks at every level', () => {
    const at = (l: RaidLevel) => solveRaid(l, 4, 500).result!;
    expect([at('0').usable, at('1').usable, at('5').usable, at('6').usable, at('10').usable]).toEqual([2000, 500, 1500, 1000, 1000]);
    expect([at('0').tolerates, at('1').tolerates, at('5').tolerates, at('6').tolerates, at('10').tolerates]).toEqual([0, 3, 1, 2, 1]);
    expect(at('10').bestCase).toBe(2);
    expect(at('5').efficiency).toBe(75);
    expect(at('5').lines[0]!.text).toBe("Usable capacity = (n − 1) × size = 3 × 500 = 1500 GB: one disk's worth of space holds parity");
    expect(at('5').lines[1]!.text).toBe('Storage efficiency = usable/raw = 1500/2000 = 75%');
    expect(at('5').writeOps).toBe(4);
    expect(at('6').writeOps).toBe(6);
    expect(at('1').writeOps).toBe(4);
    expect(at('10').lines[2]!.text).toBe('It is guaranteed to survive 1 disk failure, and survives up to 2 if no two failed disks are in the same mirrored pair.');
    expect(at('5').compare).toEqual([
      { label: 'RAID 0', usable: '2000 GB', efficiency: '100%', tolerates: '0' },
      { label: 'RAID 1', usable: '500 GB', efficiency: '25%', tolerates: '3' },
      { label: 'RAID 5', usable: '1500 GB', efficiency: '75%', tolerates: '1' },
      { label: 'RAID 6', usable: '1000 GB', efficiency: '50%', tolerates: '2' },
      { label: 'RAID 10', usable: '1000 GB', efficiency: '50%', tolerates: '1 (up to 2)' },
    ]);
  });

  it('other sizes and units', () => {
    const r = solveRaid('6', 8, 4, 'TB').result!;
    expect(r.usable).toBe(24);
    expect(r.lines[0]!.text).toContain('6 × 4 = 24 TB');
    expect(r.efficiency).toBe(75);
    expect(solveRaid('5', 3, 1.5, 'TB').result!.usable).toBe(3);
    expect(solveRaid('1', 2, 250).result!.lines[2]!.text).toBe('It survives 1 disk failure: the data is safe while one copy remains.');
    // Five disks: RAID 10 is left out of the comparison.
    expect(solveRaid('5', 5, 100).result!.compare.map((c) => c.label)).toEqual(['RAID 0', 'RAID 1', 'RAID 5', 'RAID 6']);
  });

  it('levels that cannot be built, and input mistakes', () => {
    expect(solveRaid('5', 2, 100).error).toBe('RAID 5 needs at least 3 disks.');
    expect(solveRaid('6', 3, 100).error).toBe('RAID 6 needs at least 4 disks.');
    expect(solveRaid('10', 5, 100).error).toBe('RAID 10 is built from mirrored pairs, so it needs an even number of disks.');
    expect(raidProblem('10', 6)).toBeNull();
    expect(parseRaidInput('4', '500')).toEqual({ disks: 4, size: 500 });
    expect(parseRaidInput('4', '1,000')).toEqual({ disks: 4, size: 1000 });
    expect(parseRaidInput('1', '500').error).toContain('at least 2');
    expect(parseRaidInput('2.5', '500').error).toContain('whole number');
    expect(parseRaidInput('100', '500').error).toBe('Use at most 64 disks.');
    expect(parseRaidInput('4', '0').error).toContain('positive number');
    expect(parseRaidInput('4', 'big').error).toContain('positive number');
  });

  it('every buildable array: capacity never exceeds raw, and more fault tolerance never gives more space', () => {
    for (let n = 2; n <= 24; n++) {
      const built = RAID_LEVELS.filter((l) => !raidProblem(l.id, n)).map((l) => solveRaid(l.id, n, 10).result!);
      for (const r of built) {
        expect(r.usable).toBeGreaterThan(0);
        expect(r.usable).toBeLessThanOrEqual(r.raw);
        expect(r.tolerates).toBeLessThan(n);
        expect(r.bestCase).toBeGreaterThanOrEqual(r.tolerates);
        // Redundant space is at least one disk per guaranteed failure.
        expect(r.raw - r.usable).toBeGreaterThanOrEqual(r.tolerates * 10);
      }
    }
  });
});

describe('XOR parity', () => {
  it('the parity of a stripe, column by column', () => {
    const r = xorParity(parseBlocks('1011 0110 1100').blocks!);
    expect(r.answer).toBe('0001');
    expect(r.lost).toBe(-1);
    expect(r.line).toBe('Parity = 1011 ⊕ 0110 ⊕ 1100 = 0001');
    expect(r.columns[0]).toBe('Bit 1: 1 ⊕ 0 ⊕ 1 = 0 (2 ones, even)');
    expect(r.columns[3]).toBe('Bit 4: 1 ⊕ 0 ⊕ 0 = 1 (1 one, odd)');
    expect(r.hex).toBe('0x1');
  });

  it('rebuilding a lost block from the others and the parity', () => {
    const r = xorParity(parseBlocks('1011, ?, 1100, 0001').blocks!);
    expect(r.lost).toBe(1);
    expect(r.answer).toBe('0110');
    expect(r.line).toBe('Lost block 2 = XOR of all the others = 1011 ⊕ 1100 ⊕ 0001 = 0110');
  });

  it('hexadecimal blocks and odd widths', () => {
    const r = xorParity(parseBlocks('0xB6 0x4D 0xF0').blocks!);
    expect(r.answer).toBe('00001011');
    expect(r.hex).toBe('0x0B');
    expect(xorParity(parseBlocks('101 110').blocks!).hex).toBeUndefined();
    expect(xorParity(parseBlocks('101 110').blocks!).answer).toBe('011');
  });

  it('reading mistakes', () => {
    expect(parseBlocks('').error).toContain('at least two blocks');
    expect(parseBlocks('1011').error).toContain('at least two blocks');
    expect(parseBlocks('1011 012').error).toBe('"012" is not a block. Use binary digits like 1011, hexadecimal like 0xB6, or ? for a lost block.');
    expect(parseBlocks('1011 011').error).toBe('Every block must have the same number of bits.');
    expect(parseBlocks('1011 ? ?').error).toContain('only one lost block');
    expect(parseBlocks('1011 ?').error).toBe('Type at least two known blocks.');
    expect(parseBlocks('10110110101101101 10110110101101101').error).toBe('Use blocks of at most 16 bits.');
    expect(parseBlocks('1 0 1 0 1 0 1 0 1').error).toBe('Use at most 8 blocks.');
  });

  it('random stripes: any one lost block, data or parity, is rebuilt exactly', () => {
    let seed = 77;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const width = 1 + Math.floor(rnd() * 16);
      const count = 2 + Math.floor(rnd() * 6);
      const data = Array.from({ length: count }, () => Array.from({ length: width }, () => (rnd() < 0.5 ? '1' : '0')).join(''));
      const parity = xorParity(data).answer;
      const stripe = [...data, parity];
      // XOR of the whole stripe is zero.
      expect(xorParity(stripe).answer).toBe('0'.repeat(width));
      const gone = Math.floor(rnd() * stripe.length);
      const damaged = stripe.map((b, i) => (i === gone ? null : b));
      expect(xorParity(damaged).answer).toBe(stripe[gone]);
    }
  });
});
