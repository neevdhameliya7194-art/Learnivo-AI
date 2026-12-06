import { describe, expect, it } from 'vitest';
import {
  addMindChild,
  AiMindMapSchema,
  editMindNode,
  layoutMindMap,
  MIND_LIMITS,
  mindMapSvg,
  mindOutlineMarkdown,
  mindTreeFromGraph,
  mindTreeFromMarkdown,
  mindTreeFromText,
  plainText,
  removeMindNode,
  reorderMindNode,
  rootOf,
  validateMindTree,
  wrapLabel,
  type MindNode,
} from '../src';

const OS_GRAPH = {
  title: 'Deadlocks',
  nodes: [
    { id: 'root', label: 'Deadlocks' },
    { id: 'c', label: 'Coffman conditions', note: 'All four must hold for a deadlock.' },
    { id: 'c1', label: 'Mutual exclusion' },
    { id: 'c2', label: 'Hold and wait' },
    { id: 'h', label: 'Handling' },
    { id: 'h1', label: 'Avoidance: Banker’s algorithm' },
  ],
  edges: [
    { from: 'root', to: 'c' },
    { from: 'c', to: 'c1' },
    { from: 'c2', to: 'c' }, // reversed by the model
    { from: 'root', to: 'h' },
    { from: 'h', to: 'h1' },
    { from: 'c1', to: 'h1' }, // extra cross-link
  ],
};

const label = (nodes: MindNode[], id: string | null) => nodes.find((n) => n.id === id)?.label;

