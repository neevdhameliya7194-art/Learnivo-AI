import { describe, expect, it } from 'vitest';
import { fmtVigenere, parseVigenere, solveVigenere, vigenereIc, VIGENERE_LIMITS } from '../src/vigenere';

const run = (...a: Parameters<typeof parseVigenere>) => {
  const p = parseVigenere(...a);
  if (!p.values) throw new Error(p.error);
  return solveVigenere(p.values);
};

let seed = 29;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const word = (n: number) => Array.from({ length: n }, () => String.fromCharCode(65 + Math.floor(rnd() * 26))).join('');

/** The cipher written the other way: look each letter up in the alphabet rotated by the key letter. */
function tableau(text: string, key: string, decrypt: boolean): string {
  const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  return [...text]
    .map((ch, i) => {
      const k = abc.indexOf(key[i % key.length]!);
      const row = abc.slice(k) + abc.slice(0, k);
      return decrypt ? abc[row.indexOf(ch)]! : row[abc.indexOf(ch)]!;
    })
    .join('');
}

describe('Vigenère cipher', () => {
  it('the textbook example: ATTACKATDAWN with LEMON', () => {
    const r = run('encrypt', 'lemon', 'Attack at dawn!');
    expect(r.keystream).toBe('LEMONLEMONLE');
    expect(r.output).toBe('LXFOPVEFRNHR');
    expect(r.shifts).toEqual([11, 4, 12, 14, 13]);
    expect(r.cells.filter((x) => x.keyStart).map((x) => x.pos)).toEqual([1, 6, 11]);
    expect(r.answer).toBe('Encrypting ATTACKATDAWN with the key LEMON gives LXFOPVEFRNHR.');
    expect(r.steps[2]).toBe('Encrypt: add each key letter to the letter above it, mod 26. First letter: A (0) + L (11) = 11 → L.');
    expect(r.steps[4]).toContain('5 Caesar ciphers taking turns');
  });

  it('decrypts it back, and shows the wrap-around', () => {
    const r = run('decrypt', 'LEMON', 'LXFOPVEFRNHR');
    expect(r.output).toBe('ATTACKATDAWN');
    expect(r.answer).toBe('Decrypting LXFOPVEFRNHR with the key LEMON gives ATTACKATDAWN.');
    expect(r.steps[2]).toBe('Decrypt: take each key letter away from the letter above it, mod 26. First letter: L (11) − L (11) = 0 → A.');
    expect(run('decrypt', 'D', 'A').steps[2]).toContain('A (0) − D (3) = −3; −3 + 26 = 23 → X.');
    expect(run('encrypt', 'Z', 'Y').steps[2]).toContain('Y (24) + Z (25) = 49; 49 − 26 = 23 → X.');
  });

  it('a second textbook example: CRYPTOISSHORTFORCRYPTOGRAPHY with ABCD', () => {
    expect(run('encrypt', 'ABCD', 'CRYPTO IS SHORT FOR CRYPTOGRAPHY').output).toBe('CSASTPKVSIQUTGQUCSASTPIUAQJB');
  });

  it('a one-letter key is the Caesar cipher', () => {
    const r = run('encrypt', 'D', 'HELLO');
    expect(r.output).toBe('KHOOR');
    expect(r.steps[4]).toContain('Caesar cipher');
    expect(run('encrypt', 'DDD', 'HELLO').steps[4]).toContain('Caesar cipher');
    // A Caesar shift keeps the letter counts, so the index of coincidence does not change.
    expect(r.icOut).toBeCloseTo(r.icIn, 12);
    expect(run('encrypt', 'A', 'HELLO').output).toBe('HELLO');
  });

  it('index of coincidence', () => {
    expect(vigenereIc('A')).toBe(0);
    expect(vigenereIc('AAAA')).toBe(1);
    expect(vigenereIc('ABCD')).toBe(0);
    // HELLO: only L repeats, 2 × 1 / (5 × 4).
    expect(vigenereIc('HELLO')).toBeCloseTo(0.1, 12);
    expect(fmtVigenere(0.0454545)).toBe('0.04545');
    expect(fmtVigenere(0)).toBe('0');
  });

  it('agrees with a tableau look-up and round-trips on random inputs', () => {
    for (let t = 0; t < 300; t++) {
      const key = word(1 + Math.floor(rnd() * VIGENERE_LIMITS.keyMax));
      const text = word(1 + Math.floor(rnd() * VIGENERE_LIMITS.textMax));
      const enc = solveVigenere({ mode: 'encrypt', key, text });
      expect(enc.output).toBe(tableau(text, key, false));
      const dec = solveVigenere({ mode: 'decrypt', key, text: enc.output });
      expect(dec.output).toBe(text);
      expect(dec.output).toBe(tableau(enc.output, key, true));
      expect(enc.output).toMatch(/^[A-Z]+$/);
      expect(enc.icOut).toBeGreaterThanOrEqual(0);
      expect(enc.icOut).toBeLessThanOrEqual(1);
    }
  });

  it('explains every mistake', () => {
    const err = (...a: Parameters<typeof parseVigenere>) => parseVigenere(...a).error;
    expect(err('sign', 'KEY', 'HELLO')).toBe('Choose encrypt or decrypt.');
    expect(err('encrypt', '  ', 'HELLO')).toBe('Type a key word, such as LEMON.');
    expect(err('encrypt', 'K3Y', 'HELLO')).toBe('The key may only have the letters A to Z.');
    expect(err('encrypt', 'A'.repeat(21), 'HELLO')).toBe('Use a key of at most 20 letters.');
    expect(err('encrypt', 'KEY', 'ROOM 101')).toBe('The message may only have the letters A to Z. Spaces and punctuation are dropped; digits and other symbols are not allowed.');
    expect(err('encrypt', 'KEY', ' ., ')).toBe('Type a message with at least one letter.');
    expect(err('encrypt', 'KEY', 'A'.repeat(61))).toBe('Use a message of at most 60 letters. Yours has 61.');
    expect(parseVigenere(' Decrypt ', 'k e y', 'Hi, there!').values).toEqual({ mode: 'decrypt', key: 'KEY', text: 'HITHERE' });
  });
});
