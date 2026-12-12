/**
 * Functions between finite sets f: A → B given as arrows or ordered pairs.
 * Checks that every element of A has exactly one image, then one-one (injective), onto
 * (surjective) and bijective, the range and preimages, and the inverse of a bijection.
 * Also counts the functions from A to B: all n^m, one-one n!/(n−m)!, onto by
 * inclusion–exclusion Σ (−1)^k C(n,k)(n−k)^m, and bijections. Deterministic, no AI.
 */

export const FUNCMAP_LIMITS = { maxSize: 8 } as const;

export interface FuncMapInput {
  domain: string[];
  codomain: string[];
  pairs: [string, string][];
}

export interface FuncMapCounts {
  all: number;
  oneOne: number;
  onto: number;
  bijections: number;
}

export interface FuncMapResult {
  input: FuncMapInput;
  isFunction: boolean;
  /** Elements of A with no image, and with two or more different images. */
  noImage: string[];
  manyImages: { x: string; ys: string[] }[];
  /** Image of each element of A (first one given when there are several). */
  image: Record<string, string>;
  /** The range f(A), in codomain order. */
  range: string[];
  /** Preimages of each element of B. */
  preimages: Record<string, string[]>;
  oneOne: boolean;
  onto: boolean;
  bijective: boolean;
  /** Elements of B hit by two or more elements of A. */
  collisions: { y: string; xs: string[] }[];
  /** Elements of B with no preimage. */
  missed: string[];
  /** The inverse as pairs y → x, for a bijection. */
  inverse: [string, string][] | null;
  counts: FuncMapCounts;
  steps: string[];
  answer: string;
}

const NAME = /^[A-Za-z0-9]{1,3}$/;

function list(text: string): string[] {
  return text
    .replace(/[{}]/g, ' ')
    .split(/[\s,;]+/)
    .filter(Boolean);
}

function choose(n: number, k: number): number {
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}

/** Counts of functions from a set of m elements to a set of n elements. */
export function funcMapCounts(m: number, n: number): FuncMapCounts {
  let oneOne = m <= n ? 1 : 0;
  if (m <= n) for (let i = 0; i < m; i++) oneOne *= n - i;
  let onto = 0;
  for (let k = 0; k <= n; k++) onto += (k % 2 ? -1 : 1) * choose(n, k) * (n - k) ** m;
  let fact = 1;
  for (let i = 2; i <= m; i++) fact *= i;
  return { all: n ** m, oneOne, onto, bijections: m === n ? fact : 0 };
}

