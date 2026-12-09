import { describe, expect, it } from 'vitest';
import { parseMarkdown, toggleChecklistItem } from '../src/markdown';

const src = '# Lab prep\n\n- [ ] Read the manual\n- [x] Charge the laptop\n- plain item\n\n1. [ ] numbered stays plain';

describe('checklists in notes', () => {
  it('parses ticked and unticked items with their source lines', () => {
    const list = parseMarkdown(src).find((b) => b.type === 'list' && !b.ordered);
    expect(list).toMatchObject({ checks: [false, true, null], lines: [2, 3, 4] });
    expect(list && list.type === 'list' ? list.items[0] : null).toEqual([{ type: 'text', text: 'Read the manual' }]);
  });

  it('leaves ordinary and numbered lists without checks', () => {
    const blocks = parseMarkdown('- a\n- b\n\n1. [ ] x');
    for (const b of blocks) if (b.type === 'list') expect(b.checks).toBeUndefined();
  });

  it('toggles one line, keeping everything else and the line endings', () => {
    const once = toggleChecklistItem(src, 2);
    expect(once.split('\n')[2]).toBe('- [x] Read the manual');
    expect(toggleChecklistItem(once, 2)).toBe(src);
    expect(toggleChecklistItem(src, 3).split('\n')[3]).toBe('- [ ] Charge the laptop');
    expect(toggleChecklistItem(src, 4)).toBe(src);
    expect(toggleChecklistItem(src, 99)).toBe(src);
    expect(toggleChecklistItem('- [ ] a\r\n- [ ] b', 1)).toBe('- [ ] a\r\n- [x] b');
  });
});
