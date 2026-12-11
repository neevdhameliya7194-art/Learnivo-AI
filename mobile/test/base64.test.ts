import { svgSize } from '@/components/SvgSnapshot';
import { base64ToBytes } from '@/utils/base64';

describe('base64ToBytes', () => {
  it('decodes standard, padded, URL-safe and data-URL base64', () => {
    expect(Array.from(base64ToBytes('iVBORw0KGgo='))).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(new TextDecoder().decode(base64ToBytes('aGVsbG8gd29ybGQ'))).toBe('hello world');
    expect(new TextDecoder().decode(base64ToBytes('data:image/png;base64,aGk/Pz8_'))).toBe('hi????');
    expect(base64ToBytes('aGVs\nbG8=')).toHaveLength(5);
  });
  it('rejects text that is not base64', () => {
    expect(() => base64ToBytes('not*base64')).toThrow('Not base64');
  });
});

describe('svgSize', () => {
  it('reads the width and height of the picture', () => {
    expect(svgSize('<svg xmlns="http://www.w3.org/2000/svg" width="640" height="320.5"><rect/></svg>')).toEqual({ w: 640, h: 320.5 });
    expect(svgSize('<svg viewBox="0 0 10 10"></svg>')).toEqual({ w: 0, h: 0 });
  });
});

describe('decodeXmlEntities', () => {
  it('turns XML character references back into text', () => {
    const { decodeXmlEntities } = jest.requireActual<typeof import('@/components/SvgSnapshot')>('@/components/SvgSnapshot');
    expect(decodeXmlEntities('Banker&apos;s algorithm &amp; safe states &lt;n&gt; &quot;R&quot; &#8804; &#x3bb; &bogus;')).toBe('Banker\'s algorithm & safe states <n> "R" ≤ λ &bogus;');
  });
});
