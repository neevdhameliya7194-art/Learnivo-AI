import { describe, expect, it } from 'vitest';
import {
  AiFlashcardsSchema,
  AiMindMapSchema,
  AiQuizSchema,
  backoffMs,
  buildIndex,
  chunkPages,
  compactOutbox,
  extractiveAnswer,
  extractJson,
  flashcardsFromText,
  termOf,
  hasSufficientEvidence,
  latexToText,
  mergeRecord,
  notesFromText,
  parseInline,
  inlineToPlain,
  parseMarkdown,
  quizFromCards,
  search,
  unionById,
} from '../src';

const OS_PAGES = [
  { page: 1, text: 'Operating Systems overview.\n\nAn operating system is software that manages hardware resources and provides services to programs.' },
  { page: 2, text: 'Deadlock: a situation where a set of processes are blocked because each holds a resource and waits for another.\n\nThe four Coffman conditions are mutual exclusion, hold and wait, no preemption and circular wait.' },
  { page: 3, text: 'Paging divides memory into fixed-size frames. The page table maps virtual pages to physical frames. A TLB caches recent translations.' },
];

describe('retrieval with page citations', () => {
  const chunks = chunkPages('doc1', OS_PAGES, { maxChars: 300 });
  const index = buildIndex(chunks);

  it('chunks never span pages and ids are stable', () => {
    expect(chunks.every((c) => OS_PAGES.find((p) => p.page === c.page)!.text.includes(c.text.split('\n')[0]!.slice(0, 20)))).toBe(true);
    expect(chunkPages('doc1', OS_PAGES, { maxChars: 300 }).map((c) => c.id)).toEqual(chunks.map((c) => c.id));
  });

  it('finds the right page for a question', () => {
    const hits = search(index, 'What are the conditions for deadlock?');
    expect(hits[0]!.chunk.page).toBe(2);
    expect(hasSufficientEvidence('What are the conditions for deadlock?', hits)).toBe(true);
    const ans = extractiveAnswer('conditions for deadlock', hits);
    expect(ans[0]!.page).toBe(2);
  });

  it('reports missing evidence for unrelated questions', () => {
    const q = 'Explain Fourier transform convolution theorem';
    expect(hasSufficientEvidence(q, search(index, q))).toBe(false);
  });

  it('handles empty pages (scanned PDFs) by producing no chunks', () => {
    expect(chunkPages('scan', [{ page: 1, text: '   ' }, { page: 2, text: '' }])).toHaveLength(0);
  });
});

