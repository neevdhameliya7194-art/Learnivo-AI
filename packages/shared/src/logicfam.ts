/**
 * Logic families (TTL and CMOS): one gate's output driving the inputs of others.
 *   high noise margin NMH = VOH(min) − VIH(min); low noise margin NML = VIL(max) − VOL(max)
 *   the levels are compatible when both margins are at least 0; the noise margin is the smaller one
 *   fan-out (high) = ⌊IOH / IIH⌋, fan-out (low) = ⌊IOL / IIL⌋; the fan-out is the smaller one
 *   average power per gate P = VCC × (ICCH + ICCL) / 2; propagation delay tpd = (tPLH + tPHL) / 2
 *   power-delay product = P × tpd (mW × ns = pJ)
 * Currents are magnitudes in mA (the sign convention of datasheets is dropped). Static (DC) values only:
 * the dynamic power of CMOS (C·V²·f) and load capacitance are not modelled. Deterministic, no AI.
 */

export const LOGICFAM_LIMITS = { maxVcc: 20, maxCurrent: 100, maxDelay: 1000 } as const;

export interface LogicFamInput {
  /** Driver: minimum high output voltage and maximum low output voltage, V. */
  voh: number;
  vol: number;
  /** Driver: output current it can source when high and sink when low, mA. */
  ioh: number;
  iol: number;
  /** Load: minimum input voltage read as high and maximum read as low, V. */
  vih: number;
  vil: number;
  /** Load: input current per input when high and when low, mA. */
  iih: number;
  iil: number;
  /** Driver's supply voltage, V, and supply current per gate with the output high and low, mA. */
  vcc: number;
  icch: number;
  iccl: number;
  /** Driver's propagation delays, ns. */
  tplh: number;
  tphl: number;
}

export type LogicFamFields = { [K in keyof LogicFamInput]: string };

export interface LogicFamResult {
  input: LogicFamInput;
  nmh: number;
  nml: number;
  /** The smaller noise margin (negative when the levels do not match). */
  nm: number;
  compatible: boolean;
  fanHigh: number;
  fanLow: number;
  fanOut: number;
  /** Average power per gate, mW. */
  power: number;
  /** Average propagation delay, ns. */
  tpd: number;
  /** Power-delay product, pJ. */
  pdp: number;
  answer: string;
}

/** A family's datasheet values (typical teaching figures, 5 V supply). */
export interface LogicFamily {
  id: string;
  name: string;
  voh: number;
  vol: number;
  ioh: number;
  iol: number;
  vih: number;
  vil: number;
  iih: number;
  iil: number;
  vcc: number;
  icch: number;
  iccl: number;
  tplh: number;
  tphl: number;
}

export const LOGIC_FAMILIES: readonly LogicFamily[] = [
  { id: '74', name: 'Standard TTL (74)', voh: 2.4, vol: 0.4, ioh: 0.4, iol: 16, vih: 2, vil: 0.8, iih: 0.04, iil: 1.6, vcc: 5, icch: 1, iccl: 3, tplh: 11, tphl: 7 },
  { id: '74LS', name: 'Low-power Schottky TTL (74LS)', voh: 2.7, vol: 0.5, ioh: 0.4, iol: 8, vih: 2, vil: 0.8, iih: 0.02, iil: 0.4, vcc: 5, icch: 0.2, iccl: 0.6, tplh: 9, tphl: 10 },
  { id: '74HC', name: 'High-speed CMOS (74HC)', voh: 3.84, vol: 0.33, ioh: 4, iol: 4, vih: 3.5, vil: 1.5, iih: 0.001, iil: 0.001, vcc: 5, icch: 0.0005, iccl: 0.0005, tplh: 9, tphl: 9 },
  { id: '74HCT', name: 'CMOS with TTL inputs (74HCT)', voh: 3.84, vol: 0.33, ioh: 4, iol: 4, vih: 2, vil: 0.8, iih: 0.001, iil: 0.001, vcc: 5, icch: 0.0005, iccl: 0.0005, tplh: 12, tphl: 12 },
];

/** The fields for a driver of one family feeding inputs of another. */
export function logicFamFields(driver: LogicFamily, load: LogicFamily): LogicFamFields {
  const s = (v: number) => String(v);
  return {
    voh: s(driver.voh),
    vol: s(driver.vol),
    ioh: s(driver.ioh),
    iol: s(driver.iol),
    vih: s(load.vih),
    vil: s(load.vil),
    iih: s(load.iih),
    iil: s(load.iil),
    vcc: s(driver.vcc),
    icch: s(driver.icch),
    iccl: s(driver.iccl),
    tplh: s(driver.tplh),
    tphl: s(driver.tphl),
  };
}

