import { describe, expect, it } from 'vitest';
import { FLEXURE_SHAPES, parseFlexure, showFlex, solveFlexure } from '../src/flexure';

describe('bending stress', () => {
  it('a 100 × 200 mm rectangle under 20 kN·m', () => {
    const r = solveFlexure({ shape: 'rect', moment: 20, first: 100, second: 200, allowable: 40 });
    expect(r.answer).toBe('σ = 30 MPa (Z = 6.667 × 10^5 mm³)');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Second moment of area about the neutral axis: I = bh³/12 = 100 × 200³/12 = 6.667 × 10^7 mm⁴',
      'Distance from the neutral axis to the outer fibre: y = h/2 = 100 mm',
      'Section modulus: Z = I/y = 6.667 × 10^7/100 = 6.667 × 10^5 mm³',
      'Greatest bending stress: σ = M/Z = 20 × 10^6 N·mm/6.667 × 10^5 mm³ = 30 MPa, tension on one face and compression on the other.',
      'Largest moment the section can carry: M = σ(allowable) × Z = 40 × 6.667 × 10^5 N·mm = 26.67 kN·m',
      '30 MPa is within the allowable 40 MPa, so the section is safe in bending.',
    ]);
    // The same beam laid flat is half as strong.
    const flat = solveFlexure({ shape: 'rect', moment: 20, first: 200, second: 100, allowable: 40 });
    expect(flat.answer).toBe('σ = 60 MPa (Z = 3.333 × 10^5 mm³)');
    expect(flat.lines[5]!.text).toBe('60 MPa is more than the allowable 40 MPa, so the section is not safe in bending: use a deeper or larger section.');
  });

  it('solid and hollow round sections', () => {
    const solid = solveFlexure({ shape: 'round', moment: 2, first: 50, second: 0 });
    expect(solid.answer).toBe('σ = 163 MPa (Z = 12270 mm³)');
    expect(solid.lines.length).toBe(4);
    expect(solid.lines[0]!.text).toBe('Second moment of area about the neutral axis: I = πd⁴/64 = π × 50⁴/64 = 3.068 × 10^5 mm⁴');
    const tube = solveFlexure({ shape: 'tube', moment: 5, first: 100, second: 80, allowable: 60 });
    expect(tube.answer).toBe('σ = 86.26 MPa (Z = 57960 mm³)');
    expect(tube.lines[0]!.text).toBe('Second moment of area about the neutral axis: I = π(D⁴ − d⁴)/64 = π × (100⁴ − 80⁴)/64 = 2.898 × 10^6 mm⁴');
    expect(tube.lines[4]!.text).toBe('Largest moment the section can carry: M = σ(allowable) × Z = 60 × 57960 N·mm = 3.478 kN·m');
    expect(tube.safe).toBe(false);
  });

  it('reading the fields', () => {
    expect(parseFlexure('rect', '20', '100', '200', '40').values).toEqual({ shape: 'rect', moment: 20, first: 100, second: 200, allowable: 40 });
    // The second size is not read for a solid round bar.
    expect(parseFlexure('round', '2', '50', 'junk', '').values).toEqual({ shape: 'round', moment: 2, first: 50, second: 0, allowable: undefined });
    expect(parseFlexure('rect', '', '100', '200', '').error).toBe('Type the bending moment.');
    expect(parseFlexure('rect', '20', 'x', '200', '').error).toBe('Width b: "x" is not a positive number.');
    expect(parseFlexure('rect', '20', '100', '0', '').error).toBe('Depth h must be more than 0.');
    expect(parseFlexure('tube', '5', '80', '100', '').error).toBe('The inner diameter must be smaller than the outer diameter.');
    expect(parseFlexure('tube', '5', '', '100', '').error).toBe('Type the outer diameter D.');
    expect(parseFlexure('rect', '20', '100', '200', 'q').error).toBe('Allowable stress: "q" is not a positive number.');
    expect(parseFlexure('rect', '20', '100', '200', '0').error).toBe('Allowable stress must be more than 0, or leave it empty.');
    expect(parseFlexure('rect', '2000000', '100', '200', '').error).toBe('Bending moment is too large: use 1,000,000 or less.');
    expect(FLEXURE_SHAPES.map((s) => s.id)).toEqual(['rect', 'round', 'tube']);
    expect([showFlex(0), showFlex(100000), showFlex(66666666.7), showFlex(999990000), showFlex(12.3456)]).toEqual(['0', '1 × 10^5', '6.667 × 10^7', '1 × 10^9', '12.35']);
  });

  it('random sections: the formulas agree with the area added up strip by strip', () => {
    let seed = 57;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const strips = 4000;
    for (let t = 0; t < 90; t++) {
      const shape = (['rect', 'round', 'tube'] as const)[t % 3]!;
      const first = 20 + Math.floor(rnd() * 300);
      const second = shape === 'tube' ? Math.max(5, Math.floor(first * (0.2 + rnd() * 0.7))) : 20 + Math.floor(rnd() * 400);
      const moment = 1 + Math.floor(rnd() * 200);
      const r = solveFlexure({ shape, moment, first, second, allowable: 100 });
      const depth = shape === 'rect' ? second : first;
      let sum = 0;
      for (let i = 0; i < strips; i++) {
        const y = -depth / 2 + ((i + 0.5) * depth) / strips;
        const chord = (d: number) => (Math.abs(y) < d / 2 ? 2 * Math.sqrt((d / 2) ** 2 - y * y) : 0);
        const width = shape === 'rect' ? first : shape === 'round' ? chord(first) : chord(first) - chord(second);
        sum += width * y * y * (depth / strips);
      }
      expect(Math.abs(r.inertia - sum) / r.inertia).toBeLessThan(2e-3);
      expect(r.stress * r.modulus).toBeCloseTo(moment * 1e6, 3);
      expect(r.safe).toBe(moment <= r.capacity!);
      const twice = solveFlexure({ shape, moment: moment * 2, first, second });
      expect(twice.stress).toBeCloseTo(2 * r.stress, 8);
    }
  });
});
