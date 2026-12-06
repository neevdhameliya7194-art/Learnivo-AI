/**
 * Deterministic, offline study-material generators. These are NOT AI: they
 * extract structure that already exists in the student's text (definitions,
 * "Term: meaning" lines, formulas, key sentences). The UI labels their output
 * as "Offline extract" so it is never confused with AI generation.
 */
import { splitSentences, tokenize } from './retrieval';

export interface CardDraft {
  front: string;
  back: string;
}

export interface McqDraft {
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string;
}

const DEF_LINE = /^\s*(?:[-*•]\s*)?(?:\*\*)?([A-Za-z0-9][\w\s()/+#.'-]{1,60}?)(?:\*\*)?\s*(?::|—|–|\s-\s|=>)\s+(.{8,400})$/;
const DEF_SENTENCE = /^((?:An?|The)\s+)?([A-Za-z0-9][\w\s()/+#.'-]{1,50}?)\s+(is|are|refers to|means|is defined as)\s+(.{10,300})$/;
/** Sentence subjects that are pronouns/fillers, not terms worth a card. */
const NOT_A_TERM = /^(it|this|that|these|those|there|they|he|she|we|you|which|what|here|one|each|all|some|such)$/i;

export function flashcardsFromText(text: string, max = 30): CardDraft[] {
  const cards: CardDraft[] = [];
  const seen = new Set<string>();
  const add = (front: string, back: string) => {
    const f = front.trim().replace(/\s+/g, ' ');
    const b = back.trim().replace(/\s+/g, ' ');
    const key = f.toLowerCase();
    if (!f || !b || f.length > 120 || seen.has(key) || f.toLowerCase() === b.toLowerCase()) return;
    seen.add(key);
    cards.push({ front: f, back: b });
  };
  for (const raw of text.split(/\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#') || line.startsWith('|')) continue;
    const m = line.match(DEF_LINE);
    if (m && !/^(note|example|eg|e\.g|step \d+|page \d+)$/i.test(m[1]!.trim()) && !/https?:$/i.test(m[1]!)) {
      add(`What is ${m[1]!.trim()}?`, m[2]!);
      continue;
    }
  }
  for (const s of splitSentences(text)) {
    const m = s.match(DEF_SENTENCE);
    // Sentences must start with a capital (or digit); an article ("A primary key is…") is dropped from the term.
    if (m && /^[A-Z0-9]/.test(s) && !NOT_A_TERM.test(m[2]!.trim())) {
      const term = m[2]!.trim();
      const article = m[1] ? m[1].toLowerCase() : '';
      add(`What ${m[3] === 'are' ? 'are' : 'is'} ${article}${term}?`, s);
    }
    if (cards.length >= max) break;
  }
  return cards.slice(0, max);
}

/** "What is a primary key?" → "Primary key" (for headings and explanations). */
export function termOf(front: string): string {
  const t = front.replace(/^What (is|are) (?:(?:an?|the) )?|\?$/g, '').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Seeded PRNG (mulberry32) so generated quizzes are reproducible. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle<T>(arr: T[], rnd: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * Build MCQs from flashcards: the correct answer is the card's back; distractors are
 * other cards' backs. Requires at least 4 distinct cards.
 */
export function quizFromCards(cards: CardDraft[], count = 10, seed = 42): McqDraft[] {
  const unique = cards.filter((c, i) => cards.findIndex((d) => d.back === c.back) === i);
  if (unique.length < 4) return [];
  const rnd = seededRandom(seed);
  const picked = shuffle(unique, rnd).slice(0, Math.min(count, unique.length));
  return picked.map((card) => {
    const distractors = shuffle(unique.filter((c) => c.back !== card.back), rnd).slice(0, 3).map((c) => c.back);
    const options = shuffle([card.back, ...distractors], rnd);
    return {
      prompt: card.front.replace(/^What (is|are) /, 'Which option best describes ').replace(/\?$/, '?'),
      options,
      answerIndex: options.indexOf(card.back),
      explanation: `From your material: ${termOf(card.front)} — ${card.back}`,
    };
  });
}

export function keyTerms(text: string, max = 12): string[] {
  const tf = new Map<string, number>();
  const display = new Map<string, string>();
  const words = text.match(/[A-Za-z][A-Za-z0-9+#-]{2,}/g) ?? [];
  for (const w of words) {
    const t = tokenize(w)[0];
    if (!t || t.length < 3) continue;
    tf.set(t, (tf.get(t) ?? 0) + 1);
    if (!display.has(t) || /^[A-Z]/.test(w)) display.set(t, w);
  }
  return [...tf.entries()]
    .filter(([, n]) => n >= 2)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, max)
    .map(([t]) => display.get(t) ?? t);
}

export function formulaLines(text: string, max = 10): string[] {
  const out: string[] = [];
  for (const raw of text.split('\n')) {
    const l = raw.trim();
    if (l.length < 3 || l.length > 160) continue;
    if (/\$[^$]+\$/.test(l) || /\\(frac|sqrt|sum|int)/.test(l) || /^[\w()\s^*/+\-.,·×]+\s=\s[\w()\s^*/+\-.,·×√]+$/.test(l) || /\bO\([^)]+\)/.test(l)) {
      out.push(l);
      if (out.length >= max) break;
    }
  }
  return out;
}

/** Extractive summary: top sentences by key-term density, kept in original order. */
export function summarize(text: string, maxSentences = 6): string[] {
  const sentences = splitSentences(text).filter((s) => s.length > 30 && s.length < 400);
  if (!sentences.length) return [];
  const terms = new Set(keyTerms(text, 25).map((t) => tokenize(t)[0]).filter(Boolean) as string[]);
  const scored = sentences.map((s, idx) => {
    const toks = tokenize(s);
    const hits = toks.filter((t) => terms.has(t)).length;
    return { s, idx, score: hits / Math.sqrt(toks.length || 1) + (idx === 0 ? 0.5 : 0) };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, maxSentences)
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.s);
}

export function notesFromText(title: string, text: string): string {
  const summary = summarize(text);
  const defs = flashcardsFromText(text, 12);
  const formulas = formulaLines(text);
  const terms = keyTerms(text);
  const parts: string[] = [`# ${title}`, '', '> Offline extract from your material (not AI-generated). Review and edit freely.', ''];
  if (summary.length) parts.push('## Summary', '', ...summary.map((s) => `- ${s}`), '');
  if (defs.length) parts.push('## Key concepts', '', ...defs.map((d) => `- **${termOf(d.front)}**: ${d.back}`), '');
  if (formulas.length) parts.push('## Formulas', '', ...formulas.map((f) => `- ${f}`), '');
  if (terms.length) parts.push('## Key terms', '', terms.join(' · '), '');
  if (!summary.length && !defs.length) parts.push('_Not enough structured text was found to extract notes. Try a longer passage._');
  return parts.join('\n');
}
