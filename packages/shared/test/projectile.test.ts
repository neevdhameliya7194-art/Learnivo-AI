import { describe, expect, it } from 'vitest';
import { parseProjectile, showSi, solveProjectile } from '../src/projectile';

describe('projectile motion', () => {
  it('20 m/s at 30° from the ground with g = 10', () => {
    const r = solveProjectile({ speed: 20, angle: 30, height: 0, g: 10 });
    expect(r.uy).toBeCloseTo(10, 10);
    expect(r.ux).toBeCloseTo(17.3205, 4);
    expect(r.tPeak).toBeCloseTo(1, 10);
    expect(r.hMax).toBeCloseTo(5, 10);
    expect(r.time).toBeCloseTo(2, 10);
    expect(r.range).toBeCloseTo(34.641, 3);
    expect(r.impactSpeed).toBeCloseTo(20, 10);
    expect(r.impactAngle).toBeCloseTo(30, 8);
    expect(r.lines.map((l) => l.text)).toEqual([
      'Horizontal velocity: ux = u cos θ = 20 × cos 30° = 17.321 m/s (it never changes)',
      'Initial vertical velocity: uy = u sin θ = 20 × sin 30° = 10 m/s',
      'Time to the highest point: t = uy/g = 10/10 = 1 s',
      'Greatest height: H = uy²/(2g) = 10²/(2 × 10) = 5 m',
      'Time of flight: T = 2uy/g = 2 × 10/10 = 2 s',
      'Range: R = ux × T = 17.321 × 2 = 34.641 m',
      'It lands with vertical velocity uy − gT = −10 m/s, so its speed is √(17.321² + 10²) = 20 m/s, at 30° below the horizontal',
      'On level ground R = u² sin 2θ/g = 20² × sin 60°/10 = 34.641 m. The greatest range for this speed is u²/g = 40 m, at 45°; 60° gives the same range as 30°.',
    ]);
    expect(r.samples).toHaveLength(11);
    expect(r.samples[5]!.y).toBeCloseTo(5, 10);
    expect(r.samples[10]).toEqual({ t: r.time, x: r.range, y: 0 });
  });

  it('thrown level from a cliff', () => {
    const r = solveProjectile({ speed: 15, angle: 0, height: 45, g: 10 });
    expect(r.time).toBeCloseTo(3, 10);
    expect(r.range).toBeCloseTo(45, 10);
    expect(r.hMax).toBe(45);
    expect(r.lines.find((l) => l.id === 'hmax')!.text).toBe('It is not thrown upwards, so the greatest height is the launch height, 45 m.');
    expect(r.lines.find((l) => l.id === 'time')!.text).toBe('Time of flight: solve h + uy·t − ½g·t² = 0, so T = (uy + √(uy² + 2gh))/g = (0 + √(0 + 900))/10 = 3 s');
    expect(r.lines.find((l) => l.id === 'impact')!.text).toBe('It lands with vertical velocity uy − gT = −30 m/s, so its speed is √(15² + 30²) = 33.541 m/s, at 63.435° below the horizontal');
    expect(r.lines.find((l) => l.id === 'best')).toBeUndefined();
  });

  it('thrown upwards from a height, straight up, and downwards', () => {
    const r = solveProjectile({ speed: 20, angle: 30, height: 15, g: 10 });
    expect(r.time).toBeCloseTo(3, 10);
    expect(r.hMax).toBeCloseTo(20, 10);
    expect(r.lines.find((l) => l.id === 'hmax')!.text).toBe('Greatest height: H = h + uy²/(2g) = 15 + 10²/(2 × 10) = 20 m above the ground');
    const up = solveProjectile({ speed: 30, angle: 90, height: 0, g: 10 });
    expect(up.ux).toBe(0);
    expect(up.range).toBe(0);
    expect(up.hMax).toBeCloseTo(45, 10);
    expect(up.time).toBeCloseTo(6, 10);
    expect(up.impactAngle).toBe(90);
    const down = solveProjectile({ speed: 10, angle: -30, height: 20, g: 10 });
    expect(down.uy).toBeCloseTo(-5, 10);
    expect(down.tPeak).toBe(0);
    // 20 − 5t − 5t² = 0 → t = 1.5616
    expect(down.time).toBeCloseTo((-5 + Math.sqrt(25 + 400)) / 10, 10);
  });

  it('formatting and reading mistakes', () => {
    expect(showSi(-0.0000000000001)).toBe('0');
    expect(showSi(-9.80668)).toBe('−9.8067');
    expect(parseProjectile('20', '30', '', '9.81').input).toEqual({ speed: 20, angle: 30, height: 0, g: 9.81 });
    expect(parseProjectile('10', '−30', '20', '10').input).toEqual({ speed: 10, angle: -30, height: 20, g: 10 });
    expect(parseProjectile('fast', '30', '0', '9.81').error).toContain('launch speed');
    expect(parseProjectile('-5', '30', '0', '9.81').error).toContain('launch speed');
    expect(parseProjectile('20', '120', '0', '9.81').error).toContain('from −90 (straight down) to 90 (straight up)');
    expect(parseProjectile('20', '30', '-2', '9.81').error).toContain('launch height');
    expect(parseProjectile('20', '30', '0', '0').error).toContain('Type g in m/s²');
    expect(parseProjectile('20', '0', '0', '9.81').error).toContain('From ground level the body must be thrown upwards');
    expect(parseProjectile('0', '30', '0', '9.81').error).toContain('From ground level');
    expect(parseProjectile('0', '0', '10', '9.81').input).toBeDefined();
  });

  it('random launches: energy is conserved, the path returns to the ground, and complementary angles share a range', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 400; t++) {
      const speed = 1 + rnd() * 80;
      const angle = -80 + rnd() * 170;
      const height = angle <= 1 ? 1 + rnd() * 100 : rnd() < 0.5 ? 0 : rnd() * 100;
      const g = 1 + rnd() * 20;
      const r = solveProjectile({ speed, angle, height, g });
      // ½v² at impact = ½u² + g·h.
      expect(r.impactSpeed ** 2).toBeCloseTo(speed ** 2 + 2 * g * height, 6);
      expect(height + r.uy * r.time - 0.5 * g * r.time ** 2).toBeCloseTo(0, 6);
      expect(r.time).toBeGreaterThan(0);
      expect(r.hMax).toBeGreaterThanOrEqual(height);
      for (const s of r.samples) expect(s.y).toBeLessThanOrEqual(r.hMax + 1e-9);
      for (const s of r.samples) expect(s.y).toBeGreaterThanOrEqual(-1e-9);
      if (height === 0) {
        const other = solveProjectile({ speed, angle: 90 - angle, height: 0, g });
        expect(other.range).toBeCloseTo(r.range, 6);
        expect(r.range).toBeLessThanOrEqual((speed * speed) / g + 1e-9);
      }
    }
  });
});
