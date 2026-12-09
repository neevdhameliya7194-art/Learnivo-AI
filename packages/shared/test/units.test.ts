import { describe, expect, it } from 'vitest';
import { UNIT_CATEGORIES, convertUnit, findUnit, temperatureProblem } from '../src/units';

describe('convertUnit', () => {
  it('converts lengths with exact definitions', () => {
    expect(convertUnit(1, 'length', 'in', 'cm')).toBeCloseTo(2.54, 12);
    expect(convertUnit(1, 'length', 'mi', 'km')).toBeCloseTo(1.609344, 12);
    expect(convertUnit(5280, 'length', 'ft', 'mi')).toBeCloseTo(1, 12);
  });

  it('handles temperature offsets in every direction', () => {
    expect(convertUnit(100, 'temperature', 'C', 'F')).toBeCloseTo(212, 10);
    expect(convertUnit(32, 'temperature', 'F', 'C')).toBeCloseTo(0, 10);
    expect(convertUnit(-40, 'temperature', 'C', 'F')).toBeCloseTo(-40, 10);
    expect(convertUnit(0, 'temperature', 'K', 'C')).toBeCloseTo(-273.15, 10);
    expect(convertUnit(300, 'temperature', 'K', 'F')).toBeCloseTo(80.33, 10);
  });

  it('keeps decimal and binary data sizes apart', () => {
    expect(convertUnit(1, 'data', 'KiB', 'B')).toBe(1024);
    expect(convertUnit(1, 'data', 'KB', 'B')).toBe(1000);
    expect(convertUnit(1, 'data', 'GB', 'GiB')).toBeCloseTo(0.931_322_574_6, 9);
    expect(convertUnit(1, 'data', 'B', 'bit')).toBe(8);
    expect(convertUnit(100, 'datarate', 'Mbps', 'MBps')).toBeCloseTo(12.5, 12);
  });

  it('converts engineering quantities', () => {
    expect(convertUnit(1, 'pressure', 'atm', 'kPa')).toBeCloseTo(101.325, 10);
    // 760 torr exactly; the conventional mmHg differs by about 1 part in 7 million.
    expect(convertUnit(1, 'pressure', 'atm', 'mmHg')).toBeCloseTo(760, 3);
    expect(convertUnit(1, 'energy', 'kWh', 'J')).toBe(3.6e6);
    expect(convertUnit(1, 'energy', 'kcal', 'J')).toBe(4184);
    expect(convertUnit(1, 'power', 'hp', 'W')).toBeCloseTo(745.7, 1);
    expect(convertUnit(180, 'angle', 'deg', 'rad')).toBeCloseTo(Math.PI, 14);
    expect(convertUnit(3000, 'frequency', 'rpm', 'Hz')).toBeCloseTo(50, 12);
    expect(convertUnit(36, 'speed', 'kmph', 'mps')).toBeCloseTo(10, 12);
  });

  it('round-trips every unit through every other unit of its category', () => {
    for (const cat of UNIT_CATEGORIES) {
      for (const a of cat.units) {
        for (const b of cat.units) {
          const there = convertUnit(12.5, cat.id, a.id, b.id)!;
          expect(convertUnit(there, cat.id, b.id, a.id)).toBeCloseTo(12.5, 8);
        }
      }
    }
  });

  it('has unique ids and rejects unknown units or categories', () => {
    for (const cat of UNIT_CATEGORIES) expect(new Set(cat.units.map((x) => x.id)).size).toBe(cat.units.length);
    expect(new Set(UNIT_CATEGORIES.map((c) => c.id)).size).toBe(UNIT_CATEGORIES.length);
    expect(convertUnit(1, 'length', 'm', 'kg')).toBeNull();
    expect(convertUnit(1, 'nope', 'm', 'm')).toBeNull();
    expect(convertUnit(Number.NaN, 'length', 'm', 'cm')).toBeNull();
    expect(findUnit('mass', 'lb')?.symbol).toBe('lb');
  });

  it('flags temperatures below absolute zero', () => {
    expect(temperatureProblem(-300, 'C')).toMatch(/absolute zero/);
    expect(temperatureProblem(-1, 'K')).toMatch(/absolute zero/);
    expect(temperatureProblem(-273.15, 'C')).toBeNull();
    expect(temperatureProblem(-459.67, 'F')).toBeNull();
    expect(temperatureProblem(20, 'C')).toBeNull();
  });
});
