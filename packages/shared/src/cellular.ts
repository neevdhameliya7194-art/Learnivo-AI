/**
 * Frequency reuse in a cellular network of hexagonal cells: cluster size from the shift (i, j), the
 * reuse distance, channels for each cell, the signal-to-interference ratio from the first tier, and
 * the smallest cluster that gives a wanted ratio. Deterministic, no AI.
 */

export const CELLULAR_LIMITS = { maxShift: 5, maxChannels: 10000, maxCells: 100000, maxRadius: 100 } as const;
/** Antennas in a cell, and how many of the six nearest co-channel cells each one still hears. */
export const CELLULAR_SECTORS = { 1: 6, 3: 2, 6: 1 } as const;
export type CellularSectors = keyof typeof CELLULAR_SECTORS;

export interface CellularInput {
  i: number;
  j: number;
  /** Two-way channels owned by the operator. */
  channels: number;
  /** Cell radius (centre to corner) in km, and the number of cells in the network. */
  radius: number;
  cells: number;
  /** Path-loss exponent and the SIR wanted in dB. */
  exponent: number;
  wanted: number;
  sectors: CellularSectors;
}

export interface CellularOption {
  n: number;
  i: number;
  j: number;
  db: number;
}

export interface CellularResult {
  input: CellularInput;
  cluster: number;
  /** D/R and the reuse distance in km. */
  q: number;
  distance: number;
  /** Channels in each cell: some cells of a cluster get one more when the division is not exact. */
  perCell: number;
  spare: number;
  perSector: number;
  capacity: number;
  sir: number;
  db: number;
  meets: boolean;
  /** Every cluster size up to 21 with its SIR, and the smallest that is good enough (or null). */
  options: CellularOption[];
  smallest: CellularOption | null;
  lines: string[];
  answer: string;
}

export const showCellular = (x: number): string => String(Number(x.toPrecision(4))).replace('-', '−');

export function parseCellular(f: { i: number; j: number; channels: string; radius: string; cells: string; exponent: string; wanted: string; sectors: CellularSectors }): { values?: CellularInput; error?: string } {
  const L = CELLULAR_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const [channels, radius, cells, exponent, wanted] = [num(f.channels), num(f.radius), num(f.cells), num(f.exponent), num(f.wanted)];
  if (f.i + f.j === 0) return { error: 'i and j cannot both be 0: a cell must have a different neighbour to shift to.' };
  const n = f.i * f.i + f.i * f.j + f.j * f.j;
  if (!(Number.isInteger(channels) && channels >= 1 && channels <= L.maxChannels)) return { error: `The number of channels must be a whole number from 1 to ${L.maxChannels}.` };
  if (channels < n * f.sectors) return { error: `${channels} channel${channels === 1 ? ' is' : 's are'} too few for ${n} cells${f.sectors > 1 ? ` of ${f.sectors} sectors` : ''}. Each needs at least one.` };
  if (!(radius > 0 && radius <= L.maxRadius)) return { error: `The cell radius must be above 0 and at most ${L.maxRadius} km.` };
  if (!(Number.isInteger(cells) && cells >= 1 && cells <= L.maxCells)) return { error: `The number of cells must be a whole number from 1 to ${L.maxCells}.` };
  if (!(exponent >= 2 && exponent <= 6)) return { error: 'The path-loss exponent must be from 2 (open space) to 6 (inside buildings).' };
  if (!(wanted >= 0 && wanted <= 40)) return { error: 'The wanted SIR must be from 0 to 40 dB.' };
  return { values: { i: f.i, j: f.j, channels, radius, cells, exponent, wanted, sectors: f.sectors } };
}

/** SIR in dB with the first tier only, every interferer taken to be the distance D away. */
export function cellularSir(cluster: number, exponent: number, sectors: CellularSectors): number {
  return 10 * Math.log10(Math.sqrt(3 * cluster) ** exponent / CELLULAR_SECTORS[sectors]);
}

