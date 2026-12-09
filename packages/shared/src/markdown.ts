/**
 * A small, safe Markdown parser producing a typed AST (never HTML), so AI output
 * and documents can't inject markup or scripts. Links are restricted to
 * http(s)/mailto. Supports headings, paragraphs, lists, block quotes, code
 * fences, $$math$$ blocks, pipe tables, hr, and inline bold/italic/code/math/links.
 */

export type Inline =
  | { type: 'text'; text: string }
  | { type: 'bold'; children: Inline[] }
  | { type: 'italic'; children: Inline[] }
  | { type: 'code'; text: string }
  | { type: 'math'; text: string }
  | { type: 'link'; href: string; children: Inline[] }
  | { type: 'cite'; page: number; label: string }
  /** [[Note title]]: a link to another of the student's notes, by title (ADR-174). */
  | { type: 'wiki'; title: string };

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3 | 4; children: Inline[] }
  | { type: 'paragraph'; children: Inline[] }
  | { type: 'code'; lang: string; text: string }
  | { type: 'math'; text: string }
  | {
      type: 'list';
      ordered: boolean;
      items: Inline[][];
      /** Checklist items (ADR-168): true/false for "[x]"/"[ ]", null for an ordinary item. Present only if any item is one. */
      checks?: (boolean | null)[];
      /** Source line (0-based) of each item, for toggling a check. */
      lines?: number[];
    }
  | { type: 'quote'; children: Inline[] }
  | { type: 'table'; header: Inline[][]; rows: Inline[][][] }
  | { type: 'hr' };

