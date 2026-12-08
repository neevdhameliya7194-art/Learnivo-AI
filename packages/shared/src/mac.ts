/**
 * Medium access control: the throughput of pure and slotted ALOHA from the offered load, and the
 * minimum frame size and efficiency of CSMA/CD from the cable length and bit rate.
 * Deterministic, no AI.
 */

export type AlohaKind = 'pure' | 'slotted';
export interface AlohaInput {
  kind: AlohaKind;
  /** Frames generated per second by all stations together. */
  framesPerSecond: number;
  /** Frame size in bits. */
  frameBits: number;
  /** Channel bit rate in kbps. */
  kbps: number;
}
export interface AlohaResult extends AlohaInput {
  /** Frame transmission time in seconds. */
  frameTime: number;
  /** Offered load: frames generated per frame time. */
  g: number;
  /** Probability that a frame is not hit by another. */
  pSuccess: number;
  /** Throughput: successful frames per frame time. */
  s: number;
  /** Frames per second that get through. */
  delivered: number;
  lines: { id: 'tfr' | 'g' | 'vulnerable' | 's' | 'delivered' | 'max'; text: string }[];
  /** The same load under the other protocol. */
  otherLine: string;
}

export interface CsmaInput {
  /** Bit rate in Mbps. */
  mbps: number;
  /** Distance between the two farthest stations in metres. */
  metres: number;
  /** Propagation speed in m/s. */
  speed: number;
  /** Frame size in bits used for the efficiency. */
  frameBits: number;
}
export interface CsmaResult extends CsmaInput {
  /** One-way propagation time in seconds. */
  tp: number;
  minBits: number;
  /** Frame transmission time in seconds. */
  frameTime: number;
  a: number;
  efficiency: number;
  /** The frame is long enough for a collision to be detected. */
  detects: boolean;
  lines: { id: 'tp' | 'slot' | 'min' | 'tfr' | 'a' | 'eff' | 'detect'; text: string }[];
}

/** Five significant figures. */
export const showMac = (x: number): string => String(Number(x.toPrecision(5)));
/** A time in seconds, shown in s, ms, µs or ns. */
export function showMacTime(t: number): string {
  if (t >= 1) return `${showMac(t)} s`;
  if (t >= 1e-3) return `${showMac(t * 1e3)} ms`;
  if (t >= 1e-6) return `${showMac(t * 1e6)} µs`;
  return `${showMac(t * 1e9)} ns`;
}

const positive = (text: string, what: string, example: string, max: number): { v?: number; error?: string } => {
  const t = text.trim().replace(/,/g, '');
  if (!/^(\d+(\.\d+)?|\.\d+)$/.test(t) || Number(t) <= 0) return { error: `Type the ${what} as a positive number, like ${example}.` };
  if (Number(t) > max) return { error: `Use a ${what} of at most ${max.toLocaleString('en-US')}.` };
  return { v: Number(t) };
};

export function parseAloha(fpsText: string, bitsText: string, kbpsText: string): { values?: Omit<AlohaInput, 'kind'>; error?: string } {
  const fps = positive(fpsText, 'number of frames per second', '1000', 1e9);
  if (fps.v === undefined) return { error: fps.error };
  const bits = positive(bitsText, 'frame size in bits', '200', 1e9);
  if (bits.v === undefined) return { error: bits.error };
  const kbps = positive(kbpsText, 'bit rate in kbps', '200', 1e9);
  if (kbps.v === undefined) return { error: kbps.error };
  if ((fps.v * bits.v) / (kbps.v * 1000) > 50) return { error: 'That load is more than 50 frames per frame time, where nothing gets through. Use fewer frames per second or a faster channel.' };
  return { values: { framesPerSecond: fps.v, frameBits: bits.v, kbps: kbps.v } };
}

const alohaS = (kind: AlohaKind, g: number) => g * Math.exp(kind === 'pure' ? -2 * g : -g);

