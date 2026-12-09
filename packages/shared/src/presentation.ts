/**
 * Presentation maker (the product spec §2, V1.2): an editable slide deck exported as a real .pptx.
 *
 * The deck is plain data (title, slides of title + bullets + an optional table + speaker notes). It can come from
 * the AI (validated by AiPresentationSchema), from the student's own notes without AI
 * (deckFromMarkdown), or be typed by hand. buildPptx writes a standard Office Open XML file
 * with fflate; nothing is uploaded and no images or third-party assets are embedded.
 */
import { strToU8, zipSync } from 'fflate';
import { z } from 'zod';

export const DECK_LIMITS = {
  minSlides: 1,
  maxSlides: 20,
  bullets: 6,
  bulletChars: 200,
  titleChars: 90,
  notesChars: 1_500,
  topicChars: 200,
  sourceChars: 24_000,
  tableCols: 6,
  tableRows: 8,
  cellChars: 60,
} as const;

export type DeckTheme = 'midnight' | 'light';

/** A simple table on a slide: a header row and up to 8 body rows, every row the same width. */
export interface DeckTable {
  header: string[];
  rows: string[][];
}

export interface DeckSlide {
  id: string;
  title: string;
  bullets: string[];
  notes: string;
  /** Optional; shown under the bullets (ADR-143). */
  table?: DeckTable;
}

export interface Deck {
  title: string;
  subtitle: string;
  slides: DeckSlide[];
  theme: DeckTheme;
}

const NO_LINKS = /https?:\/\/|www\.|doi\.org|\b10\.\d{4,9}\//i;
const noLinks = (s: string) => !NO_LINKS.test(s);

export const PresentationRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  topic: z.string().trim().min(3).max(DECK_LIMITS.topicChars),
  slideCount: z.number().int().min(3).max(15),
  audience: z.string().max(120).optional(),
  minutes: z.number().int().min(1).max(60).optional(),
  /** The student's own note or document text to build from (treated as untrusted data). */
  sourceText: z.string().max(DECK_LIMITS.sourceChars).optional(),
});
export type PresentationRequest = z.infer<typeof PresentationRequestSchema>;

export const AiPresentationSchema = z.object({
  title: z.string().min(2).max(DECK_LIMITS.titleChars),
  subtitle: z.string().max(140).optional().default(''),
  slides: z
    .array(
      z.object({
        title: z.string().min(2).max(DECK_LIMITS.titleChars).refine(noLinks, 'no links'),
        bullets: z.array(z.string().min(2).max(DECK_LIMITS.bulletChars).refine(noLinks, 'no links')).min(1).max(DECK_LIMITS.bullets),
        notes: z.string().max(DECK_LIMITS.notesChars).refine(noLinks, 'no links').optional().default(''),
      }),
    )
    .min(3)
    .max(16),
});
export type AiPresentation = z.infer<typeof AiPresentationSchema>;

// ---------- Tables ----------

const SEPARATOR_ROW = /^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)*\|?$/;

/** Splits one Markdown table row or tab-separated line into trimmed cells. */
function cells(line: string): string[] {
  if (line.includes('\t') && !line.includes('|')) return line.split('\t').map((x) => slideText(x));
  let t = line.trim();
  if (t.startsWith('|')) t = t.slice(1);
  if (t.endsWith('|') && !t.endsWith('\\|')) t = t.slice(0, -1);
  return t.split(/(?<!\\)\|/).map((x) => slideText(x.replace(/\\\|/g, '|')));
}

/**
 * Reads a table typed as Markdown rows (`| a | b |`) or pasted from a spreadsheet (tabs).
 * The first row is the header; a `|---|---|` line is skipped. Short rows are padded, so every
 * row has the header's width. Returns a plain-language error instead of guessing.
 */
