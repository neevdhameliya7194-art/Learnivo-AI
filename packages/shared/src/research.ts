/**
 * Research with real citations (the product spec §2, V1.2).
 *
 * Sources come only from scholarly metadata APIs (Crossref, OpenAlex). Every title, author, year,
 * venue and link shown to the student is copied from that metadata, never written by AI. The AI
 * may only summarise the abstracts it is given and must cite them by id; anything else is
 * labelled as AI inference. Reference lists are formatted here, deterministically.
 */
import { z } from 'zod';

export const RESEARCH_LIMITS = {
  queryChars: 200,
  questionChars: 500,
  results: 10,
  abstractChars: 1_500,
  selected: 8,
  titleChars: 400,
} as const;

export const ResearchSourceSchema = z.object({
  id: z.string().min(1).max(120),
  title: z.string().min(1).max(RESEARCH_LIMITS.titleChars),
  authors: z.array(z.string().min(1).max(120)).max(30),
  year: z.number().int().min(1500).max(2100).nullable(),
  venue: z.string().max(300).nullable(),
  type: z.string().max(60).nullable(),
  doi: z.string().max(200).nullable(),
  url: z.string().max(500).nullable(),
  openAccessUrl: z.string().max(500).nullable(),
  abstract: z.string().max(RESEARCH_LIMITS.abstractChars).nullable(),
  citedBy: z.number().int().min(0).nullable(),
  /** Which index returned it, e.g. ["Crossref", "OpenAlex"]. */
  foundIn: z.array(z.string().max(30)).max(4),
});
export type ResearchSource = z.infer<typeof ResearchSourceSchema>;

export const ResearchSearchRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  query: z.string().trim().min(3).max(RESEARCH_LIMITS.queryChars),
  fromYear: z.number().int().min(1900).max(2100).optional(),
});
export type ResearchSearchRequest = z.infer<typeof ResearchSearchRequestSchema>;

export interface ResearchSearchResponse {
  sources: ResearchSource[];
  /** Index name → 'ok' | 'failed' | 'skipped', so the app can say honestly what was searched. */
  indexes: Record<string, 'ok' | 'failed' | 'skipped'>;
  remainingToday: number;
}

/** What the AI is allowed to see: metadata and abstract, keyed by a short label (S1, S2…). */
export const ResearchSynthesisRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  question: z.string().trim().min(5).max(RESEARCH_LIMITS.questionChars),
  sources: z
    .array(
      z.object({
        label: z.string().regex(/^S\d{1,2}$/),
        title: z.string().min(1).max(RESEARCH_LIMITS.titleChars),
        year: z.number().int().nullable(),
        authors: z.array(z.string().max(120)).max(5),
        abstract: z.string().max(RESEARCH_LIMITS.abstractChars).nullable(),
      }),
    )
    .min(1)
    .max(RESEARCH_LIMITS.selected),
});
export type ResearchSynthesisRequest = z.infer<typeof ResearchSynthesisRequestSchema>;

const NO_LINKS = /https?:\/\/|www\.|doi\.org|\b10\.\d{4,9}\//i;

export const AiResearchSynthesisSchema = z.object({
  points: z
    .array(
      z.object({
        text: z.string().min(5).max(700).refine((t) => !NO_LINKS.test(t), 'no links'),
        sources: z.array(z.string().regex(/^S\d{1,2}$/)).max(8),
        kind: z.enum(['source', 'inference']),
      }),
    )
    .min(1)
    .max(10),
  gaps: z.array(z.string().min(3).max(300)).max(5),
  nextSearches: z.array(z.string().min(3).max(120)).max(5),
});
export type AiResearchSynthesis = z.infer<typeof AiResearchSynthesisSchema>;

// ---------- Normalising API metadata ----------

const clean = (s: unknown, max: number): string | null => {
  if (typeof s !== 'string') return null;
  const t = s.replace(/\s+/g, ' ').trim();
  return t ? t.slice(0, max) : null;
};

// URL exists in every runtime we target (Workers, Hermes, browsers, Node); this package has no DOM types.
const URLCtor = (globalThis as unknown as { URL: new (u: string) => { protocol: string; toString(): string } }).URL;

/** Only http(s) links survive; everything else (javascript:, data:…) is dropped. */
export function safeUrl(u: unknown): string | null {
  if (typeof u !== 'string') return null;
  try {
    const url = new URLCtor(u.trim());
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
    if (url.protocol === 'http:') url.protocol = 'https:';
    return url.toString().slice(0, 500);
  } catch {
    return null;
  }
}

/** "https://doi.org/10.1/ABC" or "doi:10.1/abc" → "10.1/abc" (DOIs are case-insensitive). */
export function normalizeDoi(d: unknown): string | null {
  if (typeof d !== 'string') return null;
  const m = d.trim().match(/10\.\d{4,9}\/\S+/);
  return m ? m[0].toLowerCase().replace(/[.,;]+$/, '').slice(0, 200) : null;
}

