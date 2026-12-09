/**
 * Knowledge DNA prerequisite links ("learn X before Y").
 *
 * Two sources, both deterministic and visible to the student:
 * - suggested: a small curated list of widely taught orderings (below). A suggestion is used only
 *   when the student already has BOTH topics in the same subject, so it never invents topics.
 *   The student can switch any suggestion off.
 * - mine: links the student adds. A link that would make a loop is refused.
 *
 * Topic keys are Knowledge DNA keys: "subject/topic" or just "topic" (see topicKeyOf).
 */
import type { PrereqEdge } from './mastery';

export interface PrereqLink extends PrereqEdge {
  origin: 'suggested' | 'mine';
}

/** [topic, learn first]. Names are matched after canonicalTopic(). Original list, not copied from a syllabus. */
export const SUGGESTED_PREREQS: readonly (readonly [string, string])[] = [
  // Programming and DSA
  ['linked lists', 'pointers'],
  ['dynamic programming', 'recursion'],
  ['backtracking', 'recursion'],
  ['divide and conquer', 'recursion'],
  ['binary trees', 'recursion'],
  ['binary search', 'sorting'],
  ['binary search trees', 'binary trees'],
  ['heaps', 'binary trees'],
  ['shortest paths', 'graphs'],
  ['minimum spanning trees', 'graphs'],
  ['topological sort', 'graphs'],
  ['graphs', 'queues'],
  ['stacks', 'arrays'],
  ['queues', 'arrays'],
  ['hashing', 'arrays'],
  ['recursion', 'functions'],
  ['pointers', 'arrays'],
  ['merge sort', 'recursion'],
  ['quick sort', 'recursion'],
  ['avl trees', 'binary search trees'],
  ['b trees', 'binary search trees'],
  ['tries', 'binary trees'],
  ['breadth first search', 'graphs'],
  ['depth first search', 'graphs'],
  ['greedy algorithms', 'sorting'],
  ['time complexity', 'loops'],
  // OOP
  ['inheritance', 'classes and objects'],
  ['polymorphism', 'inheritance'],
  ['abstract classes', 'inheritance'],
  ['interfaces', 'abstract classes'],
  ['design patterns', 'polymorphism'],
  ['exception handling', 'functions'],
  // Operating systems
  ['threads', 'processes'],
  ['cpu scheduling', 'processes'],
  ['process synchronization', 'processes'],
  ['deadlocks', 'process synchronization'],
  ['paging', 'memory management'],
  ['virtual memory', 'paging'],
  ['page replacement', 'virtual memory'],
  ['semaphores', 'process synchronization'],
  ['file systems', 'disk scheduling'],
  // DBMS
  ['sql', 'relational model'],
  ['normalization', 'functional dependencies'],
  ['transactions', 'sql'],
  ['joins', 'sql'],
  ['er model', 'relational model'],
  ['concurrency control', 'transactions'],
  ['indexing', 'file organization'],
  // Networks
  ['subnetting', 'ip addressing'],
  ['routing', 'ip addressing'],
  ['ip addressing', 'osi model'],
  ['tcp', 'osi model'],
  ['congestion control', 'tcp'],
  ['error detection', 'data link layer'],
  ['http', 'tcp'],
  // Maths
  ['derivatives', 'limits'],
  ['integrals', 'derivatives'],
  ['partial derivatives', 'derivatives'],
  ['determinants', 'matrices'],
  ['eigenvalues', 'determinants'],
  ['bayes theorem', 'conditional probability'],
  ['random variables', 'probability'],
  ['conditional probability', 'probability'],
  ['probability distributions', 'random variables'],
  ['hypothesis testing', 'probability distributions'],
  ['differential equations', 'integrals'],
  ['laplace transform', 'integrals'],
  ['fourier series', 'integrals'],
  ['vector spaces', 'matrices'],
  // Digital logic and circuits
  ['karnaugh maps', 'boolean algebra'],
  ['logic gates', 'boolean algebra'],
  ['sequential circuits', 'combinational circuits'],
  ['counters', 'flip flops'],
  ['kirchhoffs laws', 'ohms law'],
  ['thevenins theorem', 'kirchhoffs laws'],
  ['multiplexers', 'logic gates'],
  ['flip flops', 'logic gates'],
  ['combinational circuits', 'logic gates'],
  ['boolean algebra', 'number systems'],
  // AI/ML
  ['logistic regression', 'linear regression'],
  ['neural networks', 'gradient descent'],
  ['backpropagation', 'neural networks'],
  ['backpropagation', 'partial derivatives'],
  ['linear regression', 'matrices'],
  ['gradient descent', 'derivatives'],
  ['convolutional neural networks', 'neural networks'],
  ['overfitting', 'linear regression'],
];

