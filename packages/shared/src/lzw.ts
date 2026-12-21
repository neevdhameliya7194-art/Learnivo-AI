/**
 * LZW (Lempel–Ziv–Welch) compression. The dictionary starts with the single symbols (codes 1, 2, …).
 * The encoder repeatedly takes the longest phrase in the dictionary that starts at the current
 * position, outputs its code and adds that phrase plus the next symbol as a new entry. The decoder
 * rebuilds the same dictionary one step behind; when it receives the code it is about to create
 * (the cScSc case), the entry must be the previous phrase plus its own first symbol.
 * Deterministic, no AI.
 */

export const LZW_LIMITS = { maxText: 40, maxAlphabet: 10 } as const;

export interface LzwInput {
  text: string;
  /** Starting dictionary, in code order. */
  alphabet: string[];
}

export interface LzwStep {
  /** Position in the text where the phrase starts (0-based). */
  at: number;
  phrase: string;
  code: number;
  /** The entry added after this code, if any. */
  added?: { phrase: string; code: number };
  note: string;
}

export interface LzwDecodeRow {
  code: number;
  phrase: string;
  /** True when the code was not yet in the decoder's dictionary (the cScSc case). */
  special: boolean;
  added?: { phrase: string; code: number };
}

export interface LzwResult {
  input: LzwInput;
  steps: LzwStep[];
  codes: number[];
  decode: LzwDecodeRow[];
  decoded: string;
  dictSize: number;
  bitsPerCode: number;
  bitsPerSymbol: number;
  outBits: number;
  inBits: number;
  answer: string;
}

const bitsFor = (count: number) => Math.max(1, Math.ceil(Math.log2(count)));

export function parseLzw(textIn: string, alphabetIn: string): { values?: LzwInput; error?: string } {
  const text = textIn.trim();
  if (!text || /\s/.test(text) || [...text].length > LZW_LIMITS.maxText) return { error: `Type the text to compress: 1 to ${LZW_LIMITS.maxText} symbols, no spaces.` };
  const chars = [...text];
  const given = [...alphabetIn.replace(/[\s,]+/g, '')];
  let alphabet: string[];
  if (!given.length) alphabet = [...new Set(chars)].sort();
  else {
    if (new Set(given).size !== given.length) return { error: 'The starting dictionary lists each symbol once.' };
    alphabet = given;
  }
  if (alphabet.length > LZW_LIMITS.maxAlphabet) return { error: `Use at most ${LZW_LIMITS.maxAlphabet} different symbols.` };
  for (const ch of chars) if (!alphabet.includes(ch)) return { error: `"${ch}" is in the text but not in the starting dictionary.` };
  return { values: { text, alphabet } };
}

export function lzwDecode(codes: number[], alphabet: string[]): LzwDecodeRow[] {
  const dict = new Map<number, string>(alphabet.map((a, i) => [i + 1, a]));
  let next = alphabet.length + 1;
  const rows: LzwDecodeRow[] = [];
  let prev = '';
  for (const code of codes) {
    const special = !dict.has(code);
    if (special && code !== next) throw new Error(`Code ${code} cannot be decoded.`);
    const phrase = special ? prev + [...prev][0] : dict.get(code)!;
    let added: LzwDecodeRow['added'];
    if (prev) {
      added = { phrase: prev + [...phrase][0], code: next };
      dict.set(next++, added.phrase);
    }
    rows.push({ code, phrase, special, added });
    prev = phrase;
  }
  return rows;
}

export function solveLzw(input: LzwInput): LzwResult {
  const { text, alphabet } = input;
  const chars = [...text];
  const dict = new Map<string, number>(alphabet.map((a, i) => [a, i + 1]));
  let next = alphabet.length + 1;
  const steps: LzwStep[] = [];
  let i = 0;
  while (i < chars.length) {
    let phrase = chars[i]!;
    let j = i + 1;
    while (j < chars.length && dict.has(phrase + chars[j])) phrase += chars[j++];
    const code = dict.get(phrase)!;
    let added: LzwStep['added'];
    if (j < chars.length) {
      added = { phrase: phrase + chars[j], code: next };
      dict.set(added.phrase, next++);
    }
    const note = added
      ? `Longest known phrase at position ${i + 1} is "${phrase}": output ${code}, then add "${added.phrase}" as code ${added.code}.`
      : `Longest known phrase at position ${i + 1} is "${phrase}" and the text ends: output ${code}.`;
    steps.push({ at: i, phrase, code, added, note });
    i = j;
  }
  const codes = steps.map((s) => s.code);
  const decode = lzwDecode(codes, alphabet);
  const decoded = decode.map((d) => d.phrase).join('');
  const dictSize = next - 1;
  const bitsPerCode = bitsFor(dictSize);
  const bitsPerSymbol = bitsFor(alphabet.length);
  const outBits = codes.length * bitsPerCode;
  const inBits = chars.length * bitsPerSymbol;
  const answer =
    `Codes ${codes.join(' ')}: ${codes.length} code${codes.length === 1 ? '' : 's'} for ${chars.length} symbol${chars.length === 1 ? '' : 's'}, dictionary of ${dictSize}. ` +
    `At ${bitsPerCode} bit${bitsPerCode === 1 ? '' : 's'} a code that is ${outBits} bit${outBits === 1 ? '' : 's'} against ${inBits} for the plain symbols.`;
  return { input, steps, codes, decode, decoded, dictSize, bitsPerCode, bitsPerSymbol, outBits, inBits, answer };
}
