/**
 * Vigenère cipher: a polyalphabetic substitution. Letters are numbers (A = 0 … Z = 25); the key
 * word is repeated under the message and each message letter is shifted by its key letter:
 *   encrypt  C = (P + K) mod 26        decrypt  P = (C − K) mod 26
 * A one-letter key is the Caesar cipher. The lab also gives the index of coincidence,
 *   IC = Σ f(f − 1) / (N(N − 1)),
 * the chance that two letters picked from the text are the same, which a longer key flattens.
 * Deterministic, no AI. A classical cipher for learning: it is easy to break and protects nothing.
 */

export const VIGENERE_LIMITS = { keyMax: 20, textMax: 60 } as const;

export type VigenereMode = 'encrypt' | 'decrypt';

export interface VigenereInput {
  mode: VigenereMode;
  /** Capital letters only. */
  key: string;
  /** Capital letters only; spaces and punctuation already dropped. */
  text: string;
}

export interface VigenereCell {
  /** Position from 1. */
  pos: number;
  inLetter: string;
  keyLetter: string;
  /** The key letter as a number, 0 to 25. */
  shift: number;
  outLetter: string;
  /** True where the key starts again. */
  keyStart: boolean;
}

export interface VigenereResult {
  input: VigenereInput;
  cells: VigenereCell[];
  /** The key repeated to the length of the message. */
  keystream: string;
  output: string;
  shifts: number[];
  /** Index of coincidence of the message typed and of the result (0 when under two letters). */
  icIn: number;
  icOut: number;
  steps: string[];
  answer: string;
}

const A = 65;
const num = (ch: string) => ch.charCodeAt(0) - A;
const letter = (n: number) => String.fromCharCode(A + (((n % 26) + 26) % 26));

export function fmtVigenere(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Index of coincidence of a string of capital letters. */
export function vigenereIc(text: string): number {
  const n = text.length;
  if (n < 2) return 0;
  const f = new Array<number>(26).fill(0);
  for (const ch of text) f[num(ch)]!++;
  return f.reduce((s, x) => s + x * (x - 1), 0) / (n * (n - 1));
}

export function parseVigenere(modeText: string, keyText: string, messageText: string): { values?: VigenereInput; error?: string } {
  const mode = modeText.trim().toLowerCase();
  if (mode !== 'encrypt' && mode !== 'decrypt') return { error: 'Choose encrypt or decrypt.' };
  const key = keyText.replace(/\s/g, '').toUpperCase();
  if (!key) return { error: 'Type a key word, such as LEMON.' };
  if (!/^[A-Z]+$/.test(key)) return { error: 'The key may only have the letters A to Z.' };
  if (key.length > VIGENERE_LIMITS.keyMax) return { error: `Use a key of at most ${VIGENERE_LIMITS.keyMax} letters.` };
  if (/[^A-Za-z\s.,;:!?'’"()-]/.test(messageText)) return { error: 'The message may only have the letters A to Z. Spaces and punctuation are dropped; digits and other symbols are not allowed.' };
  const text = messageText.replace(/[^A-Za-z]/g, '').toUpperCase();
  if (!text) return { error: 'Type a message with at least one letter.' };
  if (text.length > VIGENERE_LIMITS.textMax) return { error: `Use a message of at most ${VIGENERE_LIMITS.textMax} letters. Yours has ${text.length}.` };
  return { values: { mode, key, text } };
}

export function solveVigenere(input: VigenereInput): VigenereResult {
  const { mode, key, text } = input;
  const m = key.length;
  const sign = mode === 'encrypt' ? 1 : -1;
  const cells: VigenereCell[] = [...text].map((ch, i) => {
    const keyLetter = key[i % m]!;
    const shift = num(keyLetter);
    return { pos: i + 1, inLetter: ch, keyLetter, shift, outLetter: letter(num(ch) + sign * shift), keyStart: i % m === 0 };
  });
  const keystream = cells.map((x) => x.keyLetter).join('');
  const output = cells.map((x) => x.outLetter).join('');
  const shifts = [...key].map(num);
  const icIn = vigenereIc(text);
  const icOut = vigenereIc(output);

  const first = cells[0]!;
  const p0 = num(first.inLetter);
  const raw = p0 + sign * first.shift;
  const wrapped = ((raw % 26) + 26) % 26;
  const wrapNote = raw === wrapped ? '' : raw > 25 ? `; ${raw} − 26 = ${wrapped}` : `; ${String(raw).replace('-', '−')} + 26 = ${wrapped}`;
  const distinct = new Set(shifts).size;
  const steps = [
    'Letters are numbers: A = 0, B = 1, C = 2, … up to Z = 25.',
    `Write the key ${key} again and again under the message: ${keystream}. ${m === 1 ? `The key letter is the shift ${shifts[0]}` : `The key letters are the shifts ${shifts.join(', ')}`}.`,
    mode === 'encrypt'
      ? `Encrypt: add each key letter to the letter above it, mod 26. First letter: ${first.inLetter} (${p0}) + ${first.keyLetter} (${first.shift}) = ${raw}${wrapNote} → ${first.outLetter}.`
      : `Decrypt: take each key letter away from the letter above it, mod 26. First letter: ${first.inLetter} (${p0}) − ${first.keyLetter} (${first.shift}) = ${String(raw).replace('-', '−')}${wrapNote} → ${first.outLetter}.`,
    `Doing the same for all ${text.length} letter${text.length === 1 ? '' : 's'} gives ${output}.`,
    m === 1 || distinct === 1
      ? `Every letter is shifted by the same ${shifts[0]}, so this is a Caesar cipher: each letter always turns into the same letter.`
      : `The key has ${m} letters, so letters ${m} places apart get the same shift. It is ${m} Caesar ciphers taking turns, which is why the same letter can turn into different letters.`,
  ];

  const answer = `${mode === 'encrypt' ? 'Encrypting' : 'Decrypting'} ${text} with the key ${key} gives ${output}.`;
  return { input, cells, keystream, output, shifts, icIn, icOut, steps, answer };
}
