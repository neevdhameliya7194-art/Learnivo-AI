import { describe, expect, it } from 'vitest';
import { HX_FLOWS, parseHx, showHx, solveHx } from '../src/hx';

const base = { hotIn: 150, hotOut: 90, coldIn: 30, coldOut: 60, duty: 50, u: 500 };

describe('heat exchanger LMTD', () => {
  it('parallel flow, with the counter-flow comparison', () => {
    const r = solveHx({ flow: 'parallel', ...base });
    expect(r.answer).toBe('LMTD = 64.92 °C, area = 1.54 m²');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Inlet end (both fluids enter): ΔT₁ = T(hot in) − T(cold in) = 150 − 30 = 120 °C',
      'Outlet end (both fluids leave): ΔT₂ = T(hot out) − T(cold out) = 90 − 60 = 30 °C',
      'Log mean temperature difference: LMTD = (ΔT₁ − ΔT₂)/ln(ΔT₁/ΔT₂) = (120 − 30)/ln(120/30) = 64.92 °C',
      'Area needed: A = Q/(U × LMTD) = 50000 W/(500 × 64.92) = 1.54 m²',
      'Counter flow with the same temperatures would have LMTD = 73.99 °C and need 1.352 m², 12.26% less area.',
    ]);
    expect(r.lmtd).toBeCloseTo(90 / Math.log(4), 10);
    expect(r.other).toMatchObject({ flow: 'counter' });
  });

  it('counter flow needs less area for the same temperatures', () => {
    const r = solveHx({ flow: 'counter', ...base });
    expect(r.answer).toBe('LMTD = 73.99 °C, area = 1.352 m²');
    expect(r.lines[0]!.text).toBe('Hot-inlet end (the cold fluid leaves here): ΔT₁ = T(hot in) − T(cold out) = 150 − 60 = 90 °C');
    expect(r.lines[4]!.text).toBe('Parallel flow with the same temperatures would have LMTD = 64.92 °C and need 1.54 m², 13.97% more area.');
    expect(r.area).toBeLessThan(solveHx({ flow: 'parallel', ...base }).area);
  });

  it('a temperature cross that only counter flow can do, and equal end differences', () => {
    const cross = solveHx({ flow: 'counter', hotIn: 120, hotOut: 80, coldIn: 40, coldOut: 100, duty: 200, u: 800 });
    expect(cross.answer).toBe('LMTD = 28.85 °C, area = 8.664 m²');
    expect(cross.other).toBeUndefined();
    expect(cross.lines[4]!.text).toBe('Parallel flow could not do this job at all: the cold fluid leaves at least as hot as the hot fluid leaves, which only counter flow allows.');
    const equal = solveHx({ flow: 'counter', hotIn: 100, hotOut: 60, coldIn: 20, coldOut: 60, duty: 30, u: 250 });
    expect(equal.answer).toBe('LMTD = 40 °C, area = 3 m²');
    expect(equal.lines[2]!.text).toBe('ΔT₁ = ΔT₂, so the temperature difference is the same all along the exchanger: LMTD = 40 °C');
  });

  it('the LMTD lies between the two end differences', () => {
    for (const flow of ['parallel', 'counter'] as const) {
      const r = solveHx({ flow, ...base });
      expect(r.lmtd).toBeGreaterThan(Math.min(r.dt1, r.dt2));
      expect(r.lmtd).toBeLessThan(Math.max(r.dt1, r.dt2));
      expect(r.area * r.input.u * r.lmtd).toBeCloseTo(50000, 6);
    }
  });

  it('negative temperatures are bracketed', () => {
    const p = parseHx('parallel', '10', '−5', '-20', '-10', '5', '300');
    const r = solveHx(p.values!);
    expect(r.answer).toBe('LMTD = 13.95 °C, area = 1.195 m²');
    expect(r.lines[0]!.text).toBe('Inlet end (both fluids enter): ΔT₁ = T(hot in) − T(cold in) = 10 − (−20) = 30 °C');
  });

  it('parsing and mistakes', () => {
    expect(parseHx('parallel', '150', '90', '30', '60', '50', '500').values).toEqual({ flow: 'parallel', ...base });
    expect(parseHx('parallel', '120', '80', '40', '100', '200', '800').error).toBe(
      'In parallel flow the cold fluid always leaves cooler than the hot fluid leaves. Lower the cold outlet temperature or switch to counter flow.',
    );
    expect(parseHx('parallel', '90', '150', '30', '60', '50', '500').error).toBe('The hot fluid must cool down: its outlet temperature must be below its inlet temperature.');
    expect(parseHx('parallel', '150', '90', '60', '30', '50', '500').error).toBe('The cold fluid must warm up: its outlet temperature must be above its inlet temperature.');
    expect(parseHx('counter', '150', '90', '95', '120', '50', '500').error).toBe('The hot fluid cannot leave colder than the cold fluid enters.');
    expect(parseHx('counter', '150', '90', '30', '160', '50', '500').error).toBe('The cold fluid cannot leave hotter than the hot fluid enters.');
    expect(parseHx('parallel', 'x', '90', '30', '60', '50', '500').error).toBe('Hot fluid inlet temperature: "x" is not a number.');
    expect(parseHx('parallel', '150', '90', '30', '60', '', '500').error).toBe('Type the heat duty.');
    expect(parseHx('parallel', '150', '90', '30', '60', '50', '0').error).toBe('Overall coefficient U must be more than 0.');
    expect(parseHx('parallel', '150', '90', '-300', '60', '50', '500').error).toBe('Cold fluid inlet temperature cannot be below absolute zero (−273.15 °C).');
    expect(HX_FLOWS.map((f) => f.id)).toEqual(['parallel', 'counter']);
    expect(showHx(-12.3456)).toBe('−12.35');
    expect(showHx(0)).toBe('0');
  });
});
