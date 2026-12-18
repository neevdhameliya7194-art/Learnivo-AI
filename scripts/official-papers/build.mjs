#!/usr/bin/env node
// Builds packages/shared/src/officialJeeData.ts: the index of official NTA JEE (Main) Paper 1 papers.
//
//   node scripts/official-papers/build.mjs <downloadDir>
//
// <downloadDir> must be a folder OUTSIDE the repository: the official PDFs listed in sources.tsv are
// downloaded there from NTA (if not already present) and treated as untrusted input.
//
// What goes into the app: for every question, the byte ranges of its pictures inside NTA's own PDF
// and NTA's final answer. No question text or picture is copied: the app downloads the paper from
// NTA on the student's device and shows the original pictures (ADR-276). Questions whose pictures
// are missing, damaged or not JPEG, or that have no official answer, are left out and reported.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocumentProxy } from 'unpdf';
import { walk } from './pdfwalk.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const repo = resolve(here, '..', '..');
const rawDir = process.argv[2] ? resolve(process.argv[2]) : null;
if (!rawDir || rawDir.startsWith(repo)) {
  console.error('Usage: node scripts/official-papers/build.mjs <downloadDir outside the repository>');
  process.exit(1);
}
mkdirSync(rawDir, { recursive: true });
const sources = readFileSync(join(here, 'sources.tsv'), 'utf8').trim().split(/\r?\n/).map((l) => {
  const [kind, id, title, url] = l.split('\t');
  return { kind, id, title, url };
});