describe('safe markdown', () => {
  it('drops javascript: links but keeps their text', () => {
    const nodes = parseInline('click [here](javascript:alert(1)) or [docs](https://example.com)');
    expect(nodes.some((n) => n.type === 'link' && n.href.startsWith('javascript'))).toBe(false);
    expect(nodes.some((n) => n.type === 'link' && n.href === 'https://example.com')).toBe(true);
  });
  it('never produces HTML nodes from raw tags', () => {
    const blocks = parseMarkdown('<script>alert(1)</script>\n\n<img src=x onerror=alert(1)>');
    expect(blocks.every((b) => b.type === 'paragraph')).toBe(true);
  });
  it('parses code fences, math, lists, tables and page citations', () => {
    const md = '# Title\n\nText with `code` and $x^2$ [p.3]\n\n```python\nprint(1)\n```\n\n$$\n\\frac{a}{b}\n$$\n\n- one\n- two\n\n1. first\n2. second\n\n| A | B |\n|---|---|\n| 1 | 2 |';
    const b = parseMarkdown(md);
    expect(b.map((x) => x.type)).toEqual(['heading', 'paragraph', 'code', 'math', 'list', 'list', 'table']);
    const para = b[1]!;
    expect(para.type === 'paragraph' && para.children.some((c) => c.type === 'cite' && c.page === 3)).toBe(true);
  });
  it('renders LaTeX \\( \\) and \\[ \\] delimiters used by AI models (real Groq output)', () => {
    const md = 'Each branch follows Ohm’s law\n\n\\[\nI_k = \\frac{V}{R_k}.\n\\]\n\nwith \\(V\\) the voltage and \\(12\\text{ V}\\) applied.\n\n\\[ I = 1.8\\text{ mA} \\]';
    const b = parseMarkdown(md);
    expect(b.map((x) => x.type)).toEqual(['paragraph', 'math', 'paragraph', 'math']);
    expect(b[1]).toEqual({ type: 'math', text: 'I_k = \\frac{V}{R_k}.' });
    const p = b[2]!;
    const maths = p.type === 'paragraph' ? p.children.filter((c) => c.type === 'math').map((c) => (c as { text: string }).text) : [];
    expect(maths).toEqual(['V', '12\\text{ V}']);
    // an escaped bracket that is not math stays literal
    expect(inlineToPlain(parseInline('use \\[brackets\\] here'))).toBe('use [brackets] here');
  });
  it('recognises citation variants models produce', () => {
    const pages = (s: string) => parseInline(s).filter((n) => n.type === 'cite').map((n) => (n as { page: number }).page);
    expect(pages('FIFO suffers from it. [Source: p.3]')).toEqual([3]);
    expect(pages('see [p. 4] and [page 7]')).toEqual([4, 7]);
    expect(pages('both [p.3, p.5]')).toEqual([3, 5]);
    expect(pages('range [pp. 3-4]')).toEqual([3, 4]);
    expect(pages('shares memory. [ p.2 ]')).toEqual([2]); // real Groq output
    expect(pages('a normal [link](https://example.com) and [note]')).toEqual([]);
  });
  it('does not treat currency like math', () => {
    expect(parseInline('costs $5 and $10').every((n) => n.type === 'text')).toBe(true);
  });
});

