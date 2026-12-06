/**
 * Assignment guide and written-answer practice: the deterministic parts.
 *
 * - Marking schemes ("rubrics") are parsed from the text a teacher gave out.
 * - Draft checks (length, planned sections, citations) run on the device, no AI.
 * - An offline outline template works without AI.
 * - AI feedback is untrusted: marks are clamped to each criterion's maximum, the
 *   total is computed here (never taken from the model), and an evidence quote is
 *   kept only if it really appears in the student's text.
 * - An offline key-point check marks written answers by keyword coverage, labelled
 *   as such; it is a rough guide, not a grade.
 *
 * Integrity: nothing here writes assignment text for the student.
 */

export interface RubricCriterion {
  id: string;
  name: string;
  maxMarks: number;
  description?: string;
}

export const RUBRIC_LIMITS = { maxCriteria: 12, maxMarksPerCriterion: 100, nameChars: 120 } as const;

/** Used when the student has no marking scheme. Labelled as a general rubric in the app. */
export const DEFAULT_ASSIGNMENT_RUBRIC: RubricCriterion[] = [
  { id: 'c1', name: 'Understanding of the topic', maxMarks: 25, description: 'Accurate concepts, correct terms, depth beyond definitions' },
  { id: 'c2', name: 'Analysis and application', maxMarks: 25, description: 'Examples, reasoning, calculations or design choices explained' },
  { id: 'c3', name: 'Structure and clarity', maxMarks: 20, description: 'Logical order, clear headings, readable sentences' },
  { id: 'c4', name: 'Evidence and citations', maxMarks: 20, description: 'Claims supported by sources that are cited consistently' },
  { id: 'c5', name: 'Presentation', maxMarks: 10, description: 'Figures, tables, formatting and references list' },
];

const MARKS_RE = [
  // "Introduction - 5 marks", "Analysis: 10 marks", "Design (15 marks)", "Testing [10]"
  /^(.{2,}?)\s*(?:[-–—:|]\s*|\(\s*|\[\s*)(\d{1,3}(?:\.\d+)?)\s*(?:marks?|pts?|points?|%)?\s*[)\]]?\s*(?:[-–—:]\s*(.*))?$/i,
  // "10 marks - Introduction", "10: Introduction"
  /^(\d{1,3}(?:\.\d+)?)\s*(?:marks?|pts?|points?|%)?\s*[-–—:|]\s*(.{2,})$/i,
  // "Introduction 5 marks", "Conclusion 10%"
  /^(.{2,}?)\s+(\d{1,3}(?:\.\d+)?)\s*(?:marks?|pts?|points?|%)\s*$/i,
];

const cleanName = (s: string) =>
  s
    .replace(/^[\s\-*•·\d.)]+(?=[A-Za-z])/, '')
    .replace(/[\s:–—-]+$/, '')
    .trim()
    .slice(0, RUBRIC_LIMITS.nameChars);

/**
 * Reads criteria with marks from pasted text, one per line. Lines without a mark are
 * ignored, as are "Total" lines. Returns [] if nothing usable was found.
 */
export function parseRubric(text: string): RubricCriterion[] {
  const out: RubricCriterion[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || out.length >= RUBRIC_LIMITS.maxCriteria) continue;
    let name = '';
    let marks = NaN;
    let description: string | undefined;
    const a = MARKS_RE[0]!.exec(line);
    const b = MARKS_RE[1]!.exec(line);
    const c = MARKS_RE[2]!.exec(line);
    if (b && !/^\d/.test(cleanName(b[2]!) || 'x')) {
      marks = Number(b[1]);
      name = cleanName(b[2]!);
    } else if (a) {
      name = cleanName(a[1]!);
      marks = Number(a[2]);
      description = a[3]?.trim() || undefined;
    } else if (c) {
      name = cleanName(c[1]!);
      marks = Number(c[2]);
    }
    if (!name || !/[A-Za-z]/.test(name) || /^(total|grand total|overall|max(imum)? marks)$/i.test(name)) continue;
    if (!Number.isFinite(marks) || marks <= 0 || marks > RUBRIC_LIMITS.maxMarksPerCriterion) continue;
    out.push({ id: `c${out.length + 1}`, name, maxMarks: marks, ...(description ? { description: description.slice(0, 300) } : {}) });
  }
  return out;
}

