import { describe, expect, it } from 'vitest';
import { hillAdj, hillDet, hillInverseMod, parseHill, solveHill, type HillMode, type HillOrder } from '../src/hill';

const run = (key: string, text: string, mode: HillMode = 'encrypt', order: HillOrder = 'column', pad = 'X') => {
  const p = parseHill(key, text, mode, order, pad);
  if (!p.values) throw new Error(p.error);
  return solveHill(p.values);
};

const mod = (a: number) => ((a % 26) + 26) % 26;

describe('Hill cipher', () => {
  it('textbook 2 × 2: HELP → HIAT with K = [3 3; 2 5], and K⁻¹ = [15 17; 20 9]', () => {
    const r = run('3 3; 2 5', 'help');
    expect(r.output).toBe('HIAT');
    expect(r.detMod).toBe(9);
    expect(r.detInv).toBe(3);
    expect(r.inverse).toEqual([
      [15, 17],
      [20, 9],
    ]);
    expect(r.roundTrip).toBe(true);
    expect(r.answer).toBe('HELP encrypts to HIAT with this 2 × 2 key.');
    expect(r.lines[3]).toBe('First block HE = (7, 4): 3×7 + 3×4 = 33 ≡ 7; 2×7 + 5×4 = 34 ≡ 8, giving HI.');
    const d = run('3 3; 2 5', 'HIAT', 'decrypt');
    expect(d.output).toBe('HELP');
    expect(d.answer).toBe('HIAT decrypts to HELP with K⁻¹ = [15 17; 20 9].');
  });

  it('textbook 3 × 3 with row vectors (C = P·K): PAYMOREMONEY → RRLMWBKASPDH', () => {
    const r = run('17 17 5; 21 18 21; 2 2 19', 'pay more money', 'encrypt', 'row');
    expect(r.output).toBe('RRLMWBKASPDH');
    expect(r.det).toBe(-939);
    expect(r.detMod).toBe(23);
    expect(r.detInv).toBe(17);
    expect(r.inverse).toEqual([
      [4, 9, 15],
      [15, 17, 6],
      [24, 0, 17],
    ]);
    expect(run('17 17 5; 21 18 21; 2 2 19', 'RRLMWBKASPDH', 'decrypt', 'row').output).toBe('PAYMOREMONEY');
  });

  it('3 × 3 column vectors: ACT → POH with the key GYBNQKURP', () => {
    expect(run('6 24 1; 13 16 10; 20 17 15', 'ACT').output).toBe('POH');
    expect(run('6 24 1; 13 16 10; 20 17 15', 'POH', 'decrypt').output).toBe('ACT');
  });

  it('pads the last block, reduces entries mod 26 and accepts − and commas', () => {
    const r = run('29, −23 / 2 5', 'Hello!', 'encrypt', 'column', 'z');
    expect(r.key).toEqual([
      [3, 3],
      [2, 5],
    ]);
    expect(r.letters).toBe('HELLOZ');
    expect(r.padded).toBe(1);
    expect(r.lines[3]).toBe('5 letters do not fill the last block of 2, so one padding Z is added: HELLOZ.');
    expect(r.answer).toContain('(padded with Z)');
    expect(run('6 24 1; 13 16 10; 20 17 15', 'A').lines[3]).toContain('so two padding X are added: AXX.');
  });

  it('row vectors are the column form with the key transposed', () => {
    expect(run('3 2; 3 5', 'HELP', 'encrypt', 'row').output).toBe(run('3 3; 2 5', 'HELP').output);
  });

  it('random keys: K·K⁻¹ = I (mod 26), the adjugate identity, and every round trip', () => {
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let tried = 0;
    for (let t = 0; t < 2000 && tried < 150; t++) {
      const n = rnd() < 0.5 ? 2 : 3;
      const key = Array.from({ length: n }, () => Array.from({ length: n }, () => Math.floor(rnd() * 26)));
      const det = mod(hillDet(key));
      if (det % 2 === 0 || det % 13 === 0) {
        expect(parseHill(key.map((r) => r.join(' ')).join(';'), 'AB', 'encrypt', 'column', 'X').error).toContain('cannot be undone');
        continue;
      }
      tried++;
      const adj = hillAdj(key);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) expect(key[i]!.reduce((s, v, k) => s + v * adj[k]![j]!, 0)).toBe(i === j ? hillDet(key) : 0);
      const text = Array.from({ length: 2 + Math.floor(rnd() * 12) }, () => String.fromCharCode(65 + Math.floor(rnd() * 26))).join('');
      const order: HillOrder = rnd() < 0.5 ? 'column' : 'row';
      const keyText = key.map((r) => r.join(' ')).join(';');
      const e = run(keyText, text, 'encrypt', order);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) expect(mod(e.key[i]!.reduce((s, v, k) => s + v * e.inverse[k]![j]!, 0))).toBe(i === j ? 1 : 0);
      expect(e.roundTrip).toBe(true);
      expect(run(keyText, e.output, 'decrypt', order).output).toBe(e.letters);
    }
    expect(tried).toBe(150);
  });

  it('inverses mod 26 exist only for numbers coprime to 26', () => {
    for (let a = 0; a < 26; a++) {
      const inv = hillInverseMod(a);
      if (a % 2 && a !== 13) expect((a * inv) % 26).toBe(1);
      else expect(inv).toBe(0);
    }
  });

  it('every error message', () => {
    const e = (k: string, t = 'HI', m: HillMode = 'encrypt', pad = 'X') => parseHill(k, t, m, 'column', pad).error;
    expect(e('  ')).toBe('Type the key matrix row by row, such as 3 3; 2 5.');
    expect(e('3 a; 2 5')).toBe('"a" in the key is not a whole number.');
    expect(e('3 2.5; 2 5')).toBe('"2.5" in the key is not a whole number.');
    expect(e('3 1000; 2 5')).toBe('Keep key entries between −999 and 999.');
    expect(e('3 3 1; 2 5 1')).toBe('The key must be square, 2 × 2 or 3 × 3, with rows separated by ; such as 3 3; 2 5.');
    expect(e('3')).toBe('The key must be square, 2 × 2 or 3 × 3, with rows separated by ; such as 3 3; 2 5.');
    expect(e('2 4; 1 3')).toBe('This key cannot be undone: det K ≡ 2 (mod 26) shares a factor with 26, so K has no inverse. Pick a key whose determinant is odd and not a multiple of 13.');
    expect(e('13 0; 0 1')).toContain('det K ≡ 13 (mod 26)');
    expect(e('3 3; 2 5', '123 !')).toBe('Type a message with at least one letter A–Z.');
    expect(e('3 3; 2 5', 'A'.repeat(61))).toBe('Use at most 60 letters.');
    expect(e('3 3; 2 5', 'HIA', 'decrypt')).toBe('To decrypt, the ciphertext needs a multiple of 2 letters; it has 3.');
    expect(e('3 3; 2 5', 'HI', 'encrypt', 'xy')).toBe('The padding letter must be one letter A–Z.');
    expect(e('3 3; 2 5', 'HI', 'encrypt', '1')).toBe('The padding letter must be one letter A–Z.');
  });
});