describe('latex to text', () => {
  it('renders common engineering notation legibly', () => {
    expect(latexToText('x^2 + y_1')).toBe('x² + y₁');
    expect(latexToText('t_{1/2} = 0.693/k')).toBe('t½ = 0.693/k');
    expect(latexToText('K_{eq} + t_{75\\%}')).toBe('K_eq + t_75%');
    expect(latexToText('A \\xrightarrow{k_1} B')).toBe('A —k₁→ B');
    expect(latexToText('\\frac{a+b}{2}')).toBe('(a+b)/2');
    expect(latexToText('O(n \\log n)')).toBe('O(n log n)');
    expect(latexToText('\\sqrt{x}')).toBe('√x');
    expect(latexToText('\\alpha \\leq \\beta')).toBe('α ≤ β');
  });

  it('keeps brackets only where they are needed', () => {
    expect(latexToText(String.raw`\frac{\sqrt{\pi}}{2}`)).toBe('√π/2');
    expect(latexToText(String.raw`\frac{\hat{y}}{2}`)).toBe('ŷ/2'); // y + combining circumflex
    expect(latexToText(String.raw`\frac{1}{\det A}`)).toBe('1/(det A)');
    expect(latexToText(String.raw`x = \frac{-b \pm \sqrt{b^2 - 4ac}}{2a}`)).toBe('x = (-b ± √(b² - 4ac))/2a');
  });

  it('writes matrices, cases and aligned steps readably', () => {
    expect(latexToText(String.raw`\begin{bmatrix} 1 & 2 \\ 3 & 4 \end{bmatrix}`)).toBe('[1 2; 3 4]');
    expect(latexToText(String.raw`\det \begin{vmatrix} a & b \\ c & d \end{vmatrix} = ad - bc`)).toBe('det |a b; c d| = ad - bc');
    expect(latexToText(String.raw`\begin{pmatrix} x \\ y \end{pmatrix}`)).toBe('(x; y)');
    expect(latexToText(String.raw`\begin{array}{cc} 1 & 0 \\ 0 & 1 \end{array}`)).toBe('[1 0; 0 1]');
    expect(latexToText(String.raw`f(x) = \begin{cases} 1 & \text{if } x > 0 \\ 0 & \text{otherwise} \end{cases}`)).toBe('f(x) = { 1 if x > 0\n{ 0 otherwise');
    expect(latexToText(String.raw`\begin{aligned} a &= b + c \\ &= d \end{aligned}`)).toBe('a = b + c\n= d');
  });

  it('knows more engineering commands and never drops unknown ones', () => {
    expect(latexToText(String.raw`\binom{n}{k} = \frac{n!}{k!(n-k)!}`)).toBe('C(n, k) = n!/(k!(n-k)!)');
    expect(latexToText(String.raw`\lfloor n/2 \rfloor \equiv a \pmod{m}`)).toBe('⌊ n/2 ⌋ ≡ a (mod m)');
    expect(latexToText(String.raw`50\% \text{ of } \dot{x}`)).toBe('50% of ẋ'); // x + combining dot above
    expect(latexToText(String.raw`\left. \frac{dy}{dx} \right|_{x=0}`)).toBe('dy/dx |ₓ₌₀');
    expect(latexToText(String.raw`\gcd(a, b) \cdot \operatorname{lcm}(a, b) = ab`)).toBe('gcd(a, b) · lcm(a, b) = ab');
    expect(latexToText(String.raw`\begin{foo} x`)).toBe(String.raw`\begin{foo} x`);
    expect(latexToText(String.raw`\unknowncmd{x}`)).toContain(String.raw`\unknowncmd`);
  });

  it('arrows survive: \\left and \\right are only removed as whole commands', () => {
    expect(latexToText(String.raw`a \rightarrow b \leftarrow c \leftrightarrow d`)).toBe('a → b ← c ↔ d');
    expect(latexToText(String.raw`A \rightleftharpoons B`)).toBe('A ⇌ B');
    expect(latexToText(String.raw`\left( x \right)`)).toBe('( x )');
  });

  it('never hangs or crashes on malformed or hostile input', () => {
    // Review finding 2026-12-07: an unclosed \sqrt[ restarted the parser forever.
    expect(latexToText(String.raw`y + \sqrt[n x`)).toMatch(/^y \+ √.*n x$/);
    expect(latexToText(String.raw`\frac{a`)).toBe('a/()');
    expect(latexToText('\\')).toBe('\\');
    expect(latexToText('x^')).toBe('x'); // a dangling ^ has nothing to raise
    expect(latexToText('{{{')).toBe('');
    const deep = 'x^{'.repeat(15_000);
    const t0 = Date.now();
    expect(() => latexToText(deep)).not.toThrow();
    expect(() => latexToText('\\frac{'.repeat(5_000))).not.toThrow();
    expect(() => latexToText('\\sqrt['.repeat(5_000))).not.toThrow();
    expect(Date.now() - t0).toBeLessThan(2_000);
  });
});

describe('AI output validation', () => {
  it('rejects quizzes whose answer is out of range or options duplicate', () => {
    const bad = { title: 'T', questions: [{ prompt: 'What is 2+2?', options: ['4', '4', '5', '6'], answerIndex: 0, explanation: 'Basic sum.' }] };
    expect(AiQuizSchema.safeParse(bad).success).toBe(false);
    const bad2 = { title: 'T', questions: [{ prompt: 'What is 2+2?', options: ['4', '3', '5', '6'], answerIndex: 4, explanation: 'Basic sum.' }] };
    expect(AiQuizSchema.safeParse(bad2).success).toBe(false);
    const ok = { title: 'Arithmetic', questions: [{ prompt: 'What is 2+2?', options: ['4', '3', '5', '6'], answerIndex: 0, explanation: 'Basic sum.' }] };
    expect(AiQuizSchema.safeParse(ok).success).toBe(true);
  });
  it('rejects empty or duplicate flashcards', () => {
    expect(AiFlashcardsSchema.safeParse({ cards: [{ front: 'TCP', back: 'x' }, { front: 'tcp', back: 'y' }] }).success).toBe(false);
    expect(AiFlashcardsSchema.safeParse({ cards: [] }).success).toBe(false);
  });
  it('rejects mind maps with dangling edges', () => {
    expect(AiMindMapSchema.safeParse({ title: 'M', nodes: [{ id: 'a', label: 'A' }], edges: [{ from: 'a', to: 'b' }] }).success).toBe(false);
  });
  it('extracts JSON from fenced or chatty model output and survives malformed JSON', () => {
    expect(extractJson('Sure! ```json\n{"a": {"b": "}"}}\n``` hope it helps')).toEqual({ a: { b: '}' } });
    expect(extractJson('Here: {"x": 1} trailing')).toEqual({ x: 1 });
    expect(extractJson('{"x": 1,,}')).toBeNull();
    expect(extractJson('no json')).toBeNull();
  });
});

