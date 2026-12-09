/**
 * Syllabus tracker. Turns the syllabus a student pastes or imports into units and topics, with no
 * AI. Universities lay syllabuses out differently, so the reader relies only on what is common:
 * headings such as "Unit 1", "Module II" or "Chapter 3", and topics separated by commas,
 * semicolons, dashes, colons or new lines. Everything it produces can be edited afterwards.
 */
import type { ExamTopicInput } from './planner';

export const SYLLABUS_LIMITS = { maxChars: 30_000, maxUnits: 30, maxTopicsPerUnit: 60, maxTopics: 400, topicMin: 2, topicMax: 120, titleMax: 80, maxSyllabi: 40 } as const;

export type TopicStatus = 'todo' | 'learning' | 'done';
export const TOPIC_STATUSES: TopicStatus[] = ['todo', 'learning', 'done'];
export const TOPIC_STATUS_LABEL: Record<TopicStatus, string> = { todo: 'To do', learning: 'Learning', done: 'Done' };

export interface SyllabusTopic {
  id: string;
  name: string;
  status: TopicStatus;
}

export interface SyllabusUnit {
  id: string;
  title: string;
  topics: SyllabusTopic[];
}

export interface ParsedSyllabus {
  units: { title: string; topics: string[] }[];
  topicCount: number;
  /** Plain-language remarks for the student: what was skipped or cut. */
  notes: string[];
}

const HEADING = /^(unit|module|chapter|section|part|week)\s*[-–:.#]?\s*(\d{1,2}|[ivxlcdm]{1,6})(?![a-z0-9])\s*[-–—:.)\]]*\s*(.*)$/i;
/** Parts of a syllabus document that are not topics to study. */
const NOT_TOPICS = /^(text\s*-?\s*books?|reference(s| books?)?|suggested (reading|books)|recommended (reading|books)|course (outcomes?|objectives?)|learning (outcomes?|objectives?)|(pre-?requisites?)|e-?resources|web (resources|links)|online resources|evaluation( scheme)?|assessment|marks distribution)\b/i;
const BULLET = /^(?:\d{1,2}(?:\.\d{1,2}){0,3}[.)]?|[-–—•*·▪◦●○■□➢➤>]+|\([a-z0-9]{1,3}\)|[a-z][.)])\s+/i;
/** "9", "(8 Hours)", "[10 hrs]", "- 9L", "12 periods" at the end of a heading or topic. */
const HOURS_TAIL = /[\s\-–—,:]*[([]?\s*\d{1,3}\s*(?:hrs?|hours?|periods?|lectures?|classes|l|h)\.?\s*[)\]]?\s*$/i;
const BARE_NUMBER_TAIL = /\s+\d{1,2}\s*$/;
const CO_TAG = /\s*[([]\s*(?:CO|PO|BTL?|K)\s*-?\d+(?:\s*[,&/-]\s*(?:CO|PO|BTL?|K)?\s*-?\d+)*\s*[)\]]/gi;
const FILLER = /^(etc\.?|and|or|and so on|introduction to|overview of)$/i;

const SHORT_WORDS = /^(AND|THE|FOR|OF|IN|ON|TO|BY|OR|AS|AT|ITS|VS|VIA|USE|SET|MAP|KEY|BIT|BUS|LAW|NET|WEB|AIR|GAS|OIL|ONE|TWO|NEW|OLD|ALL)$/;
const KNOWN_ABBREVIATIONS = /^(RAID|FIFO|LIFO|ACID|JSON|HTML|ASCII|BIOS|UNIX|JAVA|RISC|CISC|NAND|XNOR|FPGA|VLSI|CMOS|MOSFET|IEEE|ISO|OSI|UML|API|CPU|GPU|RAM|ROM|SQL|NFA|DFA|PDA|CFG|BFS|DFS|MST|AVL|LAN|WAN|TCP|UDP|DNS|FTP|SMTP|HTTP|HTTPS|OOP|OS|IP|IO|AI|ML|DC|AC|PN|BJT|FET|LED|PID|FFT|DFT|LTI|LMTD|PERT|CPM|SDLC)S?$/;

/** A short all-capitals word that should keep its capitals. */
function isAbbreviation(w: string): boolean {
  if (KNOWN_ABBREVIATIONS.test(w)) return true;
  if (SHORT_WORDS.test(w)) return false;
  return w.length <= 3 || (w.length <= 5 && !/[AEIOU]/.test(w));
}

function tidyCase(text: string): string {
  // ALL-CAPS headings read badly; short all-caps words are usually abbreviations and stay.
  const letters = text.replace(/[^A-Za-z]/g, '');
  if (letters.length < 6 || letters !== letters.toUpperCase()) return text;
  return text
    .split(/(\s+|[/(),-])/)
    .map((w, i) => {
      if (!/[A-Z]/.test(w)) return w;
      if (isAbbreviation(w)) return w; // DBMS, TCP, SQL stay
      const lower = w.toLowerCase();
      return i === 0 ? lower.charAt(0).toUpperCase() + lower.slice(1) : lower;
    })
    .join('');
}