// ---------- download (only what is missing) ----------
for (const s of sources) {
  const file = join(rawDir, `${s.id}.pdf`);
  if (existsSync(file)) continue;
  if (!/^https:\/\/cdnbbsr\.s3waas\.gov\.in\//.test(s.url)) throw new Error(`${s.id}: not an NTA file URL`);
  const res = await fetch(s.url, { headers: { 'user-agent': 'LearnivoPaperIndexer' } });
  if (!res.ok) throw new Error(`${s.id}: HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') throw new Error(`${s.id}: not a PDF`);
  writeFileSync(file, buf);
  console.log(`downloaded ${s.id} (${Math.round(buf.length / 1024)} KB)`);
}

const compact = (s) => s.replace(/\s+/g, '');
const problems = [];

// ---------- answer keys (read by position: question-ID column, then the answer beside it) ----------
async function readKey(file) {
  const pdf = await getDocumentProxy(new Uint8Array(readFileSync(file)));
  const map = new Map();
  let date = null;
  let shift = null;
  for (let p = 1; p <= pdf.numPages; p++) {
    const tc = await (await pdf.getPage(p)).getTextContent();
    const items = tc.items.filter((i) => i.str.trim()).map((i) => ({ x: i.transform[4], y: i.transform[5], s: i.str.trim() }));
    for (let i = 0; i < items.length; i++) {
      const s = items[i].s;
      let m;
      if ((m = /Exam Date\s*:\s*([\d.]+)/.exec(s))) date = m[1];
      else if (s === 'Exam Date :' && items[i + 1]) date = items[i + 1].s;
      if ((m = /Exam Shift\s*:\s*(\w+)/.exec(s))) shift = m[1];
      else if (s === 'Shift :' && items[i + 1]) shift = items[i + 1].s;
    }
    const heads = items.filter((i) => /^question id/i.test(i.s));
    if (!heads.length) continue;
    const qcols = heads.map((i) => i.x);
    const top = Math.max(...heads.map((i) => i.y));
    const rows = new Map();
    for (const it of items) {
      if (it.y >= top - 2) continue;
      const key = [...rows.keys()].find((y) => Math.abs(y - it.y) < 4) ?? it.y;
      if (!rows.has(key)) rows.set(key, []);
      rows.get(key).push(it);
    }
    for (const row of rows.values()) {
      row.sort((a, b) => a.x - b.x);
      let cur = null;
      const put = () => { if (cur) map.set(cur.q, { ans: cur.a.join(' ').trim(), date, shift }); };
      for (const it of row) {
        const m = /^(\d{5,})(?:\s+(.+))?$/.exec(it.s);
        if (m && qcols.some((x) => Math.abs(x - it.x) < 25)) {
          put();
          cur = { q: m[1], a: m[2] ? [m[2]] : [] };
        } else if (cur) cur.a.push(it.s);
      }
      put();
    }
  }
  return map;
}

// "6034213061" | "6911211907, 6911211908" | "22" | "41 or 42" | "38 OR -38" | "Drop" | "Any non -negative Integer"
function interpretAnswer(raw, q) {
  const s = raw.replace(/\s+/g, ' ').trim();
  if (/^drop/i.test(s) || /^bonus/i.test(s)) return 'd';
  if (/any non ?-?negative integer/i.test(s)) return 'a';
  const parts = s.split(/\s*(?:,|\bor\b)\s*/i).filter(Boolean);
  if (q.type === 'MCQ') {
    const idx = parts.map((p) => q.options.findIndex((o) => o.id === p));
    if (!parts.length || idx.some((i) => i < 0)) return null;
    return `o${idx.join(',')}`;
  }
  if (parts.length && parts.every((p) => /^-?\d+$/.test(p))) return `v${parts.join(',')}`;
  return null;
}

// ---------- papers ----------
function readPaper(buf) {
  const toks = walk(buf).flatMap((p) => p.toks);
  let name = null;
  let subject = null;
  let section = null;
  let cur = null;
  const seen = new Map(); // question number -> { en, hi } (English copy first, Hindi second)
  for (let i = 0; i < toks.length; i++) {
    const t = toks[i];
    if (t.t === 'missing' || t.t === 'form') { if (cur) cur.broken = true; continue; }
    if (t.t === 'img') {
      if (!cur) continue;
      const ok = t.dct && buf.readUInt16BE(t.off) === 0xffd8 && buf.readUInt16BE(t.off + t.len - 2) === 0xffd9;
      if (!ok) cur.broken = true;
      const img = [t.off, t.len, t.w, t.h];
      if (cur.mode === 'stem') cur.stem.push(img);
      else if (cur.mode === 'opt') cur.options[cur.options.length - 1].img.push(img);
      continue;
    }
    const c = compact(t.s);
    if (c.includes('@@MISSINGPAGE@@')) { if (cur) cur.broken = true; continue; }
    if (c === 'QuestionPaperName:' && toks[i + 1]?.t === 'text') name = toks[i + 1].s.replace(/\s+/g, ' ');
    let m;
    if ((m = /^(Mathematics|Physics|Chemistry)Section([AB])$/i.exec(c))) { subject = m[1]; section = m[2]; cur = null; continue; }
    if ((m = /^QuestionNumber:(\d+)QuestionId:(\d+)QuestionType:(MCQ|SA)/.exec(c))) {
      const n = Number(m[1]);
      if (!seen.has(n)) seen.set(n, {});
      const slot = seen.get(n);
      const lang = slot.en ? 'hi' : 'en';
      if (slot[lang]) { cur = null; continue; }
      cur = { n, id: m[2], type: m[3], subject, section, stem: [], options: [], mode: 'stem', broken: false };
      slot[lang] = cur;
      continue;
    }
    if (!cur) continue;
    if (c === 'Options:') { cur.mode = 'opt-wait'; continue; }
    if ((cur.mode === 'opt-wait' || cur.mode === 'opt') && (m = /^(\d{5,})\.$/.exec(c))) { cur.options.push({ id: m[1], img: [] }); cur.mode = 'opt'; continue; }
    if (cur.type === 'SA' && /^ResponseType:|^PossibleAnswers:|^AnswersType:/.test(c)) cur.mode = 'meta';
  }
  return { name, questions: [...seen.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v) };
}

const b36 = (n) => n.toString(36);
const encImgs = (imgs) => imgs.map((im) => im.map(b36).join('.')).join('+');
const encSide = (q) => [encImgs(q.stem), ...q.options.map((o) => encImgs(o.img))].join('/');
const SUBJ = { Mathematics: 'M', Physics: 'P', Chemistry: 'C' };
const MONTHS = { Jan: '01', Apr: '04' };

const keys = new Map();
const keySources = sources.filter((s) => s.kind === 'key');
for (const k of keySources) for (const [q, v] of await readKey(join(rawDir, `${k.id}.pdf`))) keys.set(q, { ...v, key: k });

const papers = [];
const data = {};
for (const src of sources.filter((s) => s.kind === 'paper')) {
  const buf = readFileSync(join(rawDir, `${src.id}.pdf`));
  const sha256 = createHash('sha256').update(buf).digest('hex');
  const parsed = readPaper(buf);
  const lines = [];
  const counts = { M: 0, P: 0, C: 0 };
  let keyUsed = null;
  let hindi = false;
  const dm = /(\d+)\w* (Jan|Apr) (\d{4}) Shift (\d)/.exec(src.title);
  const date = `${dm[3]}-${MONTHS[dm[2]]}-${dm[1].padStart(2, '0')}`;
  const keyDate = `${dm[1].padStart(2, '0')}.${MONTHS[dm[2]]}.${dm[3]}`;
  const keyShift = dm[4] === '1' ? 'First' : 'Second';
  for (const { en: q, hi } of parsed.questions) {
    if (!q) continue;
    const issues = [];
    if (q.broken) issues.push('damaged or non-JPEG picture');
    if (!q.stem.length) issues.push('no question picture (text-only question)');
    if (q.type === 'MCQ' && (q.options.length !== 4 || q.options.some((o) => !o.img.length))) issues.push('options are not 4 pictures');
    const k = keys.get(q.id);
    if (!k) issues.push('no official answer');
    else if (k.date !== keyDate || k.shift !== keyShift) issues.push(`answer key is for ${k.date} ${k.shift}`);
    const ans = k ? interpretAnswer(k.ans, q) : null;
    if (k && !ans) issues.push(`answer not understood: ${k.ans}`);
    if (issues.length) { problems.push(`${src.id} Q${q.n} (${q.id}): ${issues.join('; ')}`); continue; }
    keyUsed = k.key;
    const hiOk = hi && !hi.broken && hi.id === q.id && hi.stem.length && hi.options.map((o) => o.id).join() === q.options.map((o) => o.id).join() && hi.options.every((o) => o.img.length);
    if (hiOk) hindi = true;
    counts[SUBJ[q.subject]]++;
    lines.push([q.n, q.id, SUBJ[q.subject], q.section, q.type === 'MCQ' ? 'm' : 'n', ans, encSide(q), hiOk ? encSide(hi) : ''].join(';'));
  }
  if (!lines.length) { problems.push(`${src.id}: no usable questions`); continue; }
  data[src.id] = lines.join('\n');
  papers.push({
    id: src.id,
    exam: 'jee',
    date,
    shift: Number(dm[4]),
    session: dm[2] === 'Jan' ? 1 : 2,
    ntaName: parsed.name,
    url: src.url,
    size: buf.length,
    sha256,
    total: parsed.questions.length,
    usable: lines.length,
    bySubject: { Mathematics: counts.M, Physics: counts.P, Chemistry: counts.C },
    hindi,
    key: { title: keyUsed.title, url: keyUsed.url },
  });
  console.log(`${src.id}: ${lines.length}/${parsed.questions.length} questions${hindi ? ', with Hindi' : ''}`);
}

const out = `// GENERATED by scripts/official-papers/build.mjs from NTA's official files. Do not edit by hand.
// Index only: picture byte ranges inside NTA's own PDFs and NTA's final answers (ADR-276).
// Question line: n;questionId;subject(M/P/C);section;type(m/n);answer;english;hindi
//   answer: o<index[,index]> | v<value[,value]> | d (dropped by NTA) | a (any non-negative integer)
//   side: stem/option1/option2/option3/option4, each picture offset.length.width.height in base 36, joined by +
import type { OfficialPaperMeta } from './officialPapers';

export const OFFICIAL_PAPER_LIST: readonly OfficialPaperMeta[] = ${JSON.stringify(papers, null, 2)};

export const OFFICIAL_PAPER_DATA: Readonly<Record<string, string>> = ${JSON.stringify(data, null, 1)};
`;
writeFileSync(join(repo, 'packages', 'shared', 'src', 'officialJeeData.ts'), out);
console.log(`wrote officialJeeData.ts: ${papers.length} papers, ${papers.reduce((s, p) => s + p.usable, 0)} questions, ${Math.round(out.length / 1024)} KB`);
console.log(`left out (${problems.length}):\n${problems.join('\n')}`);
