import { splitAlpha } from '@/components/ui/Gradient';

// Phones ignore alpha inside SVG stop colours, so it must travel as stopOpacity (glass header bug).
describe('splitAlpha', () => {
  it('moves rgba alpha into opacity', () => {
    expect(splitAlpha('rgba(37,232,192,0.10)')).toEqual({ color: 'rgb(37, 232, 192)', opacity: 0.1 });
    expect(splitAlpha('rgba(255, 255, 255, 0.78)')).toEqual({ color: 'rgb(255, 255, 255)', opacity: 0.78 });
  });
  it('moves #RRGGBBAA alpha into opacity', () => {
    const s = splitAlpha('#25E8C055');
    expect(s.color).toBe('#25E8C0');
    expect(s.opacity).toBeCloseTo(0x55 / 255);
  });
  it('leaves opaque colours alone', () => {
    expect(splitAlpha('#25E8C0')).toEqual({ color: '#25E8C0', opacity: 1 });
    expect(splitAlpha('rgb(1,2,3)')).toEqual({ color: 'rgb(1,2,3)', opacity: 1 });
  });
});
