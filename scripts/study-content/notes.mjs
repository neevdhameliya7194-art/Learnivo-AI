#!/usr/bin/env node
// Writes Learnivo's own chapter study packs (ADR-280): short notes, a formula sheet, flashcards and
// exam traps for every JEE / NEET chapter in pyqSyllabus.
//
//   node --experimental-strip-types scripts/study-content/notes.mjs <cacheDir> [--write] [--only=<chapterId,...>]
//
// One free model drafts a pack; a second, different model checks every point, formula, card and trap
// and anything it calls wrong or doubtful is dropped. Packs are original writing (never copied from a
// book or another app) and are labelled in the app as AI-written and checked.
// --write turns the cache into mobile/public/study/<chapterId>.json plus an index.
import { fetchThumb, saveFigure, searchCommons } from './commons.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { BOARD_CHAPTERS, BOARD_SUBJECT_NAMES } from '../../packages/shared/src/board.ts';
import { PYQ_CHAPTERS, PYQ_SUBJECT_LABEL } from '../../packages/shared/src/pyqSyllabus.ts';
import { ncertLinks } from '../../packages/shared/src/pyqStudy.ts';
import { pyqItems } from '../../packages/shared/src/pyqBank.ts';
import { describeDiagram, parseStudyDiagram } from '../../packages/shared/src/studyDiagram.ts';
import { BOARD_NCERT } from './board-ncert.mjs';

const DIR = process.argv[2];
if (!DIR) throw new Error('usage: notes.mjs <cacheDir> [--write] [--only=ids]');
const arg = (k) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || '').slice(k.length + 3);
const WRITE = process.argv.includes('--write');
const FIGURES = process.argv.includes('--figures');
const ONLY = arg('only') ? new Set(arg('only').split(',')) : null;
const REDO = process.argv.includes('--redo');
/** Adds checked diagrams to packs that are already written, without rewriting their notes (ADR-281). */
const DIAGRAMS = process.argv.includes('--diagrams');
fs.mkdirSync(DIR, { recursive: true });
const CACHE = path.join(DIR, 'packs.json');
const cache = fs.existsSync(CACHE) ? JSON.parse(fs.readFileSync(CACHE, 'utf8')) : {};
const save = () => fs.writeFileSync(CACHE, JSON.stringify(cache, null, 1));
const vars = fs.readFileSync('backend/.dev.vars', 'utf8');
const env = (k) => (vars.match(new RegExp(`^${k}=(.*)$`, 'm')) || [])[1]?.trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const EXAM = { 'jee-main': 'JEE Main', 'jee-adv': 'JEE Advanced', neet: 'NEET' };
// Every chapter: JEE / NEET chapters (Class 11–12) and the CBSE board chapters of Class 8–10.
const ALL = [
  ...PYQ_CHAPTERS.flatMap((c) =>
    c.exams.map((exam) => ({ key: `${exam}/${c.id}`, exam, id: c.id, name: c.name, subject: PYQ_SUBJECT_LABEL[c.subject], cls: c.cls, unit: c.unit, topics: c.topics, bio: c.subject === 'zoology' || c.subject === 'botany', audience: `Class ${c.cls} students preparing for ${EXAM[exam]}` })),
  ),
  ...BOARD_CHAPTERS.filter((c) => c.cls <= 10).map((c) => ({ key: c.id, exam: null, id: c.id, name: c.name, subject: BOARD_SUBJECT_NAMES[c.subject], cls: c.cls, unit: '', topics: [], bio: false, audience: `Class ${c.cls} students (CBSE, current NCERT book) preparing for school and board exams; keep the language simple` })),
];
const isBio = (c) => c.bio;
// The NCERT chapter(s) behind each chapter, and their real section headings (ncert-headings.mjs), so the
// writer covers what the current book covers and nothing it has dropped.
const HEADINGS = fs.existsSync(path.join(DIR, 'headings.json')) ? JSON.parse(fs.readFileSync(path.join(DIR, 'headings.json'), 'utf8')) : {};
export const ncertCodes = (id) => [...new Set([...ncertLinks(id).map((l) => l.url.match(/\/([a-z]+\d+)\.pdf$/)?.[1]).filter(Boolean), ...(BOARD_NCERT[id] ?? [])])];
const bookOutline = (id) => {
  const seen = new Set();
  return ncertCodes(id)
    .flatMap((k) => HEADINGS[k]?.headings ?? [])
    .filter((h) => !seen.has(h.toLowerCase()) && seen.add(h.toLowerCase()));
};

