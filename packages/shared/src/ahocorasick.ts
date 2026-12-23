/**
 * Aho–Corasick: finds all words of a list in one pass over the text.
 * Nodes of the trie are numbered in the order in which they are made. The failure link of a node leads to
 * the longest proper suffix of its text that is also in the trie; the output link to the next word on that chain.
 * Deterministic, no AI.
 */

export const AHO_LIMITS = { words: 6, length: 8, text: 40, nodes: 26 } as const;

export interface AhoNode {
  id: number;
  text: string;
  parent: number;
  children: { ch: string; to: number }[];
  /** Index of the word that ends here, or −1. */
  word: number;
  fail: number;
  /** Nearest node on the failure chain (without this one) where a word ends, or −1. */
  out: number;
}

export interface AhoStep {
  /** Position in the text, from 0. */
  at: number;
  ch: string;
  from: number;
  /** Nodes reached over failure links before an edge fits. */
  jumps: number[];
  to: number;
  /** Words that end here, longest first. */
  found: number[];
  note: string;
}

export interface AhoMatch {
  word: string;
  /** First letter, counted from 1. */
  start: number;
  end: number;
}

export interface AhoResult {
  words: string[];
  text: string;
  nodes: AhoNode[];
  /** Nodes in the order in which their failure links are set (by levels). */
  order: number[];
  steps: AhoStep[];
  matches: AhoMatch[];
  /** Moves of the automaton: one per letter plus the failure jumps. */
  moves: number;
  /** Letter comparisons when every word is tried at every position. */
  naive: number;
  answer: string;
}

export const ahoLabel = (n: AhoNode) => (n.id === 0 ? 'the root' : `“${n.text}”`);
const list = (a: string[]) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

export function buildAho(words: string[]): { nodes: AhoNode[]; order: number[] } {
  const nodes: AhoNode[] = [{ id: 0, text: '', parent: -1, children: [], word: -1, fail: 0, out: -1 }];
  words.forEach((w, k) => {
    let at = 0;
    for (const ch of w) {
      let to = nodes[at]!.children.find((e) => e.ch === ch)?.to;
      if (to === undefined) {
        to = nodes.length;
        nodes.push({ id: to, text: nodes[at]!.text + ch, parent: at, children: [], word: -1, fail: 0, out: -1 });
        nodes[at]!.children.push({ ch, to });
      }
      at = to;
    }
    nodes[at]!.word = k;
  });
  const order = nodes[0]!.children.map((e) => e.to);
  for (let i = 0; i < order.length; i++) {
    const n = nodes[order[i]!]!;
    for (const { ch, to } of n.children) {
      // Follow the parent's failure links until an edge with the same letter fits.
      let f = n.fail;
      let hit = nodes[f]!.children.find((e) => e.ch === ch);
      while (!hit && f !== 0) {
        f = nodes[f]!.fail;
        hit = nodes[f]!.children.find((e) => e.ch === ch);
      }
      const child = nodes[to]!;
      child.fail = hit ? hit.to : 0;
      const t = nodes[child.fail]!;
      child.out = t.word >= 0 ? t.id : t.out;
      order.push(to);
    }
  }
  return { nodes, order };
}

export function solveAho({ words, text }: { words: string[]; text: string }): AhoResult {
  const { nodes, order } = buildAho(words);
  const steps: AhoStep[] = [];
  const matches: AhoMatch[] = [];
  let at = 0;
  [...text].forEach((ch, i) => {
    const from = at;
    const jumps: number[] = [];
    let hit = nodes[at]!.children.find((e) => e.ch === ch);
    while (!hit && at !== 0) {
      at = nodes[at]!.fail;
      jumps.push(at);
      hit = nodes[at]!.children.find((e) => e.ch === ch);
    }
    at = hit ? hit.to : 0;
    const found: number[] = [];
    for (let n = nodes[at]!.word >= 0 ? at : nodes[at]!.out; n >= 0; n = nodes[n]!.out) found.push(nodes[n]!.word);
    for (const w of found) matches.push({ word: words[w]!, start: i + 2 - words[w]!.length, end: i + 1 });
    // A space is shown as a visible sign.
    const name = ch === ' ' ? '␣' : ch;
    const start = `Letter ${i + 1} is ${name}.`;
    const move = jumps.length
      ? ` ${from === 0 ? 'The root' : ahoLabel(nodes[from]!)} has no edge ${name}: failure link${jumps.length === 1 ? '' : 's'} to ${jumps.map((j) => ahoLabel(nodes[j]!)).join(', then to ')}.${hit ? ` From there the edge ${name} leads to ${ahoLabel(nodes[at]!)}.` : ` The root has no edge ${name} either, so we stay there.`}`
      : hit
        ? ` The edge ${name} leads from ${ahoLabel(nodes[from]!)} to ${ahoLabel(nodes[at]!)}.`
        : ` The root has no edge ${name}, so we stay there.`;
    const got = found.length ? ` Found: ${list(found.map((w) => words[w]!))}.` : '';
    steps.push({ at: i, ch, from, jumps, to: at, found, note: start + move + got });
  });
  let naive = 0;
  for (let i = 0; i < text.length; i++)
    for (const w of words) {
      if (i + w.length > text.length) continue;
      for (let j = 0; j < w.length; j++) {
        naive++;
        if (text[i + j] !== w[j]) break;
      }
    }
  const moves = text.length + steps.reduce((a, s) => a + s.jumps.length, 0);
  const answer = matches.length
    ? `${matches.length} match${matches.length === 1 ? '' : 'es'} in one pass: ${matches.map((m) => `${m.word} at ${m.start}`).join(', ')}.`
    : 'None of the words is in the text.';
  return { words, text, nodes, order, steps, matches, moves, naive, answer };
}

export function parseAho(wordText: string, text: string): { values?: { words: string[]; text: string }; error?: string } {
  const words = wordText.toLowerCase().split(/[\s,;]+/).filter(Boolean);
  if (!words.length) return { error: 'Type at least one word to look for.' };
  if (words.length > AHO_LIMITS.words) return { error: `Use at most ${AHO_LIMITS.words} words.` };
  for (const w of words) {
    if (!/^[a-z0-9]+$/.test(w)) return { error: `"${w}": use only letters a to z and digits.` };
    if (w.length > AHO_LIMITS.length) return { error: `"${w}" is too long. A word has at most ${AHO_LIMITS.length} letters.` };
  }
  const twice = words.find((w, i) => words.indexOf(w) !== i);
  if (twice) return { error: `"${twice}" is in the list twice.` };
  const n = buildAho(words).nodes.length;
  if (n > AHO_LIMITS.nodes) return { error: `These words need ${n} nodes. The picture has room for ${AHO_LIMITS.nodes}, so use fewer or shorter words.` };
  const t = text.toLowerCase().trim();
  if (!t) return { error: 'Type a text to search in.' };
  if (t.length > AHO_LIMITS.text) return { error: `The text has ${t.length} characters. Use at most ${AHO_LIMITS.text}.` };
  if (!/^[a-z0-9 ]+$/.test(t)) return { error: 'The text may have only letters a to z, digits and spaces.' };
  return { values: { words, text: t } };
}