const join = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`);

export function parseFuncMap(domainText: string, codomainText: string, pairsText: string): { values?: FuncMapInput; error?: string } {
  const max = FUNCMAP_LIMITS.maxSize;
  const domain = list(domainText);
  const codomain = list(codomainText);
  for (const [name, set] of [
    ['A', domain],
    ['B', codomain],
  ] as const) {
    if (!set.length) return { error: `Type the elements of ${name}, such as ${name === 'A' ? '1 2 3' : 'a b c'}.` };
    if (set.length > max) return { error: `Use at most ${max} elements in ${name}.` };
    for (const e of set) if (!NAME.test(e)) return { error: `"${e}" is not a valid element of ${name}. Use 1 to 3 letters or digits.` };
    if (new Set(set).size !== set.length) return { error: `${name} lists an element twice.` };
  }
  const text = pairsText.trim();
  if (!text) return { error: 'Type the arrows of f, such as 1→a, 2→b.' };
  const pairs: [string, string][] = [];
  if (text.includes('(')) {
    const rest = text.replace(/\(\s*([A-Za-z0-9]+)\s*,\s*([A-Za-z0-9]+)\s*\)/g, (_m, x: string, y: string) => {
      pairs.push([x, y]);
      return ' ';
    });
    if (/[^\s,;{}]/.test(rest)) return { error: 'Write ordered pairs like (1, a), (2, b).' };
  } else {
    for (const item of text.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean)) {
      const m = item.match(/^([A-Za-z0-9]+)\s*(?:->|→|=|:|\s)\s*([A-Za-z0-9]+)$/);
      if (!m) return { error: `"${item}" is not an arrow. Write each one like 1→a or 1->a.` };
      pairs.push([m[1]!, m[2]!]);
    }
  }
  if (pairs.length > 3 * max) return { error: `Use at most ${3 * max} arrows.` };
  for (const [x, y] of pairs) {
    if (!domain.includes(x)) return { error: `${x} is not in A, so it cannot have an arrow.` };
    if (!codomain.includes(y)) return { error: `${y} is not in the codomain B.` };
  }
  return { values: { domain, codomain, pairs } };
}

export function solveFuncMap(input: FuncMapInput): FuncMapResult {
  const { domain, codomain, pairs } = input;
  const images: Record<string, string[]> = Object.fromEntries(domain.map((x) => [x, [] as string[]]));
  for (const [x, y] of pairs) if (!images[x]!.includes(y)) images[x]!.push(y);
  const noImage = domain.filter((x) => images[x]!.length === 0);
  const manyImages = domain.filter((x) => images[x]!.length > 1).map((x) => ({ x, ys: images[x]! }));
  const isFunction = !noImage.length && !manyImages.length;
  const image: Record<string, string> = {};
  for (const x of domain) if (images[x]!.length) image[x] = images[x]![0]!;
  const preimages: Record<string, string[]> = Object.fromEntries(codomain.map((y) => [y, domain.filter((x) => images[x]!.includes(y))]));
  const range = codomain.filter((y) => preimages[y]!.length);
  const collisions = codomain.filter((y) => preimages[y]!.length > 1).map((y) => ({ y, xs: preimages[y]! }));
  const missed = codomain.filter((y) => !preimages[y]!.length);
  const oneOne = isFunction && !collisions.length;
  const onto = isFunction && !missed.length;
  const bijective = oneOne && onto;
  const inverse = bijective ? codomain.map((y) => [y, preimages[y]![0]!] as [string, string]) : null;
  const counts = funcMapCounts(domain.length, codomain.length);
  const m = domain.length;
  const n = codomain.length;
  const steps: string[] = [];
  let answer: string;
  const fx = (c: { y: string; xs: string[] }) => `${c.xs.map((x) => `f(${x})`).join(' = ')} = ${c.y}`;
  if (!isFunction) {
    const why = [
      ...manyImages.map((e) => `${e.x} has ${e.ys.length === 2 ? 'two' : e.ys.length} images (${join(e.ys)})`),
      ...(noImage.length ? [`${join(noImage)} ${noImage.length === 1 ? 'has' : 'have'} no image`] : []),
    ];
    steps.push('A function sends every element of A to exactly one element of B.');
    steps.push(`Here ${why.join('; ')}, so this relation is not a function.`);
    answer = `Not a function: ${why.join('; ')}.`;
  } else {
    steps.push(`Every element of A has exactly one image, so f: A → B is a function. Range f(A) = {${range.join(', ')}}.`);
    steps.push(oneOne ? `One-one: no two elements of A share an image (|f(A)| = ${range.length} = |A|).` : `Not one-one: ${collisions.map(fx).join('; ')}.`);
    steps.push(onto ? `Onto: every element of B has a preimage (range = codomain).` : `Not onto: ${join(missed)} ${missed.length === 1 ? 'has' : 'have'} no preimage.`);
    if (inverse) steps.push(`Bijective, so the inverse exists: f⁻¹ = {${inverse.map(([y, x]) => `${y}→${x}`).join(', ')}}.`);
    else steps.push('Not a bijection, so f has no inverse function.');
    if (bijective) answer = `f is a bijection (one-one and onto), so f⁻¹ exists: ${inverse!.map(([y, x]) => `${y}→${x}`).join(', ')}.`;
    else if (oneOne) answer = `f is one-one but not onto: ${join(missed)} ${missed.length === 1 ? 'has' : 'have'} no preimage.`;
    else if (onto) answer = `f is onto but not one-one: ${fx(collisions[0]!)}.`;
    else answer = `f is neither one-one nor onto: ${fx(collisions[0]!)}, and ${join(missed)} ${missed.length === 1 ? 'has' : 'have'} no preimage.`;
  }
  steps.push(
    `From |A| = ${m} to |B| = ${n}: ${counts.all} functions (${n}^${m}), ${counts.oneOne} one-one${m <= n ? ` (${n}!/${n - m}!)` : ' (|A| > |B|)'}, ${counts.onto} onto (inclusion–exclusion) and ${counts.bijections} bijections.`,
  );
  return { input, isFunction, noImage, manyImages, image, range, preimages, oneOne, onto, bijective, collisions, missed, inverse, counts, steps, answer };
}
