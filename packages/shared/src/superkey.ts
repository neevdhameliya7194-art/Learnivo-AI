/**
 * Counting superkeys from candidate keys. A superkey is any set of attributes that contains at
 * least one candidate key, so with n attributes and one key of k attributes there are 2^(n − k)
 * of them (the other n − k attributes are free). With several keys the sets overlap, so the count
 * comes from inclusion–exclusion over every non-empty group of keys: a group contributes
 * ± 2^(n − |union of its keys|), + for an odd group and − for an even one. Every count is also
 * checked by listing all 2^n attribute sets. Deterministic, no AI.
 */

export const SUPERKEY_LIMITS = { maxAttrs: 10, maxKeys: 5, gridAttrs: 8 } as const;

export interface SuperkeyInput {
  /** Attribute names, single capital letters, in the order given. */
  attrs: string[];
  /** Candidate keys, each in attribute order. */
  keys: string[][];
}

export interface SuperkeyTerm {
  /** The keys in this group, as written (such as AB). */
  keys: string[];
  /** Attributes the group's keys cover together, in attribute order. */
  union: string;
  sign: 1 | -1;
  /** 2^(n − |union|): sets containing every key of the group. */
  count: number;
}

export interface SuperkeyCell {
  set: string;
  size: number;
  kind: 'key' | 'super' | 'none';
}

export interface SuperkeyResult {
  input: SuperkeyInput;
  n: number;
  total: number;
  /** The same count found by checking all 2^n sets one by one. */
  listed: number;
  terms: SuperkeyTerm[];
  /** The sum written out, such as 2² + 2² − 2⁰ = 4 + 4 − 1 = 7. */
  sum: string;
  /** Superkeys of each size 0…n, and all sets of that size. */
  bySize: { size: number; superkeys: number; sets: number }[];
  prime: string[];
  nonPrime: string[];
  /** Every attribute set, smallest first (only up to gridAttrs attributes). */
  cells: SuperkeyCell[];
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (k: number) => [...String(k)].map((d) => SUP[Number(d)]).join('');

export function parseSuperkeys(attrsText: string, keysText: string): { values?: SuperkeyInput; error?: string } {
  const raw = attrsText.replace(/[\s,;{}()]+/g, '').toUpperCase();
  if (!raw) return { error: 'Type the attributes of R, such as ABCDE.' };
  const attrs: string[] = [];
  for (const ch of raw) {
    if (!/^[A-Z]$/.test(ch)) return { error: `"${ch}" is not an attribute. Use single letters A to Z.` };
    if (attrs.includes(ch)) return { error: `${ch} is listed twice in R.` };
    attrs.push(ch);
  }
  if (attrs.length > SUPERKEY_LIMITS.maxAttrs) return { error: `Use at most ${SUPERKEY_LIMITS.maxAttrs} attributes.` };
  const pieces = keysText
    .split(/[,;]+/)
    .map((s) => s.replace(/[\s{}()]+/g, '').toUpperCase())
    .filter(Boolean);
  if (!pieces.length) return { error: 'Type at least one candidate key, such as AB, CD.' };
  if (pieces.length > SUPERKEY_LIMITS.maxKeys) return { error: `Use at most ${SUPERKEY_LIMITS.maxKeys} candidate keys.` };
  const keys: string[][] = [];
  for (const p of pieces) {
    if (!/^[A-Z]+$/.test(p)) return { error: `"${p}" is not a key. Write each key as letters, such as AB, and separate keys with commas.` };
    const seen: string[] = [];
    for (const ch of p) {
      if (!attrs.includes(ch)) return { error: `Key ${p} uses ${ch}, which is not an attribute of R.` };
      if (seen.includes(ch)) return { error: `Key ${p} lists ${ch} twice.` };
      seen.push(ch);
    }
    const key = attrs.filter((a) => seen.includes(a));
    if (keys.some((k) => k.join('') === key.join(''))) return { error: `The key ${p} is listed twice.` };
    keys.push(key);
  }
  for (const k of keys)
    for (const other of keys)
      if (other !== k && other.length < k.length && other.every((a) => k.includes(a)))
        return { error: `${k.join('')} contains the key ${other.join('')}, so it is not a candidate key (not minimal).` };
  return { values: { attrs, keys } };
}

export function solveSuperkeys(input: SuperkeyInput): SuperkeyResult {
  const { attrs, keys } = input;
  const n = attrs.length;
  const maskOf = (xs: readonly string[]) => xs.reduce((m, a) => m | (1 << attrs.indexOf(a)), 0);
  const bits = (m: number) => {
    let c = 0;
    for (let x = m; x; x &= x - 1) c++;
    return c;
  };
  const setText = (m: number) => attrs.filter((_, i) => m & (1 << i)).join('');
  const keyMasks = keys.map(maskOf);

  // Inclusion–exclusion over every non-empty group of keys, smaller groups first.
  const groups: number[] = [];
  for (let g = 1; g < 1 << keys.length; g++) groups.push(g);
  groups.sort((a, b) => bits(a) - bits(b) || a - b);
  const terms: SuperkeyTerm[] = groups.map((g) => {
    const members = keys.map((_, i) => i).filter((i) => g & (1 << i));
    const union = members.reduce((m, i) => m | keyMasks[i]!, 0);
    return { keys: members.map((i) => keys[i]!.join('')), union: setText(union), sign: bits(g) % 2 ? 1 : -1, count: 2 ** (n - bits(union)) };
  });
  const total = terms.reduce((s, t) => s + t.sign * t.count, 0);

  // Check by listing every set.
  const isSuper = (m: number) => keyMasks.some((k) => (m & k) === k);
  const bySize = Array.from({ length: n + 1 }, (_, size) => ({ size, superkeys: 0, sets: 0 }));
  let listed = 0;
  const all: number[] = [];
  for (let m = 0; m < 1 << n; m++) {
    const s = bySize[bits(m)]!;
    s.sets++;
    if (isSuper(m)) {
      listed++;
      s.superkeys++;
    }
    all.push(m);
  }
  const cells: SuperkeyCell[] =
    n <= SUPERKEY_LIMITS.gridAttrs
      ? all
          .sort((a, b) => bits(a) - bits(b) || setText(a).localeCompare(setText(b)))
          .map((m) => ({ set: setText(m) || '∅', size: bits(m), kind: keyMasks.includes(m) ? 'key' : isSuper(m) ? 'super' : 'none' }))
      : [];

  const powers = terms.map((t, i) => `${i ? (t.sign > 0 ? ' + ' : ' − ') : ''}2${sup(n - t.union.length)}`).join('');
  const values = terms.map((t, i) => `${i ? (t.sign > 0 ? ' + ' : ' − ') : ''}${t.count}`).join('');
  const sum = terms.length === 1 ? `${powers} = ${total}` : `${powers} = ${values} = ${total}`;

  const primeMask = keyMasks.reduce((m, k) => m | k, 0);
  const prime = attrs.filter((_, i) => primeMask & (1 << i));
  const nonPrime = attrs.filter((_, i) => !(primeMask & (1 << i)));
  const names = keys.map((k) => k.join(''));
  const keyList = names.length === 1 ? names[0]! : `${names.slice(0, -1).join(', ')} or ${names.at(-1)}`;
  const answer = `R(${attrs.join(', ')}) has ${total} superkey${total === 1 ? '' : 's'} out of 2${sup(n)} = ${2 ** n} attribute sets: every set that contains ${keyList}.`;
  return { input, n, total, listed, terms, sum, bySize, prime, nonPrime, cells, answer };
}