export function parseDeckTable(text: string): { table: DeckTable | null; error: string | null } {
  const lines = text
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !SEPARATOR_ROW.test(l));
  if (!lines.length) return { table: null, error: null };
  if (!lines.every((l) => l.includes('|') || l.includes('\t'))) return { table: null, error: 'Separate the columns with | (or paste from a spreadsheet), one row per line.' };
  const rows = lines.map(cells);
  const header = rows[0]!;
  if (header.length < 2) return { table: null, error: 'A table needs at least two columns.' };
  if (header.length > DECK_LIMITS.tableCols) return { table: null, error: `Use at most ${DECK_LIMITS.tableCols} columns so the slide stays readable.` };
  const body = rows.slice(1);
  if (!body.length) return { table: null, error: 'Add at least one row under the header row.' };
  if (body.length > DECK_LIMITS.tableRows) return { table: null, error: `Use at most ${DECK_LIMITS.tableRows} rows under the header; put the rest on another slide.` };
  const wide = body.find((r) => r.length > header.length);
  if (wide) return { table: null, error: `A row has ${wide.length} cells but the header has ${header.length}.` };
  const long = [header, ...body].flat().find((x) => x.length > DECK_LIMITS.cellChars);
  if (long) return { table: null, error: `Keep each cell under ${DECK_LIMITS.cellChars} characters ("${long.slice(0, 24)}…" is longer).` };
  if (header.some((h) => !h)) return { table: null, error: 'Every column needs a heading in the first row.' };
  return { table: { header, rows: body.map((r) => [...r, ...Array<string>(header.length - r.length).fill('')]) }, error: null };
}

/** The table as Markdown rows (for editing, notes and copying). */
export function deckTableText(t: DeckTable): string {
  const row = (r: string[]) => `| ${r.map((x) => x.replace(/\|/g, '\\|')).join(' | ')} |`;
  return [row(t.header), `| ${t.header.map(() => '---').join(' | ')} |`, ...t.rows.map(row)].join('\n');
}

// ---------- Building decks ----------

const tidy = (s: string, max: number) => s.replace(/\s+/g, ' ').trim().slice(0, max);

/** Removes Markdown emphasis, code ticks, links and math delimiters for plain slide text. */
export function slideText(md: string): string {
  return md
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/`{1,3}([^`]*)`{1,3}/g, '$1')
    .replace(/(\*\*|__)(.+?)\1/g, '$2')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1$2')
    .replace(/\\\(|\\\)|\\\[|\\\]|\$\$?/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Cuts a sentence to fit a bullet at a word boundary. */
function fitBullet(s: string): string {
  const t = slideText(s);
  if (t.length <= DECK_LIMITS.bulletChars) return t;
  const cut = t.slice(0, DECK_LIMITS.bulletChars - 1);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 40)).trim()}…`;
}

/**
 * Deterministic deck from the student's own Markdown notes (no AI): a title slide's
 * information, then one slide per heading (## or #), bullets from list items, or from the
 * first sentences of paragraphs when there is no list. Long sections continue on a
 * "(cont.)" slide rather than being cut.
 */
