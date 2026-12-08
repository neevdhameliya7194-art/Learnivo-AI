/**
 * Instruction pipelining numericals: cycle time, speedup, throughput and efficiency from stage
 * delays; the cost of stalls; and Amdahl's law. Deterministic, no AI. Times are in nanoseconds.
 */

export const PIPE_LIMITS = { maxStages: 12, maxInstructions: 1_000_000_000 } as const;

export interface PipelineResult {
  answer: string;
  /** The number a student would write as the final answer. */
  value: number;
  steps: string[];
  notes: string[];
}
type Out<R = PipelineResult> = R | { error: string };

/** Up to four significant figures, without trailing zeros. */
export const p4 = (v: number) => String(Number(v.toPrecision(4)));

/** "10, 8, 10 12" → [10, 8, 10, 12]. */
export function parseDelays(text: string): { delays?: number[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (parts.length < 2) return { error: 'Type the delay of each stage, like 10, 8, 10, 10, 7. A pipeline needs at least 2 stages.' };
  if (parts.length > PIPE_LIMITS.maxStages) return { error: `Use at most ${PIPE_LIMITS.maxStages} stages.` };
  const delays: number[] = [];
  for (const p of parts) {
    if (!/^(\d+\.?\d*|\.\d+)$/.test(p) || Number(p) <= 0) return { error: `"${p}" is not a stage delay. Use positive numbers in nanoseconds.` };
    delays.push(Number(p));
  }
  return { delays };
}

export interface SpeedupResult extends PipelineResult {
  cycle: number;
  unpipelined: number;
  pipelinedTotal: number;
  speedup: number;
  limit: number;
  efficiency: number;
  /** Instructions per second. */
  throughput: number;
}

/** k stages with the given delays, a latch (register) delay between stages, n instructions. */
export function pipelineSpeedup(delays: number[], latch: number, n: number): Out<SpeedupResult> {
  if (!Number.isFinite(latch) || latch < 0) return { error: 'The latch (register) delay must be 0 or more.' };
  if (!Number.isInteger(n) || n < 1 || n > PIPE_LIMITS.maxInstructions) return { error: `The number of instructions must be a whole number from 1 to ${PIPE_LIMITS.maxInstructions}.` };
  const k = delays.length;
  const sum = delays.reduce((a, b) => a + b, 0);
  const slow = Math.max(...delays);
  const cycle = slow + latch;
  const unpipelined = n * sum;
  const pipelinedTotal = (k + n - 1) * cycle;
  const speedup = unpipelined / pipelinedTotal;
  const limit = sum / cycle;
  return {
    answer: `Speedup = ${p4(speedup)}`,
    value: Number(speedup.toPrecision(4)),
    cycle,
    unpipelined,
    pipelinedTotal,
    speedup,
    limit,
    efficiency: speedup / k,
    throughput: (n / pipelinedTotal) * 1e9,
    steps: [
      `Without a pipeline one instruction takes the sum of the stages: ${delays.map(p4).join(' + ')} = ${p4(sum)} ns, so ${n} instruction${n === 1 ? '' : 's'} take ${n} × ${p4(sum)} = ${p4(unpipelined)} ns.`,
      `Clock cycle = slowest stage + latch delay = ${p4(slow)} + ${p4(latch)} = ${p4(cycle)} ns.`,
      `With the pipeline the first instruction takes k = ${k} cycles and each later one finishes one cycle after the one before: (k + n − 1) cycles = (${k} + ${n} − 1) × ${p4(cycle)} = ${p4(pipelinedTotal)} ns.`,
      `Speedup = ${p4(unpipelined)} ÷ ${p4(pipelinedTotal)} = ${p4(speedup)}.`,
      `Efficiency = speedup ÷ k = ${p4(speedup)} ÷ ${k} = ${p4((speedup / k) * 100)}%. Throughput = n ÷ time = ${n} ÷ ${p4(pipelinedTotal)} ns = ${p4((n / pipelinedTotal) * 1000)} million instructions per second.`,
    ],
    notes: [
      `For a very long run the speedup approaches ${p4(sum)} ÷ ${p4(cycle)} = ${p4(limit)}${limit < k ? `, below the ${k} stages, because the stages are not equal${latch > 0 ? ' and the latches add delay' : ''}` : ''}.`,
    ],
  };
}

/** Stalls: a fraction of instructions each lose some cycles. */
export function stallSpeedup(stages: number, fraction: number, penalty: number): Out {
  if (!Number.isInteger(stages) || stages < 2 || stages > 30) return { error: 'The number of stages must be a whole number from 2 to 30.' };
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 100) return { error: 'The percentage of instructions that stall must be from 0 to 100.' };
  if (!Number.isFinite(penalty) || penalty < 0 || penalty > 50) return { error: 'The penalty must be from 0 to 50 cycles.' };
  const f = fraction / 100;
  const cpi = 1 + f * penalty;
  const speedup = stages / cpi;
  return {
    answer: `Average CPI = ${p4(cpi)}; speedup over no pipeline = ${p4(speedup)}`,
    value: Number(speedup.toPrecision(4)),
    steps: [
      `Stall cycles per instruction = fraction × penalty = ${p4(f)} × ${p4(penalty)} = ${p4(f * penalty)}.`,
      `Average cycles per instruction = 1 + ${p4(f * penalty)} = ${p4(cpi)}.`,
      `Speedup = pipeline depth ÷ CPI = ${stages} ÷ ${p4(cpi)} = ${p4(speedup)}.`,
    ],
    notes: [`The stalls cost ${p4((1 - 1 / cpi) * 100)}% of the ideal speedup of ${stages}. This assumes equal stages and no latch delay.`],
  };
}

/** Amdahl's law: a fraction of the work is made s times faster. */
export function amdahl(fraction: number, factor: number): Out {
  if (!Number.isFinite(fraction) || fraction < 0 || fraction > 100) return { error: 'The percentage that is improved must be from 0 to 100.' };
  if (!Number.isFinite(factor) || factor < 1 || factor > 1e9) return { error: 'The improvement factor must be 1 or more.' };
  const f = fraction / 100;
  const rest = 1 - f;
  const speedup = 1 / (rest + f / factor);
  return {
    answer: `Overall speedup = ${p4(speedup)}`,
    value: Number(speedup.toPrecision(4)),
    steps: [
      `Part not improved = 1 − ${p4(f)} = ${p4(rest)}.`,
      `Improved part now takes ${p4(f)} ÷ ${p4(factor)} = ${p4(f / factor)} of the old time.`,
      `Speedup = 1 ÷ (${p4(rest)} + ${p4(f / factor)}) = ${p4(speedup)}.`,
    ],
    notes: [rest > 0 ? `However fast that part becomes, the speedup can never pass 1 ÷ ${p4(rest)} = ${p4(1 / rest)}.` : 'All of the work is improved, so the speedup equals the improvement factor.'],
  };
}
