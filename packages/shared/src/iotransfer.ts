/**
 * I/O transfer methods compared: programmed I/O by polling, interrupt-driven I/O and DMA.
 * For a device streaming at a given rate, how many polls, interrupts or DMA blocks are needed
 * each second, how many CPU cycles that costs, and what share of the CPU it takes. Decimal
 * units (1 kB = 1000 bytes, 1 MB = 1,000,000 bytes), as in most textbook examples.
 * Deterministic, no AI.
 */

export type IoUnit = 'kB' | 'MB';
export const IO_UNITS: { id: IoUnit; name: string; bytes: number }[] = [
  { id: 'kB', name: 'kB/s', bytes: 1e3 },
  { id: 'MB', name: 'MB/s', bytes: 1e6 },
];
export const IO_LIMITS = { maxRateBytes: 1e11, maxClockMHz: 1e5, maxCycles: 1e9, maxBlockKB: 1e6 } as const;

export interface IoInput {
  /** Device data rate, bytes per second. */
  rate: number;
  unit: IoUnit;
  /** CPU clock, MHz. */
  clockMHz: number;
  /** Bytes moved by one poll or one interrupt. */
  unitBytes: number;
  cyclesPoll: number;
  cyclesInterrupt: number;
  /** DMA block size, kB. */
  blockKB: number;
  /** CPU cycles per DMA block: setting it up and handling the completion interrupt. */
  cyclesDma: number;
}

export interface IoMethod {
  id: 'poll' | 'interrupt' | 'dma';
  name: string;
  /** Polls, interrupts or DMA blocks per second. */
  events: number;
  cyclesEach: number;
  /** CPU cycles per second. */
  cycles: number;
  /** Share of the CPU, 0 to 1 (can be above 1 when the CPU cannot keep up). */
  share: number;
  line: string;
}

export interface IoResult {
  input: IoInput;
  clockHz: number;
  methods: IoMethod[];
  /** The method with the smallest share. */
  best: IoMethod['id'];
  answer: string;
}

/** Four significant figures, without trailing zeros, with a true minus sign. */
export const showIo = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};
/** Counts: a comma for thousands, then millions, then powers of ten. */
const big = (x: number) => (x >= 1e9 ? `${showIo(x / 1e9)} × 10⁹` : x >= 1e6 ? `${showIo(x / 1e6)} million` : x >= 1000 ? showIo(x).replace(/^(\d+)(\d{3})/, '$1,$2') : showIo(x));
export const ioPercent = (share: number): string => `${showIo(share * 100)}%`;

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export interface IoFields {
  rate: string;
  clock: string;
  unitBytes: string;
  cyclesPoll: string;
  cyclesInterrupt: string;
  block: string;
  cyclesDma: string;
}

export function parseIo(unit: IoUnit, f: IoFields): { values?: IoInput; error?: string } {
  const rateValue = num(f.rate);
  if (!(rateValue > 0)) return { error: 'Type the device data rate, a number above 0.' };
  const rate = rateValue * IO_UNITS.find((u) => u.id === unit)!.bytes;
  if (rate > IO_LIMITS.maxRateBytes) return { error: 'Use a data rate of 100,000 MB/s or less.' };
  const clockMHz = num(f.clock);
  if (!(clockMHz > 0)) return { error: 'Type the CPU clock in MHz, a number above 0.' };
  if (clockMHz > IO_LIMITS.maxClockMHz) return { error: 'Use a clock of 100,000 MHz or less.' };
  const unitBytes = num(f.unitBytes);
  if (!(unitBytes >= 1) || !Number.isInteger(unitBytes)) return { error: 'Type the bytes moved per poll or interrupt as a whole number, 1 or more.' };
  const counts: [string, string][] = [
    [f.cyclesPoll, 'cycles per poll'],
    [f.cyclesInterrupt, 'cycles per interrupt'],
    [f.cyclesDma, 'cycles per DMA block'],
  ];
  const parsed: number[] = [];
  for (const [text, name] of counts) {
    const v = num(text);
    if (!(v > 0)) return { error: `Type the ${name}, a number above 0.` };
    if (v > IO_LIMITS.maxCycles) return { error: `Use 1,000,000,000 ${name} or fewer.` };
    parsed.push(v);
  }
  const blockKB = num(f.block);
  if (!(blockKB > 0)) return { error: 'Type the DMA block size in kB, a number above 0.' };
  if (blockKB > IO_LIMITS.maxBlockKB) return { error: 'Use a DMA block of 1,000,000 kB or less.' };
  if (blockKB * 1000 < unitBytes) return { error: 'The DMA block must be at least as large as one poll or interrupt transfer.' };
  return { values: { rate, unit, clockMHz, unitBytes, cyclesPoll: parsed[0]!, cyclesInterrupt: parsed[1]!, blockKB, cyclesDma: parsed[2]! } };
}

export function solveIo(input: IoInput): IoResult {
  const { rate, clockMHz, unitBytes, cyclesPoll, cyclesInterrupt, blockKB, cyclesDma } = input;
  const n = showIo;
  const clockHz = clockMHz * 1e6;
  const perUnit = rate / unitBytes;
  const blocks = rate / (blockKB * 1000);
  const rateText = input.unit === 'MB' ? `${n(rate / 1e6)} MB/s` : `${n(rate / 1e3)} kB/s`;
  const make = (id: IoMethod['id'], name: string, events: number, cyclesEach: number, how: string): IoMethod => {
    const cycles = events * cyclesEach;
    const share = cycles / clockHz;
    return {
      id,
      name,
      events,
      cyclesEach,
      cycles,
      share,
      line: `${name}: ${how} = ${big(events)} per second × ${n(cyclesEach)} cycles = ${big(cycles)} cycles per second, ${ioPercent(share)} of ${n(clockMHz)} MHz${share > 1 ? ' (more than the whole CPU: data would be lost)' : ''}`,
    };
  };
  const methods = [
    make('poll', 'Polling', perUnit, cyclesPoll, `the CPU must poll at least once per ${n(unitBytes)}-byte transfer, ${rateText} ÷ ${n(unitBytes)} B`),
    make('interrupt', 'Interrupts', perUnit, cyclesInterrupt, `one interrupt per ${n(unitBytes)}-byte transfer, ${rateText} ÷ ${n(unitBytes)} B`),
    make('dma', 'DMA', blocks, cyclesDma, `the CPU only sets up and finishes each ${n(blockKB)} kB block, ${rateText} ÷ ${n(blockKB)} kB`),
  ];
  const best = methods.reduce((a, b) => (b.share < a.share ? b : a)).id;
  const answer = `CPU time: polling ${ioPercent(methods[0]!.share)}, interrupts ${ioPercent(methods[1]!.share)}, DMA ${ioPercent(methods[2]!.share)}`;
  return { input, clockHz, methods, best, answer };
}
