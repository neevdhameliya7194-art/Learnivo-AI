/**
 * Concept learning by candidate elimination. A hypothesis is one constraint for each attribute: a
 * value, "?" (anything) or "∅" (nothing). The version space, every hypothesis that agrees with the
 * examples so far, is held by its two borders: S (most specific) and G (most general).
 * Deterministic, no AI service.
 */

export const CANDELIM_LIMITS = { maxAttributes: 6, maxExamples: 12 } as const;
export const CE_ANY = '?';
export const CE_NONE = '∅';

export type CeHypothesis = string[];

export interface CeExample {
  values: string[];
  positive: boolean;
}

export interface CandElimInput {
  attributes: string[];
  examples: CeExample[];
}

export interface CandElimStep {
  /** 0 is the start; k is after example k. */
  index: number;
  s: CeHypothesis[];
  g: CeHypothesis[];
  removed: CeHypothesis[];
  note: string;
}

export interface CandElimResult {
  input: CandElimInput;
  /** Values seen for each attribute. */
  domains: string[][];
  steps: CandElimStep[];
  s: CeHypothesis[];
  g: CeHypothesis[];
  /** The whole version space, most specific first. */
  space: CeHypothesis[];
  /** The hypothesis Find-S ends with (it ignores negative examples). */
  findS: CeHypothesis;
  collapsed: boolean;
  answer: string;
}

export const CANDELIM_EXAMPLES = [
  { label: 'Enjoy sport', text: 'Sky, Temp, Humid, Wind, Water, Forecast\nsunny, warm, normal, strong, warm, same, yes\nsunny, warm, high, strong, warm, same, yes\nrainy, cold, high, strong, warm, change, no\nsunny, warm, high, strong, cool, change, yes' },
  { label: 'Learned exactly', text: 'Size, Colour, Shape\nbig, red, circle, no\nsmall, red, triangle, no\nsmall, red, circle, yes\nbig, blue, circle, no\nsmall, blue, circle, yes' },
  { label: 'Impossible rule', text: 'Colour, Shape\nred, round, yes\nblue, square, yes\nred, square, no' },
] as const;

export const ceText = (h: CeHypothesis): string => `⟨${h.join(', ')}⟩`;
export const ceSet = (hs: CeHypothesis[]): string => (hs.length ? hs.map(ceText).join(', ') : 'empty');

/** Does the hypothesis say yes to this example? */
export const ceCovers = (h: CeHypothesis, x: string[]): boolean => h.every((v, i) => v === CE_ANY || v === x[i]);

/** Is a at least as general as b? */
export const ceGeneral = (a: CeHypothesis, b: CeHypothesis): boolean => b.includes(CE_NONE) || a.every((v, i) => v === CE_ANY || v === b[i]);

const same = (a: CeHypothesis, b: CeHypothesis) => a.every((v, i) => v === b[i]);

export function parseCandElim(text: string): { values?: CandElimInput; error?: string } {
  const lines = text.split('\n').map((s) => s.trim()).filter(Boolean);
  if (lines.length < 2) return { error: 'Put the attribute names on the first line and one example on each line after it.' };
  const cut = (s: string) => s.split(',').map((x) => x.trim());
  const attributes = cut(lines[0]!);
  const L = CANDELIM_LIMITS;
  if (attributes.length < 2 || attributes.length > L.maxAttributes) return { error: `Use 2 to ${L.maxAttributes} attributes, separated by commas.` };
  if (lines.length - 1 > L.maxExamples) return { error: `Use at most ${L.maxExamples} examples.` };
  const word = /^[\p{L}\p{N}][\p{L}\p{N} _-]{0,11}$/u;
  const badName = attributes.find((a) => !word.test(a));
  if (badName !== undefined) return { error: `"${badName}" is not an attribute name. Use up to 12 letters or digits.` };
  const examples: CeExample[] = [];
  for (const [i, l] of lines.slice(1).entries()) {
    const parts = cut(l).map((x) => x.toLowerCase());
    if (parts.length !== attributes.length + 1) return { error: `Example ${i + 1} needs ${attributes.length} values and then yes or no.` };
    const label = parts.pop()!;
    if (label !== 'yes' && label !== 'no') return { error: `Example ${i + 1} must end in yes or no.` };
    const bad = parts.find((v) => !word.test(v));
    if (bad !== undefined) return { error: `Example ${i + 1}: "${bad}" is not a value. Use up to 12 letters or digits.` };
    examples.push({ values: parts, positive: label === 'yes' });
  }
  return { values: { attributes, examples } };
}

