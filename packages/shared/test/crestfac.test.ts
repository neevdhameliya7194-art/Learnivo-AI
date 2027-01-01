import { describe, expect, it } from 'vitest';
import { CREST_SHAPES, CREST_START, crestWave, fmtCrest, parseCrest, solveCrest, type CrestFields, type CrestShape } from '../src/crestfac';

const run = (f: Partial<CrestFields>) => {
  const p = parseCrest({ ...CREST_START, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCrest(p.values);
};

describe('Form factor and crest factor', () => {
  it('a sine: 230 V mains, 1.111 and 1.414', () => {
    const r = run({});
    expect([r.rms, r.average, r.form, r.crest, r.dc].map(fmtCrest)).toEqual(['229.8', '206.9', '1.111', '1.414', '0']);
    expect(r.error).toBeCloseTo(0, 9);
    expect(r.answer).toBe('RMS = 229.8 V and average = 206.9 V, so the form factor is 1.111 and the crest factor is 1.414. The load gets 528.1 W.');
  });

  it('the values printed in textbooks', () => {
    const pair = (f: Partial<CrestFields>) => [run(f).form, run(f).crest].map((v) => v.toFixed(3));
    expect(pair({ shape: 'half' })).toEqual(['1.571', '2.000']);
    expect(pair({ shape: 'full' })).toEqual(['1.111', '1.414']);
    expect(pair({ shape: 'square' })).toEqual(['1.000', '1.000']);
    expect(pair({ shape: 'triangle' })).toEqual(['1.155', '1.732']);
    expect(pair({ shape: 'saw' })).toEqual(['1.155', '1.732']);
    expect(pair({ shape: 'pulse', duty: '25' })).toEqual(['2.000', '2.000']);
  });

  it('every shape against 72000 thin strips', () => {
    const n = 72000;
    for (const shape of Object.keys(CREST_SHAPES) as CrestShape[])
      for (const extra of shape === 'pulse' ? ['1', '20', '62.5', '100'] : shape === 'dimmer' ? ['0', '45', '90', '135', '170'] : ['1']) {
        const v = parseCrest({ shape, peak: '10', load: '4', duty: extra, angle: extra }).values!;
        const r = solveCrest(v);
        let [sum, abs, sq, top] = [0, 0, 0, 0];
        for (let i = 0; i < n; i++) {
          const y = crestWave(v, (i + 0.5) / n);
          sum += y / n;
          abs += Math.abs(y) / n;
          sq += (y * y) / n;
          top = Math.max(top, Math.abs(y));
        }
        expect(r.dc).toBeCloseTo(sum, 3);
        expect(r.average).toBeCloseTo(abs, 3);
        expect(r.rms).toBeCloseTo(Math.sqrt(sq), 3);
        expect(r.top).toBeCloseTo(top, 2);
        expect(r.power).toBeCloseTo(sq / 4, 3);
        expect(r.cheap).toBeCloseTo(1.110720735 * abs, 3);
        expect(r.crest).toBeGreaterThanOrEqual(1 - 1e-12);
        expect(r.form).toBeGreaterThanOrEqual(1 - 1e-12);
      }
  });

  it('a cheap meter reads a square wave 11% high and short pulses far too low', () => {
    expect(run({ shape: 'square' }).error).toBeCloseTo(11.07, 2);
    expect(run({ shape: 'pulse', duty: '20' }).error).toBeCloseTo(-50.33, 2);
  });

  it('clear mistakes', () => {
    const err = (f: Partial<CrestFields>) => parseCrest({ ...CREST_START, ...f }).error;
    expect(err({ peak: '0' })).toBe('The peak is above 0 and at most 100000 V.');
    expect(err({ load: 'x' })).toBe('The load is above 0 and at most 1000000 Ω.');
    expect(err({ shape: 'pulse', duty: '0' })).toBe('The duty cycle is 1 to 100 %.');
    expect(err({ shape: 'dimmer', angle: '180' })).toBe('The firing angle is 0 to 170°.');
    expect(err({ duty: '0', angle: '999' })).toBeUndefined();
  });
});