/** "system calls" becomes "System calls"; "iOS", "x86", "k-means" and "pH" are left alone. */
function capitalise(t: string): string {
  const first = /^[a-z]+(?=$|[ ,;:)/-])/.exec(t)?.[0];
  return first && first.length > 1 ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function cleanPiece(raw: string): string {
  let t = raw.replace(CO_TAG, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(BULLET, '').replace(HOURS_TAIL, '').trim();
  t = t.replace(/^(?:and|&)\s+/i, '').replace(/[.;,:\-–—\s]+$/, '').replace(/^[.;,:\-–—\s]+/, '').trim();
  return capitalise(tidyCase(t));
}

/** Splits one line of syllabus text into topics, keeping text in brackets together. */
export function splitTopics(line: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = '';
  const push = () => {
    const t = cleanPiece(cur);
    cur = '';
    if (t.length >= SYLLABUS_LIMITS.topicMin && /[A-Za-z]/.test(t) && !FILLER.test(t)) out.push(t.slice(0, SYLLABUS_LIMITS.topicMax).trim());
  };
  const text = line.replace(/\s+/g, ' ');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (depth === 0) {
      const next = text[i + 1] ?? '';
      const prev = text[i - 1] ?? '';
      const spaced = prev === ' ' && next === ' ';
      const isSep =
        ch === ';' ||
        ch === ',' ||
        ch === '|' ||
        ch === '•' ||
        ch === ':' ||
        ((ch === '–' || ch === '—') && (spaced || prev === ' ' || next === ' ')) ||
        (ch === '-' && spaced) ||
        // A full stop ends a topic only when it ends a sentence ("... trees. Graphs ..."), not in "e.g." or "2.5".
        (ch === '.' && (next === '' || (next === ' ' && /[A-Z(]/.test(text[i + 2] ?? '') && !/\b(?:e\.g|i\.e|vs|etc|no|fig)$/i.test(cur))));
      if (isSep) {
        push();
        continue;
      }
    }
    cur += ch;
  }
  push();
  return out;
}

function headingTitle(kind: string, number: string, rest: string): { title: string; inline: string } {
  const label = `${kind.charAt(0).toUpperCase()}${kind.slice(1).toLowerCase()} ${/^\d+$/.test(number) ? number : number.toUpperCase()}`;
  let remainder = rest.replace(CO_TAG, ' ').replace(/\s+/g, ' ').trim();
  let inline = '';
  const colon = remainder.indexOf(':');
  if (colon > 0 && colon < SYLLABUS_LIMITS.titleMax) {
    inline = remainder.slice(colon + 1);
    remainder = remainder.slice(0, colon);
  } else if ((remainder.match(/[,;]| [-–—] /g) ?? []).length >= 2) {
    // "Unit 2 Stacks, queues, linked lists": no title, the heading line is already the topics.
    inline = remainder;
    remainder = '';
  }
  remainder = remainder.replace(HOURS_TAIL, '').trim();
  if (/[A-Za-z]/.test(remainder)) remainder = remainder.replace(BARE_NUMBER_TAIL, '').trim();
  remainder = tidyCase(remainder.replace(/[.;,:\-–—\s]+$/, ''));
  const title = (remainder ? `${label}: ${remainder}` : label).slice(0, SYLLABUS_LIMITS.titleMax);
  return { title, inline };
}

export function parseSyllabus(input: string): ParsedSyllabus {
  const notes: string[] = [];
  let text = input.replace(/\r\n?/g, '\n').replace(/[\t ]/g, ' ');
  if (text.length > SYLLABUS_LIMITS.maxChars) {
    text = text.slice(0, SYLLABUS_LIMITS.maxChars);
    notes.push(`Only the first ${SYLLABUS_LIMITS.maxChars.toLocaleString('en-IN')} characters were read.`);
  }
  const units: { title: string; topics: string[]; seen: Set<string> }[] = [];
  // Where there are unit headings, whatever comes before the first one is the course code, credits
  // and objectives, not topics.
  let skipping = text.split('\n').some((l) => HEADING.test(l.replace(/\s+/g, ' ').trim()));
  let skipped = 0;
  let total = 0;
  let cut = false;
  const unit = () => {
    if (!units.length) units.push({ title: 'Topics', topics: [], seen: new Set() });
    return units[units.length - 1]!;
  };
  const add = (pieces: string[]) => {
    const u = unit();
    for (const p of pieces) {
      const key = p.toLowerCase();
      if (u.seen.has(key)) continue;
      if (total >= SYLLABUS_LIMITS.maxTopics || u.topics.length >= SYLLABUS_LIMITS.maxTopicsPerUnit) {
        cut = true;
        continue;
      }
      u.seen.add(key);
      u.topics.push(p);
      total++;
    }
  };
  for (const rawLine of text.split('\n')) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const h = HEADING.exec(line);
    if (h) {
      skipping = false;
      if (units.length >= SYLLABUS_LIMITS.maxUnits) {
        cut = true;
        skipping = true;
        continue;
      }
      const { title, inline } = headingTitle(h[1]!, h[2]!, h[3] ?? '');
      units.push({ title, topics: [], seen: new Set() });
      if (inline) add(splitTopics(inline));
      continue;
    }
    if (NOT_TOPICS.test(line.replace(BULLET, ''))) {
      skipping = true;
      skipped++;
      continue;
    }
    if (skipping) continue;
    add(splitTopics(line));
  }
  const kept = units.filter((u) => u.topics.length > 0).map(({ title, topics }) => ({ title, topics }));
  if (skipped) notes.push('Book lists, outcomes and similar sections were left out.');
  if (cut) notes.push(`Some topics were left out: a syllabus holds up to ${SYLLABUS_LIMITS.maxUnits} units, ${SYLLABUS_LIMITS.maxTopicsPerUnit} topics a unit and ${SYLLABUS_LIMITS.maxTopics} topics in all.`);
  if (!kept.length) notes.push('No topics were found. Paste the unit-by-unit list of topics from your syllabus.');
  return { units: kept, topicCount: kept.reduce((n, u) => n + u.topics.length, 0), notes };
}