export function rubricTotal(rubric: readonly RubricCriterion[]): number {
  return Math.round(rubric.reduce((s, c) => s + c.maxMarks, 0) * 100) / 100;
}

// ---------- Text measures ----------

export function wordCount(text: string): number {
  const m = text.trim().match(/[\p{L}\p{N}][\p{L}\p{N}'’_-]*/gu);
  return m ? m.length : 0;
}

export interface CitationCount {
  /** (Author, 2021), (Author et al., 2019), [3], [1, 4] */
  inText: number;
  /** Lines under a "References" / "Bibliography" heading */
  references: number;
  urls: number;
}

export function countCitations(text: string): CitationCount {
  const inText =
    (text.match(/\([A-Z][A-Za-z'’-]+(?:\s+(?:et al\.?|and|&)\s*[A-Z]?[A-Za-z'’-]*)*,?\s+(?:19|20)\d{2}[a-z]?(?:,\s*p+\.\s*\d+(?:[-–]\d+)?)?\)/g) ?? []).length +
    (text.match(/\[\d{1,3}(?:\s*[,–-]\s*\d{1,3})*\]/g) ?? []).length;
  const refHead = /^\s*#{0,6}\s*(references|bibliography|works cited|sources)\s*:?\s*$/im.exec(text);
  let references = 0;
  if (refHead) {
    const after = text.slice(refHead.index + refHead[0].length).split(/\r?\n/);
    for (const l of after) {
      if (/^\s*#{1,6}\s+\S/.test(l)) break;
      if (l.trim().length >= 10) references++;
    }
  }
  const urls = (text.match(/https?:\/\/[^\s)>\]]+/g) ?? []).length;
  return { inText, references, urls };
}

// ---------- Outline and draft checks ----------

export interface OutlineSection {
  id: string;
  heading: string;
  purpose: string;
  points: string[];
  /** Suggested words for this section. */
  words?: number;
}

/** Splits a word budget over weights, rounded to tens, summing to the target. */
export function splitWords(target: number, weights: readonly number[]): number[] {
  const total = weights.reduce((s, w) => s + Math.max(0, w), 0);
  if (!target || !total) return weights.map(() => 0);
  const raw = weights.map((w) => (Math.max(0, w) / total) * target);
  const out = raw.map((r) => Math.max(10, Math.round(r / 10) * 10));
  const diff = target - out.reduce((s, x) => s + x, 0);
  const biggest = out.indexOf(Math.max(...out));
  out[biggest] = Math.max(10, out[biggest]! + diff);
  return out;
}

const GENERIC = /^(presentation|structure|clarity|grammar|formatting|referenc|citation|spelling|language|style|layout)/i;

/**
 * A no-AI outline: introduction, one section per content criterion of the rubric,
 * conclusion and references, with words split by marks. Points are guiding questions
 * for the student to answer, never written text.
 */
export function offlineOutline(rubric: readonly RubricCriterion[], wordTarget: number | undefined, makeId: () => string): OutlineSection[] {
  const content = rubric.filter((c) => !GENERIC.test(c.name.trim()));
  const body = (content.length ? content : DEFAULT_ASSIGNMENT_RUBRIC.slice(0, 2)).slice(0, 8);
  const sections: OutlineSection[] = [
    { id: makeId(), heading: 'Introduction', purpose: 'Set the context and say what the assignment will cover.', points: ['What is the problem or topic, in your own words?', 'Why does it matter in engineering practice?', 'What will each later section do?'] },
    ...body.map((c) => ({
      id: makeId(),
      heading: c.name,
      purpose: c.description ? `Earns marks for: ${c.description}` : `Address “${c.name}” directly — the marking scheme gives it ${c.maxMarks} marks.`,
      points: ['What are the key ideas a marker expects here?', 'Which example, calculation, diagram or case shows it?', 'Which source supports your main claim? Cite it.'],
    })),
    { id: makeId(), heading: 'Conclusion', purpose: 'Summarise your findings and their limits.', points: ['What did you show or find?', 'What are the limitations or open questions?'] },
    { id: makeId(), heading: 'References', purpose: 'List every source you cited, in one consistent style.', points: ['Did you find and read each source yourself?', 'Does every in-text citation appear here?'] },
  ];
  if (wordTarget) {
    const weights = sections.map((s, i) => (i === 0 || i === sections.length - 2 ? 1 : i === sections.length - 1 ? 0 : (body[i - 1]?.maxMarks ?? 10) / 10));
    const words = splitWords(wordTarget, weights.slice(0, -1));
    sections.forEach((s, i) => {
      if (i < words.length) s.words = words[i];
    });
  }
  return sections;
}