/** Cluster sizes that tile the plane, i² + ij + j², smallest first, each with i ≥ j. */
export function cellularClusters(max: number): { n: number; i: number; j: number }[] {
  const out: { n: number; i: number; j: number }[] = [];
  for (let i = 1; i * i <= max; i++)
    for (let j = 0; j <= i; j++) {
      const n = i * i + i * j + j * j;
      if (n <= max && !out.some((o) => o.n === n)) out.push({ n, i, j });
    }
  return out.sort((a, b) => a.n - b.n);
}

const groupKeys = new Map<string, string[]>();

/** Which of the N channel groups the cell at axial position (q, r) uses; equal numbers share channels. */
export function cellularGroup(i: number, j: number, q: number, r: number): number {
  // Cells are the same when they differ by the shifts u = (i, j) and v = (−j, i + j).
  const n = i * i + i * j + j * j;
  const mod = (v: number) => ((v % n) + n) % n;
  const key = (x: number, y: number) => `${mod((i + j) * x + j * y)},${mod(i * y - j * x)}`;
  let keys = groupKeys.get(`${i},${j}`);
  if (!keys) {
    // Number the groups in a fixed order: walk along rows until every group has been met.
    const found = new Set<string>();
    for (let y = 0; y < n && found.size < n; y++) for (let x = 0; x < n && found.size < n; x++) found.add(key(x, y));
    keys = [...found];
    groupKeys.set(`${i},${j}`, keys);
  }
  return keys.indexOf(key(q, r));
}

export function solveCellular(input: CellularInput): CellularResult {
  const { i, j, channels, radius, cells, exponent, wanted, sectors } = input;
  const cluster = i * i + i * j + j * j;
  const q = Math.sqrt(3 * cluster);
  const heard = CELLULAR_SECTORS[sectors];
  const perCell = Math.floor(channels / cluster);
  const spare = channels - perCell * cluster;
  const capacity = Math.floor((channels * cells) / cluster);
  const sir = q ** exponent / heard;
  const db = 10 * Math.log10(sir);
  const options = cellularClusters(21).map((o) => ({ ...o, db: cellularSir(o.n, exponent, sectors) }));
  const good = (v: number) => v >= wanted - 1e-9;
  const smallest = options.find((o) => good(o.db)) ?? null;
  const s = showCellular;
  return {
    input,
    cluster,
    q,
    distance: q * radius,
    perCell,
    spare,
    perSector: Math.floor(perCell / sectors),
    capacity,
    sir,
    db,
    meets: good(db),
    options,
    smallest,
    lines: [
      `Cluster size: N = i² + ij + j² = ${i * i} + ${i * j} + ${j * j} = ${cluster} cell${cluster === 1 ? '' : 's'}.`,
      `Reuse distance: D = R√(3N) = ${s(radius)} × √${3 * cluster} = ${s(q * radius)} km, so D/R = ${s(q)}.`,
      `Channels in each cell: ${channels} / ${cluster} = ${s(channels / cluster)}${spare ? `, so ${spare} cell${spare === 1 ? '' : 's'} of the cluster get${spare === 1 ? 's' : ''} ${perCell + 1} and the rest ${perCell}` : ''}.${sectors > 1 ? ` Shared among ${sectors} sectors, that is about ${s(channels / cluster / sectors)} each.` : ''}`,
      `Capacity of ${cells} cells: ${channels} × ${cells} / ${cluster} = ${capacity} calls at once.`,
      `SIR = (D/R)^n / ${heard} = ${s(q)}^${s(exponent)} / ${heard} = ${s(sir)}, which is ${s(db)} dB.${sectors > 1 ? ` With ${sectors} sectors, only ${heard} of the 6 nearest co-channel cells ${heard === 1 ? 'is' : 'are'} heard.` : ''}`,
      smallest ? `For ${s(wanted)} dB the smallest cluster is N = ${smallest.n} (i = ${smallest.i}, j = ${smallest.j}), which gives ${s(smallest.db)} dB.` : `No cluster up to N = 21 gives ${s(wanted)} dB.`,
    ],
    answer: `N = ${cluster}: about ${s(channels / cluster)} channels in each cell, the same channels again ${s(q * radius)} km away, and an SIR of ${s(db)} dB, ${good(db) ? 'enough for' : 'too low for'} the ${s(wanted)} dB wanted.`,
  };
}
