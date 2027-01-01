/**
 * Virtually indexed, physically tagged (VIPT) caches. The set is picked with the virtual address
 * while the TLB translates. Only the page-offset bits are the same in both addresses, so
 *   no trouble when  offset bits + index bits ≤ page-offset bits, i.e. cache size ÷ ways ≤ page size.
 * Otherwise n index bits lie above the page offset and one physical line can sit in 2ⁿ sets.
 * Deterministic, no AI.
 */

export interface ViptInput {
  cacheKB: number;
  ways: number;
  line: number;
  pageKB: number;
  /** Two virtual addresses for the same physical byte. */
  va1: number;
  va2: number;
}

export interface ViptResult {
  input: ViptInput;
  sets: number;
  lineBits: number;
  indexBits: number;
  pageBits: number;
  /** Index bits above the page offset. */
  riskBits: number;
  colours: number;
  waySizeKB: number;
  /** Fewest ways that make this size safe with this page. */
  safeWays: number;
  /** Largest safe cache with these ways and this page, KB. */
  safeKB: number;
  set1: number;
  set2: number;
  answer: string;
}

export const VIPT_EXAMPLES: { label: string; cache: string; ways: string; line: string; page: string; va1: string; va2: string }[] = [
  { label: '32 KB, 4-way', cache: '32', ways: '4', line: '64', page: '4', va1: '12340', va2: '57340' },
  { label: '32 KB, 8-way', cache: '32', ways: '8', line: '64', page: '4', va1: '12340', va2: '57340' },
  { label: '64 KB, 2-way', cache: '64', ways: '2', line: '64', page: '4', va1: '12340', va2: '57340' },
  { label: '16 KB pages', cache: '64', ways: '4', line: '64', page: '16', va1: '12340', va2: '56340' },
];

const pow2 = (n: number) => Number.isInteger(n) && n >= 1 && Number.isInteger(Math.log2(n));
const hexText = (n: number) => `0x${n.toString(16).toUpperCase()}`;

export function parseVipt(cacheText: string, waysText: string, lineText: string, pageText: string, va1Text: string, va2Text: string): { values?: ViptInput; error?: string } {
  const num = (s: string) => (/^\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [cacheKB, ways, line, pageKB] = [num(cacheText), num(waysText), num(lineText), num(pageText)];
  if (!pow2(cacheKB) || cacheKB > 1024) return { error: 'The cache size is a power of two from 1 to 1024 KB.' };
  if (!pow2(ways) || ways > 64) return { error: 'The number of ways is a power of two from 1 to 64.' };
  if (!pow2(line) || line < 16 || line > 256) return { error: 'A line is 16, 32, 64, 128 or 256 bytes.' };
  if (!pow2(pageKB) || pageKB > 64) return { error: 'The page size is a power of two from 1 to 64 KB.' };
  if (ways * line > cacheKB * 1024) return { error: `${ways} ways of ${line} bytes need more than ${cacheKB} KB.` };
  const hex = (s: string) => {
    const t = s.trim().replace(/^0x/i, '');
    return /^[0-9a-f]{1,8}$/i.test(t) ? parseInt(t, 16) : NaN;
  };
  const [va1, va2] = [hex(va1Text), hex(va2Text)];
  if (Number.isNaN(va1) || Number.isNaN(va2)) return { error: 'An address is 1 to 8 hexadecimal digits, such as 12340.' };
  const page = pageKB * 1024;
  if (va1 % page !== va2 % page) return { error: `Two names of one byte must have the same page offset, the last ${Math.log2(page)} bits. Here they are ${hexText(va1 % page)} and ${hexText(va2 % page)}.` };
  return { values: { cacheKB, ways, line, pageKB, va1, va2 } };
}

export function solveVipt(input: ViptInput): ViptResult {
  const { cacheKB, ways, line, pageKB, va1, va2 } = input;
  const sets = (cacheKB * 1024) / (ways * line);
  const [lineBits, indexBits, pageBits] = [Math.log2(line), Math.log2(sets), Math.log2(pageKB * 1024)];
  const riskBits = Math.max(0, lineBits + indexBits - pageBits);
  const colours = 2 ** riskBits;
  const setOf = (a: number) => Math.floor(a / line) % sets;
  const top = lineBits + indexBits - 1;
  return {
    input,
    sets,
    lineBits,
    indexBits,
    pageBits,
    riskBits,
    colours,
    waySizeKB: cacheKB / ways,
    safeWays: Math.max(1, cacheKB / pageKB),
    safeKB: pageKB * ways,
    set1: setOf(va1),
    set2: setOf(va2),
    answer: riskBits
      ? `Not safe: ${riskBits} index bit${riskBits === 1 ? '' : 's'} (${riskBits === 1 ? `bit ${top}` : `bits ${pageBits} to ${top}`}) can change in translation, so one line of memory can sit in ${colours} different sets.`
      : 'Safe: every index bit is inside the page offset, so all names of a line lead to the same set.',
  };
}