export interface DraftChecks {
  words: number;
  /** Within ±10% of the target counts as on target, as most universities allow. */
  wordStatus: 'none' | 'short' | 'on_target' | 'long';
  paragraphs: number;
  citations: CitationCount;
  /** Outline headings not found anywhere in the draft. */
  missingSections: string[];
}

const norm = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function draftChecks(draft: string, opts: { wordTarget?: number | null; outline?: readonly OutlineSection[] } = {}): DraftChecks {
  const words = wordCount(draft);
  const t = opts.wordTarget ?? 0;
  const wordStatus: DraftChecks['wordStatus'] = !t ? 'none' : words < t * 0.9 ? 'short' : words > t * 1.1 ? 'long' : 'on_target';
  const nd = norm(draft);
  const missingSections = (opts.outline ?? []).filter((s) => !/^references?$/i.test(s.heading.trim()) && !nd.includes(norm(s.heading))).map((s) => s.heading);
  const paragraphs = draft.split(/\n\s*\n/).filter((p) => wordCount(p) >= 8).length;
  return { words, wordStatus, paragraphs, citations: countCitations(draft), missingSections };
}

// ---------- Reconciling AI feedback ----------

export interface AiCriterionFeedback {
  id: string;
  marks: number;
  evidence?: string;
  comment: string;
  nextStep: string;
}

export interface CriterionFeedback {
  criterionId: string;
  name: string;
  marks: number;
  maxMarks: number;
  comment: string;
  nextStep: string;
  /** Exact words from the draft that the comment is about; only kept if found in it. */
  evidence?: string;
}

export interface RubricFeedback {
  criteria: CriterionFeedback[];
  total: number;
  maxTotal: number;
  percent: number;
  strengths: string[];
  improvements: string[];
  /** How many AI quotes were dropped because they were not in the draft. */
  droppedQuotes: number;
}