export function sanitizeHref(href: string): string | null {
  const h = href.trim();
  if (/^(https?:\/\/|mailto:)/i.test(h) && !/[\s<>"']/.test(h)) return h;
  return null;
}

const CHECK_RE = /^\[([ xX])\]\s+/;

/**
 * Ticks or unticks the checklist item on source line `line` (0-based, as in a list block's `lines`).
 * Returns the source unchanged if that line is not a checklist item. Keeps the source's line endings.
 */
export function toggleChecklistItem(src: string, line: number): string {
  const eol = src.includes('\r\n') ? '\r\n' : '\n';
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const l = lines[line];
  if (l === undefined) return src;
  const m = /^(\s*[-*+]\s+)\[([ xX])\](\s)/.exec(l);
  if (!m) return src;
  lines[line] = `${m[1]}[${m[2] === ' ' ? 'x' : ' '}]${m[3]}${l.slice(m[0].length)}`;
  return lines.join(eol);
}

export function parseMarkdown(src: string): Block[] {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i]!;
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    const fence = trimmed.match(/^(```|~~~)\s*([\w+#.-]*)/);
    if (fence) {
      const marker = fence[1]!;
      const body: string[] = [];
      i++;
      while (i < lines.length && !lines[i]!.trim().startsWith(marker)) body.push(lines[i++]!);
      i++; // closing fence (or EOF)
      blocks.push({ type: 'code', lang: fence[2] ?? '', text: body.join('\n') });
      continue;
    }
    // LaTeX display math \[ ... \] (common in model output)
    if (trimmed.startsWith('\\[')) {
      const first = trimmed.slice(2);
      if (first.endsWith('\\]')) {
        blocks.push({ type: 'math', text: first.slice(0, -2).trim() });
        i++;
        continue;
      }
      const body: string[] = first ? [first] : [];
      i++;
      while (i < lines.length && !lines[i]!.trim().endsWith('\\]')) body.push(lines[i++]!);
      if (i < lines.length) {
        const last = lines[i]!.trim().slice(0, -2);
        if (last) body.push(last);
        i++;
      }
      blocks.push({ type: 'math', text: body.join('\n').trim() });
      continue;
    }
    if (trimmed.startsWith('$$')) {
      const rest = trimmed.slice(2);
      if (rest.endsWith('$$') && rest.length >= 2) {
        blocks.push({ type: 'math', text: rest.slice(0, -2).trim() });
        i++;
        continue;
      }
      const body: string[] = rest ? [rest] : [];
      i++;
      while (i < lines.length && !lines[i]!.trim().endsWith('$$')) body.push(lines[i++]!);
      if (i < lines.length) {
        const last = lines[i]!.trim().slice(0, -2);
        if (last) body.push(last);
        i++;
      }
      blocks.push({ type: 'math', text: body.join('\n').trim() });
      continue;
    }
    const h = trimmed.match(/^(#{1,6})\s+(.*)$/);
    if (h) {
      const level = Math.min(4, h[1]!.length) as 1 | 2 | 3 | 4;
      blocks.push({ type: 'heading', level, children: parseInline(h[2]!.replace(/\s#+\s*$/, '')) });
      i++;
      continue;
    }
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i++;
      continue;
    }
    if (trimmed.startsWith('|') && i + 1 < lines.length && /^\|?\s*:?-{2,}/.test(lines[i + 1]!.trim())) {
      const header = splitRow(trimmed).map(parseInline);
      i += 2;
      const rows: Inline[][][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('|')) rows.push(splitRow(lines[i++]!.trim()).map(parseInline));
      blocks.push({ type: 'table', header, rows });
      continue;
    }
    if (trimmed.startsWith('>')) {
      const body: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('>')) body.push(lines[i++]!.trim().replace(/^>\s?/, ''));
      blocks.push({ type: 'quote', children: parseInline(body.join(' ')) });
      continue;
    }
    const listMatch = trimmed.match(/^([-*+]|\d+[.)])\s+/);
    if (listMatch) {
      const ordered = /\d/.test(listMatch[1]!);
      const items: Inline[][] = [];
      const checks: (boolean | null)[] = [];
      const itemLines: number[] = [];
      while (i < lines.length) {
        const l = lines[i]!.trim();
        const m = l.match(/^([-*+]|\d+[.)])\s+(.*)$/);
        if (m && /\d/.test(m[1]!) === ordered) {
          const box = ordered ? null : CHECK_RE.exec(m[2]!);
          checks.push(box ? box[1] !== ' ' : null);
          itemLines.push(i);
          items.push(parseInline(box ? m[2]!.slice(box[0].length) : m[2]!));
          i++;
        } else if (l && !m && items.length && /^\s{2,}/.test(lines[i]!)) {
          // continuation line
          items[items.length - 1]!.push({ type: 'text', text: ' ' }, ...parseInline(l));
          i++;
        } else break;
      }
      blocks.push(checks.some((x) => x !== null) ? { type: 'list', ordered, items, checks, lines: itemLines } : { type: 'list', ordered, items });
      continue;
    }
    const para: string[] = [];
    while (i < lines.length) {
      const l = lines[i]!.trim();
      if (!l || /^(#{1,6}\s|```|~~~|\$\$|>|([-*+]|\d+[.)])\s|\|)/.test(l)) break;
      para.push(l);
      i++;
    }
    if (para.length === 0) {
      // A line that looked like a block start but wasn't handled — treat as text.
      blocks.push({ type: 'paragraph', children: parseInline(trimmed) });
      i++;
    } else {
      blocks.push({ type: 'paragraph', children: parseInline(para.join(' ')) });
    }
  }
  return blocks;
}