describe('mind map from AI graph', () => {
  it('builds a valid tree rooted at the topic, following reversed edges and dropping extra links', () => {
    const { nodes, droppedLinks, title } = mindTreeFromGraph(OS_GRAPH);
    expect(title).toBe('Deadlocks');
    expect(validateMindTree(nodes)).toEqual([]);
    expect(rootOf(nodes)!.label).toBe('Deadlocks');
    const parentOf = (l: string) => label(nodes, nodes.find((n) => n.label === l)!.parentId);
    expect(parentOf('Hold and wait')).toBe('Coffman conditions');
    expect(parentOf('Avoidance')).toBe('Handling');
    expect(droppedLinks).toBe(1);
    // "Term: meaning" labels split into label and note; model notes are kept.
    expect(nodes.find((n) => n.label === 'Avoidance')!.note).toBe('Banker’s algorithm');
    expect(nodes.find((n) => n.label === 'Coffman conditions')!.note).toMatch(/All four/);
    // Fresh, safe ids
    expect(nodes.map((n) => n.id)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4', 'n5']);
  });

  it('attaches stray nodes to the root instead of losing them, and survives cycles', () => {
    const { nodes } = mindTreeFromGraph({
      title: 'Graphs',
      nodes: [
        { id: 'a', label: 'Graphs' },
        { id: 'b', label: 'BFS' },
        { id: 'c', label: 'DFS' },
        { id: 'd', label: 'Dijkstra' },
      ],
      edges: [
        { from: 'a', to: 'b' },
        { from: 'b', to: 'c' },
        { from: 'c', to: 'b' },
        { from: 'x', to: 'a' },
      ],
    });
    expect(validateMindTree(nodes)).toEqual([]);
    expect(label(nodes, nodes.find((n) => n.label === 'Dijkstra')!.parentId)).toBe('Graphs');
  });

  it('drops a "Mind Map" suffix from the title (seen in live Groq output)', () => {
    expect(mindTreeFromGraph({ ...OS_GRAPH, title: 'TCP Congestion Control Mind Map' }).title).toBe('TCP Congestion Control');
    expect(mindTreeFromGraph({ ...OS_GRAPH, title: 'Deadlocks – concept mind-map' }).title).toBe('Deadlocks');
  });

  it('the AI schema rejects unknown edge targets and duplicate ids, and accepts notes', () => {
    expect(AiMindMapSchema.safeParse({ title: 'M', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], edges: [{ from: 'a', to: 'z' }] }).success).toBe(false);
    expect(AiMindMapSchema.safeParse({ title: 'M', nodes: [{ id: 'a', label: 'A' }, { id: 'a', label: 'B' }], edges: [] }).success).toBe(false);
    expect(AiMindMapSchema.safeParse({ title: 'M', nodes: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B', note: 'why' }], edges: [{ from: 'a', to: 'b' }] }).success).toBe(true);
  });
});

describe('mind map from notes (offline, no AI)', () => {
  const md = [
    '# Paging',
    '',
    'Paging splits memory into fixed-size frames.',
    '',
    '## Key concepts',
    '',
    '- **Page table**: maps pages to frames',
    '- **TLB**: a cache of recent translations',
    '  - Hit ratio matters',
    '## Formulas',
    '- EAT = h·(t+m) + (1−h)·(t+2m)',
    '### Variants',
    '1. Two-level paging',
    '```',
    '- not a node',
    '```',
  ].join('\n');

  it('turns headings and nested lists into branches', () => {
    const { nodes } = mindTreeFromMarkdown('Paging', md);
    expect(validateMindTree(nodes)).toEqual([]);
    const root = rootOf(nodes)!;
    expect(root.label).toBe('Paging');
    expect(root.note).toBe('Paging splits memory into fixed-size frames.');
    const byLabel = (l: string) => nodes.find((n) => n.label === l)!;
    expect(label(nodes, byLabel('Key concepts').parentId)).toBe('Paging');
    expect(byLabel('Page table').note).toBe('maps pages to frames');
    expect(label(nodes, byLabel('Hit ratio matters').parentId)).toBe('TLB');
    expect(label(nodes, byLabel('Variants').parentId)).toBe('Formulas');
    expect(label(nodes, byLabel('Two-level paging').parentId)).toBe('Variants');
    expect(nodes.some((n) => n.label === 'not a node')).toBe(false);
  });

  it('plain text goes through the offline extractor first', () => {
    const text = 'A semaphore is a synchronisation variable used to control access. Deadlock: a set of processes each waiting for another. Starvation: a process waits indefinitely for a resource.';
    const { nodes } = mindTreeFromText('Synchronisation', text);
    expect(validateMindTree(nodes)).toEqual([]);
    expect(nodes.length).toBeGreaterThan(2);
    expect(nodes.some((n) => n.label === 'Deadlock')).toBe(true);
  });

  it('never exceeds the node limit', () => {
    const big = Array.from({ length: 200 }, (_, i) => `- Item ${i}`).join('\n');
    const { nodes } = mindTreeFromMarkdown('Big', big);
    expect(nodes).toHaveLength(MIND_LIMITS.maxNodes);
    expect(validateMindTree(nodes)).toEqual([]);
  });
});

describe('editing', () => {
  const base = mindTreeFromGraph(OS_GRAPH).nodes;
  it('adds, renames, reorders and removes branches without breaking the tree', () => {
    let n = addMindChild(base, 'n0', '  Recovery  ', 'new1');
    expect(n.find((x) => x.id === 'new1')).toMatchObject({ label: 'Recovery', parentId: 'n0' });
    n = editMindNode(n, 'new1', { label: 'Recovery **methods**', note: 'kill or preempt' });
    expect(n.find((x) => x.id === 'new1')).toMatchObject({ label: 'Recovery methods', note: 'kill or preempt' });
    n = editMindNode(n, 'new1', { note: '' });
    expect(n.find((x) => x.id === 'new1')!.note).toBeUndefined();
    const before = n.filter((x) => x.parentId === 'n0').map((x) => x.label);
    n = reorderMindNode(n, 'new1', -1);
    const after = n.filter((x) => x.parentId === 'n0').map((x) => x.label);
    expect(after).toEqual([before[0], 'Recovery methods', before[1]]);
    const coffman = n.find((x) => x.label === 'Coffman conditions')!;
    n = removeMindNode(n, coffman.id);
    expect(n.some((x) => x.label === 'Mutual exclusion' || x.label === 'Hold and wait')).toBe(false);
    expect(validateMindTree(n)).toEqual([]);
    expect(removeMindNode(n, 'n0')).toHaveLength(n.length); // root stays
    expect(addMindChild(n, 'missing', 'x', 'y')).toHaveLength(n.length);
  });

  it('validation catches broken trees', () => {
    expect(validateMindTree([])).not.toEqual([]);
    expect(validateMindTree([{ id: 'a', label: 'A', parentId: null }, { id: 'b', label: 'B', parentId: null }])).toContain('Expected one root, found 2');
    expect(validateMindTree([{ id: 'a', label: 'A', parentId: null }, { id: 'b', label: 'B', parentId: 'c' }, { id: 'c', label: 'C', parentId: 'b' }]).join()).toMatch(/cycle/);
  });
});

describe('layout, outline and export', () => {
  const nodes = mindTreeFromGraph(OS_GRAPH).nodes;

  it('lays out left to right with no overlapping boxes, root first in reading order', () => {
    const { boxes, width, height } = layoutMindMap(nodes);
    expect(boxes).toHaveLength(nodes.length);
    expect(boxes[0]!.parentId).toBeNull();
    for (const b of boxes) {
      expect(b.x + b.w).toBeLessThanOrEqual(width);
      expect(b.y + b.h).toBeLessThanOrEqual(height);
      if (b.parentId) expect(b.x).toBeGreaterThan(boxes.find((p) => p.id === b.parentId)!.x);
    }
    for (let i = 0; i < boxes.length; i++)
      for (let j = i + 1; j < boxes.length; j++) {
        const a = boxes[i]!;
        const c = boxes[j]!;
        const overlap = a.x < c.x + c.w && c.x < a.x + a.w && a.y < c.y + c.h && c.y < a.y + a.h;
        expect(overlap).toBe(false);
      }
    // Same input, same picture.
    expect(layoutMindMap(nodes)).toEqual(layoutMindMap(nodes));
  });

  it('collapsing a branch hides its children and reports how many', () => {
    const coffman = nodes.find((n) => n.label === 'Coffman conditions')!;
    const { boxes } = layoutMindMap(nodes, new Set([coffman.id]));
    expect(boxes).toHaveLength(nodes.length - 2);
    expect(boxes.find((b) => b.id === coffman.id)!.hiddenChildren).toBe(2);
  });

  it('exports a nested outline and an escaped, script-free SVG', () => {
    const outline = mindOutlineMarkdown(nodes);
    expect(outline.split('\n')[0]).toBe('# Deadlocks');
    expect(outline).toContain('- **Coffman conditions**: All four must hold for a deadlock.');
    expect(outline).toContain('  - Mutual exclusion');
    const evil = addMindChild(nodes, 'n0', '<script>alert(1)</script> & "x"', 'e');
    const svg = mindMapSvg(evil, { background: '#fff', card: '#fff', rootFill: '#076F63', rootText: '#fff', text: '#0B1325', border: '#ccc', line: '#999' });
    expect(svg.startsWith('<svg')).toBe(true);
    expect(svg).not.toContain('<script');
    expect(svg).toContain('&lt;script&gt;');
    expect(svg).toContain('<title>Deadlocks</title>');
  });

  it('wraps long labels and strips Markdown', () => {
    expect(wrapLabel('Inter-process communication with shared memory segments', 22)).toEqual(['Inter-process', 'communication with', 'shared memory segments']);
    expect(wrapLabel('a b c d e f g h i j k l m n o p q r s t u v w x y z aa bb cc dd ee ff gg hh', 10, 2)[1]!.endsWith('…')).toBe(true);
    expect(plainText('**Big-O** of `sort` is $O(n \\log n)$ [p.3]')).not.toMatch(/[\\$*`]|\[p/);
    expect(plainText('$O(n \\log n)$')).toMatch(/^O\(n log n\)$/);
    expect(plainText('$t_{i}$ and $x^2$')).not.toMatch(/[\\${}]/);
  });
});
