import { describe, expect, it } from 'vitest';
import { parseScrewJack, screwEfficiency, solveScrewJack, type ThreadForm } from '../src/screwjack';

const run = (form: ThreadForm, w: string, d: string, p: string, starts: string, mu: string, rc: string, muC: string, handle: string) => {
  const r = parseScrewJack(form, w, d, p, starts, mu, rc, muC, handle);
  if (!r.values) throw new Error(r.error);
  return solveScrewJack(r.values);
};

describe('Screw jack', () => {
  it('square thread, 10 kN on a 46 mm mean diameter, 8 mm pitch, μ = 0.15, no collar', () => {
    const r = run('square', '10000', '46', '8', '1', '0.15', '0', '0', '300');
    const alpha = Math.atan(8 / (Math.PI * 46));
    const phi = Math.atan(0.15);
    expect(r.alpha).toBeCloseTo((alpha * 180) / Math.PI, 12);
    expect(r.alpha).toBeCloseTo(3.1686, 3);
    expect(r.phi).toBeCloseTo(8.5308, 3);
    expect(r.pRaise).toBeCloseTo(10000 * Math.tan(alpha + phi), 9);
    expect(r.torqueRaise).toBeCloseTo(47.628, 3);
    expect(r.efficiency).toBeCloseTo(Math.tan(alpha) / Math.tan(alpha + phi), 12);
    expect(r.efficiency).toBeCloseTo(0.2673, 3);
    expect(r.selfLocking).toBe(true);
    expect(r.handleForce).toBeCloseTo((r.torqueRaise * 1000) / 300, 12);
    expect(r.answer).toBe('Raising 10000 N needs 47.63 N·m (158.8 N at the handle); efficiency 26.73 %. Self-locking: lowering needs 21.59 N·m.');
  });

  it('a collar adds μc·W·rc and lowers the efficiency', () => {
    const r = run('square', '10000', '46', '8', '1', '0.15', '40', '0.12', '300');
    expect(r.collarTorque).toBeCloseTo(48, 12);
    expect(r.torqueRaise).toBeCloseTo(r.threadTorque + 48, 12);
    expect(r.efficiency).toBeCloseTo((10000 * 8) / (2 * Math.PI * r.torqueRaise * 1000), 12);
    expect(r.efficiency).toBeLessThan(r.threadEfficiency);
  });

  it('a steep three-start thread with little friction overhauls', () => {
    const r = run('square', '5000', '20', '10', '3', '0.05', '0', '0', '200');
    expect(r.alpha).toBeGreaterThan(r.phi);
    expect(r.selfLocking).toBe(false);
    expect(r.torqueLower).toBeLessThan(0);
    expect(r.answer).toContain('Overhauling: the load runs down by itself unless');
  });

  it('Acme and V threads use μ / cos β', () => {
    const a = run('acme', '1000', '30', '6', '1', '0.1', '0', '0', '100');
    expect(a.muVirtual).toBeCloseTo(0.1 / Math.cos((14.5 * Math.PI) / 180), 12);
    const v = run('v', '1000', '30', '6', '1', '0.1', '0', '0', '100');
    expect(v.muVirtual).toBeCloseTo(0.1 / Math.cos(Math.PI / 6), 12);
    expect(v.torqueRaise).toBeGreaterThan(a.torqueRaise);
  });

  it('energy balance and the best helix angle hold on random screws', () => {
    let seed = 17;
    const rnd = () => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed / 2147483648;
    };
    for (let t = 0; t < 300; t++) {
      const d = 10 + rnd() * 90;
      const p = 1 + rnd() * 12;
      const starts = 1 + Math.floor(rnd() * 3);
      const mu = rnd() * 0.3;
      const r = solveScrewJack({ form: 'square', w: 1000 + rnd() * 50000, d, p, starts, mu, rc: rnd() < 0.5 ? 0 : rnd() * 50, muC: rnd() * 0.2, handle: 100 + rnd() * 500 });
      // Work in one turn: torque × 2π = W × lead / η.
      expect(r.torqueRaise * 1000 * 2 * Math.PI * r.efficiency).toBeCloseTo(r.input.w * r.lead, 6);
      // Self-locking (no collar) exactly when η ≤ 50 %-ish rule's root cause: φ ≥ α.
      if (r.input.rc === 0 || r.input.muC === 0) expect(r.selfLocking).toBe(r.phi >= r.alpha);
      // Brute force: the efficiency curve peaks at 45° − φ/2.
      let best = 0;
      let bestA = 0;
      for (let k = 1; k < 9000; k++) {
        const e = screwEfficiency(k / 100, r.phi);
        if (e > best) [best, bestA] = [e, k / 100];
      }
      if (r.phi > 0.01) {
        expect(best).toBeCloseTo(r.maxEfficiency, 6);
        expect(Math.abs(bestA - r.bestAlpha)).toBeLessThan(0.02);
      }
      expect(r.threadEfficiency).toBeLessThanOrEqual(r.maxEfficiency + 1e-12);
    }
  });

  it('a self-locking screw without a collar is less than 50 % efficient', () => {
    expect(screwEfficiency(5, 5)).toBeLessThan(0.5);
    expect(screwEfficiency(5, 5)).toBeCloseTo(Math.tan(Math.PI / 36) / Math.tan(Math.PI / 18), 12);
    expect(screwEfficiency(0, 5)).toBe(0);
  });

  it('rejects bad input with friendly messages', () => {
    const e = (...a: string[]) => parseScrewJack('square', a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!, a[6]!, a[7]!).error;
    expect(e('', '46', '8', '1', '0.15', '0', '0', '300')).toBe('The load W must be above 0 and at most 10,000,000 N.');
    expect(e('−5', '46', '8', '1', '0.15', '0', '0', '300')).toBe('The load W must be above 0 and at most 10,000,000 N.');
    expect(e('100', '0.5', '8', '1', '0.15', '0', '0', '300')).toBe('The mean diameter must be between 1 mm and 1000 mm.');
    expect(e('100', '46', '0', '1', '0.15', '0', '0', '300')).toBe('The pitch must be between 0.1 mm and 100 mm.');
    expect(e('100', '46', '8', '1.5', '0.15', '0', '0', '300')).toBe('The number of starts must be a whole number from 1 to 4.');
    expect(e('100', '46', '8', '5', '0.15', '0', '0', '300')).toBe('The number of starts must be a whole number from 1 to 4.');
    expect(e('100', '46', '8', '1', '1.2', '0', '0', '300')).toBe('The thread friction coefficient μ must be between 0 and 1.');
    expect(e('100', '46', '8', '1', '0.15', '−1', '0', '300')).toBe('The collar radius must be between 0 (no collar) and 1000 mm.');
    expect(e('100', '46', '8', '1', '0.15', '10', '2', '300')).toBe('The collar friction coefficient must be between 0 and 1.');
    expect(e('100', '46', '8', '1', '0.15', '0', '0', '0')).toBe('The handle length must be above 0 and at most 5000 mm.');
    expect(e('100', '5', '100', '4', '1', '0', '0', '300')).toBe('The helix and friction angles add up to 90° or more, so no effort at the thread can raise the load. Use a smaller pitch or more diameter.');
    // Blank collar fields mean no collar.
    expect(parseScrewJack('square', '100', '46', '8', '1', '0.15', '', '', '300').values).toMatchObject({ rc: 0, muC: 0 });
  });
});
