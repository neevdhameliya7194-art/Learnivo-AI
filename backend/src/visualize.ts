import { stripHtml, youtubeSearchUrl, type VisualModel, type VisualResearch, type VisualSource, type VisualVideo } from '@learnivo/shared';

/**
 * Free, keyless research for the Visualizer (ADR-272). Each lookup has a short timeout and returns
 * an empty list on any failure, so a slow or unavailable site never blocks the explanation.
 * Wikimedia asks automated clients to identify themselves: a generic app name and the public repo.
 */
const UA = 'LearnivoAI/1.0 (educational app; https://github.com/neevdhameliya7194-art/Learnivo-AI)';
const TIMEOUT_MS = 6000;

async function getJson(url: string, signal?: AbortSignal, timeoutMs = TIMEOUT_MS): Promise<unknown> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeoutMs);
  const onAbort = () => ctl.abort();
  signal?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA, 'Api-User-Agent': UA, Accept: 'application/json' }, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
    signal?.removeEventListener('abort', onAbort);
  }
}

const str = (v: unknown, max = 600) => (typeof v === 'string' ? stripHtml(v).slice(0, max) : '');
const httpsOnly = (u: unknown) => (typeof u === 'string' && /^https:\/\//.test(u) ? u : null);
const rec = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

const NOISE = new Set(['3d', 'to', 'an', 'as', 'on', 'vs', 'by', 'at', 'or', 'it', 'model', 'models', 'animated', 'animation', 'realistic', 'free', 'low', 'poly', 'lowpoly', 'video', 'explained', 'explainer', 'tutorial', 'the', 'and', 'of', 'in', 'how', 'works', 'working', 'what', 'is']);
/** The meaningful words of a search (no "3D", "model", "explained"...), for searching and relevance checks. */
export function keyWords(q: string): string[] {
  return q
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .split(' ')
    .filter((w) => w.length > 1 && !NOISE.has(w));
}
const mentions = (text: string, words: string[]) => {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  return words.some((w) => t.includes(` ${w}`));
};
const matchCount = (text: string, words: string[]) => {
  const t = ` ${text.toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `;
  return words.filter((w) => t.includes(` ${w}`)).length;
};

const MEDIA = /\b(film|novel|album|song|single|band|television|tv series|episode|video game|magazine|musical|soundtrack|play by|short story|poem)\b/i;

/** Up to 3 Wikipedia articles with their opening summary. Links are built from the page key, never copied. */
export async function wikipediaSources(topic: string, signal?: AbortSignal): Promise<VisualSource[]> {
  try {
    // Short limits: these summaries are what the student reads while waiting, so a slow article is skipped, not waited for.
    const search = rec(await getJson(`https://en.wikipedia.org/w/rest.php/v1/search/page?q=${encodeURIComponent(topic)}&limit=6`, signal, 4000));
    const pages = Array.isArray(search.pages) ? search.pages.map(rec) : [];
    const keys = pages.map((p) => (typeof p.key === 'string' ? p.key : '')).filter((k) => k && /^[^/?#]{1,200}$/.test(k));
    const out = await Promise.all(
      keys.map(async (key): Promise<VisualSource | null> => {
        try {
          const s = rec(await getJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(key)}`, signal, 2500));
          if (s.type === 'disambiguation') return null;
          // Skip films, novels, songs and the like that only share the topic's name.
          if (MEDIA.test(str(s.description, 200))) return null;
          const extract = str(s.extract, 900);
          if (!extract) return null;
          return {
            title: str(s.title, 140) || key.replace(/_/g, ' '),
            description: str(s.description, 200),
            extract,
            url: `https://en.wikipedia.org/wiki/${encodeURIComponent(key)}`,
            thumbnail: httpsOnly(rec(s.thumbnail).source),
            site: 'Wikipedia',
          };
        } catch {
          return null;
        }
      }),
    );
    const words = keyWords(topic);
    return out
      .filter((s): s is VisualSource => !!s)
      .filter((s) => !words.length || mentions(`${s.title} ${s.description} ${s.extract.slice(0, 300)}`, words))
      .slice(0, 3);
  } catch {
    return [];
  }
}

/** Up to 3 freely licensed videos from Wikimedia Commons (playable files, with licence and author). */
export async function commonsVideos(query: string, signal?: AbortSignal): Promise<VisualVideo[]> {
  const words = keyWords(query);
  try {
    const url =
      'https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=6' +
      `&gsrsearch=${encodeURIComponent(`filetype:video ${words.join(' ') || query}`)}&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=480`;
    const j = rec(await getJson(url, signal));
    const pages = Object.values(rec(rec(j.query).pages)).map(rec);
    pages.sort((a, b) => Number(a.index ?? 0) - Number(b.index ?? 0));
    const out: VisualVideo[] = [];
    for (const p of pages) {
      const info = rec(Array.isArray(p.imageinfo) ? p.imageinfo[0] : undefined);
      const fileUrl = httpsOnly(info.url);
      const mime = typeof info.mime === 'string' ? info.mime : '';
      if (!fileUrl || !/^video\//.test(mime) || !/^https:\/\/upload\.wikimedia\.org\//.test(fileUrl)) continue;
      const meta = rec(info.extmetadata);
      const title = str(p.title, 200).replace(/^File:/, '').replace(/\.(webm|ogv|ogg|mp4)$/i, '');
      if (words.length && !mentions(`${title} ${str(rec(meta.ImageDescription).value, 400)}`, words)) continue;
      out.push({
        title,
        fileUrl,
        pageUrl: httpsOnly(info.descriptionurl) ?? `https://commons.wikimedia.org/wiki/${encodeURIComponent(String(p.title ?? ''))}`,
        thumbnail: httpsOnly(info.thumburl),
        license: str(rec(meta.LicenseShortName).value, 60) || null,
        author: str(rec(meta.Artist).value, 80) || null,
      });
      if (out.length >= 3) break;
    }
    return out;
  } catch {
    return [];
  }
}

/** Up to 4 ready-made 3D models from Sketchfab's public search, shown in Sketchfab's own embedded viewer. */
export async function sketchfabModels(query: string, signal?: AbortSignal, minMatches = 1): Promise<VisualModel[]> {
  const words = keyWords(query);
  if (words.length < minMatches || !words.length) return [];
  try {
    const j = rec(await getJson(`https://api.sketchfab.com/v3/search?type=models&q=${encodeURIComponent(words.join(' '))}&count=12`, signal));
    const results = Array.isArray(j.results) ? j.results.map(rec) : [];
    const out: (VisualModel & { score: number })[] = [];
    for (const r of results) {
      const uid = typeof r.uid === 'string' && /^[a-f0-9]{32}$/.test(r.uid) ? r.uid : null;
      if (!uid || r.isAgeRestricted === true) continue;
      // Names only: tags are too broad (every car is tagged "engine").
      const score = matchCount(str(r.name, 120), words);
      if (score < Math.min(words.length, Math.max(minMatches, 2))) continue;
      const images = Array.isArray(rec(r.thumbnails).images) ? (rec(r.thumbnails).images as unknown[]).map(rec) : [];
      const thumb = images.filter((i) => Number(i.width) >= 200).sort((a, b) => Number(a.width) - Number(b.width))[0] ?? images[0];
      out.push({
        score,
        uid,
        name: str(r.name, 120) || 'Untitled model',
        author: str(rec(r.user).displayName, 80) || str(rec(r.user).username, 80) || 'Sketchfab creator',
        license: str(rec(r.license).label, 60) || null,
        thumbnail: httpsOnly(thumb?.url),
        pageUrl: `https://sketchfab.com/3d-models/${uid}`,
        embedUrl: `https://sketchfab.com/models/${uid}/embed?autostart=1&ui_theme=dark&dnt=1`,
      });
    }
    // Best name match first ("Realistic Human Heart" before "Full Human Body"); ties keep Sketchfab's order.
    return out
      .map((m, k) => ({ m, k }))
      .sort((a, z) => z.m.score - a.m.score || a.k - z.k)
      .slice(0, 4)
      .map(({ m: { score: _s, ...m } }) => m);
  } catch {
    return [];
  }
}

/** Videos, 3D models and search links for an explanation (sources are fetched before the AI call). */
export async function visualExtras(topic: string, videoQuery: string, modelQuery: string | null, signal?: AbortSignal): Promise<Omit<VisualResearch, 'sources'>> {
  videoQuery = videoQuery.trim() || topic;
  // The AI names a 3D search for physical things; when it gives none, the topic's own words are tried,
  // keeping only models whose name or tags match at least two of them (so abstract topics get none).
  const models = modelQuery ? sketchfabModels(modelQuery, signal) : sketchfabModels(topic, signal, 2);
  const [videos, found] = await Promise.all([commonsVideos(videoQuery, signal), models]);
  const q = videoQuery.trim() || topic;
  const searches = [...new Set([/explain|tutorial|lecture/i.test(q) ? q : `${q} explained`, `${topic} animation`])];
  return { videos, models: found, videoSearches: searches.map((q) => ({ label: q, url: youtubeSearchUrl(q) })) };
}