export function solveCandElim(input: CandElimInput): CandElimResult {
  const { attributes, examples } = input;
  const k = attributes.length;
  const domains = attributes.map((_, i) => [...new Set(examples.map((e) => e.values[i]!))]);
  let s: CeHypothesis[] = [Array<string>(k).fill(CE_NONE)];
  let g: CeHypothesis[] = [Array<string>(k).fill(CE_ANY)];
  let findS = s[0]!;
  const widen = (h: CeHypothesis, x: string[]) => (h[0] === CE_NONE ? x.slice() : h.map((v, i) => (v === x[i] ? v : CE_ANY)));
  const steps: CandElimStep[] = [{ index: 0, s, g, removed: [], note: 'S starts by accepting nothing and G by accepting everything.' }];
  for (const [n, e] of examples.entries()) {
    const removed: CeHypothesis[] = [];
    const notes: string[] = [];
    const [s0, g0] = [s, g];
    if (e.positive) {
      findS = widen(findS, e.values);
      g = g.filter((h) => ceCovers(h, e.values) || (removed.push(h), false));
      // With one constraint for each attribute, S never holds more than one hypothesis.
      s = s.map((h) => widen(h, e.values)).filter((h) => g.some((q) => ceGeneral(q, h)));
      notes.push(`Example ${n + 1} is a yes, so S must accept it.`);
      notes.push(!s.length ? 'Nothing that accepts it still fits the earlier examples.' : s0.length && same(s[0]!, s0[0]!) ? 'S already does.' : `S widens to ${ceText(s[0]!)}.`);
      if (removed.length) notes.push(`${ceSet(removed)} in G ${removed.length === 1 ? 'says' : 'say'} no to it and ${removed.length === 1 ? 'is' : 'are'} removed.`);
    } else {
      s = s.filter((h) => !ceCovers(h, e.values) || (removed.push(h), false));
      const next: CeHypothesis[] = [];
      for (const h of g) {
        if (!ceCovers(h, e.values)) {
          next.push(h);
          continue;
        }
        removed.push(h);
        for (let i = 0; i < k; i++) {
          if (h[i] !== CE_ANY) continue;
          for (const v of domains[i]!) {
            if (v === e.values[i]) continue;
            const q = h.map((x, j) => (j === i ? v : x));
            if (s.some((z) => ceGeneral(q, z)) && !next.some((z) => same(z, q))) next.push(q);
          }
        }
      }
      // Keep only the most general members.
      g = next.filter((h) => !next.some((q) => q !== h && ceGeneral(q, h)));
      // Before any yes, the rule that always says no still fits, even when nothing else does.
      if (!g.length && s.some((h) => h[0] === CE_NONE)) g = s;
      notes.push(`Example ${n + 1} is a no, so G must reject it.`);
      const kept = g0.length === g.length && g.every((h) => g0.some((q) => same(h, q)));
      notes.push(!g.length ? 'No hypothesis that rejects it still fits the earlier examples.' : kept ? 'G already does.' : `G narrows to ${ceSet(g)}.`);
      if (!s.length && s0.length) notes.push('S accepted it, so S is removed.');
    }
    if (!s.length || !g.length) {
      s = [];
      g = [];
    }
    steps.push({ index: n + 1, s, g, removed, note: notes.join(' ') });
    if (!s.length) break;
  }
  const space: CeHypothesis[] = [];
  if (s.length) {
    const low = s[0]!;
    if (low[0] === CE_NONE) {
      // No positive example yet: list everything under G, and the hypothesis that accepts nothing.
      space.push(low);
      const walk = (h: CeHypothesis) => {
        if (h.length === k) {
          if (g[0]![0] !== CE_NONE && g.some((q) => ceGeneral(q, h))) space.push(h);
          return;
        }
        for (const v of [...domains[h.length]!, CE_ANY]) walk([...h, v]);
      };
      walk([]);
    } else
      for (let m = 0; m < 1 << k; m++) {
        if (low.some((v, i) => v === CE_ANY && m & (1 << i))) continue;
        const h = low.map((v, i) => (m & (1 << i) ? CE_ANY : v));
        if (g.some((q) => ceGeneral(q, h))) space.push(h);
      }
    const loose = (h: CeHypothesis) => (h[0] === CE_NONE ? -1 : h.filter((v) => v === CE_ANY).length);
    space.sort((a, b) => loose(a) - loose(b));
  }
  const collapsed = !s.length;
  const answer = collapsed
    ? 'The version space is empty: no rule of this kind fits every example.'
    : space.length === 1
      ? space[0]![0] === CE_NONE
        ? 'Only the rule that always says no fits these examples.'
        : `The rule is learned exactly: ${ceText(space[0]!)}.`
      : `${space.length} hypotheses still fit: S = ${ceSet(s)} and G = ${ceSet(g)}.`;
  return { input, domains, steps, s, g, space, findS, collapsed, answer };
}

/** How the version space votes on a new example. */
export function ceVote(r: CandElimResult, x: string[]): { yes: number; no: number } {
  const yes = r.space.filter((h) => ceCovers(h, x)).length;
  return { yes, no: r.space.length - yes };
}
