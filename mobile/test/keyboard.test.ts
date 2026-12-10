import { keyboardOverlap } from '@/components/ui/keyboard';

describe('keyboardOverlap', () => {
  const kb = { top: 1500, height: 900 };

  it('pads exactly the part of the view the keyboard covers', () => {
    expect(keyboardOverlap(2400, kb)).toBe(900);
    expect(keyboardOverlap(2200, kb)).toBe(700);
  });

  it('adds nothing when the view ends above the keyboard or the keyboard is closed', () => {
    expect(keyboardOverlap(1400, kb)).toBe(0);
    expect(keyboardOverlap(2400, null)).toBe(0);
  });

  it('rounds to whole points', () => {
    expect(keyboardOverlap(1600.6, kb)).toBe(101);
  });
});
