/**
 * Travelling salesman problem: the shortest round trip through all cities, found exactly with the
 * Held–Karp table over sets of cities, and compared with always going to the nearest city.
 * Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface TspInput {
  names: string[];
  /** Positions on the map, when the cities were given as points. */
  points: { x: number; y: number }[];
  dist: number[][];
}

export interface TspStep {
  /** Cities on the winning path so far, starting with city 0. */
  path: number[];
  length: number;
  note: string;
}

export interface TspResult {
  input: TspInput;
  /** Order of the cities; the trip goes back to the first one. */
  tour: number[];
  length: number;
  greedy: number[];
  greedyLength: number;
  /** Entries of the table, and different round trips there are. */
  entries: number;
  tours: number;
  steps: TspStep[];
  lines: string[];
  answer: string;
}

export const TSP_MOST = 9;
const s4 = showPlate;

export function tspDistances(points: { x: number; y: number }[]): number[][] {
  return points.map((p) => points.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
}

export const tspLength = (order: number[], dist: number[][]) => order.reduce((sum, city, i) => sum + dist[city]![order[(i + 1) % order.length]!]!, 0);

export function parseTsp(text: string): { values?: TspInput; error?: string } {
  const rows = text.split(/[\n;]+/).map((r) => r.trim()).filter(Boolean);
  if (rows.length < 3 || rows.length > TSP_MOST) return { error: `Write 3 to ${TSP_MOST} cities, one on each line.` };
  const names: string[] = [];
  const points: { x: number; y: number }[] = [];
  for (const [i, row] of rows.entries()) {
    const m = /^([a-z]\w{0,5})[\s,:]+([-−]?\d+(?:\.\d+)?)[\s,]+([-−]?\d+(?:\.\d+)?)$/i.exec(row);
    if (!m) return { error: `Line ${i + 1} needs a short name and two numbers, such as A 0 3.` };
    const [x, y] = [m[2]!, m[3]!].map((t) => Number(t.replace('−', '-'))) as [number, number];
    if (Math.abs(x) > 1000 || Math.abs(y) > 1000) return { error: 'Positions must be from −1000 to 1000.' };
    if (names.includes(m[1]!)) return { error: `There are two cities called ${m[1]}.` };
    if (points.some((p) => p.x === x && p.y === y)) return { error: `${m[1]} is at the same place as another city.` };
    names.push(m[1]!);
    points.push({ x, y });
  }
  return { values: { names, points, dist: tspDistances(points) } };
}

export function solveTsp(input: TspInput): TspResult {
  const { names, dist } = input;
  const n = names.length;
  const m = n - 1;
  // best[set][j]: shortest path from city 0 through all cities of the set, ending in city j + 1.
  const best = Array.from({ length: 1 << m }, () => Array<number>(m).fill(Infinity));
  const from = Array.from({ length: 1 << m }, () => Array<number>(m).fill(-1));
  let entries = 0;
  for (let set = 1; set < 1 << m; set++)
    for (let j = 0; j < m; j++) {
      if (!((set >> j) & 1)) continue;
      entries++;
      const rest = set & ~(1 << j);
      if (!rest) best[set]![j] = dist[0]![j + 1]!;
      for (let i = 0; i < m; i++)
        if ((rest >> i) & 1 && best[rest]![i]! + dist[i + 1]![j + 1]! < best[set]![j]! - 1e-12) {
          best[set]![j] = best[rest]![i]! + dist[i + 1]![j + 1]!;
          from[set]![j] = i;
        }
    }
  const full = (1 << m) - 1;
  let last = 0;
  for (let j = 1; j < m; j++) if (best[full]![j]! + dist[j + 1]![0]! < best[full]![last]! + dist[last + 1]![0]! - 1e-12) last = j;
  const length = best[full]![last]! + dist[last + 1]![0]!;

  const tour: number[] = [];
  const sets: number[] = [];
  for (let set = full, j = last; j >= 0; ) {
    tour.unshift(j + 1);
    sets.unshift(set);
    const before = from[set]![j]!;
    set &= ~(1 << j);
    j = before;
  }
  tour.unshift(0);

  const greedy = [0];
  while (greedy.length < n) {
    const at = greedy[greedy.length - 1]!;
    let next = -1;
    for (let j = 1; j < n; j++) if (!greedy.includes(j) && (next < 0 || dist[at]![j]! < dist[at]![next]!)) next = j;
    greedy.push(next);
  }
  const greedyLength = tspLength(greedy, dist);

  const setName = (set: number) => `{${names.slice(1).filter((_, i) => (set >> i) & 1).join(', ')}}`;
  let choose = 1;
  const steps: TspStep[] = [{ path: [0], length: 0, note: `Every trip starts in ${names[0]}. The table will hold, for each set of cities and each last city, the shortest way through that set.` }];
  sets.forEach((set, k) => {
    choose = (choose * (m - k)) / (k + 1);
    const city = tour[k + 1]!;
    const rest = set & ~(1 << (city - 1));
    const options = names.slice(1).flatMap((name, i) => ((rest >> i) & 1 ? [`${name}: ${s4(best[rest]![i]!)} + ${s4(dist[i + 1]![city]!)} = ${s4(best[rest]![i]! + dist[i + 1]![city]!)}`] : []));
    steps.push({
      path: tour.slice(0, k + 2),
      length: best[set]![city - 1]!,
      note: `Sets of ${k + 1}: ${choose * (k + 1)} entries. The one on the best trip is ${setName(set)} ending in ${names[city]}: ${options.length ? `coming from ${options.join('; ')}. ${options.length > 1 ? `The smallest is ${s4(best[set]![city - 1]!)}.` : ''}` : `straight from ${names[0]}, ${s4(best[set]![city - 1]!)}.`}`.trim(),
    });
  });
  steps.push({ path: [...tour, 0], length, note: `Add the way home for every last city: ${names.slice(1).map((name, j) => `${name} ${s4(best[full]![j]! + dist[j + 1]![0]!)}`).join(', ')}. The smallest is ${s4(length)}.` });

  let tours = 1;
  for (let i = 3; i < n; i++) tours *= i;
  const show = (order: number[]) => [...order, order[0]!].map((i) => names[i]).join(' → ');
  const extra = (greedyLength / length - 1) * 100;
  return {
    input,
    tour,
    length,
    greedy,
    greedyLength,
    entries,
    tours,
    steps,
    lines: [
      `Shortest round trip: ${show(tour)}, length ${s4(length)}. Read backwards it is just as long.`,
      `Always to the nearest city, from ${names[0]}: ${show(greedy)}, length ${s4(greedyLength)}${extra > 1e-7 ? `, ${s4(extra)}% longer` : ', which is the best here'}.`,
      `Trying every trip: (${n} − 1)! ÷ 2 = ${tours} different round ${tours === 1 ? 'trip' : 'trips'}.`,
      `Held–Karp table: (${n} − 1) × 2^${n - 2} = ${entries} entries. With 20 cities that is about 5 million entries against 6.1 × 10¹⁶ trips.`,
    ],
    answer: extra > 1e-7 ? `The shortest trip is ${s4(length)} long. Always going to the nearest city gives ${s4(greedyLength)}, ${s4(extra)}% more.` : `The shortest trip is ${s4(length)} long. Always going to the nearest city finds it too.`,
  };
}
