/**
 * CDMA (code division multiple access): every station multiplies its bits by its own chip sequence,
 * the signals add on the channel, and an inner product with a station's code pulls its bits out
 * again. Deterministic, no AI.
 */

export const CDMA_LIMITS = { maxStations: 6, minChips: 2, maxChips: 8, maxBits: 4 } as const;

/** 1, 0, or null while the station is silent. */
export type CdmaBit = 1 | 0 | null;

export interface CdmaStation {
  name: string;
  /** +1 or −1 for each chip. */
  code: number[];
  bits: CdmaBit[];
}

export interface CdmaDecode {
  station: string;
  /** Sum of signal × code over the chips. */
  sum: number;
  /** sum ÷ number of chips. */
  value: number;
  sent: CdmaBit;
  heard: CdmaBit;
  ok: boolean;
}

export interface CdmaSlot {
  /** What each station puts on the channel, chip by chip. */
  sent: number[][];
  signal: number[];
  decoded: CdmaDecode[];
}

export interface CdmaResult {
  stations: CdmaStation[];
  chips: number;
  slots: CdmaSlot[];
  /** Pairs of stations whose codes are not orthogonal, with the inner product ÷ chips. */
  clashes: { a: string; b: string; product: number }[];
  wrong: number;
  lines: string[];
  answer: string;
}

export const showCdma = (x: number): string => String(Number(x.toPrecision(4)) + 0).replace('-', '−');
const signed = (x: number) => (x > 0 ? `+${x}` : showCdma(x));
export const cdmaChipsText = (xs: readonly number[]): string => `(${xs.map(signed).join(' ')})`;
export const cdmaBitText = (b: CdmaBit): string => (b === null ? 'silent' : String(b));

/** The rows of the n × n Walsh (Hadamard) table; n is a power of 2. */
export function walshCodes(n: number): number[][] {
  let rows = [[1]];
  while (rows.length < n) rows = [...rows.map((r) => [...r, ...r]), ...rows.map((r) => [...r, ...r.map((x) => -x)])];
  return rows;
}

export function parseCdma(text: string): { values?: CdmaStation[]; error?: string } {
  const L = CDMA_LIMITS;
  const rows = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (rows.length < 1 || rows.length > L.maxStations) return { error: `Type 1 to ${L.maxStations} stations, one on each line.` };
  const stations: CdmaStation[] = [];
  for (let i = 0; i < rows.length; i++) {
    const words = rows[i]!.replace(/[−–]/g, '-').split(/\s+/);
    if (words.length !== 3) return { error: `Line ${i + 1} needs a name, a chip code and the bits, such as "A ++-- 10".` };
    const [name, code, bits] = [words[0]!.toUpperCase(), words[1]!, words[2]!];
    if (name.length > 3) return { error: `Line ${i + 1}: keep the name to 3 letters or fewer.` };
    if (stations.some((s) => s.name === name)) return { error: `Two stations are called ${name}.` };
    if (!/^[+-]+$/.test(code) || code.length < L.minChips || code.length > L.maxChips) return { error: `${name}: the chip code must be ${L.minChips} to ${L.maxChips} plus and minus signs.` };
    if (!/^[01-]+$/.test(bits) || bits.length > L.maxBits) return { error: `${name}: type 1 to ${L.maxBits} bits, each 1, 0 or - for silent.` };
    if (stations[0] && code.length !== stations[0].code.length) return { error: `${name} has ${code.length} chips but ${stations[0].name} has ${stations[0].code.length}. All codes must be the same length.` };
    if (stations[0] && bits.length !== stations[0].bits.length) return { error: `${name} has ${bits.length} bit${bits.length === 1 ? '' : 's'} but ${stations[0].name} has ${stations[0].bits.length}. Use - for a silent bit.` };
    stations.push({ name, code: [...code].map((c) => (c === '+' ? 1 : -1)), bits: [...bits].map((b): CdmaBit => (b === '1' ? 1 : b === '0' ? 0 : null)) });
  }
  return { values: stations };
}

const dot = (a: readonly number[], b: readonly number[]) => a.reduce((s, x, i) => s + x * b[i]!, 0);

/** The value is about +1 for a 1, −1 for a 0 and 0 for silence, so the nearest of the three is taken. */
export function cdmaDecide(value: number): CdmaBit {
  return value > 0.5 ? 1 : value < -0.5 ? 0 : null;
}

export function solveCdma(stations: CdmaStation[]): CdmaResult {
  const chips = stations[0]!.code.length;
  const slots = stations[0]!.bits.map((_, t): CdmaSlot => {
    const sent = stations.map((s) => s.code.map((c) => (s.bits[t] === null ? 0 : s.bits[t] ? c : -c) + 0));
    const signal = Array.from({ length: chips }, (_, k) => sent.reduce((a, x) => a + x[k]!, 0));
    const decoded = stations.map((s): CdmaDecode => {
      const sum = dot(signal, s.code);
      const value = sum / chips;
      const heard = cdmaDecide(value);
      return { station: s.name, sum, value, sent: s.bits[t]!, heard, ok: heard === s.bits[t] };
    });
    return { sent, signal, decoded };
  });
  const clashes: CdmaResult['clashes'] = [];
  stations.forEach((a, i) =>
    stations.slice(i + 1).forEach((b) => {
      const product = dot(a.code, b.code) / chips;
      if (product) clashes.push({ a: a.name, b: b.name, product });
    }),
  );
  const wrong = slots.reduce((n, s) => n + s.decoded.filter((d) => !d.ok).length, 0);
  const total = slots.length * stations.length;
  return {
    stations,
    chips,
    slots,
    clashes,
    wrong,
    lines: [
      stations.length === 1
        ? 'There is only one station, so nothing can interfere.'
        : clashes.length
          ? `Not orthogonal: ${clashes.map((x) => `${x.a}·${x.b} = ${showCdma(x.product)}`).join(', ')}. These stations leak into each other.`
          : 'Every pair of codes is orthogonal: the inner product of two different codes is 0.',
      `Each bit is spread over ${chips} chips, so the channel needs ${chips} times the bandwidth of the bits.`,
      `At most ${chips} codes of ${chips} chips can be orthogonal to each other.`,
    ],
    answer: wrong ? `${wrong} of ${total} readings ${wrong === 1 ? 'is' : 'are'} wrong.` : 'Every bit comes back correctly from the added-up signal.',
  };
}
