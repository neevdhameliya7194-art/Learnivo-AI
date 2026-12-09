import { describe, expect, it } from 'vitest';
import { inlineToPlain, parseInline, wikiLinks } from '../src/markdown';

describe('links between notes', () => {
  it('parses [[Title]] inside text and formatting', () => {
    expect(parseInline('See [[Deadlocks]] and **[[ Paging ]]**.')).toEqual([
      { type: 'text', text: 'See ' },
      { type: 'wiki', title: 'Deadlocks' },
      { type: 'text', text: ' and ' },
      { type: 'bold', children: [{ type: 'wiki', title: 'Paging' }] },
      { type: 'text', text: '.' },
    ]);
    expect(inlineToPlain(parseInline('Read [[TLB]] first'))).toBe('Read TLB first');
  });

  it('leaves empty, nested or unclosed brackets as text, and keeps page citations', () => {
    expect(parseInline('[[ ]] [[a[b]]] [[open')).toEqual([{ type: 'text', text: '[[ ]] [[a[b]]] [[open' }]);
    expect(parseInline('[p.3]')[0]).toMatchObject({ type: 'cite', page: 3 });
  });

  it('lists linked titles once each, from every kind of block', () => {
    const src = '# [[OS]] summary\n\n- [[Paging]]\n- [ ] read [[paging]] again\n\n> see [[Deadlocks]]\n\n| a |\n|---|\n| [[TLB]] |\n\n```\n[[not a link]]\n```';
    expect(wikiLinks(src)).toEqual(['OS', 'Paging', 'Deadlocks', 'TLB']);
  });
});