/** Gives parsed units ids and a "to do" status. `makeId` must return a new unique id each call. */
export function buildUnits(parsed: ParsedSyllabus['units'], makeId: () => string): SyllabusUnit[] {
  return parsed.map((u) => ({ id: makeId(), title: u.title, topics: u.topics.map((name) => ({ id: makeId(), name, status: 'todo' as TopicStatus })) }));
}

export interface SyllabusProgress {
  total: number;
  done: number;
  learning: number;
  todo: number;
  /** Whole percentage of topics marked done. Topics being learnt do not count until they are done. */
  percent: number;
}

export function syllabusProgress(units: Pick<SyllabusUnit, 'topics'>[]): SyllabusProgress {
  let done = 0;
  let learning = 0;
  let total = 0;
  for (const u of units)
    for (const t of u.topics) {
      total++;
      if (t.status === 'done') done++;
      else if (t.status === 'learning') learning++;
    }
  return { total, done, learning, todo: total - done - learning, percent: total ? Math.round((done * 100) / total) : 0 };
}

export function nextStatus(s: TopicStatus): TopicStatus {
  return s === 'todo' ? 'learning' : s === 'learning' ? 'done' : 'todo';
}

/** What to study next: topics already started first, then untouched ones, in syllabus order. */
export function upNext(units: SyllabusUnit[], count = 5): { unit: string; topic: SyllabusTopic }[] {
  const learning: { unit: string; topic: SyllabusTopic }[] = [];
  const todo: { unit: string; topic: SyllabusTopic }[] = [];
  for (const u of units)
    for (const t of u.topics) {
      if (t.status === 'learning') learning.push({ unit: u.title, topic: t });
      else if (t.status === 'todo') todo.push({ unit: u.title, topic: t });
    }
  return [...learning, ...todo].slice(0, Math.max(0, count));
}

/**
 * Topics for Exam Rescue: everything not marked done, started ones rated more confident than
 * untouched ones. Exam Rescue takes at most 20, so whole units go in when there are too many topics.
 */
export function syllabusExamTopics(units: SyllabusUnit[], max = 20): ExamTopicInput[] {
  const open = units.flatMap((u) => u.topics.filter((t) => t.status !== 'done').map((t) => ({ unit: u.title, t })));
  if (open.length <= max) return open.map(({ t }) => ({ name: t.name.slice(0, 80), priority: 2 as const, confidence: t.status === 'learning' ? (3 as const) : (2 as const) }));
  return units
    .map((u) => ({ u, left: u.topics.filter((t) => t.status !== 'done') }))
    .filter((x) => x.left.length)
    .slice(0, max)
    .map(({ u, left }) => ({ name: u.title.slice(0, 80), priority: 2 as const, confidence: left.some((t) => t.status === 'learning') ? (3 as const) : (2 as const) }));
}

/** Plain text of a syllabus with its ticks, for copying or saving as a note. */
export function syllabusOutline(title: string, units: SyllabusUnit[]): string {
  const mark: Record<TopicStatus, string> = { todo: '[ ]', learning: '[~]', done: '[x]' };
  const p = syllabusProgress(units);
  const lines = [`# ${title}`, '', `${p.done} of ${p.total} topics done (${p.percent}%)`, ''];
  for (const u of units) {
    lines.push(`## ${u.title}`);
    for (const t of u.topics) lines.push(`- ${mark[t.status]} ${t.name}`);
    lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}
