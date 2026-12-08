/**
 * Trie (prefix tree): words are inserted letter by letter, sharing the nodes of common prefixes.
 * Shows what each insertion reuses and creates, the finished tree as an outline, and how a search
 * or a prefix lookup walks down from the root. Deterministic, no AI.
 */

export const TRIE_LIMITS = { maxWords: 16, maxLen: 12 } as const;

interface Node {
  children: Map<string, Node>;
  end: boolean;
}
export interface TrieInsert {
  word: string;
  /** Letters whose nodes already existed. */
  shared: number;
  /** New nodes created. */
  created: number;
  duplicate: boolean;
  line: string;
}
export interface TrieOutlineRow {
  depth: number;
  letter: string;
  /** The word that ends at this node, if one does. */
  word?: string;
  /** The letter, indented by its depth. */
  text: string;
}
export interface TrieResult {
  /** Distinct words in the order first typed. */
  words: string[];
  inserts: TrieInsert[];
  /** Nodes not counting the root. */
  nodes: number;
  /** Total letters over the distinct words: the nodes a structure without sharing would need. */
  letters: number;
  /** Length of the longest word. */
  height: number;
  outline: TrieOutlineRow[];
  countLine: string;
}
export interface TrieQuery {
  query: string;
  /** Letters matched before the walk stopped. */
  matched: number;
  /** The whole query was followed from the root. */
  isPrefix: boolean;
  /** The walk ended on a node marked as the end of a word. */
  isWord: boolean;
  /** Stored words that start with the query, in alphabetical order. */
  matches: string[];
  walk: string;
  wordLine: string;
  prefixLine: string;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function parseTrieWords(text: string): { words?: string[]; error?: string } {
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the words to store, separated by commas, like app, apple, bat.' };
  if (parts.length > TRIE_LIMITS.maxWords) return { error: `Use at most ${TRIE_LIMITS.maxWords} words.` };
  const words: string[] = [];
  for (const p of parts) {
    if (!/^[A-Za-z]+$/.test(p)) return { error: `"${p}" is not a word. Use letters only.` };
    if (p.length > TRIE_LIMITS.maxLen) return { error: `"${p}" is too long. Use words of at most ${TRIE_LIMITS.maxLen} letters.` };
    words.push(p.toLowerCase());
  }
  return { words };
}

export function parseTrieQuery(text: string): { query?: string; error?: string } {
  const t = text.trim();
  if (t === '') return { error: 'Type a word or the start of a word to look for.' };
  if (!/^[A-Za-z]+$/.test(t)) return { error: 'Use letters only in the word to look for.' };
  if (t.length > TRIE_LIMITS.maxLen) return { error: `Look for at most ${TRIE_LIMITS.maxLen} letters.` };
  return { query: t.toLowerCase() };
}

function build(words: string[]): { root: Node; inserts: TrieInsert[] } {
  const root: Node = { children: new Map(), end: false };
  const inserts: TrieInsert[] = [];
  for (const word of words) {
    let node = root;
    let shared = 0;
    let created = 0;
    for (const ch of word) {
      let next = node.children.get(ch);
      if (!next) {
        next = { children: new Map(), end: false };
        node.children.set(ch, next);
        created++;
      } else if (created === 0) shared++;
      node = next;
    }
    const duplicate = node.end;
    node.end = true;
    const reuse = shared === 0 ? 'shares nothing with the tree so far' : `reuses the ${plural(shared, 'node')} of "${word.slice(0, shared)}"`;
    inserts.push({
      word,
      shared,
      created,
      duplicate,
      line: duplicate
        ? `${word}: already stored, so nothing changes.`
        : created === 0
          ? `${word}: ${reuse} and creates no node; the node of its last letter is marked as the end of a word.`
          : `${word}: ${reuse} and creates ${plural(created, 'node')} for "${word.slice(shared)}".`,
    });
  }
  return { root, inserts };
}

export function buildTrie(typed: string[]): TrieResult {
  const { root, inserts } = build(typed);
  const words = [...new Set(typed)];
  const outline: TrieOutlineRow[] = [];
  let nodes = 0;
  const walk = (node: Node, depth: number, prefix: string) => {
    for (const letter of [...node.children.keys()].sort()) {
      const child = node.children.get(letter)!;
      nodes++;
      outline.push({ depth, letter, word: child.end ? prefix + letter : undefined, text: '· '.repeat(depth) + letter });
      walk(child, depth + 1, prefix + letter);
    }
  };
  walk(root, 0, '');
  const letters = words.reduce((acc, w) => acc + w.length, 0);
  return {
    words,
    inserts,
    nodes,
    letters,
    height: Math.max(...words.map((w) => w.length)),
    outline,
    countLine:
      nodes === letters
        ? `${plural(nodes, 'node')} besides the root: no two words share a first letter, so nothing is shared.`
        : `${plural(nodes, 'node')} besides the root for ${plural(letters, 'letter')} in ${plural(words.length, 'word')}: shared prefixes save ${plural(letters - nodes, 'node')}.`,
  };
}

export function queryTrie(typed: string[], query: string): TrieQuery {
  const { root } = build(typed);
  let node = root;
  let matched = 0;
  for (const ch of query) {
    const next = node.children.get(ch);
    if (!next) break;
    node = next;
    matched++;
  }
  const isPrefix = matched === query.length;
  const isWord = isPrefix && node.end;
  const matches: string[] = [];
  if (isPrefix) {
    const collect = (n: Node, prefix: string) => {
      if (n.end) matches.push(prefix);
      for (const letter of [...n.children.keys()].sort()) collect(n.children.get(letter)!, prefix + letter);
    };
    collect(node, query);
  }
  const path = ['root', ...[...query.slice(0, matched)]].join(' → ');
  return {
    query,
    matched,
    isPrefix,
    isWord,
    matches,
    walk: isPrefix ? `Walk: ${path}. All ${plural(query.length, 'letter')} found, in ${plural(query.length, 'step')}.` : `Walk: ${path}, then there is no child "${query[matched]}" ${matched === 0 ? 'under the root' : `under "${query.slice(0, matched)}"`}, so the walk stops.`,
    wordLine: isWord ? `"${query}" is a stored word: the walk ends on a node marked as the end of a word.` : isPrefix ? `"${query}" is not a stored word: the walk ends on a node that is not marked as the end of a word.` : `"${query}" is not a stored word.`,
    prefixLine: isPrefix ? `${plural(matches.length, 'stored word')} ${matches.length === 1 ? 'starts' : 'start'} with "${query}": ${matches.join(', ')}.` : `No stored word starts with "${query}".`,
  };
}
