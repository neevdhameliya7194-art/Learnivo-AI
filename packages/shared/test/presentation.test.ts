import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { AiPresentationSchema, buildPptx, deckFromAi, deckFromMarkdown, deckMarkdown, deckWarnings, slideText, PresentationRequestSchema, xmlEscape, type Deck } from '../src';

let n = 0;
const id = () => `s${n++}`;

const NOTES = `# Deadlocks

Intro paragraph that is not under a heading.

## Four conditions
- **Mutual exclusion**: one process at a time
- Hold and wait
- No preemption
- Circular wait

## Prevention
Break any one condition. Ordering resources prevents circular wait. This third sentence is left out.

## Long section
${Array.from({ length: 8 }, (_, i) => `- Point ${i + 1}`).join('\n')}

## Empty heading

\`\`\`
code block ignored
\`\`\`
`;

describe('deck from notes (no AI)', () => {
  it('uses the # heading as title and makes one slide per section', () => {
    const d = deckFromMarkdown(NOTES, 'Fallback', id);
    expect(d.title).toBe('Deadlocks');
    expect(d.slides.map((s) => s.title)).toEqual(['Overview', 'Four conditions', 'Prevention', 'Long section', 'Long section (cont.)']);
    expect(d.slides[1]!.bullets[0]).toBe('Mutual exclusion: one process at a time');
    expect(d.slides[2]!.bullets).toEqual(['Break any one condition.', 'Ordering resources prevents circular wait.']);
    expect(d.slides[3]!.bullets).toHaveLength(6);
    expect(d.slides[4]!.bullets).toEqual(['Point 7', 'Point 8']);
    expect(new Set(d.slides.map((s) => s.id)).size).toBe(d.slides.length);
  });

  it('falls back to the given title and shortens long bullets at a word', () => {
    const d = deckFromMarkdown(`- ${'word '.repeat(80)}`, 'My topic', id);
    expect(d.title).toBe('My topic');
    expect(d.slides[0]!.bullets[0]!.length).toBeLessThanOrEqual(200);
    expect(d.slides[0]!.bullets[0]).toMatch(/word…$/);
  });

  it('strips Markdown and math markers', () => {
    expect(slideText('**Bold** and `code` with [a link](https://x.y) and \\(O(n)\\)')).toBe('Bold and code with a link and O(n)');
  });
});

describe('AI decks', () => {
  const ai = {
    title: 'Deadlocks',
    subtitle: 'OS unit 3',
    slides: [
      { title: 'What is a deadlock?', bullets: ['Processes wait on each other forever'], notes: 'Define it.' },
      { title: 'Conditions', bullets: ['Mutual exclusion', 'Hold and wait'] },
      { title: 'Summary', bullets: ['Break one condition'] },
    ],
  };

  it('validates and converts AI output', () => {
    const d = deckFromAi(AiPresentationSchema.parse(ai), id);
    expect(d.slides).toHaveLength(3);
    expect(d.slides[1]!.notes).toBe('');
    expect(d.subtitle).toBe('OS unit 3');
  });

  it('rejects links, empty slides, too many bullets and too few slides', () => {
    expect(AiPresentationSchema.safeParse({ ...ai, slides: [{ ...ai.slides[0], bullets: ['See https://example.com'] }, ...ai.slides.slice(1)] }).success).toBe(false);
    expect(AiPresentationSchema.safeParse({ ...ai, slides: [{ ...ai.slides[0], bullets: [] }, ...ai.slides.slice(1)] }).success).toBe(false);
    expect(AiPresentationSchema.safeParse({ ...ai, slides: [{ ...ai.slides[0], bullets: Array(7).fill('Point') }, ...ai.slides.slice(1)] }).success).toBe(false);
    expect(AiPresentationSchema.safeParse({ ...ai, slides: ai.slides.slice(0, 2) }).success).toBe(false);
  });

  it('bounds requests', () => {
    expect(PresentationRequestSchema.safeParse({ requestId: 'req-123456', topic: 'Deadlocks', slideCount: 8 }).success).toBe(true);
    expect(PresentationRequestSchema.safeParse({ requestId: 'req-123456', topic: 'Deadlocks', slideCount: 30 }).success).toBe(false);
    expect(PresentationRequestSchema.safeParse({ requestId: 'req-123456', topic: 'Deadlocks', slideCount: 8, sourceText: 'x'.repeat(24_001) }).success).toBe(false);
  });
});