// ---------- model calls ----------
const GEMINI = { url: 'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions', key: env('GEMINI_API_KEY') };
const GROQ = { url: 'https://api.groq.com/openai/v1/chat/completions', key: env('GROQ_API_KEY') };
const WRITERS = (arg('model') || 'gemini-3.5-flash,gemini-3.5-flash-lite,gemini-3.1-flash-lite,gemini-2.5-flash-lite').split(',');
/** Fact-checkers: every batch is read by two different ones, taken from whichever still have free allowance. "or:" = OpenRouter. */
const CHECKERS = (arg('checker') || 'openai/gpt-oss-120b,qwen/qwen3.8-27b,openai/gpt-oss-20b,or:z-ai/glm-5.3:free,or:nvidia/nemotron-3-ultra-550b-a55b:free').split(',');
const OPENROUTER = { url: 'https://openrouter.ai/api/v1/chat/completions', key: env('OPENROUTER_API_KEY') };
const checkerCall = (id) => (id.startsWith('or:') ? [OPENROUTER, id.slice(3)] : [GROQ, id]);
const restUntil = {};
if (!GEMINI.key || !GROQ.key) throw new Error('Need GEMINI_API_KEY and GROQ_API_KEY in backend/.dev.vars');

/**
 * Has the batch read by two different checkers and returns the ids either one flagged. A checker that runs out of
 * free allowance rests until the time its provider gives (or a safe default) and the next one takes over.
 */
async function checkTwice(text) {
  const bad = new Map();
  const used = new Set();
  let fails = 0;
  while (used.size < 2) {
    const id = CHECKERS.find((m) => !used.has(m) && (restUntil[m] ?? 0) <= Date.now() && (!m.startsWith('or:') || OPENROUTER.key));
    if (!id) {
      await sleep(60_000);
      continue;
    }
    const [p, model] = checkerCall(id);
    try {
      const verdict = await chat(p, model, CHECK_SYSTEM, text, 3000);
      for (const x of Array.isArray(verdict.bad) ? verdict.bad : []) bad.set(String(x?.id ?? ''), String(x?.why ?? '').slice(0, 200));
      used.add(id);
      await sleep(id.startsWith('or:') ? 4000 : 15_000);
    } catch (e) {
      const msg = String(e.message);
      const wait = /try again in (?:(\d+)h)?(?:(\d+)m)?(?:([\d.]+)s)?/.exec(msg);
      const ms = wait ? ((Number(wait[1] ?? 0) * 60 + Number(wait[2] ?? 0)) * 60 + Number(wait[3] ?? 0)) * 1000 + 5000 : 0;
      if (/ 429/.test(msg)) restUntil[id] = Date.now() + (ms || (id.startsWith('or:') ? 3 * 3600_000 : 10 * 60_000));
      else if (/ 5\d\d /.test(msg)) restUntil[id] = Date.now() + 2 * 60_000;
      // The provider refusing the request itself (400/404) repeats on every try, so that checker sits out an hour; it is not the chapter's fault.
      else if (/ 40[04] /.test(msg)) restUntil[id] = Date.now() + 3600_000;
      else if (++fails > 6) throw e; // e.g. unreadable JSON several times over
      else restUntil[id] = Date.now() + 60_000;
    }
  }
  return bad;
}

/** Asks a vision model whether a picture is right for a notes section; returns {ok, why, alt}. */
const VISION = [
  [GEMINI, 'gemini-3.1-flash-lite'],
  [GROQ, 'qwen/qwen3.8-27b'],
  [OPENROUTER, 'nvidia/nemotron-3.5-super-vl:free'],
];
async function visionCheck(prompt, img) {
  const url = `data:${img.mime};base64,${img.bytes.toString('base64')}`;
  const votes = [];
  for (const [p, model] of VISION) {
    if (votes.length === 2 || !p.key || (restUntil[model] ?? 0) > Date.now()) continue;
    try {
      const r = await fetch(p.url, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${p.key}` },
        body: JSON.stringify({ model, temperature: 0, max_tokens: 700, response_format: { type: 'json_object' }, messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url } }] }] }),
        signal: AbortSignal.timeout(120_000),
      });
      if (r.status === 429) restUntil[model] = Date.now() + 10 * 60_000;
      if (!r.ok) continue;
      const j = await r.json();
      const v = JSON.parse(String(j.choices?.[0]?.message?.content ?? '{}').replace(/^```(json)?|```$/g, ''));
      votes.push({ ok: v.ok === true, why: String(v.why ?? '').slice(0, 200), alt: String(v.alt ?? '').slice(0, 220) });
      if (!votes.at(-1).ok) break; // one "no" is enough to drop it
      await sleep(3000);
    } catch {
      // try the next model
    }
  }
  return votes.length === 2 && votes.every((v) => v.ok) ? { ok: true, alt: votes[0].alt || votes[1].alt } : { ok: false, why: votes.find((v) => !v.ok)?.why ?? 'not enough checkers answered' };
}

async function chat(p, model, system, user, maxTokens) {
  // A dropped connection or a timeout is retried here, so it never costs the rest of the chapter.
  let r;
  for (let tries = 0; ; tries++) {
    try {
      r = await post(p, model, system, user, maxTokens);
      if (r.status < 500 || tries >= 5) break;
    } catch (e) {
      if (tries >= 7) throw e;
    }
    await sleep(Math.min(120_000, 10_000 * 2 ** tries));
  }
  return readReply(r, model);
}

function post(p, model, system, user, maxTokens) {
  return fetch(p.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${p.key}` },
    body: JSON.stringify({ model, temperature: 0.2, max_tokens: maxTokens, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] }),
    signal: AbortSignal.timeout(180_000),
  });
}

