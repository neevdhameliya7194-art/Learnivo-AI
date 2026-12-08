import { describe, expect, it } from 'vitest';
import { MAX_AXIAL_SEGMENTS, parseAxial, showAxial, solveAxial } from '../src/axial';

describe('axial stress and strain', () => {
  it('a single steel rod in tension', () => {
    const r = solveAxial({ force: 50, modulus: 200, segments: [{ length: 500, diameter: 20 }], yieldStrength: 250 });
    expect(r.rows[0]!.lines).toEqual(['A = πd²/4 = π × 20²/4 = 314.2 mm²', 'σ = P/A = 50000 N/314.2 mm² = 159.2 MPa', 'ε = σ/E = 159.2/200000 = 0.0007958', 'δ = εL = 0.0007958 × 500 = 0.3979 mm']);
    expect(r.answer).toBe('δ = 0.3979 mm, highest stress 159.2 MPa');
    expect(r.totalLine).toBe('The bar gets 0.3979 mm longer.');
    expect(r.maxLine).toBe('The tensile stress is 159.2 MPa.');
    expect(r.factor).toBeCloseTo(Math.PI / 2, 10);
    expect(r.factorLine).toBe('Factor of safety = yield strength/highest stress = 250/159.2 = 1.571. The bar stays elastic, so Hooke’s law holds.');
    // The same thing from δ = PL/AE.
    expect(r.total).toBeCloseTo((50000 * 500) / (Math.PI * 100 * 200000), 12);
  });

  it('a stepped bar: the thinnest segment has the highest stress', () => {
    const r = solveAxial({ force: 40, modulus: 200, segments: [{ length: 300, diameter: 30 }, { length: 400, diameter: 20 }, { length: 200, diameter: 25 }] });
    expect(r.rows.map((x) => showAxial(x.stress))).toEqual(['56.59', '127.3', '81.49']);
    expect(r.rows.map((x) => showAxial(x.change))).toEqual(['0.08488', '0.2546', '0.08149']);
    expect(r.answer).toBe('δ = 0.421 mm, highest stress 127.3 MPa');
    expect(r.totalLine).toBe('Total change of length: δ = 0.08488 + 0.2546 + 0.08149 = 0.421 mm, so the bar gets 0.421 mm longer.');
    expect(r.maxLine).toBe('The highest stress is 127.3 MPa (tensile) in segment 2, the thinnest one: the force is the same in every segment, so the smallest area carries the most stress.');
    expect(r.factorLine).toBeUndefined();
  });

  it('compression past the yield strength', () => {
    const r = solveAxial({ force: -120, modulus: 70, segments: [{ length: 250, diameter: 40 }, { length: 250, diameter: 40 }], yieldStrength: 90 });
    expect(r.rows[0]!.lines[1]).toBe('σ = P/A = −120000 N/1257 mm² = −95.49 MPa');
    expect(r.answer).toBe('δ = −0.6821 mm, highest stress 95.49 MPa');
    expect(r.totalLine).toBe('Total change of length: δ = −0.341 − 0.341 = −0.6821 mm, so the bar gets 0.6821 mm shorter.');
    expect(r.maxLine).toBe('The stress is 95.49 MPa (compressive) in every segment, because they all have the same diameter.');
    expect(r.factorLine).toBe('Factor of safety = yield strength/highest stress = 90/95.49 = 0.9425, which is below 1: the bar yields, so Hooke’s law no longer holds and the changes of length above are not valid.');
  });

  it('reading the fields', () => {
    expect(parseAxial('50', '200', '500 20', '250').values).toEqual({ force: 50, modulus: 200, segments: [{ length: 500, diameter: 20 }], yieldStrength: 250 });
    expect(parseAxial('−5', '200', '300, 30\n400, 20', '').values).toEqual({ force: -5, modulus: 200, segments: [{ length: 300, diameter: 30 }, { length: 400, diameter: 20 }], yieldStrength: undefined });
    expect(parseAxial('', '200', '500 20', '').error).toBe('Type the axial force in kN (negative for compression).');
    expect(parseAxial('x', '200', '500 20', '').error).toBe('Force: "x" is not a number.');
    expect(parseAxial('0', '200', '500 20', '').error).toBe('With no force there is no stress. Type a force that is not 0.');
    expect(parseAxial('5', '', '500 20', '').error).toBe('Type Young’s modulus E in GPa (about 200 for steel).');
    expect(parseAxial('5', '-2', '500 20', '').error).toBe('E must be more than 0.');
    expect(parseAxial('5', '200000', '500 20', '').error).toBe('E is in GPa: use 2,000 or less (steel is about 200).');
    expect(parseAxial('5', '200', '', '').error).toBe('Type at least one segment as its length and diameter in mm, such as 500 20.');
    expect(parseAxial('5', '200', '500', '').error).toBe('Segment 1: type two numbers, the length and the diameter in mm.');
    expect(parseAxial('5', '200', '500 20\n500 a', '').error).toBe('Segment 2: "500 a" has something that is not a number.');
    expect(parseAxial('5', '200', '500 0', '').error).toBe('Segment 1: the length and the diameter must be more than 0.');
    expect(parseAxial('5', '200', '1 1;1 1;1 1;1 1;1 1;1 1', '').error).toBe('Use 5 segments or fewer.');
    expect(parseAxial('5', '200', '500 20', 'y').error).toBe('Yield strength: "y" is not a number.');
    expect(parseAxial('5', '200', '500 20', '0').error).toBe('Yield strength must be more than 0, or leave it empty.');
    expect(MAX_AXIAL_SEGMENTS).toBe(5);
    expect([showAxial(0), showAxial(-0.00005), showAxial(123456)]).toEqual(['0', '−5 × 10^−5', '123500']);
  });

  it('random bars: segments add up, stress follows the area and everything scales with the force', () => {
    let seed = 71;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const count = 1 + Math.floor(rnd() * 5);
      const segments = Array.from({ length: count }, () => ({ length: 50 + Math.floor(rnd() * 950), diameter: 5 + Math.floor(rnd() * 95) }));
      const force = (rnd() < 0.5 ? -1 : 1) * (1 + Math.floor(rnd() * 500));
      const modulus = 50 + Math.floor(rnd() * 200);
      const r = solveAxial({ force, modulus, segments });
      let sum = 0;
      for (const [i, s] of segments.entries()) {
        const row = r.rows[i]!;
        sum += (force * 1000 * s.length) / (((Math.PI * s.diameter * s.diameter) / 4) * modulus * 1000);
        expect(Math.sign(row.stress)).toBe(Math.sign(force));
        expect(row.stress * row.area).toBeCloseTo(force * 1000, 6);
        expect(Math.abs(row.stress)).toBeLessThanOrEqual(Math.abs(r.maxStress) + 1e-9);
      }
      expect(Math.abs(r.total - sum)).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(sum)));
      const thinnest = Math.min(...segments.map((s) => s.diameter));
      expect(segments[r.maxIndex]!.diameter).toBe(thinnest);
      const twice = solveAxial({ force: force * 2, modulus, segments });
      expect(Math.abs(twice.total - 2 * r.total)).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(r.total)));
      const stiffer = solveAxial({ force, modulus: modulus * 2, segments });
      expect(Math.abs(stiffer.total - r.total / 2)).toBeLessThanOrEqual(1e-9 * Math.max(1, Math.abs(r.total)));
      expect(stiffer.maxStress).toBeCloseTo(r.maxStress, 9);
    }
  });
});
