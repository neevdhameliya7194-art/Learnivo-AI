/**
 * Search everything (ADR-148): one search over a student's notes, cards, quizzes, documents,
 * chats and tasks. Pure and deterministic; runs on the device, works offline.
 */

export type SearchKind = 'note' | 'card' | 'quiz' | 'document' | 'chat' | 'task';

export interface SearchItem {
  kind: SearchKind;
  /** Unique per result, e.g. "note:<id>" or "doc:<id>:p3". */
  key: string;
  title: string;
  text: string;
  /** Where the result opens (an app route). */
  route: string;
  /** ISO time, newer first among equal scores. */
  updatedAt?: string;
  /** Extra label, e.g. "Page 3" or the subject name. */
  label?: string;
}

export interface FoundItem {
  item: SearchItem;
  score: number;
  /** Short piece of text around the first match. */
  snippet: string;
  /** [start, end) ranges inside `snippet` to highlight. */
  marks: [number, number][];
}

const fold = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/** Query words: lower case, punctuation removed except characters used in code and maths (+ # . _). */
export function searchTerms(query: string): string[] {
  const words = fold(query)
    .split(/[^a-z0-9+#._ऀ-ॿ]+/)
    .map((w) => w.replace(/^[._]+|[._]+$/g, ''))
    .filter(Boolean);
  return [...new Set(words)].slice(0, 8);
}

function countOf(hay: string, needle: string, cap: number): number {
  let n = 0;
  for (let i = hay.indexOf(needle); i >= 0 && n < cap; i = hay.indexOf(needle, i + needle.length)) n++;
  return n;
}

/** A readable piece of `text` around position `at`, about `width` characters, cut at spaces. */
export function snippetAround(text: string, at: number, width = 140): { text: string; offset: number } {
  const clean = text.replace(/\s+/g, ' ');
  // Map the position in the original text to the whitespace-collapsed text.
  const before = text.slice(0, Math.max(0, at)).replace(/\s+/g, ' ').length;
  if (clean.length <= width) return { text: clean.trim(), offset: clean.length - clean.trimStart().length };
  let start = Math.max(0, before - Math.floor(width / 3));
  let end = Math.min(clean.length, start + width);
  start = Math.max(0, end - width);
  if (start > 0) {
    const sp = clean.indexOf(' ', start);
    if (sp >= 0 && sp < before) start = sp + 1;
  }
  if (end < clean.length) {
    const sp = clean.lastIndexOf(' ', end);
    if (sp > before) end = sp;
  }
  const body = clean.slice(start, end);
  return { text: (start > 0 ? '…' : '') + body + (end < clean.length ? '…' : ''), offset: start - (start > 0 ? 1 : 0) };
}

function marksIn(snippet: string, terms: string[]): [number, number][] {
  const low = fold(snippet);
  const ranges: [number, number][] = [];
  for (const t of terms) {
    for (let i = low.indexOf(t); i >= 0; i = low.indexOf(t, i + t.length)) ranges.push([i, i + t.length]);
  }
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

/**
 * Every query word must appear in the title or the text. Title matches count most, then the whole
 * phrase, then how often the words appear (capped, so long documents don't win by length alone).
 */
export function searchAll(items: SearchItem[], query: string, limit = 50): FoundItem[] {
  const terms = searchTerms(query);
  if (!terms.length) return [];
  const phrase = terms.join(' ');
  const hits: FoundItem[] = [];
  for (const item of items) {
    const title = fold(item.title);
    const text = fold(item.text);
    if (!terms.every((t) => title.includes(t) || text.includes(t))) continue;
    let score = 0;
    if (title === phrase) score += 30;
    else if (title.startsWith(phrase)) score += 20;
    else if (terms.length > 1 && title.includes(phrase)) score += 15;
    for (const t of terms) {
      if (title.includes(t)) score += 6;
      score += Math.min(5, countOf(text, t, 5));
    }
    if (terms.length > 1 && text.includes(phrase)) score += 8;
    // Snippet around the phrase, else the first word found in the text; titles-only matches show the start.
    let at = text.indexOf(phrase);
    if (at < 0) at = Math.min(...terms.map((t) => text.indexOf(t)).filter((i) => i >= 0), Number.POSITIVE_INFINITY);
    if (!Number.isFinite(at)) at = 0;
    const snip = item.text.trim() ? snippetAround(item.text, at) : { text: '', offset: 0 };
    hits.push({ item, score, snippet: snip.text, marks: marksIn(snip.text, terms) });
  }
  hits.sort((a, b) => b.score - a.score || (b.item.updatedAt ?? '').localeCompare(a.item.updatedAt ?? '') || a.item.title.localeCompare(b.item.title));
  return hits.slice(0, limit);
}
