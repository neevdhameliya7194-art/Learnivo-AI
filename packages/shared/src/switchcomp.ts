/**
 * How a compiler translates a switch statement. Three ways to reach the right case:
 *   chain:  compare with the cases one after another, in the order written;
 *   search: compare with the middle case of a sorted list (each test asks "equal, less or more?");
 *   table:  one range test, then an indirect jump through a table indexed by value − smallest.
 * A table needs a slot for every value in the range, so sparse cases are first split into the
 * fewest groups in which each group is one case or is dense enough for its own table.
 * Deterministic, no AI.
 */

export const SWITCHCOMP_LIMITS = { cases: 14, value: 9999, tableMin: 4 } as const;

export interface SwitchInput {
  /** Case values in the order written. */
  cases: number[];
  /** The value to look up. */
  value: number;
  /** Smallest share of filled slots, in %, for which a table is allowed. */
  density: number;
}

export interface SwitchProbe {
  against: number;
  /** Cases still possible before this test, as positions in the sorted list. */
  from: number;
  to: number;
  outcome: 'equal' | 'less' | 'more';
}

export interface SwitchGroup {
  cases: number[];
  table: boolean;
  slots: number;
}

export interface SwitchResult {
  input: SwitchInput;
  sorted: number[];
  /** Tests made for the value: one for each case tried in the chain. */
  chain: number;
  search: SwitchProbe[];
  /** Most tests either method can need. */
  chainWorst: number;
  searchWorst: number;
  /** One table for all the cases. */
  slots: number;
  fill: number;
  tableAllowed: boolean;
  /** Slot of the value, or null when the range test already fails. */
  slot: number | null;
  found: boolean;
  groups: SwitchGroup[];
  answer: string;
}

export interface SwitchFields {
  cases: string;
  value: string;
  density: string;
}

export const SWITCH_EXAMPLES: { label: string; fields: SwitchFields }[] = [
  { label: 'Days of the week', fields: { cases: '1 2 3 4 5 6 7', value: '6', density: '40' } },
  { label: 'Two clusters', fields: { cases: '10 11 12 13 14 200 201 203 204', value: '203', density: '40' } },
  { label: 'Error codes', fields: { cases: '200 301 404 500 503', value: '404', density: '40' } },
  { label: 'A gap in the table', fields: { cases: '1 2 4 8 9 10', value: '5', density: '40' } },
];

export function parseSwitch(f: SwitchFields): { values?: SwitchInput; error?: string } {
  const read = (s: string) => {
    const w = s.trim().replace('−', '-');
    return /^-?\d{1,4}$/.test(w) ? Number(w) : NaN;
  };
  const words = f.cases.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 2 || words.length > SWITCHCOMP_LIMITS.cases) return { error: `Type 2 to ${SWITCHCOMP_LIMITS.cases} case values, such as 1 2 3 4.` };
  const cases: number[] = [];
  for (const w of words) {
    const v = read(w);
    if (Number.isNaN(v)) return { error: `"${w}" is not a whole number of up to 4 digits.` };
    if (cases.includes(v)) return { error: `Case ${w} is there twice. A compiler refuses that too.` };
    cases.push(v);
  }
  const value = read(f.value);
  if (Number.isNaN(value)) return { error: 'The value to look up is a whole number of up to 4 digits.' };
  const density = read(f.density);
  if (Number.isNaN(density) || density < 1 || density > 100) return { error: 'The smallest filling is 1 to 100 percent (a whole number).' };
  return { values: { cases, value, density } };
}

/** Fewest groups, each a single case or a table that is full enough. Cases must be sorted. */
export function switchGroups(sorted: number[], density: number): SwitchGroup[] {
  const slots = (i: number, j: number) => sorted[j]! - sorted[i]! + 1;
  const dense = (i: number, j: number) => j - i + 1 >= SWITCHCOMP_LIMITS.tableMin && (j - i + 1) * 100 >= density * slots(i, j);
  // fewest[i] = groups needed for the cases from i on; next[i] = where the group after i starts.
  const fewest = Array.from({ length: sorted.length + 1 }, () => 0);
  const next: number[] = [];
  for (let i = sorted.length - 1; i >= 0; i--) {
    [fewest[i], next[i]] = [1 + fewest[i + 1]!, i + 1];
    // Of equally good groups the longest is kept.
    for (let j = i + 1; j < sorted.length; j++) if (dense(i, j) && 1 + fewest[j + 1]! <= fewest[i]!) [fewest[i], next[i]] = [1 + fewest[j + 1]!, j + 1];
  }
  const groups: SwitchGroup[] = [];
  for (let i = 0; i < sorted.length; i = next[i]!) {
    const j = next[i]! - 1;
    groups.push({ cases: sorted.slice(i, j + 1), table: j > i, slots: j > i ? slots(i, j) : 0 });
  }
  return groups;
}

export function solveSwitch(input: SwitchInput): SwitchResult {
  const { cases, value, density } = input;
  const sorted = cases.slice().sort((a, b) => a - b);
  const at = cases.indexOf(value);
  const found = at >= 0;
  const search: SwitchProbe[] = [];
  for (let [from, to] = [0, sorted.length - 1]; from <= to; ) {
    const mid = Math.floor((from + to) / 2);
    const against = sorted[mid]!;
    const outcome = value === against ? 'equal' : value < against ? 'less' : 'more';
    search.push({ against, from, to, outcome });
    if (outcome === 'equal') break;
    if (outcome === 'less') to = mid - 1;
    else from = mid + 1;
  }
  const [low, high] = [sorted[0]!, sorted.at(-1)!];
  const slots = high - low + 1;
  const tableAllowed = cases.length >= SWITCHCOMP_LIMITS.tableMin && cases.length * 100 >= density * slots;
  const groups = switchGroups(sorted, density);
  const chain = found ? at + 1 : cases.length;
  const tests = (n: number) => `${n} ${n === 1 ? 'test' : 'tests'}`;
  const show = (v: number) => String(v).replace('-', '−');
  const where = found ? `Case ${show(value)}` : `${show(value)} (default)`;
  const answer = `${where} takes ${tests(chain)} in a chain, ${tests(search.length)} in a binary search and always 1 with a jump table. The table has ${slots} ${slots === 1 ? 'slot' : 'slots'} for ${cases.length} cases${tableAllowed ? '.' : ', too empty to be worth it.'}`;
  return { input, sorted, chain, search, chainWorst: cases.length, searchWorst: Math.floor(Math.log2(cases.length)) + 1, slots, fill: (100 * cases.length) / slots, tableAllowed, slot: value >= low && value <= high ? value - low : null, found, groups, answer };
}
