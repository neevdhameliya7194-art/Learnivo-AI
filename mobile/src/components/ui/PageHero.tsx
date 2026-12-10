import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { DarkScope, useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { T } from './core';
import { GradientFill } from './Gradient';

/**
 * Colours for the header panels (Home's hero, the tab headers, the sign-in card).
 * Dark theme: midnight navy with teal and indigo glows. Light theme: a soft teal-to-indigo wash
 * with navy text, so the panel belongs to the light page instead of looking like a dark-mode patch.
 * Text colours keep at least 4.5:1 contrast on every part of the gradient.
 */
export function useHeroSkin() {
  const { scheme, c } = useTheme();
  if (scheme === 'dark') {
    return {
      dark: true,
      colors: ['#0B1325', '#10263F', '#0C3B44'],
      glows: [
        { color: '#25E8C0', x: '100%', y: '0%', r: '70%', opacity: 0.3 },
        { color: '#818CF8', x: '0%', y: '100%', r: '60%', opacity: 0.22 },
      ] as HeroGlow[],
      base: '#0B1325',
      border: 'rgba(255,255,255,0.08)',
      text: '#F1F5F9',
      muted: '#A5B4C8',
      accent: '#25E8C0',
      glass: 'rgba(255,255,255,0.07)',
      glassPressed: 'rgba(255,255,255,0.16)',
      glassBorder: 'rgba(255,255,255,0.12)',
      accentFill: '#25E8C0',
      onAccent: '#0B1325',
    } as const;
  }
  return {
    dark: false,
    colors: ['#E2F7F2', '#EAF0FF', '#F4F7FD'],
    glows: [
      { color: '#25E8C0', x: '100%', y: '0%', r: '70%', opacity: 0.22 },
      { color: '#818CF8', x: '0%', y: '100%', r: '60%', opacity: 0.16 },
    ] as HeroGlow[],
    base: '#EAF4F7',
    border: 'rgba(7,111,99,0.14)',
    text: c.text,
    muted: c.textMuted,
    accent: c.accent,
    glass: 'rgba(255,255,255,0.72)',
    glassPressed: 'rgba(255,255,255,1)',
    glassBorder: 'rgba(15,23,42,0.08)',
    accentFill: c.accent,
    onAccent: '#FFFFFF',
  } as const;
}
type HeroGlow = { color: string; x: `${number}%`; y: `${number}%`; r: `${number}%`; opacity?: number };

/** The header panel at the top of the main tabs (the same look as Home's hero). */
export function PageHero({ eyebrow, title, subtitle, icon: Icon, right, children, testID }: { eyebrow?: string; title: string; subtitle?: string; icon?: LucideIcon; right?: ReactNode; children?: ReactNode; testID?: string }) {
  const h = useHeroSkin();
  const Scope = h.dark ? DarkScope : Plain;
  return (
    <View style={[styles.hero, { backgroundColor: h.base, borderColor: h.border }]} testID={testID}>
      <GradientFill colors={[...h.colors]} glows={h.glows} />
      <Scope>
        <View style={{ gap: space.md }}>
          <View style={styles.top}>
            {Icon ? (
              <View style={[styles.icon, !h.dark && styles.iconLight]}>
                <Icon size={22} color={h.accent} />
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {eyebrow ? (
                <T variant="caption" style={[styles.eyebrow, { color: h.accent }]}>
                  {eyebrow}
                </T>
              ) : null}
              <T variant="h1" accessibilityRole="header" numberOfLines={2}>
                {title}
              </T>
              {subtitle ? (
                <T variant="small" tone="muted" numberOfLines={2}>
                  {subtitle}
                </T>
              ) : null}
            </View>
            {right}
          </View>
          {children}
        </View>
      </Scope>
    </View>
  );
}

function Plain({ children }: { children: ReactNode }) {
  return <>{children}</>;
}

/** A small glass number tile inside a PageHero (e.g. "12 · cards due"). */
export function HeroStat({ value, label, icon: Icon, testID }: { value: string | number; label: string; icon?: LucideIcon; testID?: string }) {
  const h = useHeroSkin();
  return (
    <View style={[styles.stat, { backgroundColor: h.glass, borderColor: h.glassBorder }]} testID={testID}>
      {Icon ? <Icon size={16} color={h.accent} /> : null}
      <T variant="h2" numberOfLines={1}>
        {value}
      </T>
      <T variant="caption" tone="muted" numberOfLines={1}>
        {label}
      </T>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 24, overflow: 'hidden', padding: space.lg, borderWidth: 1, marginTop: space.md },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(37,232,192,0.12)', borderWidth: 1, borderColor: 'rgba(37,232,192,0.35)' },
  iconLight: { backgroundColor: 'rgba(255,255,255,0.75)', borderColor: 'rgba(7,111,99,0.25)' },
  eyebrow: { letterSpacing: 1.2, textTransform: 'uppercase' },
  stat: { flex: 1, minWidth: 0, gap: 2, padding: space.md, borderRadius: radius.lg, borderWidth: 1 },
});
