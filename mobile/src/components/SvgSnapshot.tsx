/**
 * Turns an SVG picture into PNG bytes on phones, using react-native-svg's own renderer
 * (Svg.toDataURL draws the picture into a bitmap on the device). Browsers use svgToPng in
 * utils/exportFile instead. Nothing leaves the device.
 *
 * Usage: const snap = useSvgSnapshot(); render {snap.element} once in the screen, then
 * `await snap.toPng(svg, 2)`.
 */
import { useCallback, useEffect, useRef, useState, type ReactElement } from 'react';
import { View } from 'react-native';
import Svg, { parse, type XmlAST } from 'react-native-svg';
import { base64ToBytes } from '@/utils/base64';

type Job = { svg: string; scale: number; resolve: (bytes: Uint8Array) => void; reject: (e: Error) => void };

/** Width and height written on the <svg> element. */
export function svgSize(svg: string): { w: number; h: number } {
  const w = Number(/<svg[^>]*\swidth="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  const h = Number(/<svg[^>]*\sheight="([\d.]+)"/.exec(svg)?.[1] ?? 0);
  return { w, h };
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };

/** Decodes XML character references (react-native-svg's parser leaves "&apos;" and friends as they are). */
export function decodeXmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) && n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : m;
    }
    return NAMED[code.toLowerCase()] ?? m;
  });
}

function decodeTree(node: XmlAST): XmlAST {
  node.children = node.children.map((c) => (typeof c === 'string' ? decodeXmlEntities(c) : decodeTree(c)));
  return node;
}

// Android and iOS cap bitmap sizes; large maps are drawn at a lower scale instead of failing.
const MAX_SIDE = 4096;

export function useSvgSnapshot(): { element: ReactElement | null; toPng: (svg: string, scale?: number) => Promise<Uint8Array> } {
  const [job, setJob] = useState<Job | null>(null);
  const ref = useRef<Svg | null>(null);

  const toPng = useCallback(
    (svg: string, scale = 2) =>
      new Promise<Uint8Array>((resolve, reject) => {
        const { w, h } = svgSize(svg);
        if (!w || !h) return reject(new Error('This picture has no size, so it cannot be saved as a PNG.'));
        setJob({ svg, scale, resolve, reject });
      }),
    [],
  );

  useEffect(() => {
    if (!job) return;
    const { w, h } = svgSize(job.svg);
    const scale = Math.max(0.25, Math.min(job.scale, MAX_SIDE / w, MAX_SIDE / h));
    let done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      fn();
      setJob(null);
    };
    // Give the hidden picture one frame to lay out before drawing it.
    const timer = setTimeout(() => {
      const svg = ref.current;
      if (!svg) return finish(() => job.reject(new Error('The picture could not be drawn.')));
      try {
        svg.toDataURL(
          (b64: string) => {
            try {
              const bytes = base64ToBytes(b64);
              if (bytes.length < 8) throw new Error('empty');
              finish(() => job.resolve(bytes));
            } catch {
              finish(() => job.reject(new Error('The picture could not be drawn.')));
            }
          },
          { width: Math.round(w * scale), height: Math.round(h * scale) },
        );
      } catch {
        finish(() => job.reject(new Error('The picture could not be drawn.')));
      }
    }, 50);
    const giveUp = setTimeout(() => finish(() => job.reject(new Error('Drawing the picture took too long. Try again.'))), 15_000);
    return () => {
      clearTimeout(timer);
      clearTimeout(giveUp);
    };
  }, [job]);

  let element: ReactElement | null = null;
  if (job) {
    const ast = parse(job.svg, decodeTree);
    const { w, h } = svgSize(job.svg);
    element = (
      // Kept out of sight and out of the accessibility tree; it exists only to be drawn into a bitmap.
      <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: 'absolute', left: 0, top: 0, width: w, height: h, opacity: 0 }}>
        {ast ? (
          <Svg ref={ref} {...ast.props} width={w} height={h}>
            {ast.children}
          </Svg>
        ) : null}
      </View>
    );
  }
  return { element, toPng };
}