async function readReply(r, model) {
  if (!r.ok) throw new Error(`${model} ${r.status} ${(await r.text()).replace(/org_\w+/g, 'org').slice(0, 400)}`);
  const j = await r.json();
  const text = j.choices?.[0]?.message?.content ?? '';
  if (process.env.DEBUG_RAW) { fs.writeFileSync(process.env.DEBUG_RAW + '/' + model.replace(/\W/g, '_') + '-' + Date.now() + '.txt', JSON.stringify({ finish: j.choices?.[0]?.finish_reason, usage: j.usage }) + '\n' + text); }
  const raw = text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1).replace(/\\([\s\S])/g, (m, ch) => ('"\\/bfnrtu'.includes(ch) ? m : '\\\\' + ch));
  return JSON.parse(raw);
}

const WRITE_SYSTEM = `You write detailed, exam-focused study notes for Indian students preparing for JEE and NEET.
Write it yourself in your own words: never copy text from NCERT, a coaching module or any book.
Use Markdown inside strings; ALWAYS put every formula, symbol, number with a power or unit, and chemical formula with sub/superscripts inside $...$ (inline LaTeX) — in points, notes, flashcards, traps and tips alike. Each point is one complete idea in one to three lines: state the law or concept, what each symbol means, its conditions and units, and why it matters. Cover the theory fully, not just headlines: definitions, laws, derivation steps that exams ask (key steps only), graphs (what is plotted and its slope or intercept), special cases, standard examples and exceptions.
Be strictly correct; leave out anything you are not sure of. Use SI units and state conditions where a result needs them.
Reply with JSON only.`;

