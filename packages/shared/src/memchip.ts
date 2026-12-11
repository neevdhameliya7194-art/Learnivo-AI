/**
 * Building a memory from smaller chips: a W × b memory from w × c chips needs (W ÷ w) banks of
 * (b ÷ c) chips side by side. The low log2(w) address bits go to every chip, the high
 * log2(W ÷ w) bits go to a decoder whose outputs select one bank (chip select), and the data bus is
 * b bits wide. Gives the address range of every bank. Word-addressable; deterministic, no AI.
 */

export interface MemChipInput {
  /** Words and bits per word of the memory wanted. */
  words: number;
  bits: number;
  /** Words and bits per word of one chip. */
  chipWords: number;
  chipBits: number;
}

export interface MemBank {
  index: number;
  /** First and last word address. */
  start: number;
  end: number;
  /** Decoder output (high address bits) as a binary string. */
  select: string;
}

export interface MemChipResult {
  input: MemChipInput;
  banks: number;
  perBank: number;
  chips: number;
  addrLines: number;
  chipLines: number;
  decoderIn: number;
  banksList: MemBank[];
  lines: string[];
  answer: string;
}

const UNITS: Record<string, number> = { '': 1, K: 2 ** 10, M: 2 ** 20, G: 2 ** 30 };

/** "16K" → 16384, "2M" → 2097152, "512" → 512. */
export function parseWords(text: string): number | null {
  const m = /^\s*(\d+)\s*([KMG]?)\s*$/i.exec(text);
  if (!m) return null;
  return Number(m[1]) * UNITS[m[2]!.toUpperCase()]!;
}

/** 16384 → "16K". */
export function showWords(n: number): string {
  for (const [u, v] of [['G', 2 ** 30], ['M', 2 ** 20], ['K', 2 ** 10]] as const) if (n >= v && n % v === 0) return `${n / v}${u}`;
  return String(n);
}

const pow2 = (n: number) => Number.isInteger(n) && n >= 1 && Number.isInteger(Math.log2(n));
const hex = (n: number, digits: number) => n.toString(16).toUpperCase().padStart(digits, '0');

/** "16K × 16" → [16384, 16]. */
function size(text: string, what: string): { value?: [number, number]; error?: string } {
  const m = /^\s*([0-9]+\s*[KMGkmg]?)\s*[x×*]\s*(\d+)\s*$/.exec(text);
  if (!m) return { error: `Write the ${what} as words × bits, such as 16K × 8.` };
  const w = parseWords(m[1]!)!;
  const b = Number(m[2]);
  if (!pow2(w)) return { error: `The number of words in the ${what} must be a power of 2 (such as 1K, 4K or 64K).` };
  if (b < 1 || b > 64) return { error: `Use 1 to 64 bits per word in the ${what}.` };
  return { value: [w, b] };
}

export function parseMemChip(memory: string, chip: string): { values?: MemChipInput; error?: string } {
  const a = size(memory, 'memory');
  if (a.error) return { error: a.error };
  const b = size(chip, 'chip');
  if (b.error) return { error: b.error };
  const [W, B] = a.value!;
  const [w, c] = b.value!;
  if (W > 2 ** 32) return { error: 'Keep the memory at most 4G words.' };
  if (w > W) return { error: 'A chip holds more words than the whole memory: use a smaller chip or a larger memory.' };
  if (B < c || B % c !== 0) return { error: `The word length ${B} must be a whole multiple of the chip's ${c} bits.` };
  if ((W / w) * (B / c) > 4096) return { error: 'That needs more than 4096 chips. Use bigger chips.' };
  return { values: { words: W, bits: B, chipWords: w, chipBits: c } };
}

export function solveMemChip(input: MemChipInput): MemChipResult {
  const { words, bits, chipWords, chipBits } = input;
  const banks = words / chipWords;
  const perBank = bits / chipBits;
  const chips = banks * perBank;
  const addrLines = Math.log2(words);
  const chipLines = Math.log2(chipWords);
  const decoderIn = addrLines - chipLines;
  const digits = Math.max(1, Math.ceil(addrLines / 4));
  const banksList: MemBank[] = Array.from({ length: banks }, (_, i) => ({
    index: i,
    start: i * chipWords,
    end: (i + 1) * chipWords - 1,
    select: decoderIn ? i.toString(2).padStart(decoderIn, '0') : '',
  }));
  const lines = [
    `Chips = (${showWords(words)} ÷ ${showWords(chipWords)}) × (${bits} ÷ ${chipBits}) = ${banks} × ${perBank} = ${chips}`,
    `${banks} bank${banks === 1 ? ' (row)' : 's (rows)'} with ${perBank === 1 ? 'one chip each, which gives the whole word' : `${perBank} chips side by side, which together give ${bits} bits`}`,
    `Address lines = log₂ ${showWords(words)} = ${addrLines}; each chip needs log₂ ${showWords(chipWords)} = ${chipLines} of them (A${chipLines - 1}–A0)`,
    decoderIn
      ? `The other ${decoderIn} line${decoderIn === 1 ? '' : 's'} (A${addrLines - 1}–A${chipLines}) go to a ${decoderIn}-to-${banks} decoder; each output is the chip select of one bank`
      : 'One bank, so no decoder is needed: chip select can be tied to the memory request',
    `Data lines = ${bits}; bank k holds addresses k × ${showWords(chipWords)} to (k + 1) × ${showWords(chipWords)} − 1, ${hex(0, digits)}–${hex(chipWords - 1, digits)} for bank 0`,
  ];
  const answer = `${chips} chip${chips === 1 ? '' : 's'} (${banks} × ${perBank}), ${addrLines} address lines${decoderIn ? ` with a ${decoderIn}-to-${banks} decoder` : ''}, ${bits} data lines.`;
  return { input, banks, perBank, chips, addrLines, chipLines, decoderIn, banksList, lines, answer };
}

/** Bank, address inside the chip and the hex digits for one word address. */
export function memChipLocate(r: MemChipResult, addr: number): { bank: number; offset: number; hex: string } {
  const digits = Math.max(1, Math.ceil(r.addrLines / 4));
  return { bank: Math.floor(addr / r.input.chipWords), offset: addr % r.input.chipWords, hex: hex(addr, digits) };
}

export const memChipHex = (n: number, r: MemChipResult) => hex(n, Math.max(1, Math.ceil(r.addrLines / 4)));
