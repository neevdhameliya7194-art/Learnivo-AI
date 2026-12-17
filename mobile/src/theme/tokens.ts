/**
 * Learnivo design tokens. Brand: midnight navy + electric teal, indigo secondary.
 * Text colours are tuned for WCAG AA (≥ 4.5:1) on every surface they appear on, including
 * the tinted "soft" chip/badge backgrounds (checked by tests/e2e/a11y.spec.ts):
 * light teal #076F63 (5.0:1 on its soft tint, 6.1:1 on white); dark teal #25E8C0 on #0B1325 ≈ 11:1;
 * dark indigo #9CA6FA (brand #818CF8 lightened, 5.5:1 on its soft tint).
 */
export type SchemeName = 'light' | 'dark';

export interface Palette {
  bg: string;
  bgElevated: string;
  card: string;
  cardAlt: string;
  border: string;
  text: string;
  textMuted: string;
  textFaint: string;
  accent: string; // primary actions / highlights
  accentText: string; // text placed on accent backgrounds
  accentGradient: string[]; // the main action's two-tone fill (accentText stays readable on both ends)
  accentSoft: string; // tinted backgrounds
  secondary: string;
  secondarySoft: string;
  success: string;
  warning: string;
  danger: string;
  dangerSoft: string;
  warningSoft: string;
  overlay: string;
  codeBg: string;
  tabBar: string;
  glass: string; // see-through cards over the aurora background: blurred on the web, translucent on phones
  glassBorder: string;
  dock: string; // floating bars and sheets over content (more opaque than cards, so text behind never shows through)
}

export const palettes: Record<SchemeName, Palette> = {
  dark: {
    bg: '#070D1B',
    bgElevated: '#0D1628',
    card: '#111C31',
    cardAlt: '#1A2842',
    border: '#24385A',
    text: '#EAF1FB',
    textMuted: '#A7B4C8',
    textFaint: '#94A3B8',
    accent: '#25E8C0',
    accentGradient: ['#25E8C0', '#38D3E8'],
    accentText: '#06221C',
    accentSoft: 'rgba(37, 232, 192, 0.12)',
    secondary: '#9CA6FA',
    secondarySoft: 'rgba(129, 140, 248, 0.14)',
    success: '#34D399',
    warning: '#FBBF24',
    danger: '#F87171',
    dangerSoft: 'rgba(248, 113, 113, 0.12)',
    warningSoft: 'rgba(251, 191, 36, 0.12)',
    overlay: 'rgba(3, 8, 20, 0.6)',
    codeBg: '#0A1120',
    tabBar: '#0D1628',
    glass: 'rgba(255,255,255,0.055)',
    glassBorder: 'rgba(255,255,255,0.12)',
    dock: 'rgba(16,25,44,0.78)',
  },
  light: {
    bg: '#F3F6FC',
    bgElevated: '#FFFFFF',
    card: '#FFFFFF',
    cardAlt: '#EEF2F9',
    border: '#DCE3EE',
    text: '#0B1325',
    textMuted: '#475569',
    textFaint: '#5A697F',
    accent: '#076F63',
    accentGradient: ['#076F63', '#0A6E86'],
    accentText: '#FFFFFF',
    accentSoft: 'rgba(7, 111, 99, 0.10)',
    secondary: '#4F46E5',
    secondarySoft: 'rgba(79, 70, 229, 0.10)',
    success: '#047857',
    warning: '#9A4508',
    danger: '#B91C1C',
    dangerSoft: 'rgba(185, 28, 28, 0.08)',
    warningSoft: 'rgba(154, 69, 8, 0.10)',
    overlay: 'rgba(11, 19, 37, 0.4)',
    codeBg: '#0B1325',
    tabBar: '#FFFFFF',
    glass: 'rgba(255,255,255,0.7)',
    glassBorder: 'rgba(255,255,255,0.95)',
    dock: 'rgba(255,255,255,0.86)',
  },
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const;
// Generous, soft corners everywhere (no boxy edges).
export const radius = { sm: 10, md: 14, lg: 20, xl: 26, pill: 999 } as const;

/** Web-only frosted glass (phones get the translucent colour without blur). */
export const GLASS_BLUR = { backdropFilter: 'blur(22px) saturate(160%)', WebkitBackdropFilter: 'blur(22px) saturate(160%)' } as const;
export const MIN_TOUCH = 48;
export const MAX_CONTENT_WIDTH = 920;
export const SIDEBAR_BREAKPOINT = 900;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  displaySemi: 'SpaceGrotesk_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemi: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
  mono: 'monospace',
} as const;

export const type = {
  hero: { fontFamily: fonts.display, fontSize: 30, lineHeight: 36, letterSpacing: -0.4 },
  h1: { fontFamily: fonts.display, fontSize: 24, lineHeight: 30, letterSpacing: -0.3 },
  h2: { fontFamily: fonts.displaySemi, fontSize: 19, lineHeight: 25 },
  h3: { fontFamily: fonts.bodySemi, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.bodySemi, fontSize: 15, lineHeight: 22 },
  small: { fontFamily: fonts.body, fontSize: 13, lineHeight: 18 },
  smallStrong: { fontFamily: fonts.bodySemi, fontSize: 13, lineHeight: 18 },
  caption: { fontFamily: fonts.bodyMedium, fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  label: { fontFamily: fonts.bodySemi, fontSize: 11, lineHeight: 14, letterSpacing: 0.8, textTransform: 'uppercase' as const },
  mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 19 },
} as const;

export type TypeVariant = keyof typeof type;

export const SUBJECT_COLORS = ['#25E8C0', '#818CF8', '#F472B6', '#FBBF24', '#38BDF8', '#A3E635', '#FB923C', '#C084FC'];
