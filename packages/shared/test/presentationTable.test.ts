import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { buildPptx, deckFromMarkdown, deckMarkdown, deckTableText, deckWarnings, parseDeckTable, type Deck } from '../src';

let n = 0;
const id = () => `id${++n}`;

describe('slide tables: reading what the student typed', () => {
  it('reads Markdown rows, skips the --- line and pads short rows', () => {
    const { table, error } = parseDeckTable('| Algorithm | Best | Worst |\n|---|:---:|---|\n| Quick sort | n log n | n² |\n| Merge sort | n log n |');
    expect(error).toBeNull();
    expect(table).toEqual({ header: ['Algorithm', 'Best', 'Worst'], rows: [['Quick sort', 'n log n', 'n²'], ['Merge sort', 'n log n', '']] });
  });

  it('reads rows pasted from a spreadsheet (tabs) and strips Markdown emphasis', () => {
    expect(parseDeckTable('Layer\tUnit\n**Transport**\tSegment\nNetwork\tPacket').table).toEqual({ header: ['Layer', 'Unit'], rows: [['Transport', 'Segment'], ['Network', 'Packet']] });
  });

  it('keeps an escaped bar inside a cell and round-trips through Markdown', () => {
    const { table } = parseDeckTable('| Operator | Meaning |\n| a \\| b | a or b |');
    expect(table?.rows[0]).toEqual(['a | b', 'a or b']);
    expect(parseDeckTable(deckTableText(table!)).table).toEqual(table);
  });

  it('an empty box means no table, not an error', () => {
    expect(parseDeckTable('  \n ')).toEqual({ table: null, error: null });
  });

  it('explains what is wrong instead of guessing', () => {
    expect(parseDeckTable('just some words').error).toBe('Separate the columns with | (or paste from a spreadsheet), one row per line.');
    expect(parseDeckTable('| only |\n| one |').error).toBe('A table needs at least two columns.');
    expect(parseDeckTable('| a | b |').error).toBe('Add at least one row under the header row.');
    expect(parseDeckTable('| a | b | c | d | e | f | g |\n| 1 | 2 | 3 | 4 | 5 | 6 | 7 |').error).toBe('Use at most 6 columns so the slide stays readable.');
    expect(parseDeckTable(['| a | b |', ...Array.from({ length: 9 }, (_, i) => `| ${i} | x |`)].join('\n')).error).toBe('Use at most 8 rows under the header; put the rest on another slide.');
    expect(parseDeckTable('| a | b |\n| 1 | 2 | 3 |').error).toBe('A row has 3 cells but the header has 2.');
    expect(parseDeckTable(`| a | b |\n| ${'x'.repeat(61)} | 2 |`).error).toMatch(/^Keep each cell under 60 characters/);
    expect(parseDeckTable('| a |  |\n| 1 | 2 |').error).toBe('Every column needs a heading in the first row.');
  });
});

describe('slide tables in decks', () => {
  it('a table in the student’s notes becomes its own slide (it used to be dropped)', () => {
    const deck = deckFromMarkdown('# Sorting\n## Comparison\n- Quick sort is fast on average\n\n| Algorithm | Stable |\n|---|---|\n| Merge sort | Yes |\n| Heap sort | No |\n\n## Summary\nPick by data size.', 'x', id);
    expect(deck.slides.map((s) => s.title)).toEqual(['Comparison', 'Comparison (table)', 'Summary']);
    expect(deck.slides[1]!.bullets).toEqual([]);
    expect(deck.slides[1]!.table).toEqual({ header: ['Algorithm', 'Stable'], rows: [['Merge sort', 'Yes'], ['Heap sort', 'No']] });
  });

  it('a section that is only a table keeps the section title', () => {
    const deck = deckFromMarkdown('## OSI layers\n| Layer | Unit |\n|---|---|\n| 4 | Segment |', 'x', id);
    expect(deck.slides).toHaveLength(1);
    expect(deck.slides[0]!.title).toBe('OSI layers');
  });

  it('a broken table in notes is left out rather than half-shown', () => {
    const deck = deckFromMarkdown('## A\n- point\n| one |\n| two |', 'x', id);
    expect(deck.slides).toHaveLength(1);
    expect(deck.slides[0]!.table).toBeUndefined();
  });

  it('Markdown export includes the table; crowded table slides get a warning', () => {
    const deck: Deck = { title: 'T', subtitle: '', theme: 'midnight', slides: [{ id: 's', title: 'Compare', bullets: ['a', 'b', 'c', 'd'], notes: '', table: { header: ['X', 'Y'], rows: [['1', '2']] } }] };
    expect(deckMarkdown(deck)).toContain('| X | Y |\n| --- | --- |\n| 1 | 2 |');
    expect(deckWarnings(deck)).toContain('Slide 2 has a table and 4 points; 3 or fewer points fit above a table.');
  });
});

describe('slide tables in the .pptx', () => {
  const deck: Deck = {
    title: 'Networks',
    subtitle: '',
    theme: 'midnight',
    slides: [
      { id: 'a', title: 'TCP vs UDP', bullets: ['Both are transport protocols'], notes: '', table: { header: ['Feature', 'TCP', 'UDP'], rows: [['Connection', 'Yes', 'No'], ['Order kept', 'Yes', 'No & maybe']] } },
      { id: 'b', title: 'Only a table', bullets: [], notes: '', table: { header: ['A', 'B'], rows: [['1', '']] } },
      { id: 'c', title: 'No table', bullets: ['x'], notes: '' },
    ],
  };
  const files = unzipSync(buildPptx(deck, { created: new Date('2026-12-09T00:00:00Z') }));
  const slide = (k: number) => strFromU8(files[`ppt/slides/slide${k}.xml`]!);

  it('writes a native table with a header row, every cell and escaped text', () => {
    const xml = slide(2);
    expect(xml).toContain('<a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1" bandRow="1"/>');
    expect(xml.match(/<a:gridCol /g)).toHaveLength(3);
    expect(xml.match(/<a:tr /g)).toHaveLength(3);
    expect(xml.match(/<a:tc>/g)).toHaveLength(9);
    expect(xml).toContain('No &amp; maybe');
    // The header row is filled with the accent colour, the body rows are banded.
    expect(xml).toContain('<a:srgbClr val="25E8C0"/></a:solidFill></a:tcPr>');
    expect(xml).toContain('<a:srgbClr val="15243B"/></a:solidFill></a:tcPr>');
    expect(xml).toContain('<a:srgbClr val="1B2D49"/></a:solidFill></a:tcPr>');
    // The points still appear above the table.
    expect(xml).toContain('Both are transport protocols');
  });

  it('a table-only slide has no empty points box; an empty cell is still a valid cell', () => {
    const xml = slide(3);
    expect(xml).not.toContain('name="Content"');
    expect(xml).toContain('<a:endParaRPr lang="en-IN" sz="1700"/>');
  });

  it('slides without a table are unchanged and the table fits inside the slide', () => {
    expect(slide(4)).not.toContain('<a:tbl>');
    const ext = /<p:graphicFrame>.*?<a:off x="(\d+)" y="(\d+)"\/><a:ext cx="(\d+)" cy="(\d+)"\/>/.exec(slide(2))!;
    const [x, y, cx, cy] = ext.slice(1).map(Number) as [number, number, number, number];
    expect(x + cx).toBeLessThanOrEqual(12_192_000);
    expect(y + cy).toBeLessThanOrEqual(6_858_000);
  });
});
