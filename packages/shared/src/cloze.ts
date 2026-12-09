/**
 * Fill-in-the-blank ("cloze") cards from a student's own notes (ADR-149). Not AI: a key term is
 * blanked out of a sentence the student already wrote, so recall happens in context.
 * Terms come from **bold** text first, then from words the note repeats (keyTerms).
 */
import { keyTerms, type CardDraft } from './localgen';
import { splitSentences } from './retrieval';

export const BLANK = '_____';

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Plain sentence text: markdown emphasis, code ticks, links and list markers removed. */
export function plainSentence(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*|__/g, '')
    .replace(/(^|\s)[*_]([^*_]+)[*_](?=\s|[.,;:!?]|$)/g, '$1$2')
    .replace(/^\s*(?:[-*•]|\d+[.)])\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Sentences from prose lines only (no headings, tables, code fences or maths blocks). */
function proseSentences(text: string): { raw: string; plain: string }[] {
  const out: { raw: string; plain: string }[] = [];
  let inFence = false;
  for (const line of text.split('\n')) {
    const t = line.trim();
    if (t.startsWith('```') || t.startsWith('$$')) {
      inFence = !inFence;
      continue;
    }
    if (inFence || !t || t.startsWith('#') || t.startsWith('|') || t.startsWith('>')) continue;
    for (const s of splitSentences(t)) out.push({ raw: s, plain: plainSentence(s) });
  }
  return out;
}

/** Blank the first whole-word occurrence of `term` in `sentence`; null when it is not there or leaves too little. */
export function blankOut(sentence: string, term: string): string | null {
  const re = new RegExp(`(^|[^\\w])(${escapeRe(term)})(?=[^\\w]|$)`, 'i');
  const m = sentence.match(re);
  if (!m || m.index === undefined) return null;
  const start = m.index + m[1]!.length;
  const front = sentence.slice(0, start) + BLANK + sentence.slice(start + m[2]!.length);
  // The rest of the sentence must give enough context to recall the term.
  if (front.replace(BLANK, '').replace(/[^\w]/g, '').length < 15) return null;
  return front;
}

export function clozeFromText(text: string, max = 20): CardDraft[] {
  const sentences = proseSentences(text).filter((s) => s.plain.length >= 25 && s.plain.length <= 260);
  const cards: CardDraft[] = [];
  const perTerm = new Map<string, number>();
  const usedSentence = new Set<string>();
  const add = (plain: string, term: string) => {
    const key = term.toLowerCase();
    if ((perTerm.get(key) ?? 0) >= 2 || usedSentence.has(plain) || cards.length >= max) return;
    const front = blankOut(plain, term);
    if (!front) return;
    perTerm.set(key, (perTerm.get(key) ?? 0) + 1);
    usedSentence.add(plain);
    cards.push({ front, back: term });
  };
  // 1. Terms the student marked in bold.
  for (const s of sentences) {
    for (const m of s.raw.matchAll(/\*\*([^*]{2,60}?)\*\*/g)) {
      const term = plainSentence(m[1]!).trim();
      if (term.length >= 2 && term.split(' ').length <= 6) add(s.plain, term);
    }
  }
  // 2. Words the note keeps coming back to (at least 4 letters, so "the"-like words never qualify).
  const terms = keyTerms(text, 20).filter((t) => t.length >= 4);
  for (const s of sentences) {
    const term = terms.find((t) => new RegExp(`(^|[^\\w])${escapeRe(t)}(?=[^\\w]|$)`, 'i').test(s.plain));
    if (term) add(s.plain, term);
  }
  return cards;
}

/** Reversed cards are skipped when the answer is long: "explain X" cards don't work backwards. */
export const REVERSE_MAX_BACK = 120;

/**
 * Reversed flashcards (ADR-156): back → front copies of short-answer cards. Skips fill-in-the-blank
 * cards, long answers, cards whose sides match, and cards whose reverse is already in the deck
 * (compared ignoring case and spacing), so running it twice adds nothing.
 */
export function reversedCards(cards: readonly { front: string; back: string }[]): { front: string; back: string }[] {
  const norm = (s: string) => s.trim().replace(/\s+/g, ' ').toLowerCase();
  const have = new Set(cards.map((c) => `${norm(c.front)}\u0000${norm(c.back)}`));
  const out: { front: string; back: string }[] = [];
  for (const c of cards) {
    const front = c.back.trim();
    const back = c.front.trim();
    if (!front || !back || norm(front) === norm(back)) continue;
    if (c.front.includes(BLANK) || front.length > REVERSE_MAX_BACK) continue;
    const key = `${norm(front)}\u0000${norm(back)}`;
    if (have.has(key)) continue;
    have.add(key);
    out.push({ front, back });
  }
  return out;
}