export function solveAloha(input: AlohaInput): AlohaResult {
  const { kind, framesPerSecond, frameBits, kbps } = input;
  const n = showMac;
  const pure = kind === 'pure';
  const frameTime = frameBits / (kbps * 1000);
  const g = framesPerSecond * frameTime;
  const pSuccess = Math.exp(pure ? -2 * g : -g);
  const s = g * pSuccess;
  const delivered = framesPerSecond * pSuccess;
  const other: AlohaKind = pure ? 'slotted' : 'pure';
  const otherS = alohaS(other, g);
  return {
    ...input,
    frameTime,
    g,
    pSuccess,
    s,
    delivered,
    lines: [
      { id: 'tfr', text: `Frame time: Tfr = frame size/bit rate = ${n(frameBits)} bits/${n(kbps)} kbps = ${showMacTime(frameTime)}` },
      { id: 'g', text: `Offered load: G = frames per second × Tfr = ${n(framesPerSecond)} × ${showMacTime(frameTime)} = ${n(g)} frame${g === 1 ? '' : 's'} per frame time` },
      {
        id: 'vulnerable',
        text: pure
          ? `Vulnerable time = 2 × Tfr = ${showMacTime(2 * frameTime)}: a frame is lost if any other starts within one frame time before or after it.`
          : `Vulnerable time = Tfr = ${showMacTime(frameTime)}: frames start only at slot boundaries, so a frame is lost only if another picks the same slot.`,
      },
      { id: 's', text: pure ? `Throughput: S = G × e^(−2G) = ${n(g)} × e^(−${n(2 * g)}) = ${n(s)} (${n(s * 100)}%)` : `Throughput: S = G × e^(−G) = ${n(g)} × e^(−${n(g)}) = ${n(s)} (${n(s * 100)}%)` },
      { id: 'delivered', text: `Successful frames per second = S/Tfr = ${n(s)}/${showMacTime(frameTime)} = about ${Math.round(delivered)}, which is ${n(pSuccess * 100)}% of the ${n(framesPerSecond)} sent.` },
      {
        id: 'max',
        text: pure ? 'The most pure ALOHA can carry is S = 1/(2e) = 0.184 (18.4%), at G = 0.5.' : 'The most slotted ALOHA can carry is S = 1/e = 0.368 (36.8%), at G = 1.',
      },
    ],
    otherLine: `${pure ? 'Slotted' : 'Pure'} ALOHA at the same load would give S = ${n(otherS)} (${n(otherS * 100)}%).`,
  };
}

export function parseCsma(mbpsText: string, metresText: string, speedText: string, bitsText: string): { values?: CsmaInput; error?: string } {
  const mbps = positive(mbpsText, 'bit rate in Mbps', '10', 1e6);
  if (mbps.v === undefined) return { error: mbps.error };
  const metres = positive(metresText, 'cable length in metres', '2500', 1e8);
  if (metres.v === undefined) return { error: metres.error };
  const speed = positive(speedText, 'propagation speed in m/s', '200000000', 3e8);
  if (speed.v === undefined) return { error: speed.error === undefined ? undefined : speed.error.replace('at most 300,000,000', 'at most 300,000,000 (the speed of light)') };
  const bits = positive(bitsText, 'frame size in bits', '512', 1e9);
  if (bits.v === undefined) return { error: bits.error };
  return { values: { mbps: mbps.v, metres: metres.v, speed: speed.v, frameBits: bits.v } };
}

export function solveCsma(input: CsmaInput): CsmaResult {
  const { mbps, metres, speed, frameBits } = input;
  const n = showMac;
  const tp = metres / speed;
  const rate = mbps * 1e6;
  // Rounded to clear floating-point dust such as 511.9999999.
  const minBits = Number((2 * tp * rate).toPrecision(12));
  const frameTime = frameBits / rate;
  const a = tp / frameTime;
  const efficiency = 1 / (1 + 6.44 * a);
  const detects = frameBits >= minBits - 1e-9;
  return {
    ...input,
    tp,
    minBits,
    frameTime,
    a,
    efficiency,
    detects,
    lines: [
      { id: 'tp', text: `Propagation time: Tp = distance/speed = ${n(metres)} m/(${n(speed)} m/s) = ${showMacTime(tp)}` },
      { id: 'slot', text: `Worst case: a collision at the far end takes 2 × Tp = ${showMacTime(2 * tp)} to come back, so a station must still be sending then.` },
      { id: 'min', text: `Minimum frame size = 2 × Tp × bit rate = ${showMacTime(2 * tp)} × ${n(mbps)} Mbps = ${n(minBits)} bits${Number.isInteger(minBits / 8) ? ` (${n(minBits / 8)} bytes)` : ''}` },
      { id: 'tfr', text: `Frame time for ${n(frameBits)} bits: Tfr = ${n(frameBits)}/${n(mbps)} Mbps = ${showMacTime(frameTime)}` },
      { id: 'a', text: `a = Tp/Tfr = ${showMacTime(tp)}/${showMacTime(frameTime)} = ${n(a)}` },
      { id: 'eff', text: `Efficiency ≈ 1/(1 + 6.44a) = 1/(1 + 6.44 × ${n(a)}) = ${n(efficiency)} (${n(efficiency * 100)}%)` },
      {
        id: 'detect',
        text: detects
          ? `A ${n(frameBits)}-bit frame is at least the minimum, so every collision is detected while the frame is still being sent.`
          : `A ${n(frameBits)}-bit frame is shorter than the minimum of ${n(minBits)} bits: it can finish before a collision is heard, so it must be padded.`,
      },
    ],
  };
}
