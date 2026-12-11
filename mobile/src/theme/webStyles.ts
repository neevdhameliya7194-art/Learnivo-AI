import { Platform } from 'react-native';
import type { Palette, SchemeName } from './tokens';

/**
 * Browser-only finishing touches that React Native styles cannot express (ADR-142):
 * a teal focus ring for keyboard users only (:focus-visible), the selection colour, slim
 * scrollbars in the theme's colours, short colour transitions on hover, no grey tap flash on
 * phones, and smooth scrolling. With reduced motion, transitions and smooth scrolling are off.
 * Updated in place when the theme changes. The site's security policy already allows inline
 * styles (React Native for Web needs them).
 */
/**
 * The tab dock highlight's stretch on the website, run by the browser itself (compositor), so it keeps
 * moving even while the app is busy drawing the new screen.
 */
const KEYFRAMES = '@keyframes lv-stretch { 0% { transform: scaleX(1); } 30% { transform: scaleX(1.2); } 65% { transform: scaleX(0.97); } 100% { transform: scaleX(1); } }';

export function applyWebStyles(c: Palette, scheme: SchemeName, reducedMotion: boolean) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  let el = document.getElementById('lv-global-style');
  if (!el) {
    el = document.createElement('style');
    el.id = 'lv-global-style';
    document.head.appendChild(el);
  }
  const motion = reducedMotion
    ? `*, *::before, *::after { transition: none !important; animation: none !important; scroll-behavior: auto !important; }`
    : `html { scroll-behavior: smooth; }
       ${KEYFRAMES}
       [role="button"], [role="tab"], [role="link"], [role="checkbox"], a, input, textarea {
         transition: background-color 160ms ease, border-color 160ms ease, color 160ms ease, opacity 160ms ease, box-shadow 160ms ease;
       }`;
  el.textContent = `
    :root { color-scheme: ${scheme}; }
    html, body { background: ${c.bg}; -webkit-font-smoothing: antialiased; -moz-osx-font-smoothing: grayscale; text-rendering: optimizeLegibility; }
    * { -webkit-tap-highlight-color: transparent; }
    ::selection { background: ${c.accent}; color: ${c.accentText}; }
    :focus { outline: none; }
    :focus-visible { outline: 2px solid ${c.accent} !important; outline-offset: 2px; border-radius: 10px; }
    input:focus-visible, textarea:focus-visible { outline-offset: 0; }
    * { scrollbar-width: thin; scrollbar-color: ${c.border} transparent; }
    ::-webkit-scrollbar { width: 10px; height: 10px; }
    ::-webkit-scrollbar-track { background: transparent; }
    ::-webkit-scrollbar-thumb { background: ${c.border}; border-radius: 999px; border: 3px solid ${c.bg}; }
    ::-webkit-scrollbar-thumb:hover { background: ${c.textFaint}; }
    ${motion}
  `;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', c.bg);
}
