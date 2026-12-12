import { describe, expect, it } from 'vitest';
import { ioPercent, parseIo, solveIo, type IoFields, type IoUnit } from '../src/iotransfer';

const DISK: IoFields = { rate: '4', clock: '500', unitBytes: '16', cyclesPoll: '400', cyclesInterrupt: '500', block: '8', cyclesDma: '1500' };
const solve = (unit: IoUnit, f: IoFields) => solveIo(parseIo(unit, f).values!);

describe('polling, interrupts and DMA', () => {
  it('a 4 MB/s disk on a 500 MHz processor: 20%, 25% and 0.15%', () => {
    const r = solve('MB', DISK);
    expect(r.answer).toBe('CPU time: polling 20%, interrupts 25%, DMA 0.15%');
    expect(r.best).toBe('dma');
    expect(r.methods.map((m) => m.line)).toEqual([
      'Polling: the CPU must poll at least once per 16-byte transfer, 4 MB/s ÷ 16 B = 250,000 per second × 400 cycles = 100 million cycles per second, 20% of 500 MHz',
      'Interrupts: one interrupt per 16-byte transfer, 4 MB/s ÷ 16 B = 250,000 per second × 500 cycles = 125 million cycles per second, 25% of 500 MHz',
      'DMA: the CPU only sets up and finishes each 8 kB block, 4 MB/s ÷ 8 kB = 500 per second × 1500 cycles = 750,000 cycles per second, 0.15% of 500 MHz',
    ]);
  });

  it('a slow device in 2-byte units, and a device too fast for polling or interrupts', () => {
    const floppy = solve('kB', { ...DISK, rate: '50', unitBytes: '2' });
    expect(floppy.answer).toBe('CPU time: polling 2%, interrupts 2.5%, DMA 0.001875%');
    const fast = solve('MB', { rate: '100', clock: '1000', unitBytes: '4', cyclesPoll: '100', cyclesInterrupt: '200', block: '64', cyclesDma: '5000' });
    expect(fast.methods[0]!.share).toBeCloseTo(2.5, 12);
    expect(fast.methods[1]!.line).toContain('500% of 1000 MHz (more than the whole CPU: data would be lost)');
    expect(fast.methods[2]!.line).toBe('DMA: the CPU only sets up and finishes each 64 kB block, 100 MB/s ÷ 64 kB = 1,563 per second × 5000 cycles = 7.813 million cycles per second, 0.7813% of 1000 MHz');
    // A cheap interrupt can beat polling.
    const cheap = solve('kB', { ...DISK, rate: '10', clock: '100', unitBytes: '1', cyclesPoll: '200', cyclesInterrupt: '100', block: '4', cyclesDma: '2000' });
    expect(cheap.answer).toBe('CPU time: polling 2%, interrupts 1%, DMA 0.005%');
  });

  it('shares scale as expected: double the rate doubles every share, double the clock halves them', () => {
    let seed = 9;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 50; i++) {
      const f: IoFields = {
        rate: String(1 + Math.round(rnd() * 500)),
        clock: String(50 + Math.round(rnd() * 3000)),
        unitBytes: String(1 + Math.round(rnd() * 15)),
        cyclesPoll: String(10 + Math.round(rnd() * 900)),
        cyclesInterrupt: String(10 + Math.round(rnd() * 900)),
        block: String(1 + Math.round(rnd() * 63)),
        cyclesDma: String(100 + Math.round(rnd() * 5000)),
      };
      const base = solve('kB', f);
      const twiceRate = solve('kB', { ...f, rate: String(2 * Number(f.rate)) });
      const twiceClock = solve('kB', { ...f, clock: String(2 * Number(f.clock)) });
      base.methods.forEach((m, k) => {
        expect(twiceRate.methods[k]!.share).toBeCloseTo(2 * m.share, 12);
        expect(twiceClock.methods[k]!.share).toBeCloseTo(m.share / 2, 12);
        // Direct formula: share = rate/size × cycles / clock.
        const size = k === 2 ? Number(f.block) * 1000 : Number(f.unitBytes);
        const cyc = [f.cyclesPoll, f.cyclesInterrupt, f.cyclesDma].map(Number)[k]!;
        expect(m.share).toBeCloseTo(((Number(f.rate) * 1000) / size) * cyc / (Number(f.clock) * 1e6), 12);
      });
      // 1 MB/s is 1000 kB/s.
      const asMB = solve('MB', { ...f, rate: String(Number(f.rate) / 1000) });
      expect(asMB.methods[1]!.share).toBeCloseTo(base.methods[1]!.share, 12);
    }
    expect(ioPercent(0.0015)).toBe('0.15%');
  });

  it('parsing and mistakes', () => {
    expect(parseIo('MB', { ...DISK, rate: '4,000', clock: ' 500 ' }).values!.rate).toBe(4e9);
    expect(parseIo('MB', { ...DISK, rate: '0' }).error).toBe('Type the device data rate, a number above 0.');
    expect(parseIo('MB', { ...DISK, rate: '200000' }).error).toBe('Use a data rate of 100,000 MB/s or less.');
    expect(parseIo('MB', { ...DISK, clock: '' }).error).toBe('Type the CPU clock in MHz, a number above 0.');
    expect(parseIo('MB', { ...DISK, clock: '200000' }).error).toBe('Use a clock of 100,000 MHz or less.');
    expect(parseIo('MB', { ...DISK, unitBytes: '1.5' }).error).toBe('Type the bytes moved per poll or interrupt as a whole number, 1 or more.');
    expect(parseIo('MB', { ...DISK, cyclesPoll: '-4' }).error).toBe('Type the cycles per poll, a number above 0.');
    expect(parseIo('MB', { ...DISK, cyclesInterrupt: 'x' }).error).toBe('Type the cycles per interrupt, a number above 0.');
    expect(parseIo('MB', { ...DISK, cyclesDma: '2000000000' }).error).toBe('Use 1,000,000,000 cycles per DMA block or fewer.');
    expect(parseIo('MB', { ...DISK, block: '0' }).error).toBe('Type the DMA block size in kB, a number above 0.');
    expect(parseIo('MB', { ...DISK, block: '2000000' }).error).toBe('Use a DMA block of 1,000,000 kB or less.');
    expect(parseIo('MB', { ...DISK, block: '0.001', unitBytes: '16' }).error).toBe('The DMA block must be at least as large as one poll or interrupt transfer.');
  });
});
