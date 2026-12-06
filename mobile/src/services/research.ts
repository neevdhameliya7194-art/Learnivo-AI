/**
 * Research with real citations.
 *
 * Searching goes to the Learnivo API, which asks Crossref and OpenAlex (only the search words
 * are sent). Every source shown is metadata from those indexes. The optional AI reading guide
 * sees only the chosen sources' titles and abstracts, must cite them by label, and anything it
 * adds on its own is labelled "AI inference". References are formatted on the device.
 * Saved research stays readable offline; searching and summarising need internet.
 */
import {
  formatReference,
  inTextCitation,
  queryFromQuestion,
  reconcileSynthesis,
  RESEARCH_LIMITS,
  type AiResearchSynthesis,
  type CitationStyle,
  type ResearchSearchRequest,
  type ResearchSearchResponse,
  type ResearchSource,
  type ResearchSynthesisRequest,
} from '@learnivo/shared';
import { getState } from '@/stores/db';
import type { Note, ResearchRec } from '@/types/models';
import { uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { awardXp, logSession, todayKey } from './learning';

export function createResearch(input: { question: string; subjectId?: string | null; fromYear?: number | null }): ResearchRec {
  const question = input.question.trim();
  return getState().create('research', {
    question,
    query: (queryFromQuestion(question) || question).slice(0, RESEARCH_LIMITS.queryChars),
    fromYear: input.fromYear ?? null,
    subjectId: input.subjectId ?? null,
    sources: [],
    indexes: {},
    searchedAt: null,
    selected: [],
    style: 'ieee',
    summary: null,
  });
}

/** Friendlier wording for the cases a student will actually hit. */
function explain(e: unknown): never {
  if (e instanceof ApiError && e.code === 'network_error') throw new ApiError('Searching for sources needs an internet connection. Your saved research is still here.', e.code, e.status);
  if (e instanceof ApiError && e.code === 'unauthorized') throw new ApiError('Sign in to search for sources.', e.code, e.status);
  throw e;
}

/**
 * Runs a search and replaces the result list. Sources the student already chose are kept
 * (at the top) even if the new search doesn't return them, so a new query never loses work.
 */
export async function searchResearch(id: string, opts: { query?: string; fromYear?: number | null } = {}, signal?: AbortSignal): Promise<{ count: number; indexes: ResearchSearchResponse['indexes']; remainingToday: number }> {
  const s = getState();
  const r = s.data.research[id];
  if (!r) throw new Error('Research not found');
  const query = (opts.query ?? r.query).trim();
  if (query.length < 3) throw new Error('Type at least 3 characters to search.');
  const fromYear = opts.fromYear === undefined ? r.fromYear : opts.fromYear;
  const req: ResearchSearchRequest = { requestId: uuid(), query, ...(fromYear ? { fromYear } : {}) };
  let res: ResearchSearchResponse;
  try {
    res = await postJson<ResearchSearchResponse>('/api/research/search', req, signal, 30_000);
  } catch (e) {
    explain(e);
  }
  const kept = r.selected.map((sid) => r.sources.find((x) => x.id === sid)).filter((x): x is ResearchSource => !!x);
  const fresh = res.sources.filter((x) => !r.selected.includes(x.id));
  s.update('research', id, { query, fromYear: fromYear ?? null, sources: [...kept, ...fresh], indexes: res.indexes, searchedAt: new Date().toISOString() });
  logSession('research', 3);
  return { count: res.sources.length, indexes: res.indexes, remainingToday: res.remainingToday };
}

export function toggleSource(id: string, sourceId: string): { ok: boolean; message?: string } {
  const s = getState();
  const r = s.data.research[id];
  if (!r) return { ok: false };
  if (r.selected.includes(sourceId)) {
    s.update('research', id, { selected: r.selected.filter((x) => x !== sourceId) });
    return { ok: true };
  }
  if (r.selected.length >= RESEARCH_LIMITS.selected) return { ok: false, message: `Choose at most ${RESEARCH_LIMITS.selected} sources.` };
  s.update('research', id, { selected: [...r.selected, sourceId] });
  return { ok: true };
}

export function chosenSources(r: ResearchRec): ResearchSource[] {
  return r.selected.map((sid) => r.sources.find((x) => x.id === sid)).filter((x): x is ResearchSource => !!x);
}

/** AI reading guide from the chosen sources. One AI request; no offline version (it would only pretend). */
export async function summariseResearch(id: string, signal?: AbortSignal): Promise<{ xp: number; provider: string; droppedLabels: number }> {
  const s = getState();
  const r = s.data.research[id];
  if (!r) throw new Error('Research not found');
  const chosen = chosenSources(r);
  if (!chosen.length) throw new Error('Choose at least one source first.');
  const labelToId: Record<string, string> = {};
  const req: ResearchSynthesisRequest = {
    requestId: uuid(),
    question: r.question.slice(0, RESEARCH_LIMITS.questionChars),
    sources: chosen.map((src, i) => {
      labelToId[`S${i + 1}`] = src.id;
      return { label: `S${i + 1}`, title: src.title, year: src.year, authors: src.authors.slice(0, 5), abstract: src.abstract };
    }),
  };
  const res = await postJson<{ data: AiResearchSynthesis; meta: { provider: string } }>('/api/ai/research', req, signal);
  const checked = reconcileSynthesis(res.data, labelToId);
  s.update('research', id, {
    summary: { points: checked.points, gaps: res.data.gaps, nextSearches: res.data.nextSearches, droppedLabels: checked.droppedLabels, sourceIds: chosen.map((c) => c.id), provider: res.meta.provider, at: new Date().toISOString() },
  });
  logSession('research', 10);
  return { xp: awardXp('session', `research:${id}:${todayKey()}`), provider: res.meta.provider, droppedLabels: checked.droppedLabels };
}

/** Numbered reference list for the chosen sources, in the student's style. */
export function referenceList(r: ResearchRec, style: CitationStyle = r.style): string[] {
  const chosen = chosenSources(r);
  const refs = chosen.map((src, i) => formatReference(src, style, i + 1));
  // APA lists are alphabetical and unnumbered; IEEE keeps citation order.
  return style === 'apa' ? refs.sort((a, b) => a.localeCompare(b)) : refs;
}

/** In-text marker for a chosen source (IEEE number = its position in the chosen list). */
export function citeMarker(r: ResearchRec, sourceId: string, style: CitationStyle = r.style): string | null {
  const i = r.selected.indexOf(sourceId);
  const src = r.sources.find((x) => x.id === sourceId);
  return i >= 0 && src ? inTextCitation(src, style, i + 1) : null;
}

/** Everything as Markdown: question, reading guide (with labels), references. */
export function researchMarkdown(r: ResearchRec): string {
  const lines = [`# ${r.question}`, ''];
  if (r.summary) {
    lines.push(`## Reading guide (AI summary of the chosen abstracts by ${r.summary.provider})`, '');
    for (const p of r.summary.points) {
      const cites = p.sourceIds.map((sid) => citeMarker(r, sid)).filter(Boolean).join(' ');
      lines.push(`- ${p.kind === 'inference' ? '_AI inference:_ ' : ''}${p.text}${cites ? ` ${cites}` : ''}`);
    }
    if (r.summary.gaps.length) lines.push('', '### Not covered by these sources', '', ...r.summary.gaps.map((g) => `- ${g}`));
    lines.push('');
  }
  const refs = referenceList(r);
  if (refs.length) lines.push(`## References (${r.style === 'ieee' ? 'IEEE' : 'APA 7'})`, '', ...refs.map((x) => (r.style === 'ieee' ? x : `- ${x}`)), '');
  lines.push('---', 'Sources are real records from Crossref and OpenAlex. Read each paper before citing it; check the reference format against your department’s guide.');
  return lines.join('\n');
}

export function saveResearchAsNote(id: string): Note {
  const s = getState();
  const r = s.data.research[id];
  if (!r) throw new Error('Research not found');
  return s.create('notes', { title: `Research: ${r.question.slice(0, 80)}`, body: researchMarkdown(r), subjectId: r.subjectId ?? null, topicName: null, origin: r.summary ? 'ai' : 'manual', provider: r.summary?.provider ?? null, source: null });
}