export function fmtLogicFam(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Removes floating-point dust such as 0.7000000000000002. */
const clean = (v: number) => Math.round(v * 1e9) / 1e9;

export function parseLogicFam(f: LogicFamFields): { values?: LogicFamInput; error?: string } {
  const L = LOGICFAM_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const vcc = num(f.vcc);
  if (vcc === null || vcc < 1 || vcc > L.maxVcc) return { error: `The supply voltage VCC is a number from 1 to ${L.maxVcc} V.` };
  const volts: [keyof LogicFamInput, string][] = [
    ['voh', 'VOH (high output)'],
    ['vol', 'VOL (low output)'],
    ['vih', 'VIH (high input)'],
    ['vil', 'VIL (low input)'],
  ];
  const v: Partial<LogicFamInput> = { vcc };
  for (const [k, what] of volts) {
    const x = num(f[k]);
    if (x === null || x > vcc) return { error: `${what} is a number of volts from 0 to the supply, ${fmtLogicFam(vcc)} V.` };
    v[k] = x;
  }
  const amps: [keyof LogicFamInput, string][] = [
    ['ioh', 'IOH (current a high output can source)'],
    ['iol', 'IOL (current a low output can sink)'],
    ['iih', 'IIH (current into a high input)'],
    ['iil', 'IIL (current out of a low input)'],
  ];
  for (const [k, what] of amps) {
    const x = num(f[k]);
    if (x === null || x <= 0 || x > L.maxCurrent) return { error: `${what} is a current in mA, more than 0 and at most ${L.maxCurrent}.` };
    v[k] = x;
  }
  const supply: [keyof LogicFamInput, string][] = [
    ['icch', 'ICCH (supply current with the output high)'],
    ['iccl', 'ICCL (supply current with the output low)'],
  ];
  for (const [k, what] of supply) {
    const x = num(f[k]);
    if (x === null || x > L.maxCurrent) return { error: `${what} is a current in mA from 0 to ${L.maxCurrent}.` };
    v[k] = x;
  }
  const delays: [keyof LogicFamInput, string][] = [
    ['tplh', 'tPLH (low-to-high delay)'],
    ['tphl', 'tPHL (high-to-low delay)'],
  ];
  for (const [k, what] of delays) {
    const x = num(f[k]);
    if (x === null || x > L.maxDelay) return { error: `${what} is a time in ns from 0 to ${L.maxDelay}.` };
    v[k] = x;
  }
  const values = v as LogicFamInput;
  if (values.vol >= values.voh) return { error: 'VOL must be lower than VOH: a low output sits below a high one.' };
  if (values.vil >= values.vih) return { error: 'VIL must be lower than VIH: between them is the input region that is neither low nor high.' };
  return { values };
}

export function solveLogicFam(input: LogicFamInput): LogicFamResult {
  const { voh, vol, ioh, iol, vih, vil, iih, iil, vcc, icch, iccl, tplh, tphl } = input;
  const nmh = clean(voh - vih);
  const nml = clean(vil - vol);
  const nm = Math.min(nmh, nml);
  const compatible = nm >= 0;
  const fanHigh = Math.floor(clean(ioh / iih));
  const fanLow = Math.floor(clean(iol / iil));
  const fanOut = Math.min(fanHigh, fanLow);
  const power = clean((vcc * (icch + iccl)) / 2);
  const tpd = clean((tplh + tphl) / 2);
  const pdp = clean(power * tpd);
  const f = fmtLogicFam;
  const ratio = (a: number, b: number, n: number) => (clean(a / b) === n ? `${f(a)} / ${f(b)} = ${n}` : `⌊${f(a)} / ${f(b)}⌋ = ${n}`);
  const high = `high ${f(voh)} − ${f(vih)} = ${f(nmh)} V`;
  const low = `low ${f(vil)} − ${f(vol)} = ${f(nml)} V`;
  let levels: string;
  if (compatible) {
    levels = `Noise margins: ${high}, ${low}, so up to ${f(nm)} V of noise is tolerated.`;
  } else {
    const bad = [nmh < 0 ? `the high margin ${f(voh)} − ${f(vih)} = ${f(nmh)} V` : '', nml < 0 ? `the low margin ${f(vil)} − ${f(vol)} = ${f(nml)} V` : ''].filter(Boolean);
    levels = `Not compatible: ${bad.join(' and ')} ${bad.length === 1 ? 'is' : 'are'} negative, so the input may misread the output; an interface such as a pull-up resistor or level shifter is needed.`;
  }
  const fan =
    fanOut === 0
      ? `Fan-out: high ${ratio(ioh, iih, fanHigh)}, low ${ratio(iol, iil, fanLow)}, so the output cannot drive even one input.`
      : `Fan-out: high ${ratio(ioh, iih, fanHigh)}, low ${ratio(iol, iil, fanLow)}, so one output drives ${fanOut} input${fanOut === 1 ? '' : 's'}.`;
  const pw = `Each gate takes ${f(power)} mW on average with a ${f(tpd)} ns delay, a power-delay product of ${f(pdp)} pJ.`;
  return { input, nmh, nml, nm, compatible, fanHigh, fanLow, fanOut, power, tpd, pdp, answer: `${levels} ${fan} ${pw}` };
}
