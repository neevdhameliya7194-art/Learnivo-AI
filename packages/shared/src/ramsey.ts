/**
 * Ramsey's theorem for triangles (the party problem). The n people are the vertices of K_n; every
 * pair is either red (friends) or blue (strangers). The listed edges are red, all others blue.
 * Finds every monochromatic triangle, checks the count with Goodman's identity
 *   triangles of one colour = C(n, 3) − ½ Σ r_v·b_v
 * (a two-coloured triangle has exactly two corners where the colours change), and compares it with
 * Goodman's lower bound for any colouring of K_n. R(3, 3) = 6. Deterministic, no AI.
 */

export const RAMSEY_LIMITS = { minN: 3, maxN: 8 } as const;

export interface RamseyInput {
  n: number;
  /** Red edges as pairs of vertex numbers 1..n with a < b, in input order. */
  red: [number, number][];
}

export interface RamseyVertex {
  v: number;
  red: number;
  blue: number;
  /** red · blue: the two-coloured corners at this vertex. */
  mixed: number;
}

export interface RamseyTriangle {
  vs: [number, number, number];
  colour: 'red' | 'blue';
}

export interface RamseyResult {
  input: RamseyInput;
  /** True if a–b is red (1-based, symmetric). */
  isRed: (a: number, b: number) => boolean;
  redEdges: number;
  blueEdges: number;
  totalTriangles: number;
  vertices: RamseyVertex[];
  triangles: RamseyTriangle[];
  redTriangles: number;
  blueTriangles: number;
  /** ½ Σ r·b */
  mixedTriangles: number;
  /** Goodman's minimum number of one-colour triangles over all colourings of K_n. */
  goodmanMin: number;
  working: string[];
  answer: string;
}

export const ramseyChoose3 = (n: number) => (n * (n - 1) * (n - 2)) / 6;

/** Goodman (1959): the fewest one-colour triangles any two-colouring of K_n can have. */
export function ramseyGoodmanMin(n: number): number {
  return ramseyChoose3(n) - Math.floor((n / 2) * Math.floor(((n - 1) / 2) ** 2));
}

export function parseRamsey(nText: string, redText: string): { values?: RamseyInput; error?: string } {
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < RAMSEY_LIMITS.minN || n > RAMSEY_LIMITS.maxN) return { error: `Use ${RAMSEY_LIMITS.minN} to ${RAMSEY_LIMITS.maxN} people (a whole number).` };
  const red: [number, number][] = [];
  const seen = new Set<string>();
  const parts = redText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (const s of parts) {
    const m = /^(\d+)\s*[-–]\s*(\d+)$/.exec(s);
    if (!m) return { error: `"${s}" is not a pair. Write red pairs as 1-2, 2-3.` };
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a === b) return { error: `"${s}" joins a person to themself.` };
    if (a < 1 || b < 1 || a > n || b > n) return { error: `The pair ${a}-${b} uses a person who is not there: number them 1 to ${n}.` };
    const key = `${Math.min(a, b)}-${Math.max(a, b)}`;
    if (seen.has(key)) return { error: `The pair ${key} is listed twice.` };
    seen.add(key);
    red.push([Math.min(a, b), Math.max(a, b)]);
  }
  return { values: { n, red } };
}

export function solveRamsey(input: RamseyInput): RamseyResult {
  const { n, red } = input;
  const m: boolean[][] = Array.from({ length: n + 1 }, () => Array<boolean>(n + 1).fill(false));
  for (const [a, b] of red) {
    m[a]![b] = true;
    m[b]![a] = true;
  }
  const isRed = (a: number, b: number) => m[a]![b]!;
  const vertices: RamseyVertex[] = [];
  for (let v = 1; v <= n; v++) {
    let r = 0;
    for (let u = 1; u <= n; u++) if (u !== v && m[v]![u]) r++;
    vertices.push({ v, red: r, blue: n - 1 - r, mixed: r * (n - 1 - r) });
  }
  const triangles: RamseyTriangle[] = [];
  for (let a = 1; a <= n; a++)
    for (let b = a + 1; b <= n; b++)
      for (let c = b + 1; c <= n; c++) {
        const k = Number(m[a]![b]) + Number(m[a]![c]) + Number(m[b]![c]);
        if (k === 3) triangles.push({ vs: [a, b, c], colour: 'red' });
        else if (k === 0) triangles.push({ vs: [a, b, c], colour: 'blue' });
      }
  const totalTriangles = ramseyChoose3(n);
  const sumMixed = vertices.reduce((s, x) => s + x.mixed, 0);
  const mixedTriangles = sumMixed / 2;
  const redTriangles = triangles.filter((t) => t.colour === 'red').length;
  const blueTriangles = triangles.length - redTriangles;
  const goodmanMin = ramseyGoodmanMin(n);
  const redEdges = red.length;
  const blueEdges = (n * (n - 1)) / 2 - redEdges;
  const working = [
    `K${n} has ${(n * (n - 1)) / 2} pairs: ${redEdges} red and ${blueEdges} blue, and C(${n}, 3) = ${totalTriangles} triangles.`,
    `A triangle with both colours has exactly two corners where a red and a blue side meet. Corners like that: Σ red·blue = ${vertices.map((x) => `${x.red}·${x.blue}`).join(' + ')} = ${sumMixed}.`,
    `Two-coloured triangles = ${sumMixed} / 2 = ${mixedTriangles}, so one-colour triangles = ${totalTriangles} − ${mixedTriangles} = ${totalTriangles - mixedTriangles}.`,
    `Goodman's bound: every colouring of K${n} has at least C(${n}, 3) − ⌊${n}/2 · ⌊(${n - 1}/2)²⌋⌋ = ${goodmanMin} one-colour triangle${goodmanMin === 1 ? '' : 's'}.`,
  ];
  const mono = triangles.length;
  const head = mono
    ? `${mono} one-colour triangle${mono === 1 ? '' : 's'} (${redTriangles} red, ${blueTriangles} blue): ${triangles.map((t) => t.vs.join('')).join(', ')}.`
    : 'No one-colour triangle: no three people are all friends or all strangers.';
  const tail =
    n >= 6
      ? mono === goodmanMin
        ? ` That is the fewest possible for ${n} people (Goodman's bound is ${goodmanMin}).`
        : ` Every colouring of K${n} has at least ${goodmanMin}, because R(3, 3) = 6.`
      : mono
        ? ` With ${n} people a colouring without one exists, such as ${n === 5 ? 'the red pentagon 1-2-3-4-5-1 with blue diagonals' : `the red path ${Array.from({ length: n }, (_, i) => i + 1).join('-')} with every other pair blue`}.`
        : ` This is possible only up to 5 people, because R(3, 3) = 6.`;
  return { input, isRed, redEdges, blueEdges, totalTriangles, vertices, triangles, redTriangles, blueTriangles, mixedTriangles, goodmanMin, working, answer: head + tail };
}
