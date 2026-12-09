/**
 * Unit converter (ADR-153). Each unit is a factor to the category's SI base unit; temperature also
 * has an offset. Exact definitions are used where they exist (inch = 0.0254 m, calorie = 4.184 J,
 * atm = 101 325 Pa, mmHg = 133.322 387 415 Pa, hp = 745.699 871 582 270 22 W (mechanical)).
 */

export interface Unit {
  id: string;
  label: string;
  symbol: string;
  /** value_in_base = (value + offset) * factor */
  factor: number;
  offset?: number;
}

export interface UnitCategory {
  id: string;
  label: string;
  units: readonly Unit[];
}

const u = (id: string, label: string, symbol: string, factor: number, offset?: number): Unit => ({ id, label, symbol, factor, ...(offset !== undefined ? { offset } : {}) });

export const UNIT_CATEGORIES: readonly UnitCategory[] = [
  {
    id: 'length',
    label: 'Length',
    units: [
      u('m', 'metre', 'm', 1),
      u('km', 'kilometre', 'km', 1000),
      u('cm', 'centimetre', 'cm', 0.01),
      u('mm', 'millimetre', 'mm', 0.001),
      u('um', 'micrometre', 'µm', 1e-6),
      u('nm', 'nanometre', 'nm', 1e-9),
      u('in', 'inch', 'in', 0.0254),
      u('ft', 'foot', 'ft', 0.3048),
      u('yd', 'yard', 'yd', 0.9144),
      u('mi', 'mile', 'mi', 1609.344),
    ],
  },
  {
    id: 'mass',
    label: 'Mass',
    units: [u('kg', 'kilogram', 'kg', 1), u('g', 'gram', 'g', 0.001), u('mg', 'milligram', 'mg', 1e-6), u('t', 'tonne', 't', 1000), u('lb', 'pound', 'lb', 0.453_592_37), u('oz', 'ounce', 'oz', 0.028_349_523_125)],
  },
  {
    id: 'temperature',
    label: 'Temperature',
    units: [u('K', 'kelvin', 'K', 1, 0), u('C', 'degree Celsius', '°C', 1, 273.15), u('F', 'degree Fahrenheit', '°F', 5 / 9, 459.67)],
  },
  {
    id: 'area',
    label: 'Area',
    units: [u('m2', 'square metre', 'm²', 1), u('cm2', 'square centimetre', 'cm²', 1e-4), u('mm2', 'square millimetre', 'mm²', 1e-6), u('km2', 'square kilometre', 'km²', 1e6), u('ha', 'hectare', 'ha', 1e4), u('acre', 'acre', 'acre', 4046.856_422_4), u('ft2', 'square foot', 'ft²', 0.092_903_04)],
  },
  {
    id: 'volume',
    label: 'Volume',
    units: [u('m3', 'cubic metre', 'm³', 1), u('L', 'litre', 'L', 0.001), u('mL', 'millilitre', 'mL', 1e-6), u('cm3', 'cubic centimetre', 'cm³', 1e-6), u('ft3', 'cubic foot', 'ft³', 0.028_316_846_592), u('galUS', 'US gallon', 'gal', 0.003_785_411_784)],
  },
  {
    id: 'speed',
    label: 'Speed',
    units: [u('mps', 'metre per second', 'm/s', 1), u('kmph', 'kilometre per hour', 'km/h', 1 / 3.6), u('mph', 'mile per hour', 'mph', 0.447_04), u('kn', 'knot', 'kn', 1852 / 3600)],
  },
  {
    id: 'pressure',
    label: 'Pressure',
    units: [u('Pa', 'pascal', 'Pa', 1), u('kPa', 'kilopascal', 'kPa', 1000), u('MPa', 'megapascal', 'MPa', 1e6), u('bar', 'bar', 'bar', 1e5), u('atm', 'standard atmosphere', 'atm', 101_325), u('mmHg', 'millimetre of mercury', 'mmHg', 133.322_387_415), u('psi', 'pound per square inch', 'psi', 6894.757_293_168)],
  },
  {
    id: 'energy',
    label: 'Energy',
    units: [u('J', 'joule', 'J', 1), u('kJ', 'kilojoule', 'kJ', 1000), u('cal', 'calorie', 'cal', 4.184), u('kcal', 'kilocalorie', 'kcal', 4184), u('Wh', 'watt-hour', 'Wh', 3600), u('kWh', 'kilowatt-hour (unit)', 'kWh', 3.6e6), u('eV', 'electronvolt', 'eV', 1.602_176_634e-19)],
  },
  {
    id: 'power',
    label: 'Power',
    units: [u('W', 'watt', 'W', 1), u('kW', 'kilowatt', 'kW', 1000), u('MW', 'megawatt', 'MW', 1e6), u('hp', 'horsepower (mechanical)', 'hp', 745.699_871_582_270_2), u('PS', 'metric horsepower', 'PS', 735.498_75)],
  },
  {
    id: 'data',
    label: 'Data size',
    units: [
      u('bit', 'bit', 'bit', 1),
      u('B', 'byte', 'B', 8),
      u('KB', 'kilobyte (1000 B)', 'KB', 8e3),
      u('MB', 'megabyte (1000² B)', 'MB', 8e6),
      u('GB', 'gigabyte (1000³ B)', 'GB', 8e9),
      u('TB', 'terabyte (1000⁴ B)', 'TB', 8e12),
      u('KiB', 'kibibyte (1024 B)', 'KiB', 8 * 1024),
      u('MiB', 'mebibyte (1024² B)', 'MiB', 8 * 1024 ** 2),
      u('GiB', 'gibibyte (1024³ B)', 'GiB', 8 * 1024 ** 3),
      u('TiB', 'tebibyte (1024⁴ B)', 'TiB', 8 * 1024 ** 4),
    ],
  },
  {
    id: 'datarate',
    label: 'Data rate',
    units: [u('bps', 'bit per second', 'bit/s', 1), u('kbps', 'kilobit per second', 'kbit/s', 1e3), u('Mbps', 'megabit per second', 'Mbit/s', 1e6), u('Gbps', 'gigabit per second', 'Gbit/s', 1e9), u('MBps', 'megabyte per second', 'MB/s', 8e6)],
  },
  {
    id: 'angle',
    label: 'Angle',
    units: [u('rad', 'radian', 'rad', 1), u('deg', 'degree', '°', Math.PI / 180), u('grad', 'gradian', 'gon', Math.PI / 200), u('rev', 'revolution', 'rev', 2 * Math.PI)],
  },
  {
    id: 'frequency',
    label: 'Frequency',
    units: [u('Hz', 'hertz', 'Hz', 1), u('kHz', 'kilohertz', 'kHz', 1e3), u('MHz', 'megahertz', 'MHz', 1e6), u('GHz', 'gigahertz', 'GHz', 1e9), u('rpm', 'revolution per minute', 'rpm', 1 / 60)],
  },
];

export function findUnit(categoryId: string, unitId: string): Unit | null {
  return UNIT_CATEGORIES.find((c) => c.id === categoryId)?.units.find((x) => x.id === unitId) ?? null;
}

/** Converts a value between two units of one category. Returns null for unknown units. */
export function convertUnit(value: number, categoryId: string, fromId: string, toId: string): number | null {
  const from = findUnit(categoryId, fromId);
  const to = findUnit(categoryId, toId);
  if (!from || !to || !Number.isFinite(value)) return null;
  if (from === to) return value;
  const base = (value + (from.offset ?? 0)) * from.factor;
  return base / to.factor - (to.offset ?? 0);
}

/** Below absolute zero is impossible: returns a message, or null when the temperature is fine. */
export function temperatureProblem(value: number, unitId: string): string | null {
  const k = convertUnit(value, 'temperature', unitId, 'K');
  return k !== null && k < -1e-9 ? 'That is below absolute zero (0 K = −273.15 °C = −459.67 °F).' : null;
}
