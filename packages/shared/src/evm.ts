/**
 * Earned value management for a project: planned value, earned value and actual cost give
 * the schedule and cost variances, the SPI and CPI, and the forecast cost at completion.
 * Money is in whatever unit the student types. Deterministic, no AI.
 */

export interface EvmInput {
  /** Budget at completion. */
  bac: number;
  /** Per cent of the work that should be done by now. */
  planned: number;
  /** Per cent of the work actually done. */
  done: number;
  /** Actual cost so far. */
  ac: number;
}

export interface EvmResult {
  input: EvmInput;
  pv: number;
  ev: number;
  sv: number;
  cv: number;
  spi: number;
  cpi: number;
  /** Undefined when nothing has been earned yet, so no forecast is possible. */
  eac?: number;
  etc?: number;
  vac?: number;
  answer: string;
  lines: { id: 'pv' | 'ev' | 'sv' | 'cv' | 'spi' | 'cpi' | 'eac' | 'etc' | 'vac'; text: string }[];
}

/** Whole numbers with thousands separators from 1,000 up, otherwise four significant figures. */
export const showEvm = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const text = Math.abs(x) >= 1000 ? Math.round(Math.abs(x)).toLocaleString('en-US') : String(Number(Math.abs(x).toPrecision(4)));
  return x < 0 ? `−${text}` : text;
};

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '').replace(/%$/, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseEvm(bacText: string, plannedText: string, doneText: string, acText: string): { values?: EvmInput; error?: string } {
  const read = (text: string, name: string, missing: string): number | string => {
    if (text.trim() === '') return missing;
    const v = num(text);
    return Number.isNaN(v) ? `${name}: "${text.trim()}" is not a number of 0 or more.` : v;
  };
  const bac = read(bacText, 'Budget', 'Type the total budget (budget at completion).');
  if (typeof bac === 'string') return { error: bac };
  if (bac <= 0) return { error: 'The budget must be more than 0.' };
  if (bac > 1e12) return { error: 'The budget is too large: use 1,000,000,000,000 or less.' };
  const planned = read(plannedText, 'Planned progress', 'Type the planned progress in per cent.');
  if (typeof planned === 'string') return { error: planned };
  if (planned <= 0 || planned > 100) return { error: 'Planned progress must be more than 0% and at most 100%.' };
  const done = read(doneText, 'Actual progress', 'Type the actual progress in per cent.');
  if (typeof done === 'string') return { error: done };
  if (done > 100) return { error: 'Actual progress cannot be more than 100%.' };
  const ac = read(acText, 'Actual cost', 'Type the actual cost so far.');
  if (typeof ac === 'string') return { error: ac };
  if (ac <= 0) return { error: 'The actual cost must be more than 0.' };
  if (ac > 1e12) return { error: 'The actual cost is too large: use 1,000,000,000,000 or less.' };
  return { values: { bac, planned, done, ac } };
}

export function solveEvm(input: EvmInput): EvmResult {
  const { bac, planned, done, ac } = input;
  const n = showEvm;
  const pv = (bac * planned) / 100;
  const ev = (bac * done) / 100;
  const sv = ev - pv;
  const cv = ev - ac;
  const spi = ev / pv;
  const cpi = ev / ac;
  const schedule = Math.abs(sv) < 1e-9 ? 'on schedule' : sv < 0 ? 'behind schedule' : 'ahead of schedule';
  const cost = Math.abs(cv) < 1e-9 ? 'on budget' : cv < 0 ? 'over budget' : 'under budget';
  const lines: EvmResult['lines'] = [
    { id: 'pv', text: `Planned value: PV = planned % × BAC = ${n(planned)}% × ${n(bac)} = ${n(pv)}` },
    { id: 'ev', text: `Earned value: EV = % complete × BAC = ${n(done)}% × ${n(bac)} = ${n(ev)}` },
    { id: 'sv', text: `Schedule variance: SV = EV − PV = ${n(ev)} − ${n(pv)} = ${n(sv)}, so the project is ${schedule}.` },
    { id: 'cv', text: `Cost variance: CV = EV − AC = ${n(ev)} − ${n(ac)} = ${n(cv)}, so the project is ${cost}.` },
    { id: 'spi', text: `Schedule performance index: SPI = EV/PV = ${n(ev)}/${n(pv)} = ${n(spi)}: work is being done at ${n(spi * 100)}% of the planned rate.` },
    { id: 'cpi', text: `Cost performance index: CPI = EV/AC = ${n(ev)}/${n(ac)} = ${n(cpi)}: each unit of money spent earns ${n(cpi)} of planned work.` },
  ];
  let eac: number | undefined;
  let etc: number | undefined;
  let vac: number | undefined;
  if (ev > 0) {
    eac = bac / cpi;
    etc = eac - ac;
    vac = bac - eac;
    lines.push(
      { id: 'eac', text: `Estimate at completion, if spending continues at this rate: EAC = BAC/CPI = ${n(bac)}/${n(cpi)} = ${n(eac)}` },
      { id: 'etc', text: `Estimate to complete: ETC = EAC − AC = ${n(eac)} − ${n(ac)} = ${n(etc)}` },
      { id: 'vac', text: `Variance at completion: VAC = BAC − EAC = ${n(bac)} − ${n(eac)} = ${n(vac)}${Math.abs(vac) < 1e-9 ? '' : vac < 0 ? ' (an overrun)' : ' (a saving)'}` },
    );
  } else {
    lines.push({ id: 'eac', text: 'No work has been earned yet, so CPI is 0 and the cost at completion cannot be forecast from it.' });
  }
  return { input, pv, ev, sv, cv, spi, cpi, eac, etc, vac, answer: `SPI = ${n(spi)}, CPI = ${n(cpi)}: ${schedule}, ${cost}`, lines };
}
