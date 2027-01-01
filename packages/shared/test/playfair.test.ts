import { describe, expect, it } from 'vitest';
import { parsePlayfair, playfairPairs, playfairSquare, solvePlayfair } from '../src/playfair';

const run = (key: string, text: string, mode: string) => {
  const p = parsePlayfair(key, text, mode);
  if (!p.values) throw new Error(p.error);
  return solvePlayfair(p.values);
};

describe('Playfair cipher', () => {
  it('textbook: key MONARCHY, plaintext "instruments"', () => {
    expect(playfairSquare('monarchy').map((r) => r.join(''))).toEqual(['MONAR', 'CHYBD', 'EFGIK', 'LPQST', 'UVWXZ']);
    const r = run('MONARCHY', 'instruments', 'encrypt');
    expect(r.pairs).toEqual(['IN', 'ST', 'RU', 'ME', 'NT', 'SX']);
    // S and X share column 4, so SX moves down to XA (notes that pad with Z get SZ → TX instead).
    expect(r.output).toBe('GATLMZCLRQXA');
    expect(r.steps[5]!.note).toBe('SX → XA: S and X are in the same column, so each letter moves one place down.');
    expect(r.answer).toBe('INSTRUMENTS splits into IN ST RU ME NT SX (1 filler added) and encrypts to GATLMZCLRQXA.');
    expect(r.steps[0]!.note).toBe('IN → GA: I and N form a rectangle (rows 3 and 1, columns 4 and 3), so each letter takes the other corner in its own row.');
    expect(r.steps[1]!.rule).toBe('row');
    expect(r.steps[2]!.rule).toBe('rectangle');
    expect(r.steps[3]!.rule).toBe('column');
    expect(r.steps[3]!.note).toBe('ME → CL: M and E are in the same column, so each letter moves one place down.');
  });

  it('textbook: key "playfair example", "Hide the gold in the tree stump"', () => {
    const r = run('playfair example', 'Hide the gold in the tree stump', 'encrypt');
    expect(r.pairs.join(' ')).toBe('HI DE TH EG OL DI NT HE TR EX ES TU MP');
    expect(r.output).toBe('BMODZBXDNABEKUDMUIXMMOUVIF');
    const back = run('playfair example', r.output, 'decrypt');
    expect(back.output).toBe('HIDETHEGOLDINTHETREXESTUMP');
    expect(back.answer).toBe('BMODZBXDNABEKUDMUIXMMOUVIF decrypts to HIDETHEGOLDINTHETREXESTUMP; remove any X or Q fillers that do not belong to read the message.');
  });

  it('fillers: X between doubled letters, Q for a doubled X, and padding an odd end; J reads as I', () => {
    expect(playfairPairs('BALLOON')).toEqual({ pairs: ['BA', 'LX', 'LO', 'ON'], fillers: 1 });
    expect(playfairPairs('XXA')).toEqual({ pairs: ['XQ', 'XA'], fillers: 1 });
    expect(playfairPairs('ABC')).toEqual({ pairs: ['AB', 'CX'], fillers: 1 });
    expect(playfairPairs('X')).toEqual({ pairs: ['XQ'], fillers: 1 });
    expect(run('KEY', 'jam', 'encrypt').letters).toBe('IAM');
  });

  it('random keys and texts: the square is a permutation, no pair maps a letter to itself, and decrypting gives the pairs back', () => {
    let seed = 11;
    const rnd = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    const word = (n: number) => Array.from({ length: n }, () => String.fromCharCode(65 + Math.floor(rnd() * 26))).join('');
    for (let k = 0; k < 300; k++) {
      const key = word(1 + Math.floor(rnd() * 12));
      const sq = playfairSquare(key);
      expect(sq.flat().sort().join('')).toBe('ABCDEFGHIKLMNOPQRSTUVWXYZ');
      const e = run(key, word(1 + Math.floor(rnd() * 40)), 'encrypt');
      expect(e.output.length).toBe(2 * e.pairs.length);
      for (const s of e.steps) {
        expect(s.outText[0]).not.toBe(s.inText[0]);
        expect(s.outText[1]).not.toBe(s.inText[1]);
        expect(s.outText[0]).not.toBe(s.outText[1]);
      }
      const d = run(key, e.output, 'decrypt');
      expect(d.output).toBe(e.pairs.join(''));
    }
  });

  it('clear mistakes', () => {
    expect(parsePlayfair('KEY', 'HELLO', 'swap').error).toBe('Choose encrypt or decrypt.');
    expect(parsePlayfair('123', 'HELLO', 'encrypt').error).toBe('Enter a key word with at least one letter, such as MONARCHY.');
    expect(parsePlayfair('A'.repeat(41), 'HELLO', 'encrypt').error).toBe('Keep the key to 40 characters.');
    expect(parsePlayfair('KEY', '!!', 'encrypt').error).toBe('Enter the plaintext: letters A to Z (spaces and punctuation are dropped).');
    expect(parsePlayfair('KEY', '', 'decrypt').error).toBe('Enter the ciphertext: letters A to Z.');
    expect(parsePlayfair('KEY', 'A'.repeat(201), 'encrypt').error).toBe('Use at most 200 letters.');
    expect(parsePlayfair('KEY', 'ABC', 'decrypt').error).toBe('The ciphertext has 3 letters; Playfair ciphertext always has an even number.');
    expect(parsePlayfair('KEY', 'ABCC', 'decrypt').error).toBe('Pair 2 of the ciphertext is CC; Playfair never produces a pair of the same letter.');
  });
});
