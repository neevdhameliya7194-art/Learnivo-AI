/**
 * Mind maps are stored as a tree: every node except the root has one parent.
 * A tree reads naturally as an outline (for screen readers and export), is easy
 * to edit, and is easy to lay out. AI output (a node/edge graph) and Markdown
 * notes are both converted into this shape here. Everything is deterministic.
 */
import { notesFromText } from './localgen';
import { latexToText } from './mathText';

export interface MindNode {
  id: string;
  label: string;
  /** Optional one-line explanation shown under the label. */
  note?: string;
  /** null only for the root. */
  parentId: string | null;
}

export const MIND_LIMITS = { maxNodes: 80, maxLabel: 120, maxNote: 300, maxDepth: 8 } as const;

const clean = (s: string) =>
  s
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/** Removes Markdown/LaTeX decoration so labels read as plain text. */
/** One-line preview of a note for lists: Markdown removed, formulas as readable text. */
export function notePreview(md: string, max = 180): string {
  const lines = md.replace(/^\s{0,3}(#{1,6}\s+|>\s?|[-*+]\s+|\d+[.)]\s+)/gm, '').replace(/^\s*\|?[-:| ]+\|?\s*$/gm, '');
  return plainText(lines).replace(/\|/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function plainText(md: string): string {
  return clean(
    md
      // Maths first, so "_" subscripts aren't taken for emphasis: $O(n \log n)$ → O(n log n)
      .replace(/\$\$?([^$]+)\$\$?/g, (_m, tex: string) => latexToText(tex))
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/\*\*([^*]+)\*\*/g, '$1')
      .replace(/__([^_]+)__/g, '$1')
      .replace(/(^|\W)[*_]([^*_]+)[*_](?=\W|$)/g, '$1$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/\s*\[p\.\d+\]/g, ''),
  );
}

/** Shortens text at a word boundary. */
export function shorten(text: string, max: number): string {
  const t = clean(text);
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 1);
  const sp = cut.lastIndexOf(' ');
  return `${(sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[\s,;:.–—-]+$/, '')}…`;
}

/** Label/note pair from one line of text: "Term: meaning" splits; long text moves to the note. */
function labelAndNote(text: string): { label: string; note?: string } {
  const t = plainText(text);
  const m = t.match(/^(.{2,60}?)\s*(?::|—|–| - )\s+(.{3,})$/);
  if (m) return { label: shorten(m[1]!, 60), note: shorten(m[2]!, MIND_LIMITS.maxNote) };
  if (t.length <= 60) return { label: t };
  return { label: shorten(t, 48), note: shorten(t, MIND_LIMITS.maxNote) };
}

// ---------- reading the tree ----------

export function rootOf(nodes: readonly MindNode[]): MindNode | undefined {
  return nodes.find((n) => n.parentId === null);
}

export function childrenMap(nodes: readonly MindNode[]): Map<string, MindNode[]> {
  const map = new Map<string, MindNode[]>();
  for (const n of nodes) {
    if (n.parentId === null) continue;
    const list = map.get(n.parentId) ?? [];
    list.push(n);
    map.set(n.parentId, list);
  }
  return map;
}

/** Ids of a node and everything below it. */
export function subtreeIds(nodes: readonly MindNode[], id: string): Set<string> {
  const kids = childrenMap(nodes);
  const out = new Set<string>();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop()!;
    if (out.has(cur)) continue;
    out.add(cur);
    for (const k of kids.get(cur) ?? []) stack.push(k.id);
  }
  return out;
}

/** Problems with a stored tree; empty when valid. */
export function validateMindTree(nodes: readonly MindNode[]): string[] {
  const errors: string[] = [];
  if (!nodes.length) return ['The map has no nodes'];
  if (nodes.length > MIND_LIMITS.maxNodes) errors.push(`More than ${MIND_LIMITS.maxNodes} nodes`);
  const ids = new Set<string>();
  for (const n of nodes) {
    if (ids.has(n.id)) errors.push(`Duplicate id ${n.id}`);
    ids.add(n.id);
    if (!n.label.trim()) errors.push(`Empty label on ${n.id}`);
    if (n.label.length > MIND_LIMITS.maxLabel) errors.push(`Label too long on ${n.id}`);
  }
  const roots = nodes.filter((n) => n.parentId === null);
  if (roots.length !== 1) errors.push(`Expected one root, found ${roots.length}`);
  for (const n of nodes) if (n.parentId !== null && !ids.has(n.parentId)) errors.push(`Unknown parent for ${n.id}`);
  if (roots.length === 1 && !errors.length) {
    const reached = subtreeIds(nodes, roots[0]!.id);
    if (reached.size !== nodes.length) errors.push('Some nodes are not connected to the root (cycle)');
  }
  return errors;
}

// ---------- building a tree ----------

export interface GraphMap {
  title: string;
  nodes: { id: string; label: string; note?: string }[];
  edges: { from: string; to: string }[];
}

/**
 * Turns an AI node/edge graph into a tree. The root is the node named like the
 * title, else the node with no incoming edges and the most outgoing ones. Edges
 * are followed in either direction (models sometimes reverse them); a node keeps
 * the first parent that reaches it, extra links are dropped, and stray nodes are
 * attached to the root so nothing the model produced is lost.
 */
export function mindTreeFromGraph(g: GraphMap, newId: (i: number) => string = (i) => `n${i}`): { title: string; nodes: MindNode[]; droppedLinks: number } {
  const nodes = g.nodes.slice(0, MIND_LIMITS.maxNodes).filter((n) => plainText(n.label));
  const known = new Set(nodes.map((n) => n.id));
  const edges = g.edges.filter((e) => known.has(e.from) && known.has(e.to) && e.from !== e.to);
  const incoming = new Map<string, number>();
  const outgoing = new Map<string, number>();
  for (const e of edges) {
    incoming.set(e.to, (incoming.get(e.to) ?? 0) + 1);
    outgoing.set(e.from, (outgoing.get(e.from) ?? 0) + 1);
  }
  const titleKey = plainText(g.title).toLowerCase();
  const root =
    nodes.find((n) => plainText(n.label).toLowerCase() === titleKey) ??
    [...nodes].filter((n) => !incoming.get(n.id)).sort((a, b) => (outgoing.get(b.id) ?? 0) - (outgoing.get(a.id) ?? 0))[0] ??
    nodes[0];
  if (!root) return { title: shorten(plainText(g.title) || 'Mind map', 80), nodes: [{ id: newId(0), label: shorten(plainText(g.title) || 'Mind map', 60), parentId: null }], droppedLinks: 0 };

  // Forward edges first, then reversed ones, so the model's direction wins when it is consistent.
  const adj = new Map<string, string[]>();
  const link = (a: string, b: string) => adj.set(a, [...(adj.get(a) ?? []), b]);
  for (const e of edges) link(e.from, e.to);
  for (const e of edges) link(e.to, e.from);

  const parent = new Map<string, string | null>([[root.id, null]]);
  const depth = new Map<string, number>([[root.id, 0]]);
  const queue = [root.id];
  while (queue.length) {
    const cur = queue.shift()!;
    for (const next of adj.get(cur) ?? []) {
      if (parent.has(next) || depth.get(cur)! + 1 > MIND_LIMITS.maxDepth) continue;
      parent.set(next, cur);
      depth.set(next, depth.get(cur)! + 1);
      queue.push(next);
    }
  }
  for (const n of nodes) if (!parent.has(n.id)) parent.set(n.id, root.id);

  // Fresh, safe ids in breadth-first order (root first).
  const order = [...parent.keys()];
  const idMap = new Map(order.map((id, i) => [id, newId(i)]));
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const out: MindNode[] = order.map((id) => {
    const n = byId.get(id)!;
    const ln = labelAndNote(n.label);
    const note = n.note ? shorten(plainText(n.note), MIND_LIMITS.maxNote) : ln.note;
    const p = parent.get(id)!;
    return { id: idMap.get(id)!, label: ln.label, ...(note ? { note } : {}), parentId: p === null ? null : idMap.get(p)! };
  });
  const treeEdges = out.length - 1;
  const uniqueEdges = new Set(edges.map((e) => [e.from, e.to].sort().join('\u0000'))).size;
  // Models like to title it "X Mind Map"; the screen already says it's a mind map.
  const title = plainText(g.title).replace(/\s*[-–—:]?\s*(?:concept\s+)?mind\s*-?\s*map$/i, '');
  return { title: shorten(title || out[0]!.label, 80), nodes: out, droppedLinks: Math.max(0, uniqueEdges - treeEdges) };
}

/**
 * Builds a tree from Markdown notes: the title (or first "#" heading) is the root,
 * "##"/"###" headings become branches, list items (by indentation) go under the
 * heading above them, and "**Term**: meaning" items show the meaning as a note.
 */
export function mindTreeFromMarkdown(title: string, md: string, newId: (i: number) => string = (i) => `n${i}`): { title: string; nodes: MindNode[] } {
  const lines = md.replace(/\r\n?/g, '\n').split('\n');
  const h1 = lines.find((l) => /^#\s+\S/.test(l));
  const rootLabel = shorten(plainText(title) || (h1 ? h1.replace(/^#\s+/, '') : '') || 'Mind map', 60);
  const nodes: MindNode[] = [{ id: newId(0), label: rootLabel, parentId: null }];
  let count = 1;
  const add = (label: string, parentId: string, note?: string): string | null => {
    if (nodes.length >= MIND_LIMITS.maxNodes || !label) return null;
    const id = newId(count++);
    nodes.push({ id, label, ...(note ? { note } : {}), parentId });
    return id;
  };

  // Heading stack: index = heading level - 1 (level 1 is the root).
  const headings: (string | null)[] = [nodes[0]!.id];
  // List stack per indentation.
  let list: { indent: number; id: string }[] = [];
  let rootNoteSet = false;
  let inCode = false;

  for (const raw of lines) {
    if (/^\s*```/.test(raw)) {
      inCode = !inCode;
      continue;
    }
    if (inCode || !raw.trim()) continue;
    const heading = raw.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/);
    if (heading) {
      const level = heading[1]!.length;
      list = [];
      if (level === 1) continue; // the root
      const parentLevel = Math.min(level - 1, headings.length);
      let parentId: string | null = null;
      for (let l = parentLevel - 1; l >= 0 && !parentId; l--) parentId = headings[l] ?? null;
      const { label, note } = labelAndNote(heading[2]!);
      const id = add(label, parentId ?? nodes[0]!.id, note);
      headings.length = level - 1;
      headings[level - 1] = id;
      continue;
    }
    const item = raw.match(/^(\s*)(?:[-*+]|\d+[.)])\s+(.+)$/);
    const currentHeading = [...headings].reverse().find((h): h is string => !!h) ?? nodes[0]!.id;
    if (item) {
      const indent = item[1]!.replace(/\t/g, '  ').length;
      while (list.length && list[list.length - 1]!.indent >= indent) list.pop();
      const parentId = list.length ? list[list.length - 1]!.id : currentHeading;
      const { label, note } = labelAndNote(item[2]!);
      const id = add(label, parentId, note);
      if (id) list.push({ indent, id });
      continue;
    }
    // Plain paragraph: the first one under the title describes the root; others are skipped.
    if (!rootNoteSet && currentHeading === nodes[0]!.id && !raw.startsWith('>')) {
      const text = plainText(raw);
      if (text.length > 10) {
        nodes[0]!.note = shorten(text, MIND_LIMITS.maxNote);
        rootNoteSet = true;
      }
    }
  }
  // Headings with no content underneath still show; empty "Key terms" lines etc. are dropped above.
  return { title: rootLabel, nodes };
}

/** Offline map from any study text: Markdown is used as is; plain text goes through the offline notes extractor first. */
export function mindTreeFromText(topic: string, text: string, newId?: (i: number) => string): { title: string; nodes: MindNode[] } {
  const structured = /^\s*(#{2,6}\s|[-*+]\s|\d+[.)]\s)/m.test(text);
  return mindTreeFromMarkdown(topic, structured ? text : notesFromText(topic, text), newId);
}

// ---------- editing (pure; each returns a new array) ----------

export function addMindChild(nodes: readonly MindNode[], parentId: string, label: string, id: string): MindNode[] {
  if (!nodes.some((n) => n.id === parentId) || nodes.length >= MIND_LIMITS.maxNodes) return [...nodes];
  const text = shorten(plainText(label), MIND_LIMITS.maxLabel);
  if (!text) return [...nodes];
  return [...nodes, { id, label: text, parentId }];
}

export function editMindNode(nodes: readonly MindNode[], id: string, patch: { label?: string; note?: string }): MindNode[] {
  return nodes.map((n) => {
    if (n.id !== id) return n;
    const label = patch.label === undefined ? n.label : shorten(plainText(patch.label), MIND_LIMITS.maxLabel) || n.label;
    const note = patch.note === undefined ? n.note : shorten(plainText(patch.note), MIND_LIMITS.maxNote);
    const next: MindNode = { id: n.id, label, parentId: n.parentId };
    if (note) next.note = note;
    return next;
  });
}

/** Removes a node and everything under it. The root can't be removed. */
export function removeMindNode(nodes: readonly MindNode[], id: string): MindNode[] {
  const node = nodes.find((n) => n.id === id);
  if (!node || node.parentId === null) return [...nodes];
  const gone = subtreeIds(nodes, id);
  return nodes.filter((n) => !gone.has(n.id));
}

/** Moves a node up or down among its siblings (changes the order shown). */
export function reorderMindNode(nodes: readonly MindNode[], id: string, dir: -1 | 1): MindNode[] {
  const node = nodes.find((n) => n.id === id);
  if (!node || node.parentId === null) return [...nodes];
  const siblings = nodes.filter((n) => n.parentId === node.parentId);
  const i = siblings.findIndex((n) => n.id === id);
  const j = i + dir;
  if (j < 0 || j >= siblings.length) return [...nodes];
  const a = nodes.indexOf(siblings[i]!);
  const b = nodes.indexOf(siblings[j]!);
  const out = [...nodes];
  [out[a], out[b]] = [out[b]!, out[a]!];
  return out;
}

// ---------- outline and export ----------

/** Nested Markdown list: the accessible text version and the "copy as outline" export. */
export function mindOutlineMarkdown(nodes: readonly MindNode[]): string {
  const root = rootOf(nodes);
  if (!root) return '';
  const kids = childrenMap(nodes);
  const lines = [`# ${root.label}`, ''];
  if (root.note) lines.push(root.note, '');
  const walk = (id: string, depth: number) => {
    for (const k of kids.get(id) ?? []) {
      lines.push(`${'  '.repeat(depth)}- ${k.note ? `**${k.label}**: ${k.note}` : k.label}`);
      walk(k.id, depth + 1);
    }
  };
  walk(root.id, 0);
  return lines.join('\n');
}

/** Splits a label into lines of at most `max` characters for drawing. */
export function wrapLabel(label: string, max = 22, maxLines = 3): string[] {
  const words = label.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const word = w.length > max ? `${w.slice(0, max - 1)}…` : w;
    if (!cur) cur = word;
    else if (`${cur} ${word}`.length <= max) cur = `${cur} ${word}`;
    else {
      lines.push(cur);
      cur = word;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1]!.slice(0, max - 1).replace(/\s+$/, '')}…`;
    return kept;
  }
  return lines;
}

/** Box spacing, shared with the app so drawn text lines up with the layout. */
const LAYOUT = { charW: 7.4, lineH: 18, padX: 14, padY: 13, gapX: 56, gapY: 14, margin: 24, minW: 72, maxChars: 22 } as const;
export const MIND_LAYOUT = LAYOUT;

export interface MindBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number;
  lines: string[];
  /** Hidden children (collapsed branch). */
  hiddenChildren: number;
  parentId: string | null;
}

export interface MindLayout {
  boxes: MindBox[];
  width: number;
  height: number;
}


/**
 * Left-to-right tree layout: each depth is a column, leaves are stacked top to
 * bottom and parents are centred on their children. Collapsed nodes hide their
 * branch. Deterministic, so the same map always looks the same.
 */
export function layoutMindMap(nodes: readonly MindNode[], collapsed: ReadonlySet<string> = new Set()): MindLayout {
  const root = rootOf(nodes);
  if (!root) return { boxes: [], width: 0, height: 0 };
  const kids = childrenMap(nodes);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const visibleKids = (id: string) => (collapsed.has(id) ? [] : (kids.get(id) ?? []));

  const size = new Map<string, { w: number; h: number; lines: string[] }>();
  const colW: number[] = [];
  const depthOf = new Map<string, number>();
  const measure = (id: string, depth: number) => {
    const n = byId.get(id)!;
    const lines = wrapLabel(n.label, LAYOUT.maxChars);
    const w = Math.max(LAYOUT.minW, Math.ceil(Math.max(...lines.map((l) => l.length)) * LAYOUT.charW) + LAYOUT.padX * 2);
    const h = lines.length * LAYOUT.lineH + LAYOUT.padY * 2;
    size.set(id, { w, h, lines });
    depthOf.set(id, depth);
    colW[depth] = Math.max(colW[depth] ?? 0, w);
    for (const k of visibleKids(id)) measure(k.id, depth + 1);
  };
  measure(root.id, 0);

  const colX: number[] = [];
  colW.forEach((w, i) => (colX[i] = i === 0 ? LAYOUT.margin : colX[i - 1]! + colW[i - 1]! + LAYOUT.gapX));

  const boxes: MindBox[] = [];
  let cursorY: number = LAYOUT.margin;
  const place = (id: string): number => {
    const s = size.get(id)!;
    const depth = depthOf.get(id)!;
    const ch = visibleKids(id);
    let centre: number;
    if (!ch.length) {
      centre = cursorY + s.h / 2;
      cursorY += s.h + LAYOUT.gapY;
    } else {
      const centres = ch.map((k) => place(k.id));
      centre = (centres[0]! + centres[centres.length - 1]!) / 2;
      // Keep a parent taller than its children's span from overlapping the next branch.
      cursorY = Math.max(cursorY, centre + s.h / 2 + LAYOUT.gapY);
    }
    const n = byId.get(id)!;
    boxes.push({ id, x: colX[depth]!, y: centre - s.h / 2, w: s.w, h: s.h, depth, lines: s.lines, hiddenChildren: collapsed.has(id) ? (kids.get(id)?.length ?? 0) : 0, parentId: n.parentId });
    return centre;
  };
  place(root.id);

  const minY = Math.min(...boxes.map((b) => b.y));
  if (minY < LAYOUT.margin) for (const b of boxes) b.y += LAYOUT.margin - minY;
  const width = Math.max(...boxes.map((b) => b.x + b.w)) + LAYOUT.margin;
  const height = Math.max(...boxes.map((b) => b.y + b.h)) + LAYOUT.margin;
  // Root first, then in reading order, so screen readers and tab order follow the tree.
  const order = new Map<string, number>();
  const walk = (id: string) => {
    order.set(id, order.size);
    for (const k of visibleKids(id)) walk(k.id);
  };
  walk(root.id);
  boxes.sort((a, b) => order.get(a.id)! - order.get(b.id)!);
  return { boxes, width, height };
}

const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

export interface MindSvgColors {
  background: string;
  card: string;
  rootFill: string;
  rootText: string;
  text: string;
  border: string;
  line: string;
}

/** A standalone SVG file of the whole map (all branches open). Text is escaped; no scripts or links. */
export function mindMapSvg(nodes: readonly MindNode[], colors: MindSvgColors): string {
  const { boxes, width, height } = layoutMindMap(nodes);
  const byId = new Map(boxes.map((b) => [b.id, b]));
  const title = escXml(rootOf(nodes)?.label ?? 'Mind map');
  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    `<rect width="100%" height="100%" fill="${colors.background}"/>`,
  ];
  for (const b of boxes) {
    const p = b.parentId ? byId.get(b.parentId) : undefined;
    if (!p) continue;
    const x1 = p.x + p.w;
    const y1 = p.y + p.h / 2;
    const x2 = b.x;
    const y2 = b.y + b.h / 2;
    const mx = (x1 + x2) / 2;
    parts.push(`<path d="M${x1} ${y1} C${mx} ${y1} ${mx} ${y2} ${x2} ${y2}" fill="none" stroke="${colors.line}" stroke-width="1.6"/>`);
  }
  for (const b of boxes) {
    const root = b.parentId === null;
    parts.push(`<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${root ? colors.rootFill : colors.card}" stroke="${root ? colors.rootFill : colors.border}"/>`);
    b.lines.forEach((line, i) => {
      const ty = b.y + LAYOUT.padY + LAYOUT.lineH * (i + 0.75);
      parts.push(`<text x="${b.x + b.w / 2}" y="${ty}" text-anchor="middle" font-family="Inter, Segoe UI, Arial, sans-serif" font-size="13" font-weight="${root ? 700 : 500}" fill="${root ? colors.rootText : colors.text}">${escXml(line)}</text>`);
    });
  }
  parts.push('</svg>');
  return parts.join('\n');
}