const ALIASES: Record<string, string> = {
  dp: 'dynamic programming',
  bst: 'binary search trees',
  oop: 'classes and objects',
  objects: 'classes and objects',
  classes: 'classes and objects',
  'k maps': 'karnaugh maps',
  kmaps: 'karnaugh maps',
  kmap: 'karnaugh maps',
  'flip-flops': 'flip flops',
  flipflops: 'flip flops',
  kvl: 'kirchhoffs laws',
  kcl: 'kirchhoffs laws',
  synchronization: 'process synchronization',
  'process synchronisation': 'process synchronization',
  normalisation: 'normalization',
  'eigenvalues and eigenvectors': 'eigenvalues',
  differentiation: 'derivatives',
  integration: 'integrals',
  'linked list': 'linked lists',
  bfs: 'breadth first search',
  dfs: 'depth first search',
  'b-trees': 'b trees',
  'b+ trees': 'b trees',
  cnn: 'convolutional neural networks',
  cnns: 'convolutional neural networks',
  'er diagrams': 'er model',
  'entity relationship model': 'er model',
  'osi layers': 'osi model',
  'tcp ip': 'tcp',
  'big o': 'time complexity',
  'big o notation': 'time complexity',
  'complexity analysis': 'time complexity',
  'thevenin theorem': 'thevenins theorem',
  'mux': 'multiplexers',
  'semaphore': 'semaphores',
  'hash tables': 'hashing',
  'hash table': 'hashing',
};

/** Lower case, punctuation removed, simple plurals folded ("Linked List" → "linked lists" via alias, "Heap" → "heaps"). */
export function canonicalTopic(name: string): string {
  const n = name
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/[^a-z0-9+#-]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
  return ALIASES[n] ?? n;
}

function sameName(a: string, b: string): boolean {
  if (a === b) return true;
  return a + 's' === b || b + 's' === a || a + 'es' === b || b + 'es' === a;
}

/** Splits a topic key into its subject part ('' when none) and topic name. */
export function splitTopicKey(key: string): { subject: string; name: string } {
  const i = key.indexOf('/');
  return i < 0 ? { subject: '', name: key } : { subject: key.slice(0, i), name: key.slice(i + 1) };
}

/** Curated orderings that apply to the student's own topics (same subject, both present). */
export function suggestedLinks(topicKeys: readonly string[]): PrereqEdge[] {
  const parsed = [...new Set(topicKeys)].map((key) => ({ key, ...splitTopicKey(key), canon: canonicalTopic(splitTopicKey(key).name) }));
  const out: PrereqEdge[] = [];
  for (const [topic, first] of SUGGESTED_PREREQS) {
    for (const t of parsed) {
      if (!sameName(t.canon, topic)) continue;
      for (const p of parsed) {
        if (p.key !== t.key && p.subject === t.subject && sameName(p.canon, first)) out.push({ topicKey: t.key, requires: p.key });
      }
    }
  }
  return dedupe(out);
}

/**
 * All links in use: suggestions the student has not switched off, plus their own links.
 * A link that would close a loop is dropped (own links are refused earlier; this guards synced data).
 */
export function buildPrereqLinks(topicKeys: readonly string[], mine: readonly PrereqEdge[], ignored: readonly PrereqEdge[]): PrereqLink[] {
  const off = new Set(ignored.map(edgeId));
  const out: PrereqLink[] = [];
  const add = (e: PrereqEdge, origin: PrereqLink['origin']) => {
    if (e.topicKey === e.requires || out.some((x) => edgeId(x) === edgeId(e)) || createsCycle(out, e)) return;
    out.push({ ...e, origin });
  };
  for (const e of mine) add(e, 'mine');
  for (const e of suggestedLinks(topicKeys)) if (!off.has(edgeId(e))) add(e, 'suggested');
  return out;
}

/** True when adding `e` (topic needs e.requires first) would make a loop, including a topic needing itself. */
export function createsCycle(edges: readonly PrereqEdge[], e: PrereqEdge): boolean {
  if (e.topicKey === e.requires) return true;
  // A loop exists if e.requires already (directly or indirectly) needs e.topicKey.
  const needs = new Map<string, string[]>();
  for (const x of edges) needs.set(x.topicKey, [...(needs.get(x.topicKey) ?? []), x.requires]);
  const stack = [e.requires];
  const seen = new Set<string>();
  while (stack.length) {
    const k = stack.pop()!;
    if (k === e.topicKey) return true;
    if (seen.has(k)) continue;
    seen.add(k);
    stack.push(...(needs.get(k) ?? []));
  }
  return false;
}

export function edgeId(e: PrereqEdge): string {
  return `${e.topicKey}\u0000${e.requires}`;
}

function dedupe(edges: PrereqEdge[]): PrereqEdge[] {
  const seen = new Set<string>();
  return edges.filter((e) => (seen.has(edgeId(e)) ? false : (seen.add(edgeId(e)), true)));
}
