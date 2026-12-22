/**
 * The roofline model: the speed a loop can reach is the smaller of the processor's peak and
 * memory bandwidth × operational intensity (flops per byte moved to or from memory).
 * Deterministic, no AI.
 */

export const ROOFLINE_LIMITS = { maxKernels: 6, maxPeak: 1e6, maxBandwidth: 1e5 } as const;

export interface RooflineKernel {
  name: string;
  flops: number;
  bytes: number;
  /** GFLOP/s seen in a real run, when typed. */
  measured: number | null;
}

export interface RooflineInput {
  /** GFLOP/s */
  peak: number;
  /** GB/s */
  bandwidth: number;
  /** GFLOP/s without vector instructions, or null when that ceiling is left out. */
  scalar: number | null;
  kernels: RooflineKernel[];
}

export interface RooflineRow extends RooflineKernel {
  /** Flops per byte. */
  intensity: number;
  /** Bandwidth × intensity, before the flat roof cuts it off. */
  slope: number;
  /** The most the machine allows, GFLOP/s. */
  roof: number;
  bound: 'memory' | 'compute' | 'balanced';
  /** The most without vector instructions, when that ceiling is given. */
  scalarRoof: number | null;
  /** Measured ÷ roof. */
  reached: number | null;
  note: string;
}

export interface RooflineResult {
  input: RooflineInput;
  /** The intensity where the sloping and the flat roof meet: peak ÷ bandwidth. */
  ridge: number;
  rows: RooflineRow[];
  lines: string[];
  answer: string;
}

export const showRoofline = (x: number): string => String(Number(x.toPrecision(4)));
const s4 = showRoofline;
const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(a, b);

/** The most a loop can reach, GFLOP/s. */
export const rooflineSpeed = (peak: number, bandwidth: number, intensity: number): number => Math.min(peak, bandwidth * intensity);

export function parseRoofline(f: { peak: string; bandwidth: string; scalar: string; kernels: string }): { values?: RooflineInput; error?: string } {
  const L = ROOFLINE_LIMITS;
  const peak = Number(f.peak.trim() || NaN);
  if (!(peak > 0 && peak <= L.maxPeak)) return { error: 'The peak speed must be above 0 and at most 1000000 GFLOP/s.' };
  const bandwidth = Number(f.bandwidth.trim() || NaN);
  if (!(bandwidth > 0 && bandwidth <= L.maxBandwidth)) return { error: 'The memory bandwidth must be above 0 and at most 100000 GB/s.' };
  let scalar: number | null = null;
  if (f.scalar.trim()) {
    scalar = Number(f.scalar.trim());
    if (!(scalar > 0 && scalar < peak)) return { error: 'The speed without SIMD must be above 0 and below the peak. Leave it empty to skip it.' };
  }
  const parts = f.kernels.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type at least one loop, such as DAXPY 2/24.' };
  if (parts.length > L.maxKernels) return { error: `Use at most ${L.maxKernels} loops.` };
  const kernels: RooflineKernel[] = [];
  for (const part of parts) {
    const m = /^(.*\S)\s+(\d*\.?\d+)\s*\/\s*(\d*\.?\d+)(?:\s*@\s*(\d*\.?\d+))?$/.exec(part);
    if (!m) return { error: `"${part}" is not readable. Write a name, flops / bytes, and if you like @ measured GFLOP/s, such as DAXPY 2/24 @ 1.5.` };
    const [name, flops, bytes, measured] = [m[1]!, Number(m[2]), Number(m[3]), m[4] === undefined ? null : Number(m[4])];
    if (name.length > 12) return { error: `Shorten the name "${name}" to 12 characters.` };
    if (kernels.some((k) => k.name.toLowerCase() === name.toLowerCase())) return { error: `The name ${name} is used twice.` };
    if (!(flops > 0) || !(bytes > 0)) return { error: `${name} needs more than 0 flops and more than 0 bytes.` };
    const oi = flops / bytes;
    if (oi < 0.001 || oi > 10000) return { error: `${name} has ${s4(oi)} flops per byte. Keep that between 0.001 and 10000.` };
    const roof = rooflineSpeed(peak, bandwidth, oi);
    if (measured !== null && !(measured > 0)) return { error: `The measured speed of ${name} must be above 0.` };
    if (measured !== null && measured > roof * (1 + 1e-9)) return { error: `${name} cannot run at ${s4(measured)} GFLOP/s: its roof is ${s4(roof)}. Check the peak, the bandwidth or the byte count.` };
    kernels.push({ name, flops, bytes, measured });
  }
  return { values: { peak, bandwidth, scalar, kernels } };
}

export function solveRoofline(input: RooflineInput): RooflineResult {
  const { peak, bandwidth, scalar } = input;
  const ridge = peak / bandwidth;
  const rows = input.kernels.map((k): RooflineRow => {
    const intensity = k.flops / k.bytes;
    const slope = bandwidth * intensity;
    const roof = Math.min(peak, slope);
    const bound = near(slope, peak) ? 'balanced' : slope < peak ? 'memory' : 'compute';
    const scalarRoof = scalar === null ? null : Math.min(scalar, slope);
    const reached = k.measured === null ? null : k.measured / roof;
    const why =
      bound === 'memory'
        ? `Memory is the limit. Faster arithmetic does not help; fewer bytes per flop does, up to ${s4(peak / roof)} times.`
        : bound === 'compute'
          ? 'The processor is the limit. More bandwidth does not help.'
          : 'It sits exactly at the ridge, so both limits meet.';
    const vec = scalarRoof === null ? '' : near(scalarRoof, roof) ? ' It reaches this roof even without SIMD.' : ` Without SIMD it stops at ${s4(scalarRoof)}.`;
    const seen = reached === null ? '' : ` Measured: ${s4(k.measured!)}, which is ${s4(100 * reached)}% of the roof.`;
    return {
      ...k,
      intensity,
      slope,
      roof,
      bound,
      scalarRoof,
      reached,
      note: `${k.name}: ${s4(k.flops)} ÷ ${s4(k.bytes)} = ${s4(intensity)} flops per byte. min(${s4(peak)}, ${s4(bandwidth)} × ${s4(intensity)} = ${s4(slope)}) = ${s4(roof)} GFLOP/s. ${why}${vec}${seen}`,
    };
  });
  const names = (b: RooflineRow['bound']) => rows.filter((r) => r.bound === b).map((r) => r.name).join(', ');
  const said = [
    names('memory') && `Limited by memory: ${names('memory')}.`,
    names('compute') && `Limited by the processor: ${names('compute')}.`,
    names('balanced') && `Exactly at the ridge: ${names('balanced')}.`,
  ].filter(Boolean);
  return {
    input,
    ridge,
    rows,
    lines: [`Ridge point: ${s4(peak)} GFLOP/s ÷ ${s4(bandwidth)} GB/s = ${s4(ridge)} flops per byte. A loop needs at least this many to be able to use the full peak.`, ...rows.map((r) => r.note)],
    answer: `The ridge is at ${s4(ridge)} flops per byte. ${said.join(' ')}`,
  };
}
