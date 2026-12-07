/**
 * Past-paper analyser: which topics do this subject's exams ask about most?
 *
 * The AI does one thing per paper: list the questions with a topic name and the marks printed.
 * Everything after that is counted here, deterministically: a question is kept only if its words
 * really are in the paper, topics are merged by name, and frequency, marks and repeated questions
 * are worked out by code. A count from few papers is a hint, not a prediction, and the screen says so.
 */
import { z } from 'zod';

export const PAPER_LIMITS = {
  minChars: 200,
  /** Paper text sent in one request; longer papers are cut at this point and the screen says so. */
  textChars: 14_000,
  questions: 60,
  knownTopics: 40,
  papers: 8,
} as const;

export const PaperExtractRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  /** Text of one question paper; untrusted. */
  text: z.string().min(PAPER_LIMITS.minChars).max(PAPER_LIMITS.textChars),
  subject: z.string().max(80).optional(),
  /** Topic names already used for this subject, so the same topic keeps the same name. */
  knownTopics: z.array(z.string().min(2).max(60)).max(PAPER_LIMITS.knownTopics).optional(),
});
export type PaperExtractRequest = z.infer<typeof PaperExtractRequestSchema>;

export const PaperQuestionSchema = z.object({
  text: z.string().min(8).max(400),
  topic: z.string().min(2).max(60),
  marks: z.number().int().min(1).max(100).nullable().optional(),
});
export type PaperQuestion = z.infer<typeof PaperQuestionSchema>;

export const AiPaperSchema = z.object({
  /** Exam session as printed on the paper, e.g. "May 2024"; null when not printed. */
  session: z.string().max(40).nullable().optional(),
  questions: z.array(PaperQuestionSchema).min(1).max(PAPER_LIMITS.questions),
});
export type AiPaper = z.infer<typeof AiPaperSchema>;

const STOP = new Set('a an the of in on at to for and or with by from is are was be as it its this that these those what which how why when where do does did can could would should will shall you your any each all into than then also not no if but about between give write explain describe define discuss state list briefly short note notes marks mark question answer following'.split(' '));

/** Content words of a text: lower case, 3+ letters or any number, without common words. */
export function contentTokens(text: string): string[] {
  return (text.toLowerCase().match(/[a-z][a-z+#]{2,}|\d+/g) ?? []).filter((w) => !STOP.has(w));
}

/**
 * Keeps the questions whose words really are in the paper (at least 70% of the content words),
 * drops duplicates, and tidies topic names. This is the guard against invented questions.
 */
export function groundedQuestions(questions: readonly PaperQuestion[], paperText: string): PaperQuestion[] {
  const hay = new Set(contentTokens(paperText));
  const seen = new Set<string>();
  const out: PaperQuestion[] = [];
  for (const q of questions) {
    const tokens = contentTokens(q.text);
    if (tokens.length < 2) continue;
    const found = tokens.filter((t) => hay.has(t)).length;
    if (found / tokens.length < 0.7) continue;
    const key = tokens.join(' ');
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ text: q.text.replace(/\s+/g, ' ').trim(), topic: tidyTopic(q.topic), marks: q.marks ?? null });
  }
  return out;
}

/** "the CPU-scheduling algorithms." → "CPU scheduling algorithms" */
export function tidyTopic(name: string): string {
  const t = name.replace(/[_/]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–:.,]+|[\s\-–:.,]+$/g, '').replace(/^the\s+/i, '');
  return t ? t[0]!.toUpperCase() + t.slice(1) : 'Other';
}

