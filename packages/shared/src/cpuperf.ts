/**
 * The CPU performance equation: average CPI from an instruction mix, then cycle time, CPU time and
 * the MIPS rating from the clock rate and instruction count, with each class's share of the time.
 * Deterministic, no AI.
 */

export const PERF_LIMITS = { maxClasses: 8, maxCpi: 1000, maxGhz: 100, maxMillions: 1e9 } as const;

export interface InstructionClass {
  name: string;
  /** Share of the instructions executed, in percent. */
  percent: number;
  /** Clock cycles per instruction of this class. */
  cpi: number;
}
export interface PerfInput {
  classes: InstructionClass[];
  /** Clock rate in GHz. */
  ghz: number;
  /** Instructions executed, in millions. */
  millions: number;
}
export interface PerfResult extends PerfInput {
  cpi: number;
  /** Clock cycle time in nanoseconds. */
  cycleNs: number;
  /** CPU time in seconds. */
  time: number;
  mips: number;
  cpiLine: string;
  cycleLine: string;
  timeLine: string;
  mipsLine: string;
  /** Each class with the cycles it adds per average instruction and its share of the CPU time. */
  shares: { name: string; percent: number; cpi: number; cycles: number; share: number }[];
  biggestLine: string;
}

/** Five significant figures. */
export const showPerf = (x: number): string => String(Number(x.toPrecision(5)));
/** A time in seconds, shown in s, ms, µs or ns. */
export function showSeconds(t: number): string {
  if (t >= 1) return `${showPerf(t)} s`;
  if (t >= 1e-3) return `${showPerf(t * 1e3)} ms`;
  if (t >= 1e-6) return `${showPerf(t * 1e6)} µs`;
  return `${showPerf(t * 1e9)} ns`;
}

export function parseMix(text: string): { classes?: InstructionClass[]; error?: string } {
  const rows = text
    .split(/[\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!rows.length) return { error: 'Type one instruction class per line: its name, its share in percent and its CPI, like ALU 50 1.' };
  if (rows.length > PERF_LIMITS.maxClasses) return { error: `Use at most ${PERF_LIMITS.maxClasses} instruction classes.` };
  const classes: InstructionClass[] = [];
  for (const row of rows) {
    const m = /^(.+?)[\s,]+(\d+(?:\.\d+)?)\s*%?[\s,]+(\d+(?:\.\d+)?)$/.exec(row);
    if (!m) return { error: `"${row}" is not a class. Write its name, its share in percent and its CPI, like Load 20 2.` };
    const name = m[1]!.trim();
    if (name.length > 16) return { error: `"${name}" is too long. Use a class name of at most 16 characters.` };
    if (classes.some((c) => c.name.toLowerCase() === name.toLowerCase())) return { error: `The class ${name} is listed twice.` };
    const percent = Number(m[2]);
    const cpi = Number(m[3]);
    if (percent <= 0 || percent > 100) return { error: `${name}: the share must be more than 0 and at most 100 percent.` };
    if (cpi <= 0 || cpi > PERF_LIMITS.maxCpi) return { error: `${name}: the CPI must be more than 0 and at most ${PERF_LIMITS.maxCpi}.` };
    classes.push({ name, percent, cpi });
  }
  const total = classes.reduce((a, c) => a + c.percent, 0);
  if (Math.abs(total - 100) > 0.01) return { error: `The shares add up to ${showPerf(total)}%, not 100%.` };
  return { classes };
}

export function parseMachine(ghzText: string, millionsText: string): { ghz?: number; millions?: number; error?: string } {
  const numRe = /^(\d+(\.\d+)?|\.\d+)$/;
  const g = ghzText.trim();
  if (!numRe.test(g) || Number(g) <= 0) return { error: 'Type the clock rate in GHz as a positive number, like 2.' };
  if (Number(g) > PERF_LIMITS.maxGhz) return { error: `Use a clock rate of at most ${PERF_LIMITS.maxGhz} GHz.` };
  const n = millionsText.trim().replace(/,/g, '');
  if (!numRe.test(n) || Number(n) <= 0) return { error: 'Type the number of instructions in millions as a positive number, like 1000.' };
  if (Number(n) > PERF_LIMITS.maxMillions) return { error: 'Use at most 1,000,000,000 million instructions.' };
  return { ghz: Number(g), millions: Number(n) };
}

export function solvePerf(input: PerfInput): PerfResult {
  const { classes, ghz, millions } = input;
  const n = showPerf;
  const cpi = classes.reduce((a, c) => a + (c.percent / 100) * c.cpi, 0);
  const cycleNs = 1 / ghz;
  const time = (millions * 1e6 * cpi) / (ghz * 1e9);
  const mips = (ghz * 1000) / cpi;
  const shares = classes.map((c) => {
    const cycles = (c.percent / 100) * c.cpi;
    return { name: c.name, percent: c.percent, cpi: c.cpi, cycles, share: (cycles / cpi) * 100 };
  });
  const biggest = shares.reduce((best, s) => (s.share > best.share ? s : best));
  const most = classes.reduce((best, c) => (c.percent > best.percent ? c : best));
  return {
    ...input,
    cpi,
    cycleNs,
    time,
    mips,
    cpiLine: classes.length === 1 ? `Average CPI = ${n(cpi)} (there is only one class)` : `Average CPI = Σ (share × CPI) = ${classes.map((c) => `${n(c.percent / 100)} × ${n(c.cpi)}`).join(' + ')} = ${n(cpi)}`,
    cycleLine: `Clock cycle time = 1/clock rate = 1/(${n(ghz)} GHz) = ${n(cycleNs)} ns`,
    timeLine: `CPU time = instructions × CPI × cycle time = ${n(millions)} × 10⁶ × ${n(cpi)} × ${n(cycleNs)} ns = ${showSeconds(time)}`,
    mipsLine: `MIPS rating = clock rate/(CPI × 10⁶) = ${n(ghz * 1000)} MHz/${n(cpi)} = ${n(mips)} MIPS`,
    shares,
    biggestLine:
      classes.length === 1
        ? `All the time goes to ${biggest.name} instructions.`
        : biggest.name === most.name
          ? `${biggest.name} instructions take the largest share of the time, ${n(biggest.share)}%, so speeding them up helps most.`
          : `${biggest.name} instructions are only ${n(biggest.percent)}% of the mix but take ${n(biggest.share)}% of the time, the largest share, so speeding them up helps most.`,
  };
}
