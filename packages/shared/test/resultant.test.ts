import { describe, expect, it } from 'vitest';
import { parseResultant, solveResultant } from '../src/resultant';

const run = (text: string) => {
  const p = parseResultant(text);
  if (!p.values) throw new Error(p.error);
  return solveResultant(p.values);
};

describe('Resultant of concurrent forces', () => {
  it('textbook: 30 N and 40 N at right angles give 50 N at 53.13°', () => {
    const r = run('30 0; 40 90');
    expect(r.r).toBeCloseTo(50, 12);
    expect(r.alpha).toBeCloseTo(53.1301, 4);
    expect(r.equilibrant).toBeCloseTo(233.1301, 4);
    expect(r.steps).toEqual([
      'ΣFx = 30 + 0 = 30 N',
      'ΣFy = 0 + 40 = 40 N',
      'R = √(ΣFx² + ΣFy²) = √(900 + 1600) = 50 N',
      'tan α = ΣFy / ΣFx with ΣFx positive and ΣFy positive, so α = 53.13° anticlockwise from +x.',
      'Parallelogram law: the angle between the two forces is φ = 90°, and √(P² + Q² + 2PQ cos φ) = 50 N, the same R.',
    ]);
    expect(r.answer).toBe('Resultant R = 50 N at 53.13° anticlockwise from +x (ΣFx = 30 N, ΣFy = 40 N). The equilibrant is 50 N at 233.1°.');
  });

  it('two equal forces 120° apart give the same size along the bisector; the third quadrant is found', () => {
    const r = run('60 0; 60 120');
    expect(r.r).toBeCloseTo(60, 9);
    expect(r.alpha).toBeCloseTo(60, 9);
    const q = run('50 0; 80 120; 60 225; 40 300');
    expect(q.answer).toBe('Resultant R = 14.66 N at 212.1° anticlockwise from +x (ΣFx = −12.43 N, ΣFy = −7.785 N). The equilibrant is 14.66 N at 32.07°.');
    expect(q.steps[0]).toBe('ΣFx = 50 − 40 − 42.43 + 20 = −12.43 N');
  });

  it('three forces in equilibrium close the polygon and obey Lami’s theorem', () => {
    const r = run('100 270; 100 30; 100 150');
    expect(r.balanced).toBe(true);
    expect(r.alpha).toBeUndefined();
    expect(r.rows.at(-1)!.to[0]).toBeCloseTo(0, 9);
    expect(r.rows.at(-1)!.to[1]).toBeCloseTo(0, 9);
    expect(r.steps.at(-1)).toBe('Lami’s theorem: F1/sin 120° = F2/sin 120° = F3/sin 120° = 115.5, each force over the sine of the angle between the other two.');
    expect(r.answer).toBe('The forces balance: ΣFx = 0 and ΣFy = 0, so the resultant is zero and the force polygon closes.');
    // A weight held by a horizontal pull and a string at 120°: T = W / sin 60°, pull = W / tan 60°.
    const w = solveResultant({ forces: [{ size: 100, angle: 270 }, { size: 100 / Math.tan(Math.PI / 3), angle: 0 }, { size: 100 / Math.sin(Math.PI / 3), angle: 120 }] });
    expect(w.balanced).toBe(true);
    expect(w.steps.at(-1)).toBe('Lami’s theorem: F1/sin 120° = F2/sin 150° = F3/sin 90° = 115.5, each force over the sine of the angle between the other two.');
    // Two opposite forces balance but give no Lami line.
    expect(run('10 0; 10 180').steps.at(-1)).toContain('Parallelogram law');
  });

  it('agrees with repeated use of the parallelogram law on random sets, in any order and after turning everything', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const forces = Array.from({ length: 2 + Math.floor(rnd() * 5) }, () => ({ size: 1 + Math.round(rnd() * 500), angle: Math.round(rnd() * 720 - 360) }));
      const r = solveResultant({ forces });
      // Combine two at a time: size by the cosine rule, direction by the sine rule form tan β = Q sin φ / (P + Q cos φ).
      let size = forces[0]!.size;
      let dir = forces[0]!.angle;
      for (const f of forces.slice(1)) {
        const phi = ((f.angle - dir) * Math.PI) / 180;
        const next = Math.sqrt(Math.max(0, size * size + f.size * f.size + 2 * size * f.size * Math.cos(phi)));
        dir += (Math.atan2(f.size * Math.sin(phi), size + f.size * Math.cos(phi)) * 180) / Math.PI;
        size = next;
      }
      expect(r.r).toBeCloseTo(size, 6);
      if (r.alpha !== undefined && size > 1e-3) {
        const diff = ((((r.alpha - dir) % 360) + 540) % 360) - 180;
        expect(Math.abs(diff)).toBeLessThan(1e-6);
        expect(r.alpha).toBeGreaterThanOrEqual(0);
        expect(r.alpha).toBeLessThan(360);
        // Adding the equilibrant balances everything.
        expect(solveResultant({ forces: [...forces, { size: r.r, angle: r.equilibrant! }] }).r).toBeLessThan(1e-6);
        // Turning every force by 37° turns the resultant by 37° and keeps its size.
        const turned = solveResultant({ forces: forces.map((f) => ({ size: f.size, angle: f.angle + 37 })) });
        expect(turned.r).toBeCloseTo(r.r, 6);
        expect(Math.abs(((((turned.alpha! - r.alpha - 37) % 360) + 540) % 360) - 180)).toBeLessThan(1e-6);
      }
      // The order does not matter, and the polygon ends at (ΣFx, ΣFy).
      expect(solveResultant({ forces: [...forces].reverse() }).r).toBeCloseTo(r.r, 6);
      expect(r.rows.at(-1)!.to[0]).toBeCloseTo(r.sumX, 9);
      expect(r.rows.at(-1)!.to[1]).toBeCloseTo(r.sumY, 9);
    }
  });

  it('accepts @, commas, degree signs and new lines', () => {
    expect(parseResultant('100@30°\n50, −45').values).toEqual({ forces: [{ size: 100, angle: 30 }, { size: 50, angle: -45 }] });
  });

  it('clear mistakes', () => {
    expect(parseResultant('100 0').error).toBe('Type at least two forces, each as size and angle in degrees, with semicolons between them: 100 0; 150 60.');
    expect(parseResultant('1 0; 1 0; 1 0; 1 0; 1 0; 1 0; 1 0').error).toBe('Use at most 6 forces.');
    expect(parseResultant('100 0; 50').error).toBe('"50" is not a force. Type its size and its angle in degrees, such as 100 30.');
    expect(parseResultant('100 0; abc 30').error).toBe('"abc 30" is not a force. Type its size and its angle in degrees, such as 100 30.');
    expect(parseResultant('100 0; −50 30').error).toBe('A force needs a size above 0. To turn a force round, add 180° to its angle.');
    expect(parseResultant('100 0; 20000 30').error).toBe('Keep each force at 10000 N or less.');
    expect(parseResultant('100 0; 50 400').error).toBe('Keep each angle between −360° and 360°.');
  });
});
