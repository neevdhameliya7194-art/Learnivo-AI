import { describe, expect, it } from 'vitest';
import { OPEN_CHANNEL_G as g, channelSection, ocFmt, parseOpenChannel, readSlope, solveOpenChannel } from '../src/openchannel';

const run = (...a: Parameters<typeof parseOpenChannel>) => {
  const p = parseOpenChannel(...a);
  if (!p.values) throw new Error(p.error);
  return solveOpenChannel(p.values);
};

describe('Uniform flow in open channels (Manning)', () => {
  it('rectangular concrete channel: Q, V, R, Froude and critical depth by hand', () => {
    const r = run('rect', 'flow', '4', '', '1.5', '0.013', '1/1000');
    expect(r.section.area).toBe(6);
    expect(r.section.perimeter).toBe(7);
    const V = (Math.pow(6 / 7, 2 / 3) * Math.sqrt(0.001)) / 0.013;
    expect(r.section.velocity).toBeCloseTo(V, 10);
    expect(r.section.discharge).toBeCloseTo(6 * V, 10);
    // Chézy form gives the same velocity.
    expect(r.chezy * Math.sqrt(r.section.radius * 0.001)).toBeCloseTo(V, 10);
    // Rectangle: yc = (q²/g)^(1/3) with q = Q/b, and Fr = V/√(g·y).
    expect(r.critical).toBeCloseTo(Math.cbrt(Math.pow((6 * V) / 4, 2) / g), 8);
    expect(r.froude).toBeCloseTo(V / Math.sqrt(g * 1.5), 10);
    expect(r.answer).toBe('Q = 13.17 m³/s at depth 1.5 m (V = 2.195 m/s, R = 0.8571 m). The flow is subcritical: Fr = 0.5722, critical depth 1.034 m.');
    // Most economical rectangle of the same area: b = 2y, R = y/2.
    expect(r.best.b).toBeCloseTo(2 * r.best.y, 10);
    expect(r.best.radius).toBeCloseTo(r.best.y / 2, 10);
    expect(r.best.discharge).toBeGreaterThan(r.section.discharge);
  });

  it('trapezoid and triangle sections', () => {
    const t = run('trap', 'flow', '5', '2', '1.8', '0.025', '0.0004');
    expect(t.section.area).toBeCloseTo((5 + 2 * 1.8) * 1.8, 10);
    expect(t.section.perimeter).toBeCloseTo(5 + 2 * 1.8 * Math.sqrt(5), 10);
    expect(t.section.top).toBeCloseTo(12.2, 10);
    expect(ocFmt(t.section.discharge)).toBe('13.88');
    expect(t.best.radius).toBeCloseTo(t.best.y / 2, 10);
    expect(t.best.area).toBeCloseTo(t.section.area, 8);
    const v = run('tri', 'flow', '', '1.5', '0.4', '0.016', '0.002');
    expect(v.section.area).toBeCloseTo(0.24, 12);
    expect(v.best.z).toBe(1);
    expect(v.answer).toBe('Q = 0.203 m³/s at depth 0.4 m (V = 0.8456 m/s, R = 0.1664 m). The flow is subcritical: Fr = 0.6037, critical depth 0.3269 m.');
  });

  it('normal depth from Q inverts the flow calculation, and steep channels are supercritical', () => {
    const r = run('trap', 'depth', '6', '1.5', '20', '0.02', '1 in 2000');
    expect(r.section.discharge).toBeCloseTo(20, 8);
    expect(r.answer).toBe('Normal depth y = 1.783 m carries Q = 20 m³/s (V = 1.293 m/s, R = 1.244 m). The flow is subcritical: Fr = 0.3538, critical depth 0.9581 m.');
    const s = run('rect', 'depth', '2', '', '3', '0.012', '0.05');
    expect(s.regime).toBe('supercritical');
    expect(s.critical).toBeGreaterThan(s.section.y);
  });

  it('random channels: normal depth round-trips, Fr < 1 exactly when y > yc, and the best section carries at least as much', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const shapes = ['rect', 'trap', 'tri'] as const;
    for (let i = 0; i < 200; i++) {
      const shape = shapes[i % 3]!;
      const b = (1 + rnd() * 10).toFixed(2);
      const z = (0.5 + rnd() * 2).toFixed(2);
      const y = (0.2 + rnd() * 4).toFixed(2);
      const n = (0.011 + rnd() * 0.03).toFixed(3);
      const S = (0.0002 + rnd() * 0.02).toFixed(4);
      const a = run(shape, 'flow', b, z, y, n, S);
      const d = run(shape, 'depth', b, z, String(a.section.discharge), n, S);
      expect(d.section.y).toBeCloseTo(Number(y), 6);
      if (Math.abs(a.froude - 1) > 0.01) expect(a.froude < 1).toBe(Number(y) > a.critical);
      expect(a.best.discharge).toBeGreaterThanOrEqual(a.section.discharge * (1 - 1e-9));
      // At critical depth the Froude number is 1.
      const c = channelSection(a.input.b, a.input.z, a.critical, a.input.n, a.input.s);
      expect(a.section.discharge / c.area / Math.sqrt((g * c.area) / c.top)).toBeCloseTo(1, 6);
    }
  });

  it('reads slopes in three forms', () => {
    expect(readSlope('0.0005')).toBe(0.0005);
    expect(readSlope('1/2000')).toBe(0.0005);
    expect(readSlope('1 in 2000')).toBe(0.0005);
    expect(readSlope('1 in 0')).toBeUndefined();
  });

  it('clear mistakes', () => {
    expect(parseOpenChannel('rect', 'flow', '0', '', '1', '0.013', '0.001').error).toBe('Bottom width b must be a number more than 0 up to 100 m.');
    expect(parseOpenChannel('trap', 'flow', 'x', '1', '1', '0.013', '0.001').error).toBe('Bottom width b must be a number from 0 up to 100 m.');
    expect(parseOpenChannel('tri', 'flow', '', '0', '1', '0.013', '0.001').error).toBe('Side slope z (horizontal per 1 vertical) must be more than 0 up to 10.');
    expect(parseOpenChannel('trap', 'flow', '2', '11', '1', '0.013', '0.001').error).toBe('Side slope z (horizontal per 1 vertical) must be from 0 up to 10.');
    expect(parseOpenChannel('trap', 'flow', '0', '0', '1', '0.013', '0.001').error).toBe('A trapezoid needs a bottom width or a side slope (or both) above 0.');
    expect(parseOpenChannel('rect', 'flow', '2', '', '0', '0.013', '0.001').error).toBe('Depth y must be more than 0 and at most 50 m.');
    expect(parseOpenChannel('rect', 'depth', '2', '', '-3', '0.013', '0.001').error).toBe('Discharge Q must be more than 0 and at most 100000 m³/s.');
    expect(parseOpenChannel('rect', 'flow', '2', '', '1', '0.5', '0.001').error).toBe("Manning's n must be from 0.008 to 0.2 (finished concrete about 0.013, clean earth about 0.022).");
    expect(parseOpenChannel('rect', 'flow', '2', '', '1', '0.013', 'steep').error).toBe('Bed slope S must be a number such as 0.0005, 1/2000 or 1 in 2000, more than 0 and below 0.5.');
    expect(parseOpenChannel('rect', 'depth', '0.5', '', '90000', '0.2', '0.0001').error).toBe('That discharge needs a depth over 50 m in this channel; make it wider or steeper, or ask for less flow.');
  });
});