function splitRow(row: string): string[] {
  return row.replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

export function parseInline(src: string): Inline[] {
  const out: Inline[] = [];
  let text = '';
  const pushText = () => {
    if (text) out.push({ type: 'text', text });
    text = '';
  };
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    const rest = src.slice(i);
    // LaTeX inline math \( ... \) (common in model output)
    if (ch === '\\' && src[i + 1] === '(') {
      const end = src.indexOf('\\)', i + 2);
      if (end > i + 2) {
        pushText();
        out.push({ type: 'math', text: src.slice(i + 2, end).trim() });
        i = end + 2;
        continue;
      }
    }
    if (ch === '\\' && i + 1 < src.length && /[\\`*_$[\]()#]/.test(src[i + 1]!)) {
      text += src[i + 1];
      i += 2;
      continue;
    }
    if (ch === '`') {
      const end = src.indexOf('`', i + 1);
      if (end > i) {
        pushText();
        out.push({ type: 'code', text: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    if (ch === '$' && src[i + 1] !== ' ') {
      const end = src.indexOf('$', i + 1);
      if (end > i + 1 && src[end - 1] !== ' ' && !/^\d/.test(src.slice(i + 1))) {
        pushText();
        out.push({ type: 'math', text: src.slice(i + 1, end) });
        i = end + 1;
        continue;
      }
    }
    // Links between notes: [[Deadlocks]]
    const wiki = rest.match(/^\[\[([^[\]\n]{1,120})\]\]/);
    if (wiki && wiki[1]!.trim()) {
      pushText();
      out.push({ type: 'wiki', title: wiki[1]!.trim() });
      i += wiki[0].length;
      continue;
    }
    // Page citations: [p.3], [page 3], [Source: p.3], [p.3, p.5], [pp. 3-4]
    const cite = rest.match(/^\[\s*(?:sources?:\s*)?((?:(?:pp?\.?|pg\.?|pages?)\s?\d{1,4}(?:\s*[-–]\s*\d{1,4})?(?:\s*(?:,|;|and|&)\s*)?)+)\s*\]/i);
    if (cite) {
      pushText();
      const pages = [...new Set((cite[1]!.match(/\d{1,4}/g) ?? []).map(Number))].slice(0, 6);
      pages.forEach((page, k) => {
        if (k > 0) out.push({ type: 'text', text: ' ' });
        out.push({ type: 'cite', page, label: `p.${page}` });
      });
      i += cite[0].length;
      continue;
    }
    const strong = rest.match(/^(\*\*|__)(.+?)\1/);
    if (strong) {
      pushText();
      out.push({ type: 'bold', children: parseInline(strong[2]!) });
      i += strong[0].length;
      continue;
    }
    const em = rest.match(/^(\*|_)([^*_\s](?:.*?[^*_\s])?)\1(?![*_])/);
    if (em && (ch === '*' || i === 0 || /\W/.test(src[i - 1]!))) {
      pushText();
      out.push({ type: 'italic', children: parseInline(em[2]!) });
      i += em[0].length;
      continue;
    }
    const link = rest.match(/^\[([^\]]+)\]\(([^)\s]+)\)/);
    if (link) {
      const href = sanitizeHref(link[2]!);
      pushText();
      if (href) out.push({ type: 'link', href, children: parseInline(link[1]!) });
      else out.push({ type: 'text', text: link[1]! });
      i += link[0].length;
      continue;
    }
    text += ch;
    i++;
  }
  pushText();
  return out;
}

export function inlineToPlain(nodes: Inline[]): string {
  return nodes
    .map((n) => {
      switch (n.type) {
        case 'text':
        case 'code':
        case 'math':
          return n.text;
        case 'cite':
          return `[${n.label}]`;
        case 'wiki':
          return n.title;
        default:
          return inlineToPlain(n.children);
      }
    })
    .join('');
}

/** Titles of the notes a Markdown text links to with [[Title]], in order, without repeats (case-insensitive). */
export function wikiLinks(src: string): string[] {
  const seen = new Map<string, string>();
  const walk = (nodes: Inline[]) => {
    for (const n of nodes) {
      if (n.type === 'wiki' && !seen.has(n.title.toLowerCase())) seen.set(n.title.toLowerCase(), n.title);
      else if ('children' in n) walk(n.children);
    }
  };
  for (const b of parseMarkdown(src)) {
    if (b.type === 'paragraph' || b.type === 'heading' || b.type === 'quote') walk(b.children);
    else if (b.type === 'list') b.items.forEach(walk);
    else if (b.type === 'table') [b.header, ...b.rows].flat().forEach(walk);
  }
  return [...seen.values()];
}
