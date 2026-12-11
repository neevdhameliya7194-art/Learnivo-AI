import { describe, expect, it } from 'vitest';
import { parseTransformer, showTx, solveTransformer, txEfficiencyAt, type TxPf } from '../src/transformer';

const base = { rating: '50', iron: '500', copper: '800', load: '50', pf: '0.8', reactance: '4' };
const run = (kind: TxPf, over: Partial<typeof base> = {}) => solveTransformer(parseTransformer(kind, { ...base, ...over }).values!);

describe('transformer efficiency and regulation', () => {
  it('a 50 kVA transformer at half load, 0.8 lagging', () => {
    const r = run('lagging');
    expect(r.output).toBeCloseTo(20, 12);
    expect(r.copperNow).toBeCloseTo(200, 9);
    expect(r.efficiency).toBeCloseTo((20000 / 20700) * 100, 9);
    expect(r.xMax).toBeCloseTo(Math.sqrt(500 / 800), 12);
    expect(r.resistance).toBeCloseTo(1.6, 12);
    expect(r.regulation).toBeCloseTo(0.5 * (1.6 * 0.8 + 4 * 0.6), 9);
    expect(r.answer).toBe('Efficiency 96.62%, regulation 1.84%; maximum efficiency 96.93% at 79.06% load.');
    expect(r.steps[1]).toBe('Copper loss varies as the square of the load: x² × Pcu = 0.5² × 800 = 200 W. Iron loss stays 500 W at any load.');
    expect(r.steps[3]).toBe('Efficiency is greatest when copper loss = iron loss: x = √(Pi/Pcu) = √(500/800) = 0.7906, that is 79.06% load or 39.53 kVA.');
  });
  it('unity, leading and the maximum at full load', () => {
    const u = run('unity', { rating: '25', iron: '350', copper: '400', load: '100', reactance: '3' });
    expect(u.answer).toBe('Efficiency 97.09%, regulation 1.6%; maximum efficiency 97.09% at 93.54% load.');
    expect(u.input.pf).toBe(1);
    const l = run('leading', { load: '100' });
    expect(l.regulation).toBeCloseTo(1.6 * 0.8 - 4 * 0.6, 9);
    expect(l.steps[6]).toBe('Regulation ≈ x(%R cos φ − %X sin φ) = 1 × (1.6 × 0.8 − 4 × 0.6) = −1.12%: negative, so the voltage rises on load.');
    const f = run('lagging', { rating: '100', iron: '1000', copper: '1000', pf: '0.9', reactance: '5' });
    expect(f.xMax).toBe(1);
    expect(f.answer).toBe('Efficiency 97.3%, regulation 1.54%; maximum efficiency 97.83% at 100% load.');
    expect(run('lagging', { iron: '2000' }).steps[3]).toContain('(above full load)');
  });
  it('the maximum really is the maximum (brute force over the load) on random transformers', () => {
    let seed = 31;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 300; t++) {
      const rating = 5 + Math.floor(rnd() * 500);
      const iron = 10 + Math.floor(rnd() * rating * 10);
      const copper = 10 + Math.floor(rnd() * rating * 15);
      const pf = 0.5 + Math.floor(rnd() * 50) / 100;
      const load = 1 + Math.floor(rnd() * 150);
      const p = parseTransformer('lagging', { rating: String(rating), iron: String(iron), copper: String(copper), load: String(load), pf: String(pf), reactance: '5' });
      if (!p.values) continue;
      const r = solveTransformer(p.values);
      let best = 0;
      const span = Math.max(4, 3 * r.xMax);
      for (let i = 1; i <= 8000; i++) best = Math.max(best, txEfficiencyAt(p.values, (i / 8000) * span));
      expect(r.effMax).toBeGreaterThanOrEqual(best - 1e-9);
      expect(r.effMax).toBeCloseTo(best, 4);
      expect(r.efficiency).toBeLessThanOrEqual(r.effMax + 1e-9);
      expect(r.efficiency).toBeCloseTo(txEfficiencyAt(p.values, load / 100), 9);
      // At the best load, copper loss equals iron loss.
      expect(r.xMax * r.xMax * copper).toBeCloseTo(iron, 6);
      // Regulation grows in proportion to the load.
      const twice = solveTransformer({ ...p.values, load: load * 2 });
      expect(twice.regulation).toBeCloseTo(2 * r.regulation, 9);
    }
  });
  it('reading mistakes and number display', () => {
    const p = (kind: TxPf, over: Partial<typeof base>) => parseTransformer(kind, { ...base, ...over }).error;
    expect(p('lagging', { rating: '' })).toBe('Type the rating in kVA as a positive number, like 50.');
    expect(p('lagging', { iron: '-1' })).toBe('Type the iron loss in W as a positive number, like 500.');
    expect(p('lagging', { copper: 'x' })).toBe('Type the full-load copper loss in W as a positive number, like 800.');
    expect(p('lagging', { rating: '1', iron: '600', copper: '500' })).toBe('The losses (1100 W) must be smaller than the rating (1000 VA).');
    expect(p('lagging', { load: '0' })).toBe('Type the load as a % of full load as a positive number, like 75.');
    expect(p('lagging', { load: '250' })).toBe('Use the load as a % of full load of at most 200.');
    expect(p('lagging', { pf: '' })).toBe('Type the power factor as a positive number, like 0.8.');
    expect(p('leading', { pf: '1.2' })).toBe('Use the power factor of at most 1.');
    expect(p('lagging', { pf: '1' })).toBe('A power factor of 1 is unity: choose "Unity" or type a value below 1, like 0.8.');
    expect(p('unity', { pf: 'x' })).toBeUndefined();
    expect(p('lagging', { reactance: '' })).toBe('Type the % reactance as a number of 0 or more, like 4.');
    expect(p('lagging', { reactance: '0' })).toBeUndefined();
    expect(p('lagging', { reactance: '60' })).toBe('Use the % reactance of at most 50.');
    expect(showTx(0)).toBe('0');
    expect(showTx(-1.1234)).toBe('−1.123');
    expect(showTx(96.6183)).toBe('96.62');
  });
});