/** Strips JATS/HTML tags from Crossref abstracts and decodes the common entities. */
export function stripMarkup(s: string): string {
  return s
    .replace(/<jats:title>[^<]*<\/jats:title>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
}

/** OpenAlex stores abstracts as {word: [positions]}; rebuild the text. */
export function abstractFromInvertedIndex(idx: unknown): string | null {
  if (!idx || typeof idx !== 'object') return null;
  const words: string[] = [];
  for (const [word, positions] of Object.entries(idx as Record<string, unknown>)) {
    if (!Array.isArray(positions)) continue;
    for (const p of positions) if (typeof p === 'number' && p >= 0 && p < 5000) words[p] = word;
  }
  const text = words.filter(Boolean).join(' ');
  return text ? text : null;
}

const cap = (s: string | null) => (s && s.length > RESEARCH_LIMITS.abstractChars ? `${s.slice(0, RESEARCH_LIMITS.abstractChars - 1)}…` : s);

/* eslint-disable @typescript-eslint/no-explicit-any -- external JSON, every field is checked */
export function fromOpenAlex(w: any): ResearchSource | null {
  const title = clean(w?.display_name ?? w?.title, RESEARCH_LIMITS.titleChars);
  if (!title) return null;
  const doi = normalizeDoi(w?.doi);
  const year = Number.isInteger(w?.publication_year) ? (w.publication_year as number) : null;
  const authors = (Array.isArray(w?.authorships) ? w.authorships : [])
    .map((a: any) => clean(a?.author?.display_name, 120))
    .filter((a: string | null): a is string => !!a)
    .slice(0, 30);
  return {
    id: doi ? `doi:${doi}` : `openalex:${String(w?.id ?? '').split('/').pop()}`.slice(0, 120),
    title,
    authors,
    year: year && year >= 1500 && year <= 2100 ? year : null,
    venue: clean(w?.primary_location?.source?.display_name, 300),
    type: clean(w?.type, 60),
    doi,
    url: doi ? `https://doi.org/${doi}` : safeUrl(w?.primary_location?.landing_page_url),
    openAccessUrl: safeUrl(w?.open_access?.oa_url),
    abstract: cap(abstractFromInvertedIndex(w?.abstract_inverted_index)),
    citedBy: Number.isInteger(w?.cited_by_count) && w.cited_by_count >= 0 ? w.cited_by_count : null,
    foundIn: ['OpenAlex'],
  };
}

export function fromCrossref(w: any): ResearchSource | null {
  const title = clean(Array.isArray(w?.title) ? w.title[0] : w?.title, RESEARCH_LIMITS.titleChars);
  const doi = normalizeDoi(w?.DOI);
  if (!title || !doi) return null;
  // `issued` is the earliest known date; some records only carry `published`.
  const parts = w?.issued?.['date-parts']?.[0]?.[0] != null ? w.issued['date-parts'][0] : w?.published?.['date-parts']?.[0];
  const year = Array.isArray(parts) && Number.isInteger(parts[0]) ? (parts[0] as number) : null;
  const authors = (Array.isArray(w?.author) ? w.author : [])
    .map((a: any) => clean([a?.given, a?.family].filter(Boolean).join(' ') || a?.name, 120))
    .filter((a: string | null): a is string => !!a)
    .slice(0, 30);
  const abs = typeof w?.abstract === 'string' ? stripMarkup(w.abstract) : null;
  return {
    id: `doi:${doi}`,
    title: stripMarkup(title),
    authors,
    year: year && year >= 1500 && year <= 2100 ? year : null,
    venue: clean(Array.isArray(w?.['container-title']) ? w['container-title'][0] : null, 300),
    type: clean(w?.type, 60),
    doi,
    url: `https://doi.org/${doi}`,
    openAccessUrl: null,
    abstract: cap(abs || null),
    citedBy: Number.isInteger(w?.['is-referenced-by-count']) ? w['is-referenced-by-count'] : null,
    foundIn: ['Crossref'],
  };
}
/* eslint-enable @typescript-eslint/no-explicit-any */

const titleKey = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/**
 * Merges results from several indexes: same DOI (or same title and year) → one source, keeping
 * the richest fields. Order: interleaved by rank, so neither index dominates.
 */
export function mergeSources(lists: ResearchSource[][], limit: number = RESEARCH_LIMITS.results): ResearchSource[] {
  const out: ResearchSource[] = [];
  const find = (s: ResearchSource) => out.find((o) => (s.doi && o.doi === s.doi) || (titleKey(o.title) === titleKey(s.title) && o.year === s.year));
  const longest = Math.max(0, ...lists.map((l) => l.length));
  for (let i = 0; i < longest; i++) {
    for (const list of lists) {
      const s = list[i];
      if (!s) continue;
      const hit = find(s);
      if (!hit) {
        out.push({ ...s, authors: [...s.authors], foundIn: [...s.foundIn] });
        continue;
      }
      hit.abstract = (hit.abstract?.length ?? 0) >= (s.abstract?.length ?? 0) ? hit.abstract : s.abstract;
      hit.openAccessUrl ??= s.openAccessUrl;
      hit.venue ??= s.venue;
      hit.year ??= s.year;
      hit.doi ??= s.doi;
      hit.url ??= s.url;
      // More authors wins; with the same count, the fuller names (middle initials) win.
      if (s.authors.length > hit.authors.length || (s.authors.length === hit.authors.length && s.authors.join('').length > hit.authors.join('').length)) hit.authors = [...s.authors];
      hit.citedBy = hit.citedBy === null && s.citedBy === null ? null : Math.max(hit.citedBy ?? 0, s.citedBy ?? 0);
      for (const f of s.foundIn) if (!hit.foundIn.includes(f)) hit.foundIn.push(f);
    }
  }
  return out.slice(0, limit);
}

// ---------- Reference formatting ----------

export type CitationStyle = 'ieee' | 'apa';

const initials = (given: string) =>
  given
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((g) => `${g[0]!.toUpperCase()}.`)
    .join(' ');

/** "Amit S. Chavan" → { family: "Chavan", given: "Amit S." }. Single names stay whole. */
export function splitName(full: string): { family: string; given: string } {
  const parts = full.trim().split(/\s+/);
  if (parts.length < 2) return { family: full.trim(), given: '' };
  return { family: parts.at(-1)!, given: parts.slice(0, -1).join(' ') };
}

function ieeeAuthors(a: string[]): string {
  const names = a.map((n) => {
    const { family, given } = splitName(n);
    return given ? `${initials(given)} ${family}` : family;
  });
  if (names.length > 6) return `${names[0]} et al.`;
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')}, and ${names.at(-1)}`;
}

function apaAuthors(a: string[]): string {
  const names = a.map((n) => {
    const { family, given } = splitName(n);
    return given ? `${family}, ${initials(given)}` : family;
  });
  if (names.length > 20) return `${names.slice(0, 19).join(', ')}, … ${names.at(-1)}`;
  if (names.length === 1) return names[0]!;
  return `${names.slice(0, -1).join(', ')}, & ${names.at(-1)}`;
}

/** Plain-text reference built only from the metadata fields; missing fields are left out, not invented. */
export function formatReference(s: ResearchSource, style: CitationStyle, n?: number): string {
  const link = s.doi ? `https://doi.org/${s.doi}` : s.url;
  if (style === 'ieee') {
    const rest = [s.venue, s.year].filter((x) => x !== null && x !== '').join(', ');
    const head = `${s.authors.length ? `${ieeeAuthors(s.authors)}, ` : ''}“${s.title}${rest ? ',”' : '.”'}`;
    const tail = s.doi ? ` doi: ${s.doi}.` : link ? ` [Online]. Available: ${link}` : '';
    return `${n ? `[${n}] ` : ''}${head}${rest ? ` ${rest}.` : ''}${tail}`;
  }
  const who = s.authors.length ? apaAuthors(s.authors) : s.title;
  const when = `(${s.year ?? 'n.d.'}).`;
  const what = s.authors.length ? ` ${s.title}.` : '';
  return `${who} ${when}${what}${s.venue ? ` ${s.venue}.` : ''}${link ? ` ${link}` : ''}`;
}

/** In-text citation: IEEE "[n]", APA "(Family, 2011)" / "(Family & Other, 2011)" / "(Family et al., 2011)". */
export function inTextCitation(s: ResearchSource, style: CitationStyle, n: number): string {
  if (style === 'ieee') return `[${n}]`;
  const fam = s.authors.map((a) => splitName(a).family);
  const who = fam.length === 0 ? `“${s.title.slice(0, 40)}”` : fam.length === 1 ? fam[0] : fam.length === 2 ? `${fam[0]} & ${fam[1]}` : `${fam[0]} et al.`;
  return `(${who}, ${s.year ?? 'n.d.'})`;
}

// ---------- Checking the AI's summary ----------

export interface CheckedPoint {
  text: string;
  /** Source ids (not labels), only those that were really given. */
  sourceIds: string[];
  kind: 'source' | 'inference';
}

/**
 * Maps S1… labels back to source ids, drops labels that weren't given, and downgrades a
 * "source" point with no valid citation to "inference", so nothing looks better supported
 * than it is. Returns how many invented labels were removed.
 */
export function reconcileSynthesis(ai: AiResearchSynthesis, labelToId: Record<string, string>): { points: CheckedPoint[]; droppedLabels: number } {
  let droppedLabels = 0;
  const points = ai.points.map((p) => {
    const ids: string[] = [];
    for (const l of p.sources) {
      const id = labelToId[l];
      if (!id) droppedLabels++;
      else if (!ids.includes(id)) ids.push(id);
    }
    return { text: p.text.trim(), sourceIds: ids, kind: p.kind === 'source' && ids.length ? ('source' as const) : ('inference' as const) };
  });
  return { points, droppedLabels };
}

/** The question → a short search query: drops filler words, keeps technical terms. */
export function queryFromQuestion(q: string): string {
  const STOP = new Set('a an and are as at be between by can compare compared comparison describe difference differences do does explain for from how i in is it me of on or please should tell than that the their there these this to use used using vs was what when where which why with would'.split(' '));
  const words = q
    .toLowerCase()
    .replace(/[^a-z0-9+#\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1 && !STOP.has(w));
  return words.slice(0, 10).join(' ').slice(0, RESEARCH_LIMITS.queryChars);
}