const roundHalf = (n: number) => Math.round(n * 2) / 2;
const squash = (s: string) => s.toLowerCase().replace(/[“”"‘’'`]/g, '').replace(/\s+/g, ' ').trim();

/** True when `quote` (ignoring case, quote marks and spacing, and trailing "...") appears in `text`. */
export function quoteInText(quote: string, text: string): boolean {
  const q = squash(quote.replace(/^[.…\s]+|[.…\s]+$/g, ''));
  return q.length >= 4 && squash(text).includes(q);
}

/**
 * Turns validated AI output into feedback the app can trust structurally:
 * one entry per rubric criterion in rubric order, marks clamped to 0..max in
 * half marks, total computed here, unverifiable quotes removed.
 */
export function reconcileRubricFeedback(ai: { criteria: AiCriterionFeedback[]; strengths?: string[]; improvements?: string[] }, rubric: readonly RubricCriterion[], draft: string): RubricFeedback {
  let droppedQuotes = 0;
  const byId = new Map(ai.criteria.map((c) => [c.id, c]));
  const criteria = rubric.map((r): CriterionFeedback => {
    const f = byId.get(r.id);
    if (!f) return { criterionId: r.id, name: r.name, marks: 0, maxMarks: r.maxMarks, comment: 'No feedback was returned for this criterion.', nextStep: 'Ask for feedback again, or check this part yourself against the marking scheme.' };
    const marks = Math.min(r.maxMarks, Math.max(0, roundHalf(Number.isFinite(f.marks) ? f.marks : 0)));
    let evidence: string | undefined;
    if (f.evidence?.trim()) {
      if (quoteInText(f.evidence, draft)) evidence = f.evidence.trim();
      else droppedQuotes++;
    }
    return { criterionId: r.id, name: r.name, marks, maxMarks: r.maxMarks, comment: f.comment.trim(), nextStep: f.nextStep.trim(), ...(evidence ? { evidence } : {}) };
  });
  const total = Math.round(criteria.reduce((s, c) => s + c.marks, 0) * 100) / 100;
  const maxTotal = rubricTotal(rubric);
  return {
    criteria,
    total,
    maxTotal,
    percent: maxTotal ? Math.round((total * 100) / maxTotal) : 0,
    strengths: (ai.strengths ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 5),
    improvements: (ai.improvements ?? []).map((s) => s.trim()).filter(Boolean).slice(0, 6),
    droppedQuotes,
  };
}

// ---------- Written answers ----------

export type PointStatus = 'full' | 'partial' | 'missing';

export interface MarkedPoint {
  point: string;
  maxMarks: number;
  marks: number;
  status: PointStatus;
  comment?: string;
}

export interface WrittenMark {
  points: MarkedPoint[];
  total: number;
  maxMarks: number;
  percent: number;
  feedback: string;
  method: 'ai' | 'keywords';
}

/**
 * Scales AI marking points so their maximums add up to the question's marks,
 * clamps each awarded mark, keeps status consistent with marks, and computes the total.
 */
export function reconcileWrittenMark(ai: { points: { point: string; maxMarks: number; marks: number; status: PointStatus; comment?: string }[]; feedback: string }, maxMarks: number): WrittenMark {
  const rawMax = ai.points.reduce((s, p) => s + Math.max(0, p.maxMarks), 0);
  const scale = rawMax > 0 ? maxMarks / rawMax : 0;
  const points = ai.points.map((p): MarkedPoint => {
    const pMax = roundHalf(Math.max(0, p.maxMarks) * scale) || 0.5;
    const marks = Math.min(pMax, Math.max(0, roundHalf(Math.max(0, p.marks) * scale)));
    const status: PointStatus = marks <= 0 ? 'missing' : marks >= pMax ? 'full' : 'partial';
    return { point: p.point.trim(), maxMarks: pMax, marks, status, ...(p.comment?.trim() ? { comment: p.comment.trim() } : {}) };
  });
  const total = Math.min(maxMarks, Math.round(points.reduce((s, p) => s + p.marks, 0) * 100) / 100);
  return { points, total, maxMarks, percent: maxMarks ? Math.round((total * 100) / maxMarks) : 0, feedback: ai.feedback.trim(), method: 'ai' };
}

const STOP = new Set(
  'about above after again against also among and any are because been before being below between both but can could does doing down during each from further have having here into its itself just more most must not now off once only other our out over own same should some such than that the their them then there these they this those through too under until very was were what when where which while who whom why will with would your you'.split(' '),
);

/** Crude English stem so "scheduling" matches "schedule" and "processes" matches "process". */
function stem(w: string): string {
  return w.replace(/(ations?|ings?|ments?|ness|ies|es|ed|ly|s)$/i, '').slice(0, 8);
}

function keywords(s: string): string[] {
  const words = s.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(words.filter((w) => (w.length >= 4 || /\d/.test(w)) && !STOP.has(w)).map(stem))];
}

/**
 * Offline marking by key-point coverage: a point counts as covered when most of its
 * keywords appear in the answer. Marks are split evenly across points. This cannot
 * judge correctness or reasoning, and the app says so.
 */
export function keyPointCoverage(points: readonly string[], answer: string, maxMarks: number): WrittenMark {
  const answerStems = new Set(keywords(answer));
  const usable = points.map((p) => p.trim()).filter(Boolean);
  const each = usable.length ? maxMarks / usable.length : 0;
  const marked = usable.map((point): MarkedPoint => {
    const k = keywords(point);
    const hit = k.filter((w) => answerStems.has(w)).length;
    const ratio = k.length ? hit / k.length : 0;
    const status: PointStatus = ratio >= 0.6 ? 'full' : ratio >= 0.3 ? 'partial' : 'missing';
    const pMax = Math.round(each * 100) / 100;
    return { point, maxMarks: pMax, marks: status === 'full' ? pMax : status === 'partial' ? roundHalf(pMax / 2) : 0, status, comment: k.length ? `${hit} of ${k.length} key words found` : 'No key words to check' };
  });
  const total = Math.min(maxMarks, roundHalf(marked.reduce((s, p) => s + p.marks, 0)));
  return {
    points: marked,
    total,
    maxMarks,
    percent: maxMarks ? Math.round((total * 100) / maxMarks) : 0,
    feedback: 'Offline key-word check (not AI): it shows which of your points the answer mentions, but it cannot judge whether the explanation is correct.',
    method: 'keywords',
  };
}