export function deckFromMarkdown(md: string, fallbackTitle: string, makeId: () => string): Deck {
  const lines = md.replace(/\r/g, '').split('\n');
  let title = fallbackTitle.trim() || 'Presentation';
  const sections: { title: string; items: string[]; tables: DeckTable[] }[] = [];
  let cur: { title: string; items: string[]; tables: DeckTable[] } | null = null;
  let para: string[] = [];
  let tableLines: string[] = [];
  const flushTable = () => {
    if (!tableLines.length) return;
    const { table } = parseDeckTable(tableLines.join('\n'));
    tableLines = [];
    if (!table) return;
    if (!cur) cur = { title: 'Overview', items: [], tables: [] };
    if (!sections.includes(cur)) sections.push(cur);
    cur.tables.push(table);
  };
  const flushPara = () => {
    if (!para.length) return;
    const text = slideText(para.join(' '));
    para = [];
    if (!text) return;
    if (!cur) cur = { title: 'Overview', items: [], tables: [] };
    if (!sections.includes(cur)) sections.push(cur);
    // First two sentences of a paragraph become bullets.
    for (const s of text.split(/(?<=[.!?])\s+/).slice(0, 2)) if (s.length > 3) cur.items.push(s);
  };
  let inFence = false;
  for (const raw of lines) {
    const line = raw.trim();
    // Markdown tables become slide tables.
    if (!inFence && line.startsWith('|')) {
      flushPara();
      tableLines.push(line);
      continue;
    }
    flushTable();
    // Code blocks don't belong on slides as bullets.
    if (line.startsWith('```')) {
      flushPara();
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    const h = line.match(/^(#{1,3})\s+(.*)$/);
    if (h) {
      flushPara();
      const text = slideText(h[2]!);
      if (h[1] === '#' && !sections.length && !cur) {
        title = text || title;
        continue;
      }
      cur = { title: tidy(text, DECK_LIMITS.titleChars) || 'Section', items: [], tables: [] };
      sections.push(cur);
      continue;
    }
    const li = line.match(/^(?:[-*+•]|\d+[.)])\s+(.*)$/);
    if (li) {
      flushPara();
      if (!cur) {
        cur = { title: 'Overview', items: [], tables: [] };
        sections.push(cur);
      }
      cur.items.push(li[1]!);
      continue;
    }
    if (!line || /^(---|\*\*\*|```|>)/.test(line)) {
      flushPara();
      continue;
    }
    para.push(line);
  }
  flushPara();
  flushTable();

  const slides: DeckSlide[] = [];
  for (const sec of sections) {
    const items = sec.items.map(fitBullet).filter((b) => b.length > 1);
    for (let i = 0; i < items.length && slides.length < DECK_LIMITS.maxSlides; i += DECK_LIMITS.bullets) {
      slides.push({ id: makeId(), title: i ? tidy(`${sec.title} (cont.)`, DECK_LIMITS.titleChars) : sec.title, bullets: items.slice(i, i + DECK_LIMITS.bullets), notes: '' });
    }
    // Each table gets its own slide under the section's title.
    for (const table of sec.tables) {
      if (slides.length >= DECK_LIMITS.maxSlides) break;
      slides.push({ id: makeId(), title: items.length ? tidy(`${sec.title} (table)`, DECK_LIMITS.titleChars) : sec.title, bullets: [], notes: '', table });
    }
  }
  return { title: tidy(title, DECK_LIMITS.titleChars), subtitle: '', slides, theme: 'midnight' };
}

/** AI output → deck with fresh ids, trimmed text and limits applied. */
export function deckFromAi(ai: AiPresentation, makeId: () => string): Deck {
  return {
    title: tidy(ai.title, DECK_LIMITS.titleChars),
    subtitle: tidy(ai.subtitle ?? '', 140),
    theme: 'midnight',
    slides: ai.slides.slice(0, DECK_LIMITS.maxSlides).map((s) => ({
      id: makeId(),
      title: tidy(s.title, DECK_LIMITS.titleChars),
      bullets: s.bullets.map((b) => tidy(b, DECK_LIMITS.bulletChars)).filter(Boolean).slice(0, DECK_LIMITS.bullets),
      notes: (s.notes ?? '').trim().slice(0, DECK_LIMITS.notesChars),
    })),
  };
}

/** Problems that would make a slide hard to read; shown to the student, never auto-fixed silently. */
export function deckWarnings(deck: Deck): string[] {
  const out: string[] = [];
  if (!deck.title.trim()) out.push('The presentation needs a title.');
  if (!deck.slides.length) out.push('Add at least one slide.');
  deck.slides.forEach((s, i) => {
    if (!s.title.trim()) out.push(`Slide ${i + 2} has no title.`);
    if (s.bullets.length > DECK_LIMITS.bullets) out.push(`Slide ${i + 2} has ${s.bullets.length} points; ${DECK_LIMITS.bullets} or fewer stay readable.`);
    const words = s.bullets.join(' ').split(/\s+/).filter(Boolean).length;
    if (words > 70) out.push(`Slide ${i + 2} has ${words} words; move detail into the speaker notes.`);
    if (s.table && s.bullets.length > 3) out.push(`Slide ${i + 2} has a table and ${s.bullets.length} points; 3 or fewer points fit above a table.`);
  });
  return out;
}

/** The deck as Markdown (for notes or copying). */
export function deckMarkdown(deck: Deck): string {
  const lines = [`# ${deck.title}`, ...(deck.subtitle ? ['', `_${deck.subtitle}_`] : []), ''];
  deck.slides.forEach((s, i) => {
    lines.push(`## ${i + 2}. ${s.title}`, '', ...s.bullets.map((b) => `- ${b}`), '');
    if (s.table) lines.push(deckTableText(s.table), '');
    if (s.notes.trim()) lines.push(`> Speaker notes: ${s.notes.trim().replace(/\n+/g, ' ')}`, '');
  });
  return lines.join('\n');
}

// ---------- PPTX writer ----------

const W = 12_192_000; // 16:9 slide, EMU
const H = 6_858_000;

export const DECK_PALETTES: Record<DeckTheme, { bg: string; title: string; text: string; accent: string; muted: string; onAccent: string; cell: string; cellAlt: string; line: string }> = {
  midnight: { bg: '0B1325', title: 'FFFFFF', text: 'DCE6F5', accent: '25E8C0', muted: '94A3B8', onAccent: '06221C', cell: '15243B', cellAlt: '1B2D49', line: '24385A' },
  light: { bg: 'FFFFFF', title: '0B1325', text: '1E293B', accent: '087E70', muted: '475569', onAccent: 'FFFFFF', cell: 'F6F8FC', cellAlt: 'EEF2F9', line: 'DCE3EE' },
};

/** XML-escapes text and removes characters XML 1.0 forbids. */
export function xmlEscape(s: string): string {
  // eslint-disable-next-line no-control-regex -- stripping XML-invalid control characters on purpose
  return s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

const NS = 'xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"';
const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const FONT = 'Calibri';

function run(text: string, sz: number, color: string, bold = false) {
  return `<a:r><a:rPr lang="en-IN" sz="${sz}"${bold ? ' b="1"' : ''} dirty="0"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:latin typeface="${FONT}"/><a:cs typeface="${FONT}"/></a:rPr><a:t>${xmlEscape(text)}</a:t></a:r>`;
}

function textBox(id: number, name: string, x: number, y: number, cx: number, cy: number, paragraphs: string, anchor: 't' | 'ctr' | 'b' = 't') {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr><p:txBody><a:bodyPr wrap="square" lIns="0" tIns="0" rIns="0" bIns="0" anchor="${anchor}"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs}</p:txBody></p:sp>`;
}

function bar(id: number, x: number, y: number, cx: number, cy: number, color: string) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="Accent ${id}"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr><p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln><a:noFill/></a:ln></p:spPr></p:sp>`;
}

/** A native PowerPoint table (editable in PowerPoint, Google Slides and LibreOffice). */
function tableFrame(id: number, x: number, y: number, cx: number, maxCy: number, t: DeckTable, pal: (typeof DECK_PALETTES)[DeckTheme]) {
  const cols = t.header.length;
  const n = t.rows.length + 1;
  const rowH = Math.min(548_640, Math.floor(maxCy / n));
  const sz = n > 6 || cols > 4 ? 1400 : 1700;
  const colW = Math.floor(cx / cols);
  const ln = (side: string) => `<a:${side} w="9525"><a:solidFill><a:srgbClr val="${pal.line}"/></a:solidFill></a:${side}>`;
  const cell = (text: string, fill: string, color: string, bold: boolean) =>
    `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p>${text ? run(text, sz, color, bold) : `<a:endParaRPr lang="en-IN" sz="${sz}"/>`}</a:p></a:txBody><a:tcPr marL="91440" marR="91440" marT="45720" marB="45720" anchor="ctr">${ln('lnL')}${ln('lnR')}${ln('lnT')}${ln('lnB')}<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill></a:tcPr></a:tc>`;
  const tr = (r: string[], head: boolean, k: number) => `<a:tr h="${rowH}">${r.map((v) => cell(v, head ? pal.accent : k % 2 ? pal.cellAlt : pal.cell, head ? pal.onAccent : pal.text, head)).join('')}</a:tr>`;
  const grid = t.header.map(() => `<a:gridCol w="${colW}"/>`).join('');
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="${id}" name="Table ${id}"/><p:cNvGraphicFramePr><a:graphicFrameLocks noGrp="1"/></p:cNvGraphicFramePr><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${colW * cols}" cy="${rowH * n}"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/><a:tblGrid>${grid}</a:tblGrid>${tr(t.header, true, 0)}${t.rows.map((r, k) => tr(r, false, k)).join('')}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}

function slideXml(shapes: string, bg: string) {
  return `${XML}<p:sld ${NS}><p:cSld><p:bg><p:bgPr><a:solidFill><a:srgbClr val="${bg}"/></a:solidFill><a:effectLst/></p:bgPr></p:bg><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="0" cy="0"/><a:chOff x="0" y="0"/><a:chExt cx="0" cy="0"/></a:xfrm></p:grpSpPr>${shapes}</p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sld>`;
}

function notesXml(text: string) {
  const paras = (text.trim() ? text.trim().split(/\n+/) : ['']).map((t) => `<a:p>${t ? `<a:r><a:rPr lang="en-IN" dirty="0"/><a:t>${xmlEscape(t)}</a:t></a:r>` : '<a:endParaRPr lang="en-IN"/>'}</a:p>`).join('');
  return `${XML}<p:notes ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg"/></p:nvPr></p:nvSpPr><p:spPr/></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" idx="1"/></p:nvPr></p:nvSpPr><p:spPr/><p:txBody><a:bodyPr/><a:lstStyle/>${paras}</p:txBody></p:sp></p:spTree></p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:notes>`;
}

const THEME = `${XML}<a:theme xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" name="Learnivo"><a:themeElements><a:clrScheme name="Learnivo"><a:dk1><a:srgbClr val="0B1325"/></a:dk1><a:lt1><a:srgbClr val="FFFFFF"/></a:lt1><a:dk2><a:srgbClr val="15243B"/></a:dk2><a:lt2><a:srgbClr val="F6F8FC"/></a:lt2><a:accent1><a:srgbClr val="25E8C0"/></a:accent1><a:accent2><a:srgbClr val="818CF8"/></a:accent2><a:accent3><a:srgbClr val="087E70"/></a:accent3><a:accent4><a:srgbClr val="94A3B8"/></a:accent4><a:accent5><a:srgbClr val="FBBF24"/></a:accent5><a:accent6><a:srgbClr val="F87171"/></a:accent6><a:hlink><a:srgbClr val="087E70"/></a:hlink><a:folHlink><a:srgbClr val="4F46E5"/></a:folHlink></a:clrScheme><a:fontScheme name="Learnivo"><a:majorFont><a:latin typeface="${FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:majorFont><a:minorFont><a:latin typeface="${FONT}"/><a:ea typeface=""/><a:cs typeface=""/></a:minorFont></a:fontScheme><a:fmtScheme name="Learnivo"><a:fillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:fillStyleLst><a:lnStyleLst><a:ln w="6350"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="12700"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln><a:ln w="19050"><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:ln></a:lnStyleLst><a:effectStyleLst><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle><a:effectStyle><a:effectLst/></a:effectStyle></a:effectStyleLst><a:bgFillStyleLst><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill><a:solidFill><a:schemeClr val="phClr"/></a:solidFill></a:bgFillStyleLst></a:fmtScheme></a:themeElements><a:objectDefaults/><a:extraClrSchemeLst/></a:theme>`;

const CLR_MAP = 'bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"';
const EMPTY_TREE = '<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/></p:spTree>';

const MASTER = `${XML}<p:sldMaster ${NS}><p:cSld>${EMPTY_TREE}</p:cSld><p:clrMap ${CLR_MAP}/><p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst><p:txStyles><p:titleStyle><a:lvl1pPr><a:defRPr sz="3600"/></a:lvl1pPr></p:titleStyle><p:bodyStyle><a:lvl1pPr><a:defRPr sz="2000"/></a:lvl1pPr></p:bodyStyle><p:otherStyle><a:lvl1pPr><a:defRPr sz="1800"/></a:lvl1pPr></p:otherStyle></p:txStyles></p:sldMaster>`;
const LAYOUT = `${XML}<p:sldLayout ${NS} type="blank" preserve="1"><p:cSld name="Blank">${EMPTY_TREE}</p:cSld><p:clrMapOvr><a:masterClrMapping/></p:clrMapOvr></p:sldLayout>`;
const NOTES_MASTER = `${XML}<p:notesMaster ${NS}><p:cSld><p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/><p:sp><p:nvSpPr><p:cNvPr id="2" name="Slide Image Placeholder 1"/><p:cNvSpPr><a:spLocks noGrp="1" noRot="1" noChangeAspect="1"/></p:cNvSpPr><p:nvPr><p:ph type="sldImg" idx="2"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="381000" y="685800"/><a:ext cx="6096000" cy="3429000"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/><a:ln w="12700"><a:solidFill><a:prstClr val="black"/></a:solidFill></a:ln></p:spPr></p:sp><p:sp><p:nvSpPr><p:cNvPr id="3" name="Notes Placeholder 2"/><p:cNvSpPr><a:spLocks noGrp="1"/></p:cNvSpPr><p:nvPr><p:ph type="body" sz="quarter" idx="3"/></p:nvPr></p:nvSpPr><p:spPr><a:xfrm><a:off x="685800" y="4343400"/><a:ext cx="5486400" cy="4114800"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr><p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr lang="en-IN"/></a:p></p:txBody></p:sp></p:spTree></p:cSld><p:clrMap ${CLR_MAP}/><p:notesStyle><a:lvl1pPr><a:defRPr sz="1200"/></a:lvl1pPr></p:notesStyle></p:notesMaster>`;

/** A real .pptx (16:9) with a title slide, one slide per deck slide and speaker notes. */
export function buildPptx(deck: Deck, opts: { created?: Date } = {}): Uint8Array {
  const pal = DECK_PALETTES[deck.theme] ?? DECK_PALETTES.midnight;
  const m = 685_800; // 0.75 inch margin
  const all: { xml: string; notes: string }[] = [];

  // Title slide.
  const titleParas = `<a:p>${run(deck.title || 'Presentation', 4400, pal.title, true)}</a:p>`;
  const subParas = deck.subtitle ? `<a:p>${run(deck.subtitle, 2200, pal.muted)}</a:p>` : '<a:p><a:endParaRPr lang="en-IN"/></a:p>';
  all.push({
    xml: slideXml(bar(2, m, 2_286_000, 914_400, 91_440, pal.accent) + textBox(3, 'Title', m, 2_514_600, W - 2 * m, 1_371_600, titleParas, 'b') + textBox(4, 'Subtitle', m, 4_000_500, W - 2 * m, 914_400, subParas), pal.bg),
    notes: '',
  });

  deck.slides.forEach((s, i) => {
    const bullets = s.bullets.length
      ? s.bullets.map((b) => `<a:p><a:pPr marL="342900" indent="-342900"><a:spcBef><a:spcPts val="1200"/></a:spcBef><a:buClr><a:srgbClr val="${pal.accent}"/></a:buClr><a:buFont typeface="Arial"/><a:buChar char="•"/></a:pPr>${run(b, s.bullets.length > 4 ? 2000 : 2400, pal.text)}</a:p>`).join('')
      : '<a:p><a:endParaRPr lang="en-IN"/></a:p>';
    const num = `<a:p><a:pPr algn="r"/>${run(String(i + 2), 1200, pal.muted)}</a:p>`;
    const top = 1_645_920;
    const contentH = H - top - 914_400;
    // With a table, the points take the top part (about 0.55 inch each) and the table the rest.
    const pointsH = s.table ? (s.bullets.length ? Math.min(contentH / 2, s.bullets.length * 502_920) : 0) : contentH;
    all.push({
      xml: slideXml(
        bar(2, m, 548_640, 91_440, 777_240, pal.accent) +
          textBox(3, 'Title', m + 274_320, 457_200, W - 2 * m - 274_320, 960_120, `<a:p>${run(s.title || ' ', 3200, pal.title, true)}</a:p>`, 'ctr') +
          (pointsH ? textBox(4, 'Content', m + 274_320, top, W - 2 * m - 274_320, pointsH, bullets) : '') +
          (s.table ? tableFrame(6, m + 274_320, top + pointsH + (pointsH ? 137_160 : 0), W - 2 * m - 274_320, contentH - pointsH - (pointsH ? 137_160 : 0), s.table, pal) : '') +
          textBox(5, 'Slide number', W - m - 914_400, H - 594_360, 914_400, 320_040, num),
        pal.bg,
      ),
      notes: s.notes,
    });
  });

  const files: Record<string, Uint8Array> = {};
  const put = (path: string, xml: string) => {
    files[path] = strToU8(xml);
  };
  const n = all.length;
  const slideIds = all.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 10}"/>`).join('');
  const created = (opts.created ?? new Date()).toISOString().replace(/\.\d{3}Z$/, 'Z');

  put(
    '[Content_Types].xml',
    `${XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slideMasters/slideMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideMaster+xml"/><Override PartName="/ppt/slideLayouts/slideLayout1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slideLayout+xml"/><Override PartName="/ppt/notesMasters/notesMaster1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesMaster+xml"/><Override PartName="/ppt/theme/theme1.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/theme/theme2.xml" ContentType="application/vnd.openxmlformats-officedocument.theme+xml"/><Override PartName="/ppt/presProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presProps+xml"/><Override PartName="/ppt/viewProps.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.viewProps+xml"/><Override PartName="/ppt/tableStyles.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.tableStyles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>${all
      .map((_, i) => `<Override PartName="/ppt/slides/slide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/notesSlides/notesSlide${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.notesSlide+xml"/>`)
      .join('')}</Types>`,
  );
  put('_rels/.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="ppt/presentation.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${REL}/extended-properties" Target="docProps/app.xml"/></Relationships>`);
  put('docProps/core.xml', `${XML}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlEscape(deck.title)}</dc:title><dc:creator>Learnivo AI</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${created}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${created}</dcterms:modified></cp:coreProperties>`);
  put('docProps/app.xml', `${XML}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Learnivo AI</Application><Slides>${n}</Slides><Notes>${n}</Notes><PresentationFormat>Widescreen</PresentationFormat></Properties>`);
  put(
    'ppt/presentation.xml',
    `${XML}<p:presentation ${NS} saveSubsetFonts="1"><p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst><p:notesMasterIdLst><p:notesMasterId r:id="rId2"/></p:notesMasterIdLst><p:sldIdLst>${slideIds}</p:sldIdLst><p:sldSz cx="${W}" cy="${H}"/><p:notesSz cx="6858000" cy="9144000"/><p:defaultTextStyle><a:lvl1pPr><a:defRPr lang="en-IN"/></a:lvl1pPr></p:defaultTextStyle></p:presentation>`,
  );
  put(
    'ppt/_rels/presentation.xml.rels',
    `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="slideMasters/slideMaster1.xml"/><Relationship Id="rId2" Type="${REL}/notesMaster" Target="notesMasters/notesMaster1.xml"/><Relationship Id="rId3" Type="${REL}/theme" Target="theme/theme1.xml"/><Relationship Id="rId4" Type="${REL}/presProps" Target="presProps.xml"/><Relationship Id="rId5" Type="${REL}/viewProps" Target="viewProps.xml"/><Relationship Id="rId6" Type="${REL}/tableStyles" Target="tableStyles.xml"/>${all
      .map((_, i) => `<Relationship Id="rId${i + 10}" Type="${REL}/slide" Target="slides/slide${i + 1}.xml"/>`)
      .join('')}</Relationships>`,
  );
  put('ppt/presProps.xml', `${XML}<p:presentationPr ${NS}/>`);
  put('ppt/viewProps.xml', `${XML}<p:viewPr ${NS}><p:normalViewPr><p:restoredLeft sz="15620"/><p:restoredTop sz="94660"/></p:normalViewPr><p:gridSpacing cx="76200" cy="76200"/></p:viewPr>`);
  put('ppt/tableStyles.xml', `${XML}<a:tblStyleLst xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" def="{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}"/>`);
  put('ppt/theme/theme1.xml', THEME);
  put('ppt/theme/theme2.xml', THEME);
  put('ppt/slideMasters/slideMaster1.xml', MASTER);
  put('ppt/slideMasters/_rels/slideMaster1.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${REL}/theme" Target="../theme/theme1.xml"/></Relationships>`);
  put('ppt/slideLayouts/slideLayout1.xml', LAYOUT);
  put('ppt/slideLayouts/_rels/slideLayout1.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideMaster" Target="../slideMasters/slideMaster1.xml"/></Relationships>`);
  put('ppt/notesMasters/notesMaster1.xml', NOTES_MASTER);
  put('ppt/notesMasters/_rels/notesMaster1.xml.rels', `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/theme" Target="../theme/theme2.xml"/></Relationships>`);
  all.forEach((s, i) => {
    const k = i + 1;
    put(`ppt/slides/slide${k}.xml`, s.xml);
    put(`ppt/slides/_rels/slide${k}.xml.rels`, `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/slideLayout" Target="../slideLayouts/slideLayout1.xml"/><Relationship Id="rId2" Type="${REL}/notesSlide" Target="../notesSlides/notesSlide${k}.xml"/></Relationships>`);
    put(`ppt/notesSlides/notesSlide${k}.xml`, notesXml(s.notes));
    put(`ppt/notesSlides/_rels/notesSlide${k}.xml.rels`, `${XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/notesMaster" Target="../notesMasters/notesMaster1.xml"/><Relationship Id="rId2" Type="${REL}/slide" Target="../slides/slide${k}.xml"/></Relationships>`);
  });
  // [Content_Types].xml first, as Office expects.
  const ordered: Record<string, Uint8Array> = { '[Content_Types].xml': files['[Content_Types].xml']! };
  for (const [k, v] of Object.entries(files)) if (k !== '[Content_Types].xml') ordered[k] = v;
  return zipSync(ordered, { level: 6, mtime: opts.created ?? new Date('2026-01-01T00:00:00Z') });
}
