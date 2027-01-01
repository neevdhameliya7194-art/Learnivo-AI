import { describe, expect, it } from 'vitest';
import { fmtDb, fmtLinkBudget, fmtWatts, freeSpaceLoss, parseLinkBudget, solveLinkBudget } from '../src/linkbudget';

const solve = (pt: number, gt: number, gr: number, f: number, d: number, loss: number, sens: number) => solveLinkBudget({ pt, gt, gr, f, d, loss, sens });

describe('wireless link budget', () => {
  it('textbook: 2.4 GHz over 1 km loses about 100 dB (20 log d + 20 log f + 32.45)', () => {
    expect(freeSpaceLoss(1, 2400)).toBeCloseTo(20 * Math.log10(1) + 20 * Math.log10(2400) + 32.4478, 3);
    expect(freeSpaceLoss(1, 2400)).toBeCloseTo(100.05, 2);
    const r = solve(20, 6, 6, 2400, 1, 2, -85);
    expect(r.pr).toBeCloseTo(-70.05, 2);
    expect(r.margin).toBeCloseTo(14.95, 2);
    expect(r.answer).toBe(
      'Free-space path loss at 2400 MHz over 1 km is 100.05 dB (λ = 0.1249 m). Received power Pr = 20 + 6 + 6 − 100.05 − 2 = −70.05 dBm (98.81 pW). That is above the sensitivity −85 dBm with a fade margin of 14.95 dB, so the link closes; with no margin left it would reach 5.59 km.',
    );
  });

  it('Friis in linear units agrees: Pr = Pt·Gt·Gr·(λ/4πd)² (random links)', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let k = 0; k < 300; k++) {
      const pt = -10 + rnd() * 50;
      const gt = rnd() * 30;
      const gr = rnd() * 30;
      const f = 10 + rnd() * 30000;
      const d = 0.01 + rnd() * 100;
      const loss = rnd() * 10;
      const r = solve(pt, gt, gr, f, d, loss, -90);
      const lambda = 299_792_458 / (f * 1e6);
      const lin = (Math.pow(10, pt / 10) / 1000) * Math.pow(10, gt / 10) * Math.pow(10, gr / 10) * Math.pow(lambda / (4 * Math.PI * d * 1000), 2) * Math.pow(10, -loss / 10);
      expect(r.prWatts / lin).toBeCloseTo(1, 9);
      // At the largest range the margin is exactly zero.
      expect(solve(pt, gt, gr, f, r.maxRange, loss, -90).margin).toBeCloseTo(0, 6);
      expect(r.stages[4]!.level).toBeCloseTo(r.pr, 9);
    }
  });

  it('doubling the distance costs 6.02 dB and a failing link says so', () => {
    expect(freeSpaceLoss(2, 900) - freeSpaceLoss(1, 900)).toBeCloseTo(6.0206, 4);
    expect(freeSpaceLoss(10, 900) - freeSpaceLoss(1, 900)).toBeCloseTo(20, 9);
    const r = solve(20, 0, 0, 2400, 5, 0, -85);
    expect(r.closes).toBe(false);
    expect(r.answer).toContain('= −94.03 dBm (395.2 fW). That is 9.03 dB below the sensitivity −85 dBm, so the link fails; it would close only up to 1.768 km.');
    expect(solve(20, 2, 2, 5800, 0.1, 1, -70).answer).toContain('over 100 m is 87.72 dB');
    expect(solve(20, 2, 2, 5800, 0.1, 1, -70).answer).toContain('it would reach 183.7 m.');
  });

  it('formats watts with prefixes and decibels to 2 places', () => {
    expect(fmtWatts(0.1)).toBe('100 mW');
    expect(fmtWatts(1)).toBe('1 W');
    expect(fmtWatts(2e-12)).toBe('2 pW');
    expect(fmtWatts(3e-20)).toBe('0.03 aW');
    expect(fmtDb(-70.0449)).toBe('−70.04');
    expect(fmtDb(0.001)).toBe('0');
    expect(fmtLinkBudget(-0.1249)).toBe('−0.1249');
  });

  it('parses and rejects bad input with friendly messages', () => {
    expect(parseLinkBudget('20', '6', '6', '2400', '1', '2', '−85').values).toEqual({ pt: 20, gt: 6, gr: 6, f: 2400, d: 1, loss: 2, sens: -85 });
    expect(parseLinkBudget('100', '6', '6', '2400', '1', '2', '-85').error).toBe('Transmit power is a number of dBm from −50 to 90 (20 dBm = 100 mW).');
    expect(parseLinkBudget('20', 'x', '6', '2400', '1', '2', '-85').error).toBe('Antenna gains are numbers of dBi from −60 to 60 (0 for an isotropic antenna).');
    expect(parseLinkBudget('20', '6', '61', '2400', '1', '2', '-85').error).toBe('Antenna gains are numbers of dBi from −60 to 60 (0 for an isotropic antenna).');
    expect(parseLinkBudget('20', '6', '6', '0', '1', '2', '-85').error).toBe('The frequency is a number of MHz above 0, up to 1,000,000 (2.4 GHz = 2400 MHz).');
    expect(parseLinkBudget('20', '6', '6', '2400', '', '2', '-85').error).toBe('The distance is a number of kilometres above 0, up to 1,000,000 (100 m = 0.1 km).');
    expect(parseLinkBudget('20', '6', '6', '2400', '1', '-1', '-85').error).toBe('Other losses are a number of dB from 0 to 100.');
    expect(parseLinkBudget('20', '6', '6', '2400', '1', '2', '-200').error).toBe('Receiver sensitivity is a number of dBm from −160 to 20, such as −85.');
    expect(parseLinkBudget('20', '6', '6', '1', '0.000001', '2', '-85').error).toBe('The receiver is too close for the far-field formula: the distance must be more than a wavelength ÷ 4π.');
  });
});
