import { z } from 'zod';
import type { MindNode } from './mindmap';

/**
 * Visualizer (ADR-272): explain any topic with steps, charts, comparisons, formulas and a mind map,
 * plus real sources, freely licensed videos and ready-made 3D models found by the server.
 * The AI writes only the explanation; every link comes from a real search (Wikipedia, Wikimedia
 * Commons, Sketchfab), never from the AI.
 */
export const VISUAL_LIMITS = {
  topicChars: 200,
  text: 600,
  short: 140,
  sections: 6,
  points: 12,
  steps: 8,
  rows: 8,
  branches: 6,
  leaves: 5,
} as const;

const NO_LINKS = /https?:\/\/|www\.|doi\.org/i;
const txt = (max: number, min = 1) => z.string().trim().min(min).max(max).refine((s) => !NO_LINKS.test(s), 'no links');

export const VisualizeRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  topic: z.string().trim().min(3).max(VISUAL_LIMITS.topicChars),
  /** How deep to go: a first look, exam revision, or the full picture. */
  level: z.enum(['intro', 'exam', 'deep']).default('exam'),
  /** false: the app fetches videos and 3D models afterwards (POST /api/visualize/extras), so the explanation arrives sooner. */
  extras: z.boolean().default(true),
});
export type VisualizeRequest = z.infer<typeof VisualizeRequestSchema>;

/** Wikipedia summaries for a topic: shown while the AI explanation is still being written. No AI involved. */
export const VisualSourcesRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  topic: z.string().trim().min(3).max(VISUAL_LIMITS.topicChars),
});

/** Videos and 3D models for an explanation, from the search words the AI chose. No AI involved. */
export const VisualExtrasRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  topic: z.string().trim().min(3).max(VISUAL_LIMITS.topicChars),
  videoQuery: z.string().trim().max(VISUAL_LIMITS.short).default(''),
  modelQuery: z.string().trim().max(VISUAL_LIMITS.short).nullable().default(null),
});

const StepsSection = z.object({
  kind: z.literal('steps'),
  title: txt(VISUAL_LIMITS.short),
  steps: z.array(z.object({ label: txt(80), detail: txt(VISUAL_LIMITS.text) })).min(2).max(VISUAL_LIMITS.steps),
});

const ChartSection = z.object({
  kind: z.literal('chart'),
  title: txt(VISUAL_LIMITS.short),
  chartType: z.enum(['bar', 'line']),
  xLabel: txt(60),
  yLabel: txt(60),
  unit: z.string().trim().max(20).optional().default(''),
  points: z.array(z.object({ label: txt(40), value: z.number().finite() })).min(2).max(VISUAL_LIMITS.points),
  /** true when the numbers show a shape or trend rather than measured data. */
  illustrative: z.boolean(),
  caption: txt(VISUAL_LIMITS.text),
});

const CompareSection = z
  .object({
    kind: z.literal('compare'),
    title: txt(VISUAL_LIMITS.short),
    columns: z.array(txt(60)).min(2).max(4),
    rows: z.array(z.object({ label: txt(60), cells: z.array(txt(160)).min(2).max(4) })).min(2).max(VISUAL_LIMITS.rows),
  })
  .refine((s) => s.rows.every((r) => r.cells.length === s.columns.length), 'every row needs one cell per column');

const FormulaSection = z.object({
  kind: z.literal('formula'),
  title: txt(VISUAL_LIMITS.short),
  formula: txt(200),
  symbols: z.array(z.object({ symbol: txt(20), meaning: txt(160), unit: z.string().trim().max(30).optional().default('') })).min(1).max(8),
  example: z.string().trim().max(VISUAL_LIMITS.text).refine((s) => !NO_LINKS.test(s), 'no links').optional().default(''),
});

export const VisualSectionSchema = z.union([StepsSection, ChartSection, CompareSection, FormulaSection]);
export type VisualSection = z.infer<typeof VisualSectionSchema>;

/** Keeps at most `keep` items (models sometimes give a few too many; extras are dropped, not fatal). */
const upTo = <T extends z.ZodTypeAny>(item: T, min: number, keep: number) =>
  z
    .array(item)
    .min(min)
    .max(keep * 3)
    .transform((a) => a.slice(0, keep));

/** Each section is checked on its own: a broken one is dropped and the rest are kept (at least one must pass). */
const Sections = z
  .array(z.unknown())
  .max(VISUAL_LIMITS.sections * 3)
  .transform((a) =>
    a
      .map((x) => VisualSectionSchema.safeParse(x))
      .filter((r) => r.success)
      .map((r) => r.data as VisualSection)
      .slice(0, VISUAL_LIMITS.sections),
  )
  .refine((a) => a.length >= 1, 'at least one valid section');