describe('warnings and Markdown', () => {
  it('flags crowded or untitled slides without changing them', () => {
    const d: Deck = { title: 'T', subtitle: '', theme: 'midnight', slides: [{ id: 'a', title: '', bullets: Array(7).fill('word '.repeat(12)), notes: '' }] };
    const w = deckWarnings(d);
    expect(w).toContain('Slide 2 has no title.');
    expect(w.some((x) => /7 points/.test(x))).toBe(true);
    expect(w.some((x) => /words; move detail/.test(x))).toBe(true);
    expect(d.slides[0]!.bullets).toHaveLength(7);
  });

  it('exports Markdown with speaker notes', () => {
    const d: Deck = { title: 'T', subtitle: 'S', theme: 'light', slides: [{ id: 'a', title: 'One', bullets: ['x'], notes: 'Say hi' }] };
    expect(deckMarkdown(d)).toBe('# T\n\n_S_\n\n## 2. One\n\n- x\n\n> Speaker notes: Say hi\n');
  });
});

describe('PPTX file', () => {
  const deck: Deck = {
    title: 'Deadlocks & <Starvation>',
    subtitle: 'OS · Unit 3',
    theme: 'midnight',
    slides: [
      { id: 'a', title: 'Four conditions', bullets: ['Mutual exclusion', 'Hold & wait'], notes: 'Say all four.\nAsk for an example.' },
      { id: 'b', title: 'Prevention', bullets: ['Order resources'], notes: '' },
    ],
  };
  const files = unzipSync(buildPptx(deck, { created: new Date('2026-12-07T00:00:00Z') }));
  const text = (p: string) => strFromU8(files[p]!);

  it('has every part a presentation needs, content types first', () => {
    const names = Object.keys(files);
    expect(names[0]).toBe('[Content_Types].xml');
    for (const p of ['_rels/.rels', 'ppt/presentation.xml', 'ppt/_rels/presentation.xml.rels', 'ppt/slideMasters/slideMaster1.xml', 'ppt/slideLayouts/slideLayout1.xml', 'ppt/theme/theme1.xml', 'ppt/notesMasters/notesMaster1.xml', 'docProps/core.xml', 'docProps/app.xml']) expect(names).toContain(p);
    // Title slide + 2 content slides, each with notes and relationships.
    for (const k of [1, 2, 3]) {
      expect(names).toContain(`ppt/slides/slide${k}.xml`);
      expect(names).toContain(`ppt/notesSlides/notesSlide${k}.xml`);
      expect(text('[Content_Types].xml')).toContain(`/ppt/slides/slide${k}.xml`);
      expect(text('ppt/_rels/presentation.xml.rels')).toContain(`Target="slides/slide${k}.xml"`);
    }
    expect(names).not.toContain('ppt/slides/slide4.xml');
    expect(text('ppt/presentation.xml')).toContain('<p:sldSz cx="12192000" cy="6858000"/>');
  });

  it('every relationship target exists', () => {
    for (const [name, bytes] of Object.entries(files)) {
      if (!name.endsWith('.rels')) continue;
      const base = name.replace(/_rels\/[^/]*\.rels$/, '');
      for (const m of strFromU8(bytes).matchAll(/Target="([^"]+)"/g)) {
        const parts = `${base}${m[1]}`.split('/');
        const out: string[] = [];
        for (const p of parts) p === '..' ? out.pop() : p && out.push(p);
        expect(files[out.join('/')], `${name} → ${m[1]}`).toBeDefined();
      }
    }
  });

  it('escapes text and keeps speaker notes', () => {
    expect(text('ppt/slides/slide1.xml')).toContain('<a:t>Deadlocks &amp; &lt;Starvation&gt;</a:t>');
    expect(text('ppt/slides/slide2.xml')).toContain('<a:t>Hold &amp; wait</a:t>');
    expect(text('ppt/notesSlides/notesSlide2.xml')).toContain('<a:t>Say all four.</a:t></a:r></a:p><a:p><a:r><a:rPr lang="en-IN" dirty="0"/><a:t>Ask for an example.</a:t>');
    expect(text('docProps/app.xml')).toContain('<Slides>3</Slides>');
  });

  it('uses the chosen theme colours', () => {
    expect(text('ppt/slides/slide2.xml')).toContain('<a:srgbClr val="0B1325"/>');
    const light = unzipSync(buildPptx({ ...deck, theme: 'light' }));
    expect(strFromU8(light['ppt/slides/slide2.xml']!)).toContain('<a:srgbClr val="FFFFFF"/>');
  });

  it('removes characters XML cannot hold', () => {
    expect(xmlEscape('a\u0000b\u0007c\td"')).toBe('abc\td&quot;');
  });
});
