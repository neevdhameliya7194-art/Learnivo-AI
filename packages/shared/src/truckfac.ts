/**
 * Truck factor (bus factor): the fewest people whose leaving would leave more than a given share
 * of the files with nobody who knows them. Every group of people is tried, smallest first, so the
 * answer is exact. The usual quick method, taking away whoever knows most of the files still
 * covered, is run beside it and can need more people. Deterministic, no AI.
 */

export interface TruckInput {
  files: { name: string; people: string[] }[];
  /** In order of first appearance. */
  people: string[];
  /** The project stops when more than this share (%) of the files is lost. */
  limit: number;
}

export interface TruckResult {
  input: TruckInput;
  factor: number;
  /** One smallest group, and how many such groups there are. */
  group: string[];
  groups: number;
  /** Files lost when that group leaves. */
  lost: string[];
  /** The quick method: who it takes away, in order. */
  greedy: string[];
  /** Files that only one person knows. */
  single: { file: string; person: string }[];
  /** Files known by each person, in the order of people. */
  counts: number[];
  answer: string;
}

export const TRUCK_EXAMPLES: { label: string; text: string; limit: string }[] = [
  { label: 'One expert', text: 'login: Asha\npayment: Asha\nsearch: Asha, Ravi\nreports: Asha\nhelp page: Meena', limit: '50' },
  { label: 'Shared knowledge', text: 'login: Asha, Ravi\npayment: Ravi, Meena\nsearch: Asha, Meena\nreports: Asha, Kabir\nemail: Ravi, Kabir\nhelp page: Meena, Kabir', limit: '40' },
  { label: 'Quick method fails', text: 'maps: Asha, Kabir\nchat: Asha, Zoya\nmail: Asha, Kabir\ndocs: Asha, Zoya\napi: Ravi, Meena\nlogs: Ravi, Meena\ncart: Ravi\ntests: Meena', limit: '40' },
];

export function truckLost(input: TruckInput, gone: readonly string[]): string[] {
  return input.files.filter((f) => f.people.every((p) => gone.includes(p))).map((f) => f.name);
}

export function parseTruck(text: string, limitText: string): { values?: TruckInput; error?: string } {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 12) return { error: 'Type 2 to 12 files, one on each line.' };
  const files: TruckInput['files'] = [];
  const people: string[] = [];
  for (const line of lines) {
    const at = line.indexOf(':');
    const name = line.slice(0, Math.max(0, at)).trim();
    const list = line.slice(at + 1).split(',').map((p) => p.trim()).filter(Boolean);
    if (at < 1 || !name || !list.length) return { error: `“${line}” needs a file, a colon and the people who know it, such as login: Asha, Ravi.` };
    if (name.length > 12) return { error: `“${name}” is too long. Use at most 12 letters for a file.` };
    if (files.some((f) => f.name === name)) return { error: `The file “${name}” is listed twice.` };
    for (const p of list) {
      if (p.length > 10) return { error: `“${p}” is too long. Use at most 10 letters for a name.` };
      if (!people.includes(p)) people.push(p);
    }
    files.push({ name, people: [...new Set(list)] });
  }
  if (people.length > 8) return { error: 'Use at most 8 people.' };
  const limit = /^\d+(\.\d+)?$/.test(limitText.trim()) ? Number(limitText) : NaN;
  if (!(limit >= 0 && limit < 100)) return { error: 'The limit is a number from 0 to 99 percent.' };
  return { values: { files, people, limit } };
}

export function solveTruck(input: TruckInput): TruckResult {
  const { files, people, limit } = input;
  const stops = (gone: readonly string[]) => truckLost(input, gone).length * 100 > limit * files.length + 1e-9;
  let factor = people.length;
  let group = people;
  let groups = 0;
  for (let mask = 1; mask < 1 << people.length; mask++) {
    const gone = people.filter((_, i) => mask & (1 << i));
    if (gone.length > factor || !stops(gone)) continue;
    if (gone.length < factor || groups === 0) {
      factor = gone.length;
      group = gone;
      groups = 0;
    }
    groups++;
  }
  const greedy: string[] = [];
  while (!stops(greedy)) {
    const lost = truckLost(input, greedy);
    const left = files.filter((f) => !lost.includes(f.name));
    let best = '';
    let most = -1;
    for (const p of people) {
      if (greedy.includes(p)) continue;
      const n = left.filter((f) => f.people.includes(p)).length;
      if (n > most) [best, most] = [p, n];
    }
    greedy.push(best);
  }
  const lost = truckLost(input, group);
  const names = group.length === 1 ? group[0]! : `${group.slice(0, -1).join(', ')} and ${group.at(-1)}`;
  return {
    input,
    factor,
    group,
    groups,
    lost,
    greedy,
    single: files.filter((f) => f.people.length === 1).map((f) => ({ file: f.name, person: f.people[0]! })),
    counts: people.map((p) => files.filter((f) => f.people.includes(p)).length),
    answer: `Truck factor ${factor}. Without ${names}, nobody knows ${lost.length} of the ${files.length} files.`,
  };
}
