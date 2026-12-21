/**
 * The Playfair cipher. The key word, then the rest of the alphabet, fill a 5 × 5 square row by row
 * with repeated letters dropped and I and J sharing a cell. Plaintext is split into pairs: a pair of
 * the same letter gets the filler X put between (Q when the letter is X itself), and an odd last
 * letter is padded the same way. Each pair is then replaced:
 *   same row: the letter to the right of each (wrapping round); same column: the letter below;
 *   otherwise the letters at the other two corners of their rectangle, keeping each letter's row.
 * Decryption moves left and up instead. Deterministic, no AI.
 */

export const PLAYFAIR_LIMITS = { maxLetters: 200, maxKey: 40 } as const;

export type PlayfairMode = 'encrypt' | 'decrypt';
export type PlayfairRule = 'row' | 'column' | 'rectangle';

export interface PlayfairInput {
  key: string;
  text: string;
  mode: PlayfairMode;
}

export interface PlayfairPair {
  inText: string;
  outText: string;
  rule: PlayfairRule;
  /** [row, col] of each input letter and each output letter. */
  from: [[number, number], [number, number]];
  to: [[number, number], [number, number]];
  note: string;
}

export interface PlayfairResult {
  input: PlayfairInput;
  /** Key letters after J → I and repeats dropped. */
  keyLetters: string;
  square: string[][];
  /** Input letters after cleaning (A–Z only, J → I). */
  letters: string;
  /** Pairs as split (with fillers when encrypting). */
  pairs: string[];
  fillers: number;
  steps: PlayfairPair[];
  output: string;
  answer: string;
}

const clean = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .replace(/J/g, 'I');

/** The 5 × 5 square for a key (I and J share a cell). */
export function playfairSquare(key: string): string[][] {
  const seen = new Set<string>();
  const order: string[] = [];
  for (const ch of clean(key) + 'ABCDEFGHIKLMNOPQRSTUVWXYZ') {
    if (seen.has(ch)) continue;
    seen.add(ch);
    order.push(ch);
  }
  return Array.from({ length: 5 }, (_, i) => order.slice(5 * i, 5 * i + 5));
}

/** Split cleaned plaintext into pairs, putting X between doubled letters (Q for XX) and padding an odd end. */
export function playfairPairs(letters: string): { pairs: string[]; fillers: number } {
  const pairs: string[] = [];
  let fillers = 0;
  let k = 0;
  while (k < letters.length) {
    const a = letters[k]!;
    const b = letters[k + 1];
    if (b === undefined || b === a) {
      pairs.push(a + (a === 'X' ? 'Q' : 'X'));
      fillers++;
      k += 1;
    } else {
      pairs.push(a + b);
      k += 2;
    }
  }
  return { pairs, fillers };
}

export function parsePlayfair(key: string, text: string, mode: string): { values?: PlayfairInput; error?: string } {
  if (mode !== 'encrypt' && mode !== 'decrypt') return { error: 'Choose encrypt or decrypt.' };
  const k = clean(key);
  if (!k) return { error: 'Enter a key word with at least one letter, such as MONARCHY.' };
  if (key.replace(/\s/g, '').length > PLAYFAIR_LIMITS.maxKey) return { error: `Keep the key to ${PLAYFAIR_LIMITS.maxKey} characters.` };
  const t = clean(text);
  if (!t) return { error: mode === 'encrypt' ? 'Enter the plaintext: letters A to Z (spaces and punctuation are dropped).' : 'Enter the ciphertext: letters A to Z.' };
  if (t.length > PLAYFAIR_LIMITS.maxLetters) return { error: `Use at most ${PLAYFAIR_LIMITS.maxLetters} letters.` };
  if (mode === 'decrypt') {
    if (t.length % 2 === 1) return { error: `The ciphertext has ${t.length} letters; Playfair ciphertext always has an even number.` };
    for (let i = 0; i < t.length; i += 2)
      if (t[i] === t[i + 1]) return { error: `Pair ${i / 2 + 1} of the ciphertext is ${t[i]}${t[i]}; Playfair never produces a pair of the same letter.` };
  }
  return { values: { key, text, mode } };
}

const RULE_NAME: Record<PlayfairRule, string> = { row: 'same row', column: 'same column', rectangle: 'rectangle' };

export function solvePlayfair(input: PlayfairInput): PlayfairResult {
  const square = playfairSquare(input.key);
  const pos = new Map<string, [number, number]>();
  square.forEach((row, i) => row.forEach((ch, j) => pos.set(ch, [i, j])));
  const keyLetters = [...new Set(clean(input.key))].join('');
  const letters = clean(input.text);
  const enc = input.mode === 'encrypt';
  const { pairs, fillers } = enc ? playfairPairs(letters) : { pairs: letters.match(/../g) ?? [], fillers: 0 };
  const d = enc ? 1 : 4; // +1 or −1 mod 5
  const steps: PlayfairPair[] = pairs.map((p) => {
    const [r1, c1] = pos.get(p[0]!)!;
    const [r2, c2] = pos.get(p[1]!)!;
    let rule: PlayfairRule;
    let to: [[number, number], [number, number]];
    if (r1 === r2) {
      rule = 'row';
      to = [
        [r1, (c1 + d) % 5],
        [r2, (c2 + d) % 5],
      ];
    } else if (c1 === c2) {
      rule = 'column';
      to = [
        [(r1 + d) % 5, c1],
        [(r2 + d) % 5, c2],
      ];
    } else {
      rule = 'rectangle';
      to = [
        [r1, c2],
        [r2, c1],
      ];
    }
    const outText = square[to[0][0]]![to[0][1]]! + square[to[1][0]]![to[1][1]]!;
    const way = rule === 'row' ? (enc ? 'each letter moves one place right' : 'each letter moves one place left') : rule === 'column' ? (enc ? 'each letter moves one place down' : 'each letter moves one place up') : 'each letter takes the other corner in its own row';
    return {
      inText: p,
      outText,
      rule,
      from: [
        [r1, c1],
        [r2, c2],
      ],
      to,
      note: `${p} → ${outText}: ${p[0]} and ${p[1]} ${rule === 'rectangle' ? `form a rectangle (rows ${r1 + 1} and ${r2 + 1}, columns ${c1 + 1} and ${c2 + 1})` : `are in the ${RULE_NAME[rule]}`}, so ${way}.`,
    };
  });
  const output = steps.map((s) => s.outText).join('');
  const answer = enc
    ? `${letters} splits into ${pairs.join(' ')}${fillers ? ` (${fillers} filler${fillers === 1 ? '' : 's'} added)` : ''} and encrypts to ${output}.`
    : `${letters} decrypts to ${output}; remove any X or Q fillers that do not belong to read the message.`;
  return { input, keyLetters, square, letters, pairs, fillers, steps, output, answer };
}
