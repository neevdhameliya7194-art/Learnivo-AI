/**
 * Freely licensed figures from Wikimedia Commons for biology study packs (ADR-282).
 *
 * Commons is searched for a picture of what a notes section explains. Only files under licences that allow
 * reuse with credit are kept (public domain, CC0, CC BY, CC BY-SA; never NC or ND), and only when the author
 * is known, so every picture can carry its credit. Two vision models must both agree the picture clearly and
 * correctly shows what the section needs, with English labels and no watermark, before it is used.
 */
import fs from 'node:fs';
import path from 'node:path';

const API = 'https://commons.wikimedia.org/w/api.php';
// Wikimedia asks automated clients to name themselves.
const UA = 'LearnivoStudyBuilder/1.0 (free study-notes build script; https://github.com/neevdhameliya7194-art/Learnivo-AI)';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const MAX_BYTES = 450_000;

/** Licences that allow copying with credit. NC (non-commercial) and ND (no derivatives) are never accepted. */
export function freeLicence(name) {
  const n = String(name ?? '').trim();
  if (!n || /\bNC\b|\bND\b|non-?commercial|no-?deriv|fair use|copyrighted/i.test(n)) return false;
  return /^(CC0|Public domain|PD\b|PD-|CC[ -]BY(-SA)?[ -]\d(\.\d)?|CC BY(-SA)? \d(\.\d)?)/i.test(n);
}
const isPublicDomain = (n) => /^(CC0|Public domain|PD\b|PD-)/i.test(String(n ?? ''));
const text = (html) =>
  String(html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&[a-z]+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

async function api(params) {
  const url = `${API}?${new URLSearchParams({ format: 'json', ...params })}`;
  for (let tries = 0; ; tries++) {
    const r = await fetch(url, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) });
    const j = await r.json().catch(() => ({}));
    if (r.ok && !j.error) return j;
    // "Search is too busy" and server errors pass; anything else is a real problem.
    if (tries >= 8 || (!/busy|ratelimit|maxlag/i.test(String(j.error?.code ?? '')) && r.status < 500)) throw new Error(`commons ${r.status} ${j.error?.code ?? ''}`);
    await sleep(15_000 * (tries + 1));
  }
}

/** Freely licensed picture candidates for a search phrase, best first. */
export async function searchCommons(query, limit = 10) {
  const j = await api({
    action: 'query',
    generator: 'search',
    gsrnamespace: '6',
    gsrsearch: `${query} filetype:bitmap|drawing`,
    gsrlimit: String(limit),
    prop: 'imageinfo',
    iiprop: 'url|mime|size|extmetadata',
    iiurlwidth: '900',
    iiextmetadatafilter: 'LicenseShortName|LicenseUrl|Artist|Credit|AttributionRequired',
  });
  const pages = Object.values(j.query?.pages ?? {}).sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
  const out = [];
  for (const p of pages) {
    const i = p.imageinfo?.[0];
    const m = i?.extmetadata ?? {};
    const licence = text(m.LicenseShortName?.value);
    const author = text(m.Artist?.value).slice(0, 90);
    if (!i?.thumburl || !freeLicence(licence)) continue;
    // Translated copies ("Heart diagram-fa.svg", "… pl.svg") have labels in other languages.
    if (/[-_ (](fa|az|pl|es|ca|de|fr|it|pt|ru|uk|ar|he|zh|ja|ko|hu|cs|sk|ro|nl|sv|fi|tr|vi|id|ta|hi|bn|el|bg|sr|hr|sl|lt|lv|et|eu|gl|th|ka|hy|mk|ms|sq|da|nb|no|ast|ur|mr|te|kn|ml|gu|pa)\)?\.(svg|png|jpe?g|gif|webp)$/i.test(String(p.title))) continue;
    if (!author && !isPublicDomain(licence)) continue; // a picture that needs credit must have a known author
    if (!/image\/(png|jpeg|svg\+xml|webp)/.test(i.mime ?? '') || (i.width ?? 0) < 350) continue;
    out.push({
      title: String(p.title).replace(/^File:/, ''),
      thumb: i.thumburl,
      w: i.thumbwidth,
      h: i.thumbheight,
      licence,
      licenceUrl: String(m.LicenseUrl?.value ?? '').startsWith('http') ? m.LicenseUrl.value : '',
      author: author || 'Unknown author (public domain)',
      source: i.descriptionurl,
    });
  }
  return out;
}

/** Downloads a candidate's thumbnail (bounded size); returns its bytes and file type, or null. */
export async function fetchThumb(c) {
  await sleep(1500);
  const r = await fetch(c.thumb, { headers: { 'user-agent': UA }, signal: AbortSignal.timeout(60_000) });
  if (!r.ok) return null;
  const type = r.headers.get('content-type') ?? '';
  const ext = /png/.test(type) ? 'png' : /jpe?g/.test(type) ? 'jpg' : /webp/.test(type) ? 'webp' : null;
  const bytes = Buffer.from(await r.arrayBuffer());
  if (!ext || bytes.length > MAX_BYTES || bytes.length < 2000) return null;
  return { bytes, ext, mime: type.split(';')[0] };
}

/** Saves an accepted picture under mobile/public/study/img and returns the figure record for the pack. */
export function saveFigure(c, img, key, n, caption, alt) {
  const rel = `img/${key}-${n}.${img.ext}`;
  const file = path.join('mobile', 'public', 'study', ...rel.split('/'));
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, img.bytes);
  return { src: `/study/${rel}`, w: c.w, h: c.h, alt, caption, author: c.author, licence: c.licence, licenceUrl: c.licenceUrl, source: c.source };
}
