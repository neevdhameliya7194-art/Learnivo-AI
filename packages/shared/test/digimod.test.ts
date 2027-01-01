import { describe, expect, it } from 'vitest';
import { DIGIMOD_ORDERS, digiModPoints, dmProb, dmQ, dmUnit, parseDigiMod, solveDigiMod, type DigiModScheme } from '../src/digimod';

const run = (...a: Parameters<typeof parseDigiMod>) => {
  const p = parseDigiMod(...a);
  if (!p.values) throw new Error(p.error);
  return solveDigiMod(p.values);
};

/** A seeded generator for the random checks. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

describe('Digital modulation (PSK and QAM)', () => {
  it('textbook: 16-QAM at 10 kbit/s with α = 0.5 needs 2.5 kbaud in 3.75 kHz', () => {
    const r = run('qam', '16', '10', '0.5', '10', '1011 0010 1110');
    expect(r.name).toBe('16-QAM');
    expect(r.k).toBe(4);
    expect(r.rs).toBe(2500);
    expect(r.bMin).toBe(2500);
    expect(r.bw).toBe(3750);
    expect(r.eff).toBeCloseTo(8 / 3, 12);
    expect(r.dmin).toBeCloseTo(Math.sqrt(0.4), 12);
    expect(r.papr).toBeCloseTo(1.8, 12);
    expect(r.symbols.map((s) => [s.bits, s.point.li, s.point.lq])).toEqual([
      ['1011', 3, 1],
      ['0010', -3, 3],
      ['1110', 1, 3],
    ]);
    expect(r.padded).toBe(0);
    expect(r.answer).toBe('16-QAM sends 4 bits per symbol: 10 kbit/s is 2.5 kbaud in 3.75 kHz with roll-off 0.5 (2.667 bit/s/Hz); d_min = 0.6325 at Es = 1, and at Eb/N0 = 10 dB the symbol error rate is 0.007004.');
  });

  it('BPSK at Eb/N0 = 6 dB has the textbook bit error rate Q(√(2Eb/N0)) ≈ 2.39 × 10⁻³', () => {
    const r = run('psk', '2', '1', '1', '6', '1011');
    expect(r.ber).toBeCloseTo(0.0023883, 6);
    expect(r.ser).toBe(r.ber);
    expect(r.exact).toBe(true);
    expect(r.bw).toBe(2000);
    expect(r.symbols.map((s) => s.point.i)).toEqual([-1, 1, -1, -1]);
    expect(r.answer).toBe('BPSK sends 1 bit per symbol: 1 kbit/s is 1 kbaud in 2 kHz with roll-off 1 (0.5 bit/s/Hz); d_min = 2 at Es = 1, and at Eb/N0 = 6 dB the symbol error rate is 0.002388.');
  });

  it('QPSK has the same bit error rate as BPSK and Ps = 2Q − Q²; 4-QAM is the same constellation', () => {
    const q = run('psk', '4', '2', '0.25', '8', '00011110');
    const b = run('psk', '2', '2', '0.25', '8', '0');
    expect(q.ber).toBeCloseTo(b.ber, 15);
    expect(q.ser).toBeCloseTo(2 * b.ber - b.ber * b.ber, 15);
    expect(q.symbols.map((s) => Math.round(s.point.phase))).toEqual([45, 135, 225, 315]);
    expect(q.answer).toBe('QPSK sends 2 bits per symbol: 2 kbit/s is 1 kbaud in 1.25 kHz with roll-off 0.25 (1.6 bit/s/Hz); d_min = 1.414 at Es = 1, and at Eb/N0 = 8 dB the symbol error rate is 3.818 × 10⁻⁴.');
    const a = run('qam', '4', '2', '0.25', '8', '00011110');
    expect(a.ser).toBeCloseTo(q.ser, 15);
    expect(a.ber).toBeCloseTo(q.ber, 15);
    expect(a.dmin).toBeCloseTo(q.dmin, 12);
  });

  it('8-PSK uses the nearest-neighbour approximation and says "about"', () => {
    const r = run('psk', '8', '9', '0', '12', '101 110 011');
    expect(r.exact).toBe(false);
    expect(r.rs).toBe(3000);
    expect(r.symbols.map((s) => Math.round(s.point.phase))).toEqual([270, 180, 90]);
    expect(r.answer).toBe('8-PSK sends 3 bits per symbol: 9 kbit/s is 3 kbaud in 3 kHz with roll-off 0 (3 bit/s/Hz); d_min = 0.7654 at Es = 1, and at Eb/N0 = 12 dB the symbol error rate is about 1.901 × 10⁻⁴.');
  });

  it('pads the last symbol with zeros', () => {
    const r = run('qam', '64', '60', '0.35', '18', '1011010');
    expect(r.padded).toBe(5);
    expect(r.symbols.map((s) => s.bits)).toEqual(['101101', '000000']);
    expect(r.symbols[1]!.point.li).toBe(-7);
    expect(r.papr).toBeCloseTo(7 / 3, 12);
  });

  it('every constellation: unit average energy, distinct labels, d_min by brute force equals the formula, Gray neighbours differ in one bit', () => {
    for (const scheme of ['psk', 'qam'] as DigiModScheme[])
      for (const m of DIGIMOD_ORDERS[scheme]) {
        const r = run(scheme, String(m), '1', '0', '0', '0');
        const pts = digiModPoints(scheme, m);
        expect(pts).toHaveLength(m);
        expect(new Set(pts.map((p) => p.label)).size).toBe(m);
        const es = pts.reduce((s, p) => s + p.i * p.i + p.q * p.q, 0) / m;
        expect(es).toBeCloseTo(1, 12);
        expect(r.dmin).toBeCloseTo(r.dminFormula, 12);
        expect(r.grayPairs).toBe(r.neighbourPairs);
        // Each PSK point has 2 neighbours (BPSK 1 pair); a √M×√M grid has 2√M(√M − 1) pairs.
        const l = Math.sqrt(m);
        expect(r.neighbourPairs).toBe(scheme === 'psk' ? (m === 2 ? 1 : m) : 2 * l * (l - 1));
      }
  });

  it('error rates fall as Eb/N0 rises and higher orders need more Eb/N0', () => {
    for (const [s, m] of [
      ['psk', 2],
      ['psk', 8],
      ['psk', 16],
      ['qam', 16],
      ['qam', 64],
    ] as [DigiModScheme, number][]) {
      let prev = 1;
      for (let db = -10; db <= 30; db += 2) {
        const r = run(s, String(m), '1', '0', String(db), '0');
        expect(r.ser).toBeLessThanOrEqual(prev);
        expect(r.ser).toBeGreaterThanOrEqual(0);
        prev = r.ser;
      }
    }
    expect(run('qam', '64', '1', '0', '12', '0').ber).toBeGreaterThan(run('qam', '16', '1', '0', '12', '0').ber);
    expect(run('psk', '16', '1', '0', '12', '0').ser).toBeGreaterThan(run('qam', '16', '1', '0', '12', '0').ser);
  });

  it('the QAM symbol error formula agrees with integrating the Gaussian over each decision region (random inputs)', () => {
    const r = rng(42);
    for (let t = 0; t < 20; t++) {
      const m = [4, 16, 64][Math.floor(r() * 3)]!;
      const db = -5 + r() * 25;
      const out = run('qam', String(m), '1', '0', db.toFixed(3), '0');
      // Per axis: outer levels err on one side, inner levels on both, each with probability Q(d/2σ).
      const l = Math.sqrt(m);
      const pts = digiModPoints('qam', m);
      const n0 = 1 / (out.k * out.ebn0);
      const sigma = Math.sqrt(n0 / 2);
      const pe = dmQ(out.dmin / 2 / sigma);
      let correct = 0;
      for (const p of pts) {
        const sides = (v: number) => (Math.abs(v) === l - 1 ? 1 : 2);
        correct += (1 - sides(p.li) * pe) * (1 - sides(p.lq) * pe);
      }
      expect(out.ser).toBeCloseTo(1 - correct / m, 12);
    }
  });

  it('Q(x) matches known values far into the tail', () => {
    expect(dmQ(0)).toBeCloseTo(0.5, 15);
    expect(dmQ(1)).toBeCloseTo(0.158655254, 9);
    expect(dmQ(3)).toBeCloseTo(0.001349898, 9);
    expect(dmQ(6) / 9.865876e-10).toBeCloseTo(1, 5);
    expect(dmQ(10) / 7.619853e-24).toBeCloseTo(1, 5);
    expect(dmQ(-1)).toBeCloseTo(1 - 0.158655254, 9);
  });

  it('formats probabilities and units', () => {
    expect(dmProb(0.5)).toBe('0.5');
    expect(dmProb(0.0012346)).toBe('0.001235');
    expect(dmProb(0.00099999)).toBe('1 × 10⁻³');
    expect(dmProb(3.8178e-4)).toBe('3.818 × 10⁻⁴');
    expect(dmProb(0)).toBe('0');
    expect(dmUnit(2500, 'Hz')).toBe('2.5 kHz');
    expect(dmUnit(500, 'baud')).toBe('500 baud');
    expect(dmUnit(1.5e6, 'bit/s')).toBe('1.5 Mbit/s');
  });

  it('every error message', () => {
    const e = (...a: Parameters<typeof parseDigiMod>) => parseDigiMod(...a).error;
    expect(e('psk', '6', '1', '0', '0', '0')).toBe('For PSK the number of symbols M is one of 2, 4, 8, 16.');
    expect(e('qam', '8', '1', '0', '0', '0')).toBe('For square QAM the number of symbols M is one of 4, 16, 64.');
    expect(e('qam', '', '1', '0', '0', '0')).toBe('For square QAM the number of symbols M is one of 4, 16, 64.');
    expect(e('psk', '4', '0', '0', '0', '0')).toBe('The bit rate is a number of kbit/s above 0 and up to 1,00,00,000.');
    expect(e('psk', '4', 'x', '0', '0', '0')).toBe('The bit rate is a number of kbit/s above 0 and up to 1,00,00,000.');
    expect(e('psk', '4', '1', '1.5', '0', '0')).toBe('The roll-off factor α is a number from 0 (an ideal Nyquist filter) to 1.');
    expect(e('psk', '4', '1', '', '0', '0')).toBe('The roll-off factor α is a number from 0 (an ideal Nyquist filter) to 1.');
    expect(e('psk', '4', '1', '0', '31', '0')).toBe('Eb/N0 is a number of decibels from −10 to 30.');
    expect(e('psk', '4', '1', '0', '−11', '0')).toBe('Eb/N0 is a number of decibels from −10 to 30.');
    expect(e('psk', '4', '1', '0', '0', '  ')).toBe('Type some bits to send, such as 1011 0010.');
    expect(e('psk', '4', '1', '0', '0', '1021')).toBe('The bits to send may only contain 0 and 1 (spaces are fine).');
    expect(e('psk', '4', '1', '0', '0', '1'.repeat(49))).toBe('Send at most 48 bits so the symbols fit on the screen.');
    expect(e('psk', '4', '1', '0', '−10', '1,0 1')).toBeUndefined();
  });
});