// How each exam asks this chapter, so the same chapter gets a different pack per exam.
const EXAM_FOCUS = {
  'jee-main': 'JEE Main (NTA): single-correct MCQs and integer/numerical answers, solved fast. Stress formulas, standard results, shortcut relations, units and the sub-topics NTA repeats. Flashcards: quick formula and concept recall.',
  'jee-adv': 'JEE Advanced (IIT): multi-concept, multiple-correct and matching questions. Go deeper than NCERT where JEE Advanced does: derivations in one line, limiting cases, graphs, sign conventions, special cases and exceptions. Flashcards: "what happens if…" and conceptual traps, not plain definitions. Include 1–2 sections on the harder topics JEE Advanced asks beyond JEE Main (for example: parallel and consecutive reactions, derivations, unusual graphs, multi-step mechanisms — whatever fits this chapter), with their formulas.',
  neet: 'NEET (NTA): NCERT line by line. Stress exact NCERT facts, terms, examples, exceptions, diagram labels, sequences and numbers worth memorising; numericals are simple and direct. Flashcards: one crisp NCERT fact each; include assertion–reason style traps.',
};
function pyqHot(c) {
  if (c.exam !== 'jee-main') return '';
  const n = new Map();
  for (const q of pyqItems('jee-main')) if (q.official && q.chapter === c.id && q.topic >= 0) n.set(q.topic, (n.get(q.topic) ?? 0) + 1);
  const top = [...n.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  return top.length ? `\nMost asked in the official JEE Main 2025–26 papers: ${top.map(([t, k]) => `${c.topics[t]} (${k} Qs)`).join(', ')}. Give these the most space.` : '';
}

function isBioLike(c) {
  return isBio(c) || (/Science/.test(c.subject) && /micro|health|life|cell|tissue|organism|reproduc|heredity|control|diversity|food|crop|natural/i.test(c.name));
}
function promptHead(c) {
  return `Chapter: "${c.name}" (${c.subject}, Class ${c.cls}${c.unit ? `, unit ${c.unit}` : ''}). For: ${c.audience}.${c.exam ? `\nWrite it ONLY for this exam. ${EXAM_FOCUS[c.exam]}${pyqHot(c)}` : ''}${bookOutline(c.id).length ? `
The CURRENT NCERT book's sections for this chapter are:
${bookOutline(c.id).map((h) => `  ${h}`).join('\n')}
Follow these sections closely. Do not add topics the current book does not teach (older editions had more).` : ''}`;
}
function outlinePrompt(c) {
  return `${promptHead(c)}
${c.topics.length ? `Main topics: ${c.topics.join('; ')}.` : ''}
List EVERY sub-topic of this chapter that this exam needs, in teaching order, so that notes on them would leave nothing important out (usually 8-14). Each is a short plain-words title.
Return JSON: { "topics": ["...", ...] }`;
}
function formulasPrompt(c) {
  return `${promptHead(c)}
List EVERY formula, equation, reaction, standard result, constant and shortcut relation of this chapter that this exam uses, none left out (usually 15-35; fewer only if the chapter truly has fewer).
Return JSON: { "formulas": [ { "name": "what it is", "tex": "LaTeX without $", "note": "what the symbols mean, units, when it applies" } ] }`;
}
/** The topics to write notes on, in groups so each request has room for full detail. */
function topicGroups(c, outline) {
  const t = outline.length >= 4 ? outline : c.topics.length ? c.topics : bookOutline(c.id);
  if (t.length < 2) return [null];
  const size = 4;
  const n = Math.ceil(t.length / size);
  return Array.from({ length: n }, (_, i) => t.slice(i * size, (i + 1) * size)).filter((g) => g.length);
}
function notesPrompt(c, group) {
  return `${promptHead(c)}
${group ? `Write detailed notes for ONLY these topics of the chapter: ${group.join('; ')}. Give each topic its own section (split a big topic into two sections).` : 'Write detailed notes covering the whole chapter as taught in the current NCERT book, in 6-10 sections.'}
For each section write 6-10 points. Include every definition, law and theory, each important formula with what its symbols mean and its units, the key steps of derivations the exam asks, graphs (what is plotted, slope, intercept, shape), special and limiting cases, standard examples and exceptions. Nothing important may be missing.
Where numericals are asked from a topic, add one worked example: the question, then the solution in 2-4 steps with the answer and unit.
Return JSON:
{ "sections": [ { "title": "the topic (plain words, no LaTeX)", "points": ["a detailed note", ...], "example": "optional worked example" } ] }`;
}
function extrasPrompt(c) {
  return `${promptHead(c)}
${c.topics.length ? `Topics: ${c.topics.join('; ')}.` : ''}
Return JSON:
{
 "overview": "2 sentences: what the chapter is about and why it matters in the exam",
 "flashcards": [ { "front": "a question or term", "back": "the short answer" } ],   // 20-25 cards testing recall of the most asked facts, formulas and concepts across ALL the topics
 "traps": ["a common mistake students make, and the right idea"],   // 5-8
 "tips": ["what the exam tends to ask from this chapter"],   // 3-5
 "mindmap": { "label": "chapter name", "children": [ { "label": "main idea (2-5 words)", "note": "optional one line", "children": [ { "label": "...", "children": [] } ] } ] }   // 4-7 branches, 18-40 nodes in all, at most 3 levels below the root; short labels
}`;
}

const CHECK_SYSTEM = `You are a strict subject expert checking revision material for JEE/NEET students.
Mark an item bad if any part of it is factually wrong, misleading, missing a needed condition, has a wrong formula, sign, unit or exponent, or a flashcard back that does not answer its front.
Do not mark items for style. Reply with JSON only.`;

function checkPrompt(c, pack) {
  const list = [];
  pack.sections.forEach((s, i) => s.points.forEach((p, j) => list.push([`P${i}.${j}`, `${s.title}: ${p}`])));
  pack.sections.forEach((s, i) => s.example && list.push([`E${i}`, `Worked example (${s.title}): ${s.example}`]));
  pack.formulas.forEach((f, i) => list.push([`F${i}`, `${f.name}: $${f.tex}$ — ${f.note}`]));
  pack.flashcards.forEach((f, i) => list.push([`C${i}`, `Q: ${f.front} | A: ${f.back}`]));
  pack.traps.forEach((t, i) => list.push([`T${i}`, t]));
  pack.tips.forEach((t, i) => list.push([`H${i}`, t]));
  pack.mind.forEach((n, i) => i > 0 && list.push([`M${i}`, `${n.path}${n.note ? ` — ${n.note}` : ''}`]));
  const head = `Chapter: ${c.name} (${c.subject}, Class ${c.cls}${c.exam ? `, for ${EXAM[c.exam]}` : ''}). Check every item (M items are mind-map branches written as a path; E items are worked examples, bad if any step or the answer is wrong):\n`;
  const tail = '\n\nReturn {"bad": [{"id": "P0.1", "why": "..."}]} listing only the items that are wrong or doubtful (empty list if all are right).';
  const chunks = [];
  for (let i = 0; i < list.length; i += 15) chunks.push(head + list.slice(i, i + 15).map(([id, t]) => `${id}: ${t}`).join('\n') + tail);
  return {
    chunks,
    ids: list.map((x) => x[0]),
    text: `Chapter: ${c.name} (${c.subject}, Class ${c.cls}${c.exam ? `, for ${EXAM[c.exam]}` : ''}). Check every item (M items are mind-map branches written as a path):\n${list.map(([id, t]) => `${id}: ${t}`).join('\n')}\n\nReturn {"bad": [{"id": "P0.1", "why": "..."}]} listing only the items that are wrong or doubtful (empty list if all are right).`,
  };
}

// ---------- diagrams ----------
function diagramsPrompt(c, pack) {
  const secs = pack.sections.map((s, i) => `S${i}: ${s.title} — ${s.points.slice(0, 3).map((p) => p.slice(0, 150)).join(' | ')}`).join('\n');
  return `${promptHead(c)}
These are the sections of the notes already written for this chapter:
${secs}

Choose the 3 to 7 sections where a diagram would most help a student understand or remember (graphs that exams ask about, energy diagrams, the order of steps in a process or mechanism). At most one diagram per section; skip sections where a picture adds nothing.
The app draws each diagram itself from what you give, in one of three kinds:
1. "plot": a graph of up to 3 curves y = f(x). Write each curve as an equation in x only, using numbers, + - * / ^, brackets and exp, ln, log (base 10), sqrt, sin, cos. Always write * for multiplication. x is whatever the x axis is (time, 1/T, concentration...). Use simple illustrative constants (say so in the caption) and a range where the curves are defined. Optional "marks": up to 3 dashed vertical lines at an x value with a short label (e.g. the half-life).
   {"section": 2, "kind": "plot", "title": "...", "xLabel": "time t (s)", "yLabel": "[A]", "xMin": 0, "xMax": 10, "curves": [{"label": "first order", "expr": "1*exp(-0.3*x)"}], "marks": [{"x": 2.31, "label": "t_{1/2}"}], "caption": "..."}
2. "energy": a potential energy profile. Levels on a 0-100 scale: reactants, the transition-state peak, products, and optionally a lower catalysed peak.
   {"section": 5, "kind": "energy", "title": "...", "reactants": 40, "peak": 85, "products": 15, "catalystPeak": 60, "reactantsLabel": "Reactants", "productsLabel": "Products", "caption": "..."}
3. "flow": 2 to 6 short steps (under 70 characters each) of a process, mechanism or cycle, in order; "cycle": true when the last step leads back to the first.
   {"section": 7, "kind": "flow", "title": "...", "steps": ["...", "..."], "cycle": false, "caption": "..."}
Captions: one or two sentences saying what the student should notice. Labels are plain text (use _ for subscripts, e.g. [A]_t, E_a). Everything must be correct for ${c.exam ? EXAM[c.exam] : 'the board exam'}.
Return {"diagrams": [...]}.`;
}

const DIAGRAM_CHECK = `Each item describes a diagram that will be drawn exactly as described, next to the named section of the notes.
Mark an item bad if the graph's equation, shape, axes, marked values, the energy levels or the steps are wrong or misleading for the concept, or the caption is wrong (for example a zero-order [A]-t graph that is not a straight line, a first-order half-life mark at the wrong time, or a catalyst that changes the energy of reactants or products).
Illustrative constants are fine when the caption says so.`;

const checked = (text) => checkTwice(text);

// ---------- repair ----------
/** Wraps bare LaTeX (a model forgot the $...$) so it renders as maths instead of raw code. */
export function wrapBareLatex(text) {
  if (typeof text !== 'string' || !text) return text;
  const LATEX = /\\[a-zA-Z]+|[\^_]\{|[\^_]-?[A-Za-z0-9]/;
  const tidy = (m) => m.replace(/([\^_])(-?\d+)(?![\d}])/g, '$1{$2}');
  const JOIN = /^[\d.,+\-=×*/()<>]+$/;
  // Only outside existing $...$ spans.
  return text.split(/(\$[^$]*\$)/).map((part) => {
    if (part.startsWith('$')) return part;
    const t = part.split(/(\s+)/);
    const latexy = t.map((x) => LATEX.test(x));
    const out = [];
    for (let i = 0; i < t.length; i++) {
      if (!latexy[i]) { out.push(t[i]); continue; }
      let j = i;
      // grow over spaces / plain numbers and operators that sit between LaTeX tokens
      while (j + 2 < t.length && (latexy[j + 2] || (JOIN.test(t[j + 2]) && j + 4 < t.length && latexy[j + 4]))) j += 2;
      // pull a leading number/operator into the formula, e.g. "1.38 \times"
      if (out.length >= 2 && JOIN.test(out[out.length - 2]) && /^\s+$/.test(out[out.length - 1])) {
        const sp = out.pop(); const num = out.pop();
        out.push('$' + tidy(num + sp + t.slice(i, j + 1).join('')) + '$');
      } else out.push('$' + tidy(t.slice(i, j + 1).join('')) + '$');
      i = j;
    }
    return out.join('');
  }).join('');
}

// ---------- validation ----------
// A model that writes \\times unescaped in JSON gets a TAB + 'imes' after parsing; put the backslash back.
const unescapeTex = (v) =>
  v
    .replace(/\t(?=[a-z])/g, '\\t')
    .replace(/\f(?=[a-z])/g, '\\f')
    .replace(/\x08(?=[a-z])/g, '\\b')
    .replace(/\r(?=[a-z])/g, '\\r')
    .replace(/\n(?=(u|eq|abla|ot|i|e)\b)/g, '\\n')
    .replace(/\x0b(?=[a-z])/g, '\\v');
const str = (v, max) => (typeof v === 'string' ? unescapeTex(v).replace(/\s+/g, ' ').trim().slice(0, max) : '');
const balanced = (s) => (s.match(/(?<!\\)\$/g) || []).length % 2 === 0;
// A topic the writer split across two requests comes back as "X Part 1" and "X Part 2": show it as one section.
function mergeParts(sections) {
  const out = [];
  for (const s of sections) {
    const base = s.title.replace(/[\s:,(–-]*part\s*\d+\)?$/i, '').trim();
    const prev = out.find((o) => o.title === base);
    if (prev) {
      prev.points = [...prev.points, ...s.points].slice(0, 14);
      if (!prev.example && s.example) prev.example = s.example;
      if (!prev.diagram && s.diagram) prev.diagram = s.diagram;
      if (!prev.figure && s.figure) prev.figure = s.figure;
    } else out.push({ ...s, title: base, points: [...s.points] });
  }
  return out;
}

function clean(raw) {
  const sections = (Array.isArray(raw.sections) ? raw.sections : [])
    .map((s) => {
      const example = str(s?.example, 700);
      return { title: str(s?.title, 80), points: (Array.isArray(s?.points) ? s.points : []).map((p) => str(p, 600)).filter((p) => p && balanced(p)).slice(0, 12), ...(example && balanced(example) ? { example } : {}) };
    })
    .filter((s) => s.title && s.points.length)
    .slice(0, 16);
  const formulas = (Array.isArray(raw.formulas) ? raw.formulas : [])
    .map((f) => ({ name: str(f?.name, 100), tex: str(f?.tex, 300).replace(/^\$+|\$+$/g, ''), note: str(f?.note, 300) }))
    .filter((f) => f.name && f.tex && !f.tex.includes('$'))
    .slice(0, 38);
  const seen = new Set();
  const flashcards = (Array.isArray(raw.flashcards) ? raw.flashcards : [])
    .map((f) => ({ front: str(f?.front, 240), back: str(f?.back, 400) }))
    .filter((f) => f.front && f.back && f.front !== f.back && balanced(f.front) && balanced(f.back) && !seen.has(f.front.toLowerCase()) && seen.add(f.front.toLowerCase()))
    .slice(0, 28);
  const list = (v, n) => (Array.isArray(v) ? v : []).map((t) => str(t, 300)).filter((t) => t && balanced(t)).slice(0, n);
  const mind = [];
  const walk = (n, parent, depth, path) => {
    if (!n || typeof n !== 'object' || mind.length >= 45 || depth > 3) return;
    const label = str(n.label, 80);
    if (!label) return;
    const id = `n${mind.length}`;
    const p = path ? `${path} > ${label}` : label;
    mind.push({ id, label, note: str(n.note, 160) || undefined, parentId: parent, path: p });
    for (const ch of Array.isArray(n.children) ? n.children : []) walk(ch, id, depth + 1, p);
  };
  walk(raw.mindmap, null, 0, '');
  return { overview: str(raw.overview, 400), sections, formulas, flashcards, traps: list(raw.traps, 8), tips: list(raw.tips, 5), mind };
}
function dropBad(pack, bad) {
  const out = structuredClone(pack);
  const has = (id) => bad.has(id);
  out.sections = out.sections.map((s, i) => {
    const { example, ...rest } = s;
    return { ...rest, points: s.points.filter((_, j) => !has(`P${i}.${j}`)), ...(example && !has(`E${i}`) ? { example } : {}) };
  }).filter((s) => s.points.length);
  out.formulas = out.formulas.filter((_, i) => !has(`F${i}`));
  out.flashcards = out.flashcards.filter((_, i) => !has(`C${i}`));
  out.traps = out.traps.filter((_, i) => !has(`T${i}`));
  out.tips = out.tips.filter((_, i) => !has(`H${i}`));
  const gone = new Set(out.mind.filter((n, i) => i > 0 && has(`M${i}`)).map((n) => n.id));
  out.mind = out.mind.filter((n) => {
    if (n.parentId && gone.has(n.parentId)) gone.add(n.id);
    return !gone.has(n.id);
  });
  return out;
}

// ---------- run ----------
// --exam=jee-main,neet keeps only those exams' chapters; --max=N writes at most N new chapters this run.
const EXAMS = arg('exam') ? new Set(arg('exam').split(',')) : null;
const MAX = Number(arg('max') || Infinity);
const chapters = ALL.filter((c) => (!ONLY || ONLY.has(c.id) || ONLY.has(c.key)) && (!EXAMS || EXAMS.has(c.exam)));
let written = 0;
if (process.argv.includes('--status')) {
  const bio = chapters.filter(isBioLike);
  console.log(JSON.stringify({ total: chapters.length, checked: chapters.filter((c) => cache[c.key]?.checked).length, diagrams: chapters.filter((c) => cache[c.key]?.diagramsDone).length, bio: bio.length, figures: bio.filter((c) => cache[c.key]?.figuresDone).length }));
  process.exit(0);
}
if (DIAGRAMS) {
  for (const c of chapters) {
    const pack = cache[c.key];
    if (!pack?.checked || (pack.diagramsDone && !REDO)) continue;
    for (let attempt = 0; attempt < 6; attempt++) {
      const model = WRITERS.find((m) => (restUntil[m] ?? 0) <= Date.now());
      if (!model) {
        await sleep(30_000);
        continue;
      }
      try {
        const out = await chat(GEMINI, model, WRITE_SYSTEM, diagramsPrompt(c, pack), 8000);
        const used = new Set();
        const list = (Array.isArray(out.diagrams) ? out.diagrams : [])
          .map((d) => ({ section: Number(d?.section), d: parseStudyDiagram(d) }))
          .filter((x) => Number.isInteger(x.section) && x.section >= 0 && x.section < pack.sections.length && x.d && !used.has(x.section) && used.add(x.section))
          .slice(0, 7);
        const text = `Chapter: ${c.name} (${c.subject}, Class ${c.cls}${c.exam ? `, for ${EXAM[c.exam]}` : ''}). ${DIAGRAM_CHECK}\n${list.map((x, i) => `D${i}: (section "${pack.sections[x.section].title}") ${describeDiagram(x.d)}`).join('\n')}\n\nReturn {"bad": [{"id": "D0", "why": "..."}]} listing only the wrong or doubtful items (empty list if all are right).`;
        const bad = list.length ? await checked(text) : new Map();
        for (const s of pack.sections) delete s.diagram;
        list.forEach((x, i) => {
          if (bad.has(`D${i}`)) console.log(`  dropped D${i} ${x.d.title}: ${bad.get(`D${i}`)}`);
          else pack.sections[x.section].diagram = x.d;
        });
        pack.diagramsDone = true;
        save();
        console.log(`${c.key}: ${list.length - bad.size} diagrams kept of ${list.length} (${list.map((x) => x.d.kind).join(', ')})`);
        break;
      } catch (e) {
        const msg = String(e.message).replace(/\s+/g, ' ').slice(0, 200);
        console.log(`${c.key}: ${msg}`);
        if (/ 429/.test(msg) && msg.startsWith('gemini')) restUntil[model] = Date.now() + 10 * 60_000;
        await sleep(5000);
      }
    }
  }
}
if (FIGURES) {
  for (const c of chapters) {
    const pack = cache[c.key];
    if (!pack?.checked || !isBioLike(c) || (pack.figuresDone && !REDO)) continue;
    const model = WRITERS.find((m) => (restUntil[m] ?? 0) <= Date.now()) ?? WRITERS.at(-1);
    let plan;
    try {
      plan = await chat(
        GEMINI,
        model,
        WRITE_SYSTEM,
        `Chapter "${c.name}" (${c.subject}, Class ${c.cls}${c.exam ? `, ${EXAM[c.exam]}` : ''}). Its notes sections:\n${pack.sections.map((x, i) => `${i}. ${x.title}: ${x.points.slice(0, 2).join(' ')}`).join('\n')}\n\nPick up to 4 sections that a real labelled figure would explain best (structures, organs, cells, life cycles, processes). Prefer the classic textbook figures of the chapter (for example the human heart, a nephron, a flower in section). For each give two different short English search phrases that find such a labelled diagram on Wikimedia Commons (e.g. ["Diagram of the human heart", "Heart anatomy labelled"]), the one main thing the figure must show (keep it simple, e.g. "the four chambers of the heart"), and a one-line caption. Return {"figures": [{"section": 0, "queries": ["...", "..."], "shows": "...", "caption": "..."}]}.`,
        2000,
      );
    } catch (e) {
      console.log(`${c.key}: figure plan failed: ${String(e.message).slice(0, 160)}`);
      continue;
    }
    for (const x of pack.sections) delete x.figure;
    const used = new Set();
    let n = 0;
    for (const want of (Array.isArray(plan.figures) ? plan.figures : []).slice(0, 4)) {
      const si = Number(want?.section);
      if (!Number.isInteger(si) || si < 0 || si >= pack.sections.length || used.has(si) || !(want.queries || want.query)) continue;
      const sec = pack.sections[si];
      const ask = `This picture may go into ${c.exam ? EXAM[c.exam] : `Class ${c.cls}`} ${c.subject} notes, in the section "${sec.title}". It should show: ${String(want.shows).slice(0, 200)}. Say ok unless one of these is true: it does not show that at all; something in it is scientifically wrong or misleading; its labels are not in English or cannot be read; it has a watermark, advert or logo; it shows a disease or abnormal case when a normal structure is needed. Do not reject it just because it leaves out extra details or has fewer labels than a textbook. Reply JSON {"ok": true|false, "why": "...", "alt": "one sentence describing the picture for a blind student"}.`;
      const cands = [];
      for (const q of [want.queries ?? [], want.query ?? []].flat().map(String).slice(0, 3)) {
        try {
          for (const x of await searchCommons(q.slice(0, 80), 8)) if (!cands.some((y) => y.title === x.title)) cands.push(x);
        } catch (e) {
          console.log(`  search failed for "${q}": ${e.message}`);
        }
      }
      // Drawn diagrams (SVG/PNG) before photos.
      cands.sort((a, b) => Number(/\.(svg|png)$/i.test(b.title)) - Number(/\.(svg|png)$/i.test(a.title)));
      for (const cand of cands.slice(0, 6)) {
        const img = await fetchThumb(cand).catch(() => null);
        if (!img) continue;
        const v = await visionCheck(ask, img);
        if (!v.ok) {
          console.log(`  no: ${cand.title.slice(0, 50)} (${v.why.slice(0, 90)})`);
          continue;
        }
        sec.figure = saveFigure(cand, img, c.key, ++n, String(want.caption ?? want.shows).slice(0, 160), v.alt || String(want.shows).slice(0, 160));
        used.add(si);
        console.log(`  yes: ${sec.title} <- ${cand.title} (${cand.licence}, ${cand.author.slice(0, 40)})`);
        break;
      }
    }
    pack.figuresDone = true;
    save();
    console.log(`${c.key}: ${used.size} figures`);
  }
}
let fails = 0;
for (const c of chapters) {
  if (WRITE || DIAGRAMS || FIGURES) break;
  if (cache[c.key]?.checked && !(REDO && ONLY)) continue;
  if (written >= MAX) break;
  written++;
  while (true) {
    const model = WRITERS.find((m) => (restUntil[m] ?? 0) <= Date.now());
    if (!model) {
      await sleep(30_000);
      continue;
    }
    try {
      const plan = await chat(GEMINI, model, WRITE_SYSTEM, outlinePrompt(c), 2000);
      const outline = (Array.isArray(plan.topics) ? plan.topics : []).map((t) => str(t, 80)).filter(Boolean).slice(0, 16);
      const parts = [];
      for (const group of topicGroups(c, outline)) parts.push(await chat(GEMINI, model, WRITE_SYSTEM, notesPrompt(c, group), 16000));
      const extras = await chat(GEMINI, model, WRITE_SYSTEM, extrasPrompt(c), 16000);
      const fx = isBioLike(c) ? { formulas: [] } : await chat(GEMINI, model, WRITE_SYSTEM, formulasPrompt(c), 12000);
      const draft = clean({ ...extras, formulas: fx.formulas, sections: parts.flatMap((p) => (Array.isArray(p.sections) ? p.sections : [])) });
      if (draft.sections.length < 4 || draft.flashcards.length < 14) throw new Error(`thin draft (${draft.sections.length} sections, ${draft.flashcards.length} cards)`);
      const { chunks } = checkPrompt(c, draft);
      // Every checker reads every item; an item goes if any of them calls it wrong or doubtful.
      const bad = new Set();
      for (const text of chunks) for (const id of (await checkTwice(text)).keys()) bad.add(id);
      const pack = dropBad(draft, bad);
      cache[c.key] = { ...pack, writer: model, checker: 'two of: ' + CHECKERS.join(', '), dropped: bad.size, checked: true };
      save();
      const n = pack.sections.reduce((a, s) => a + s.points.length, 0);
      console.log(`${c.key}: ${n} points, ${pack.formulas.length} formulas, ${pack.flashcards.length} cards; dropped ${bad.size} (${model})`);
      fails = 0;
      await sleep(4000);
      break;
    } catch (e) {
      const msg = String(e.message).replace(/\s+/g, ' ').slice(0, 160);
      console.log(`${c.key}: ${msg}`);
      if (/ 40[04] /.test(msg) && msg.startsWith('gemini')) restUntil[model] = Infinity;
      else if (/ 429/.test(msg) && msg.startsWith('gemini')) restUntil[model] = Date.now() + 10 * 60_000;
      else if (/ 503/.test(msg)) restUntil[model] = Date.now() + 60_000;
      if (++fails > 60) throw new Error('too many failures');
      await sleep(5000);
    }
  }
}

if (WRITE) {
  const out = path.join('mobile', 'public', 'study');
  fs.mkdirSync(out, { recursive: true });
  const index = {};
  for (const c of ALL) {
    const p = cache[c.key];
    if (!p?.checked) continue;
    const { writer: _w, checker: _c, dropped: _d, checked: _k, ...raw } = p;
    // The app's Markdown reads "$5" as money, so maths may not start with a digit: plain numbers lose their $, others get a leading {}.
    const digits = (t) => (typeof t === 'string' ? t.replace(/\$(\d[^$]*)\$/g, (_m, x) => (/^[\d.,\s]+$/.test(x) ? x : '$' + '{}' + x + '$')) : t);
    const W = (t) => digits(wrapBareLatex(t));
    const plainTitle = (t) => t.replace(/\s*\(\$[^$]*\$\)|\$[^$]*\$/g, '').trim() || t;
    const pack = {
      overview: W(raw.overview),
      sections: mergeParts(raw.sections).map((x) => ({ title: plainTitle(x.title), points: x.points.map(W), ...(x.example ? { example: W(x.example) } : {}), ...(x.diagram ? { diagram: x.diagram } : {}), ...(x.figure ? { figure: x.figure } : {}) })),
      formulas: raw.formulas.map((x) => ({ ...x, note: W(x.note) })),
      flashcards: raw.flashcards.map((x) => ({ front: W(x.front), back: W(x.back) })),
      traps: raw.traps.map(W),
      tips: raw.tips.map(W),
      mindmap: (raw.mind ?? []).map(({ path: _p, ...n }) => n),
    };
    fs.mkdirSync(path.dirname(path.join(out, `${c.key}.json`)), { recursive: true });
    fs.writeFileSync(path.join(out, `${c.key}.json`), JSON.stringify(pack));
    index[c.key] = { points: pack.sections.reduce((a, s) => a + s.points.length, 0), formulas: pack.formulas.length, cards: pack.flashcards.length };
  }
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify(index));
  console.log('wrote', Object.keys(index).length, 'of', ALL.length, 'chapter packs');
}
console.log('done:', ALL.filter((c) => cache[c.key]?.checked).length, 'of', ALL.length);
