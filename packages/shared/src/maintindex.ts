/**
 * Maintainability index (MI) of a module from three metrics:
 *   MI = 171 − 5.2·ln(V) − 0.23·G − 16.2·ln(LOC)
 * where V is the Halstead volume, G the cyclomatic complexity and LOC the lines of code
 * (Oman and Hagemeister's three-metric form). Classic bands: 85 or more highly maintainable,
 * 65 to 85 moderately maintainable, below 65 difficult to maintain. Visual Studio rescales it to
 * max(0, MI·100/171) and colours 20–100 green, 10–19 yellow and 0–9 red.
 * The comment-weighted variant (+ 50·sin√(2.4·perCM)) is left out on purpose: sources disagree on
 * whether perCM is a percentage or a fraction. Deterministic, no AI.
 */

export const MAINTINDEX_LIMITS = { maxVolume: 10_000_000, maxComplexity: 10_000, maxLoc: 1_000_000 } as const;

export interface MaintIndexInput {
  volume: number;
  complexity: number;
  loc: number;
}

export interface MaintIndexTerm {
  key: 'volume' | 'complexity' | 'loc';
  label: string;
  /** The (negative) amount the term takes off 171. */
  value: number;
}

export interface MaintIndexResult {
  input: MaintIndexInput;
  terms: MaintIndexTerm[];
  mi: number;
  band: 'high' | 'moderate' | 'difficult';
  scaled: number;
  vsBand: 'green' | 'yellow' | 'red';
  /** Lines of code at which MI would fall to 65 and to 85 with V and G unchanged (null if unreachable). */
  locFor65: number | null;
  locFor85: number | null;
  answer: string;
}

const sig = (v: number) => {
  const r = Number(v.toPrecision(4));
  return r < 0 ? `−${String(-r)}` : String(r);
};

function num(text: string): number | undefined {
  const t = text.trim().replace(/[,_\s]/g, '');
  if (!/^\d+(\.\d+)?$/.test(t)) return undefined;
  return Number(t);
}

export function parseMaintIndex(volumeText: string, complexityText: string, locText: string): { values?: MaintIndexInput; error?: string } {
  const L = MAINTINDEX_LIMITS;
  const volume = num(volumeText);
  if (volume === undefined || volume <= 0 || volume > L.maxVolume) return { error: 'Halstead volume must be a number above 0, up to 10,000,000.' };
  const complexity = num(complexityText);
  if (complexity === undefined || !Number.isInteger(complexity) || complexity < 1 || complexity > L.maxComplexity) return { error: 'Cyclomatic complexity must be a whole number from 1 to 10,000.' };
  const loc = num(locText);
  if (loc === undefined || !Number.isInteger(loc) || loc < 1 || loc > L.maxLoc) return { error: 'Lines of code must be a whole number from 1 to 1,000,000.' };
  return { values: { volume, complexity, loc } };
}

/** The raw three-metric maintainability index. */
export function maintIndex(volume: number, complexity: number, loc: number): number {
  return 171 - 5.2 * Math.log(volume) - 0.23 * complexity - 16.2 * Math.log(loc);
}

const BAND_TEXT = { high: 'highly maintainable (85 or more)', moderate: 'moderately maintainable (65 to 85)', difficult: 'difficult to maintain (below 65)' } as const;

export function solveMaintIndex(input: MaintIndexInput): MaintIndexResult {
  const { volume, complexity, loc } = input;
  const terms: MaintIndexTerm[] = [
    { key: 'volume', label: '5.2 ln V', value: -5.2 * Math.log(volume) },
    { key: 'complexity', label: '0.23 G', value: -0.23 * complexity },
    { key: 'loc', label: '16.2 ln LOC', value: -16.2 * Math.log(loc) },
  ];
  const mi = maintIndex(volume, complexity, loc);
  const band = mi >= 85 ? 'high' : mi >= 65 ? 'moderate' : 'difficult';
  const scaled = Math.max(0, (mi * 100) / 171);
  const vsBand = scaled >= 20 ? 'green' : scaled >= 10 ? 'yellow' : 'red';
  // Solve 171 − 5.2 ln V − 0.23 G − 16.2 ln LOC = target for LOC.
  const locFor = (target: number) => {
    const v = Math.exp((171 - 5.2 * Math.log(volume) - 0.23 * complexity - target) / 16.2);
    return v >= 1 ? v : null;
  };
  const [tv, tg, tl] = terms.map((t) => sig(-t.value));
  const answer = `MI = 171 − ${tv} − ${tg} − ${tl} = ${sig(mi)}: ${BAND_TEXT[band]}. On Visual Studio's 0–100 scale it is ${sig(scaled)}, ${vsBand}.`;
  return { input, terms, mi, band, scaled, vsBand, locFor65: locFor(65), locFor85: locFor(85), answer };
}