/** Two topic names are the same topic when their keys match: case, punctuation, "and"/"&" and plural endings are ignored. */
export function topicKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9+#]+/g, ' ')
    .split(' ')
    .filter((w) => w && w !== 'and' && w !== 'the' && w !== 'of')
    .map((w) => (w.length > 4 && w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.length > 3 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
    .join(' ');
}

export interface AnalysedPaper {
  id: string;
  title: string;
  session?: string | null;
  questions: PaperQuestion[];
}

export interface TopicStat {
  key: string;
  name: string;
  /** Questions on this topic across all papers. */
  count: number;
  /** How many of the papers asked about it at least once. */
  papers: number;
  /** Sum of the marks printed for its questions (0 when none were printed). */
  marks: number;
  /** Share of all questions, 0-1. */
  share: number;
  /** 3 = asked in most papers, 2 = asked more than once, 1 = seen once. */
  priority: 1 | 2 | 3;
  questions: { text: string; marks: number | null; paperId: string }[];
}

export interface RepeatedQuestion {
  text: string;
  topic: string;
  paperIds: string[];
}

export interface PaperAnalysis {
  paperCount: number;
  questionCount: number;
  /** True when marks were printed for at least half the questions, so marks totals mean something. */
  marksKnown: boolean;
  topics: TopicStat[];
  repeated: RepeatedQuestion[];
}

function jaccard(a: Set<string>, b: Set<string>): number {
  let both = 0;
  for (const x of a) if (b.has(x)) both += 1;
  return both / (a.size + b.size - both || 1);
}

/** Counts topics and finds questions that came up in more than one paper. Pure: same input, same result. */
export function analysePapers(papers: readonly AnalysedPaper[]): PaperAnalysis {
  const used = papers.filter((p) => p.questions.length);
  const byKey = new Map<string, TopicStat & { names: Map<string, number>; paperIds: Set<string> }>();
  let questionCount = 0;
  let withMarks = 0;
  for (const p of used) {
    for (const q of p.questions) {
      questionCount += 1;
      if (q.marks) withMarks += 1;
      const key = topicKey(q.topic) || 'other';
      let t = byKey.get(key);
      if (!t) {
        t = { key, name: q.topic, count: 0, papers: 0, marks: 0, share: 0, priority: 1, questions: [], names: new Map(), paperIds: new Set() };
        byKey.set(key, t);
      }
      t.count += 1;
      t.marks += q.marks ?? 0;
      t.paperIds.add(p.id);
      t.names.set(q.topic, (t.names.get(q.topic) ?? 0) + 1);
      t.questions.push({ text: q.text, marks: q.marks ?? null, paperId: p.id });
    }
  }
  const n = used.length;
  const topics: TopicStat[] = [...byKey.values()]
    .map(({ names, paperIds, ...t }) => {
      const papersAsked = paperIds.size;
      // The spelling used most often is shown.
      const name = [...names.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]![0];
      const priority: 1 | 2 | 3 = n >= 2 && papersAsked / n >= 0.6 ? 3 : papersAsked >= 2 || t.count >= 3 ? 2 : 1;
      return { ...t, name, papers: papersAsked, share: questionCount ? t.count / questionCount : 0, priority };
    })
    .sort((a, b) => b.papers - a.papers || b.count - a.count || b.marks - a.marks || a.name.localeCompare(b.name));

  // Repeated questions: nearly the same content words in two or more different papers.
  const all = used.flatMap((p) => p.questions.map((q) => ({ q, paperId: p.id, set: new Set(contentTokens(q.text)) }))).filter((x) => x.set.size >= 3);
  const taken = new Set<number>();
  const repeated: RepeatedQuestion[] = [];
  all.forEach((a, i) => {
    if (taken.has(i)) return;
    const group = [a];
    all.forEach((b, j) => {
      if (j <= i || taken.has(j)) return;
      if (jaccard(a.set, b.set) >= 0.6) {
        group.push(b);
        taken.add(j);
      }
    });
    const paperIds = [...new Set(group.map((g) => g.paperId))];
    if (paperIds.length >= 2) repeated.push({ text: a.q.text, topic: a.q.topic, paperIds });
  });
  repeated.sort((a, b) => b.paperIds.length - a.paperIds.length || a.text.localeCompare(b.text));
  return { paperCount: n, questionCount, marksKnown: questionCount > 0 && withMarks / questionCount >= 0.5, topics, repeated };
}

/** How far the numbers can be trusted, in plain words. */
export function analysisCaution(paperCount: number): string {
  if (paperCount <= 1) return 'This is one paper. It shows what one exam asked, not a pattern. Add more papers of the same subject to see what repeats.';
  if (paperCount <= 3) return `Based on ${paperCount} papers: a useful hint about what examiners like, but too few to rely on. Study the whole syllabus; use this to decide what to revise first.`;
  return `Based on ${paperCount} papers. Past papers show what was asked before, not what will be asked next. Use this to order your revision, not to skip topics.`;
}