export const AiVisualSchema = z.object({
  title: txt(VISUAL_LIMITS.short, 2),
  oneLiner: txt(200, 5),
  summary: txt(900, 20),
  analogy: z.string().trim().max(VISUAL_LIMITS.text).refine((s) => !NO_LINKS.test(s), 'no links').optional().default(''),
  keyPoints: upTo(txt(200), 2, 6),
  sections: Sections,
  mindmap: z.object({
    center: txt(60),
    branches: upTo(z.object({ label: txt(60), children: upTo(txt(60), 0, VISUAL_LIMITS.leaves).default([]) }), 2, VISUAL_LIMITS.branches),
  }),
  /** A short search for a ready-made 3D model, only when the topic is a physical thing (an engine, a heart, a molecule). */
  modelQuery: z
    .string()
    .trim()
    .max(80)
    .nullable()
    .optional()
    .transform((q) => (q ? q.slice(0, 60) : null)),
  /** A short search for explainer videos (the topic is used when missing). */
  videoQuery: z.string().trim().max(120).refine((s) => !NO_LINKS.test(s), 'no links').optional().transform((q) => (q ?? '').slice(0, 80)),
  /** Common misconceptions or exam traps. */
  pitfalls: upTo(txt(200), 0, 4).default([]),
});
export type AiVisual = z.infer<typeof AiVisualSchema>;

/** A reference the server found (never written by the AI). */
export interface VisualSource {
  title: string;
  description: string;
  extract: string;
  url: string;
  thumbnail: string | null;
  site: 'Wikipedia';
}

/** A ready-made 3D model on Sketchfab, shown in Sketchfab's own viewer. */
export interface VisualModel {
  uid: string;
  name: string;
  author: string;
  license: string | null;
  thumbnail: string | null;
  pageUrl: string;
  embedUrl: string;
}

/** A freely licensed video file on Wikimedia Commons. */
export interface VisualVideo {
  title: string;
  fileUrl: string;
  pageUrl: string;
  thumbnail: string | null;
  license: string | null;
  author: string | null;
}

export interface VisualResearch {
  sources: VisualSource[];
  models: VisualModel[];
  videos: VisualVideo[];
  /** Search links (YouTube has no free search without a key, so these open its results page). */
  videoSearches: { label: string; url: string }[];
}

export interface VisualizeResponse {
  data: AiVisual;
  research: VisualResearch;
  meta: { provider: string; model: string; requestId: string; remainingToday?: number };
}

/** The AI's mind map as Learnivo mind-map nodes (root, branches, leaves), ready to render or save. */
export function mindNodesFromVisual(v: Pick<AiVisual, 'mindmap'>, newId: (i: number) => string = (i) => `v${i}`): MindNode[] {
  let i = 0;
  const root: MindNode = { id: newId(i++), label: v.mindmap.center, parentId: null };
  const out: MindNode[] = [root];
  for (const b of v.mindmap.branches) {
    const bn: MindNode = { id: newId(i++), label: b.label, parentId: root.id };
    out.push(bn);
    for (const leaf of b.children) out.push({ id: newId(i++), label: leaf, parentId: bn.id });
  }
  return out;
}

