/**
 * Visualizer (ADR-272): asks the Learnivo server for a visual explanation of a topic, keeps the last
 * few on this device (offline re-reading), and turns one into a note or a mind map.
 * Every link shown comes from the server's searches (Wikipedia, Wikimedia Commons, Sketchfab).
 */
import { applyVisualChecks, mindNodesFromVisual, visualCheckItems, youtubeSearchUrl, type AiVisual, type AiVisualCheck, type VisualCheckState, type VisualResearch, type VisualSource, type VisualizeRequest, type VisualizeResponse } from '@learnivo/shared';
import type { MindMapRec, Note } from '@/types/models';
import { storage } from '@/storage/backend';
import { getState } from '@/stores/db';
import { uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { newNodeId } from './mindmap';
import { logSession } from './learning';

export interface SavedVisual {
  id: string;
  topic: string;
  level: VisualizeRequest['level'];
  createdAt: string;
  data: AiVisual;
  research: VisualResearch;
  /** 'ai' for a live answer; 'sample' for the built-in examples (not AI). */
  origin: 'ai' | 'sample';
  provider: string | null;
  /** Step 4 (ADR-284): a second AI's check of the numbers; missing on older saved visuals. */
  check?: VisualCheckState;
}

const KEY = 'visualizer:recent';
const MAX_RECENT = 12;

export async function loadRecentVisuals(): Promise<SavedVisual[]> {
  try {
    const raw = await storage.getMeta(KEY);
    const list = raw ? (JSON.parse(raw) as SavedVisual[]) : [];
    return Array.isArray(list) ? list.filter((v) => v && typeof v.id === 'string' && v.data && v.research) : [];
  } catch {
    return [];
  }
}

async function remember(v: SavedVisual) {
  const list = (await loadRecentVisuals()).filter((x) => x.id !== v.id && x.topic.toLowerCase() !== v.topic.toLowerCase());
  await storage.setMeta(KEY, JSON.stringify([v, ...list].slice(0, MAX_RECENT)));
}

/** Saves the merged result once every step has landed (steps 3 and 4 run side by side). */
export const rememberVisual = (v: SavedVisual) => remember(v);

export async function forgetVisual(id: string) {
  await storage.setMeta(KEY, JSON.stringify((await loadRecentVisuals()).filter((x) => x.id !== id)));
}

/**
 * Step 1 (a second or two, no AI): Wikipedia summaries to read while the explanation is written.
 * Any failure just means nothing to show early, never an error.
 */
export async function visualSources(topic: string, signal?: AbortSignal): Promise<VisualSource[]> {
  try {
    const res = await postJson<{ sources: VisualSource[] }>('/api/visualize/sources', { requestId: uuid(), topic: topic.trim().slice(0, 200) }, signal, 20_000);
    return Array.isArray(res.sources) ? res.sources : [];
  } catch {
    return [];
  }
}

/** Step 2: the explanation itself (one request from the daily AI allowance). Videos and 3D models come in step 3. */
export async function visualize(topic: string, level: VisualizeRequest['level'], signal?: AbortSignal): Promise<SavedVisual> {
  const req: VisualizeRequest = { requestId: uuid(), topic: topic.trim().slice(0, 200), level, extras: false };
  let res: VisualizeResponse;
  try {
    res = await postJson<VisualizeResponse>('/api/ai/visualize', req, signal, 150_000);
  } catch (e) {
    if (e instanceof ApiError && e.code === 'network_error') {
      throw new ApiError('The Visualizer needs an internet connection to research a topic. Your saved visualizations still open offline.', e.code, e.status);
    }
    throw e;
  }
  const v: SavedVisual = { id: uuid(), topic: req.topic, level, createdAt: new Date().toISOString(), data: res.data, research: res.research, origin: 'ai', provider: res.meta.provider };
  await remember(v);
  logSession('notes', 2);
  return v;
}

/** Step 3 (no AI): videos and 3D models for an explanation already on screen. On failure the explanation stays as it is. */
export async function addVisualExtras(v: SavedVisual, signal?: AbortSignal): Promise<SavedVisual> {
  try {
    const extras = await postJson<Omit<VisualResearch, 'sources'>>('/api/visualize/extras', { requestId: uuid(), topic: v.topic, videoQuery: v.data.videoQuery, modelQuery: v.data.modelQuery }, signal, 30_000);
    const next: SavedVisual = { ...v, research: { ...v.research, videos: extras.videos ?? [], models: extras.models ?? [], videoSearches: extras.videoSearches ?? [] } };
    await remember(next);
    return next;
  } catch {
    // Searches that open YouTube need no server, so there is always something to watch.
    const q = v.data.videoQuery || v.topic;
    return { ...v, research: { ...v.research, videoSearches: v.research.videoSearches.length ? v.research.videoSearches : [{ label: `${q} explained`, url: youtubeSearchUrl(`${q} explained`) }] } };
  }
}

/**
 * Step 4 (one request from the daily allowance): a second AI recomputes the worked examples and the
 * steps and key points with numbers. Wrong items are replaced by the correction (the original is kept
 * in the mark). On failure the explanation stays as it is, marked "not checked".
 */
export async function checkVisual(v: SavedVisual, signal?: AbortSignal): Promise<SavedVisual> {
  if (v.origin !== 'ai') return v;
  const items = visualCheckItems(v.data);
  if (!items.length) {
    const next: SavedVisual = { ...v, check: { status: 'none' } };
    await remember(next);
    return next;
  }
  try {
    const res = await postJson<{ data: AiVisualCheck }>('/api/ai/visualize/check', { requestId: uuid(), topic: v.topic, items }, signal, 90_000);
    const { data, marks } = applyVisualChecks(v.data, items, res.data.checks);
    const next: SavedVisual = { ...v, data, check: { status: 'checked', marks } };
    await remember(next);
    return next;
  } catch (e) {
    if (signal?.aborted) throw e;
    const next: SavedVisual = { ...v, check: { status: 'failed' } };
    await remember(next);
    return next;
  }
}

/** The explanation as a Markdown note (sources listed as links). */
export function visualMarkdown(v: SavedVisual): string {
  const d = v.data;
  const out: string[] = [`> ${d.oneLiner}`, '', d.summary];
  if (d.analogy) out.push('', `**Analogy:** ${d.analogy}`);
  out.push('', '## Key points', ...d.keyPoints.map((p) => `- ${p}`));
  for (const s of d.sections) {
    out.push('', `## ${s.title}`);
    if (s.kind === 'steps') s.steps.forEach((st, i) => out.push(`${i + 1}. **${st.label}**: ${st.detail}`));
    else if (s.kind === 'formula') {
      out.push('', '```', s.formula, '```', ...s.symbols.map((x) => `- **${x.symbol}**: ${x.meaning}${x.unit ? ` (${x.unit})` : ''}`));
      if (s.example) out.push('', `*Example:* ${s.example}`);
    } else if (s.kind === 'compare') {
      out.push('', `| | ${s.columns.join(' | ')} |`, `|---|${s.columns.map(() => '---').join('|')}|`, ...s.rows.map((r) => `| **${r.label}** | ${r.cells.join(' | ')} |`));
    } else {
      out.push('', `${s.caption}${s.illustrative ? ' *(Illustrative values.)*' : ''}`, '', ...s.points.map((p) => `- ${p.label}: ${p.value}${s.unit ? ` ${s.unit}` : ''}`));
    }
  }
  if (d.pitfalls.length) out.push('', '## Common mistakes', ...d.pitfalls.map((p) => `- ${p}`));
  const links = [...v.research.sources.map((s) => `- [${s.title}](${s.url}) (Wikipedia)`), ...v.research.videos.map((x) => `- [${x.title}](${x.pageUrl}) (video, Wikimedia Commons${x.license ? `, ${x.license}` : ''})`)];
  if (links.length) out.push('', '## Sources', ...links);
  return out.join('\n');
}

export function saveVisualAsNote(v: SavedVisual): Note {
  return getState().create('notes', { title: v.data.title, body: visualMarkdown(v), subjectId: null, topicName: v.topic, origin: v.origin === 'ai' ? 'ai' : 'offline', provider: v.provider });
}

export function saveVisualMindMap(v: SavedVisual): MindMapRec {
  const nodes = mindNodesFromVisual(v.data, () => newNodeId());
  return getState().create('mindmaps', { title: v.data.mindmap.center, subjectId: null, topicName: v.topic, nodes, origin: v.origin === 'ai' ? 'ai' : 'manual', provider: v.provider });
}

/* ───────── Built-in samples (shown when offline or without AI; clearly labelled, not AI) ───────── */

const research = (topic: string, videoQuery: string): VisualResearch => ({
  sources: [],
  models: [],
  videos: [],
  videoSearches: [{ label: `${videoQuery} explained`, url: youtubeSearchUrl(`${videoQuery} explained`) }, { label: `${topic} animation`, url: youtubeSearchUrl(`${topic} animation`) }],
});

export const SAMPLE_VISUALS: SavedVisual[] = [
  {
    id: 'sample-binary-search',
    topic: 'Binary search',
    level: 'exam',
    createdAt: '2026-12-17T00:00:00.000Z',
    origin: 'sample',
    provider: null,
    research: research('Binary search', 'binary search algorithm'),
    data: {
      title: 'Binary search',
      oneLiner: 'Find a value in a sorted list by halving the search range each step.',
      summary: 'Binary search compares the target with the middle element of a sorted array. If they differ, it throws away the half that cannot contain the target and repeats on the other half. Each step halves the range, so it needs at most about log₂(n) + 1 comparisons.',
      analogy: 'Looking up a word in a dictionary: open the middle, decide which half, and repeat.',
      keyPoints: ['The array must be sorted', 'Each comparison halves the range', 'Time O(log n), extra space O(1) iteratively', 'Watch the loop condition low ≤ high'],
      sections: [
        {
          kind: 'steps',
          title: 'How it runs',
          steps: [
            { label: 'Set the range', detail: 'low = 0 and high = n − 1 cover the whole array.' },
            { label: 'Pick the middle', detail: 'mid = low + (high − low) / 2, which avoids integer overflow.' },
            { label: 'Compare', detail: 'If a[mid] equals the target, return mid.' },
            { label: 'Discard a half', detail: 'If a[mid] < target, set low = mid + 1; otherwise set high = mid − 1.' },
            { label: 'Stop', detail: 'When low > high the target is not in the array.' },
          ],
        },
        {
          kind: 'chart',
          title: 'Worst-case comparisons',
          chartType: 'bar',
          xLabel: 'Array size n',
          yLabel: 'Comparisons',
          unit: '',
          points: [
            { label: '16', value: 5 },
            { label: '256', value: 9 },
            { label: '4K', value: 13 },
            { label: '65K', value: 17 },
            { label: '1M', value: 21 },
          ],
          illustrative: false,
          caption: 'floor(log₂ n) + 1 comparisons: a million items need only 21.',
        },
        {
          kind: 'compare',
          title: 'Linear vs binary search',
          columns: ['Linear search', 'Binary search'],
          rows: [
            { label: 'Needs sorted data', cells: ['No', 'Yes'] },
            { label: 'Worst-case time', cells: ['O(n)', 'O(log n)'] },
            { label: 'Works on linked lists', cells: ['Yes', 'Not efficiently'] },
          ],
        },
      ],
      mindmap: {
        center: 'Binary search',
        branches: [
          { label: 'Requirements', children: ['Sorted array', 'Random access'] },
          { label: 'Steps', children: ['Middle element', 'Compare', 'Halve range'] },
          { label: 'Complexity', children: ['O(log n) time', 'O(1) space'] },
          { label: 'Variants', children: ['Lower bound', 'Upper bound', 'On the answer'] },
        ],
      },
      modelQuery: null,
      videoQuery: 'binary search algorithm',
      pitfalls: ['Using low < high and missing the last element', 'Computing (low + high) / 2 and overflowing', 'Forgetting the array must be sorted'],
    },
  },
  {
    id: 'sample-ohms-law',
    topic: "Ohm's law",
    level: 'exam',
    createdAt: '2026-12-17T00:00:00.000Z',
    origin: 'sample',
    provider: null,
    research: research("Ohm's law", 'ohms law'),
    data: {
      title: "Ohm's law",
      oneLiner: 'The current through a resistor is proportional to the voltage across it.',
      summary: "For an ohmic conductor at constant temperature, voltage V, current I and resistance R are related by V = I × R. Doubling the voltage doubles the current; doubling the resistance halves it. Many devices, such as diodes and lamps, are not ohmic, so the law applies only where R stays constant.",
      analogy: 'Water in a pipe: pressure is voltage, flow is current, and a narrow pipe is resistance.',
      keyPoints: ['V = I × R', 'Linear I–V graph for ohmic conductors', 'Power P = V × I = I²R', 'Holds only at constant temperature'],
      sections: [
        {
          kind: 'formula',
          title: 'The formula',
          formula: 'V = I × R',
          symbols: [
            { symbol: 'V', meaning: 'Potential difference across the resistor', unit: 'volt (V)' },
            { symbol: 'I', meaning: 'Current through the resistor', unit: 'ampere (A)' },
            { symbol: 'R', meaning: 'Resistance', unit: 'ohm (Ω)' },
          ],
          example: 'A 12 V supply across a 4 Ω resistor drives I = 12 / 4 = 3 A, and the resistor dissipates P = 12 × 3 = 36 W.',
        },
        {
          kind: 'chart',
          title: 'Current against voltage (R = 4 Ω)',
          chartType: 'line',
          xLabel: 'Voltage (V)',
          yLabel: 'Current',
          unit: 'A',
          points: [
            { label: '0', value: 0 },
            { label: '4', value: 1 },
            { label: '8', value: 2 },
            { label: '12', value: 3 },
            { label: '16', value: 4 },
          ],
          illustrative: false,
          caption: 'A straight line through the origin; its slope is 1/R.',
        },
      ],
      mindmap: {
        center: "Ohm's law",
        branches: [
          { label: 'Quantities', children: ['Voltage V', 'Current I', 'Resistance R'] },
          { label: 'Uses', children: ['Series circuits', 'Parallel circuits', 'Power'] },
          { label: 'Limits', children: ['Temperature', 'Diodes', 'Lamps'] },
        ],
      },
      modelQuery: 'resistor',
      videoQuery: 'ohms law',
      pitfalls: ['Applying it to diodes or filament lamps', 'Mixing mA and A in calculations'],
    },
  },
];