describe('offline generators', () => {
  const text = 'TCP: a connection-oriented transport protocol with reliable delivery.\nUDP: a connectionless transport protocol without delivery guarantees.\nDNS: the system that maps domain names to IP addresses.\nARP: resolves IP addresses to MAC addresses on a local network.\nA router is a device that forwards packets between networks.';
  it('extracts definition flashcards', () => {
    const cards = flashcardsFromText(text);
    expect(cards.length).toBeGreaterThanOrEqual(5);
    expect(cards[0]).toEqual({ front: 'What is TCP?', back: 'a connection-oriented transport protocol with reliable delivery.' });
    expect(cards.map((c) => c.front)).toContain('What is a router?');
  });
  it('keeps articles out of terms and skips pronoun subjects', () => {
    const cards = flashcardsFromText('A primary key is a column that uniquely identifies each row. It is very important for every table design. Indexes are structures that speed up lookups.');
    expect(cards.map((c) => c.front)).toEqual(['What is a primary key?', 'What are Indexes?']);
    expect(termOf(cards[0]!.front)).toBe('Primary key');
  });
  it('builds deterministic valid MCQs from cards', () => {
    const cards = flashcardsFromText(text);
    const q1 = quizFromCards(cards, 4, 7);
    const q2 = quizFromCards(cards, 4, 7);
    expect(q1).toEqual(q2);
    for (const q of q1) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.answerIndex]).toBeDefined();
    }
    expect(quizFromCards(cards.slice(0, 3))).toEqual([]);
  });
  it('labels offline notes as not AI', () => {
    expect(notesFromText('Networks', text)).toMatch(/not AI-generated/);
  });
});

describe('sync primitives', () => {
  const rec = (version: number, updatedAt: string, extra = {}) => ({ id: 'n1', version, updatedAt, ...extra });
  it('takes newer remote when local is clean', () => {
    expect(mergeRecord(rec(1, '2026-01-01'), rec(2, '2026-01-02'), { localDirty: false }).kind).toBe('take_remote');
    expect(mergeRecord(rec(3, '2026-01-03'), rec(2, '2026-01-02'), { localDirty: false }).kind).toBe('keep_local');
  });
  it('surfaces a conflict for notes edited on both sides', () => {
    const r = mergeRecord(rec(3, '2026-01-03', { body: 'local' }), rec(3, '2026-01-04', { body: 'remote' }), { localDirty: true, baseVersion: 2, conflictAware: true });
    expect(r.kind).toBe('conflict');
  });
  it('keeps local edits when remote has not changed since last sync', () => {
    expect(mergeRecord(rec(3, '2026-01-03'), rec(2, '2026-01-02'), { localDirty: true, baseVersion: 2 }).kind).toBe('keep_local');
  });
  it('unions append-only events by id', () => {
    expect(unionById([{ id: 'a' }, { id: 'b' }], [{ id: 'b' }, { id: 'c' }]).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
  it('compacts outbox and backs off exponentially with a cap', () => {
    const ops = compactOutbox([
      { opId: '1', collection: 'notes', recordId: 'n1', op: 'upsert', attempts: 0, nextAttemptAt: '', createdAt: '2026-01-01T00:00:00Z' },
      { opId: '2', collection: 'notes', recordId: 'n1', op: 'delete', attempts: 0, nextAttemptAt: '', createdAt: '2026-01-01T00:01:00Z' },
    ]);
    expect(ops).toHaveLength(1);
    expect(ops[0]!.op).toBe('delete');
    expect(backoffMs(1)).toBe(4000);
    expect(backoffMs(50)).toBe(300_000);
  });
});