/** A YouTube results page for a search (opens in the browser or YouTube app). */
export function youtubeSearchUrl(query: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query.trim().slice(0, 120))}`;
}

/** Chart scale: a "nice" upper bound and tick step for values (handles all-zero and negatives). */
export function chartScale(values: readonly number[], ticks = 4): { min: number; max: number; step: number } {
  const hi = Math.max(0, ...values);
  const lo = Math.min(0, ...values);
  const span = hi - lo || 1;
  const raw = span / ticks;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? 10 * mag;
  return { min: Math.floor(lo / step) * step, max: Math.ceil(hi / step) * step || step, step };
}

/** Strips HTML tags and entities from search snippets (they come from outside services). */
export function stripHtml(s: string): string {
  return s
    .replace(/<[^>]*>/g, '')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const STOP = new Set('a an and are as at be by for from how in is it of on or the to vs what why with explain explained work works working its into using use'.split(' '));
const words = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9+#]+/g, ' ')
    .split(' ')
    .map((w) => (w.length > 4 && w.endsWith('s') ? w.slice(0, -1) : w))
    .filter((w) => w.length > 1 && !STOP.has(w));

/**
 * The interactive labs that best match a topic: whole-word matches in the lab title count 3,
 * in its description 1; at most `max` labs, and only ones with a title match or a strong description match.
 */
export function relatedByWords<T extends { title: string; desc: string }>(query: string, items: readonly T[], max = 3): T[] {
  const q = new Set(words(query));
  if (!q.size) return [];
  return items
    .map((it) => {
      const t = words(it.title).filter((w) => q.has(w)).length;
      const d = new Set(words(it.desc).filter((w) => q.has(w))).size;
      return { it, t, score: t * 3 + d };
    })
    .filter((x) => x.t > 0 || x.score >= 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((x) => x.it);
}

/*
 * Number check (ADR-390): after the explanation is on screen, a second AI recomputes every worked
 * example and every number-bearing step or key point. A wrong item is replaced by its correction and
 * marked; an item the checker cannot confirm is marked for the student to double-check. Nothing is
 * claimed as verified beyond "a second AI agreed".
 */
const CHECK_ID = /^(s\d+\.(ex|\d+)|k\d+)$/;
const HAS_NUMBER = /\d/;

export const VisualCheckItemSchema = z.object({
  id: z.string().regex(CHECK_ID),
  /** What the item belongs to (the formula and its symbols, or the step's title). */
  context: z.string().trim().max(VISUAL_LIMITS.text).default(''),
  text: txt(VISUAL_LIMITS.text),
});
export type VisualCheckItem = z.infer<typeof VisualCheckItemSchema>;

export const VisualCheckRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  topic: z.string().trim().min(3).max(VISUAL_LIMITS.topicChars),
  items: z.array(VisualCheckItemSchema).min(1).max(8),
});
export type VisualCheckRequest = z.infer<typeof VisualCheckRequestSchema>;

export const AiVisualCheckSchema = z.object({
  checks: z
    .array(
      z
        .object({
          id: z.string().regex(CHECK_ID),
          verdict: z.enum(['correct', 'wrong', 'unsure']),
          corrected: z.string().trim().max(VISUAL_LIMITS.text).refine((s) => !NO_LINKS.test(s), 'no links').optional().default(''),
          reason: z.string().trim().max(240).refine((s) => !NO_LINKS.test(s), 'no links').optional().default(''),
        })
        // A "wrong" without a correction is useless to the student: treat it as not confirmed.
        .transform((x) => (x.verdict === 'wrong' && !x.corrected ? { ...x, verdict: 'unsure' as const } : x)),
    )
    .max(8),
});
export type AiVisualCheck = z.infer<typeof AiVisualCheckSchema>;

export interface VisualCheckMark {
  verdict: 'correct' | 'wrong' | 'unsure';
  reason: string;
  /** The AI's first version, kept when a correction replaced it. */
  original?: string;
}
/** 'checked': a second AI looked (see marks); 'failed': the check could not run; 'none': nothing with numbers to check. */
export type VisualCheckState = { status: 'checked'; marks: Record<string, VisualCheckMark> } | { status: 'failed' } | { status: 'none' };

/** The items worth a second look: worked examples first, then steps and key points that contain numbers. At most 8. */
export function visualCheckItems(d: AiVisual): VisualCheckItem[] {
  const out: VisualCheckItem[] = [];
  d.sections.forEach((s, i) => {
    if (s.kind === 'formula' && s.example) {
      const symbols = s.symbols.map((x) => `${x.symbol} = ${x.meaning}${x.unit ? ` (${x.unit})` : ''}`).join('; ');
      out.push({ id: `s${i}.ex`, context: `Formula: ${s.formula}. Symbols: ${symbols}`.slice(0, VISUAL_LIMITS.text), text: s.example });
    }
  });
  d.sections.forEach((s, i) => {
    if (s.kind === 'steps') s.steps.forEach((st, j) => HAS_NUMBER.test(st.detail) && out.push({ id: `s${i}.${j}`, context: `${s.title}: ${st.label}`.slice(0, VISUAL_LIMITS.text), text: st.detail }));
  });
  d.keyPoints.forEach((p, j) => HAS_NUMBER.test(p) && out.push({ id: `k${j}`, context: 'Key point', text: p }));
  return out.slice(0, 8);
}

/**
 * Applies the checker's answers: corrections replace the text (within each field's length limit),
 * every answered item gets a mark. Unknown ids and corrections that do not fit are ignored / marked unsure.
 */
export function applyVisualChecks(d: AiVisual, items: VisualCheckItem[], checks: AiVisualCheck['checks']): { data: AiVisual; marks: Record<string, VisualCheckMark> } {
  const asked = new Set(items.map((x) => x.id));
  const marks: Record<string, VisualCheckMark> = {};
  const data: AiVisual = { ...d, keyPoints: [...d.keyPoints], sections: d.sections.map((s) => (s.kind === 'steps' ? { ...s, steps: s.steps.map((x) => ({ ...x })) } : { ...s })) as VisualSection[] };
  for (const ch of checks) {
    if (!asked.has(ch.id) || marks[ch.id]) continue;
    let mark: VisualCheckMark = { verdict: ch.verdict, reason: ch.reason };
    if (ch.verdict === 'wrong') {
      const m = /^s(\d+)\.(ex|\d+)$/.exec(ch.id);
      const k = /^k(\d+)$/.exec(ch.id);
      let original: string | undefined;
      if (m) {
        const s = data.sections[Number(m[1])];
        if (s?.kind === 'formula' && m[2] === 'ex') (original = s.example), (s.example = ch.corrected);
        else if (s?.kind === 'steps' && m[2] !== 'ex') {
          const st = s.steps[Number(m[2])];
          if (st) (original = st.detail), (st.detail = ch.corrected);
        }
      } else if (k && ch.corrected.length <= 200 && data.keyPoints[Number(k[1])] !== undefined) {
        original = data.keyPoints[Number(k[1])];
        data.keyPoints[Number(k[1])] = ch.corrected;
      }
      mark = original === undefined ? { verdict: 'unsure', reason: ch.reason } : { verdict: 'wrong', reason: ch.reason, original };
    }
    marks[ch.id] = mark;
  }
  return { data, marks };
}
