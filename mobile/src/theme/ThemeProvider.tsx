import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';
import { palettes, type Palette, type SchemeName } from './tokens';
import { useDb } from '@/stores/db';
import { useSystemReducedMotion } from './reducedMotion';

interface ThemeValue {
  scheme: SchemeName;
  c: Palette;
  reducedMotion: boolean;
}

const ThemeContext = createContext<ThemeValue>({ scheme: 'dark', c: palettes.dark, reducedMotion: false });

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const pref = useDb((s) => s.settings.theme);
  // The app's own switch, or the phone's / browser's reduced-motion setting.
  const systemReduce = useSystemReducedMotion();
  const reducedMotion = useDb((s) => s.settings.reducedMotion) || systemReduce;
  const scheme: SchemeName = pref === 'system' ? (system === 'light' ? 'light' : 'dark') : pref;
  const value = useMemo(() => ({ scheme, c: palettes[scheme], reducedMotion }), [scheme, reducedMotion]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  return useContext(ThemeContext);
}

/** Renders its children in the dark palette whatever the app theme (used by the always-dark welcome flow). */
export function DarkScope({ children }: { children: ReactNode }) {
  const parent = useContext(ThemeContext);
  const value = useMemo(() => ({ ...parent, scheme: 'dark' as SchemeName, c: palettes.dark }), [parent]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

/** Renders its children in the light palette whatever the app theme (used by the white print pages). */
export function LightScope({ children }: { children: ReactNode }) {
  const parent = useContext(ThemeContext);
  const value = useMemo(() => ({ ...parent, scheme: 'light' as SchemeName, c: palettes.light }), [parent]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}
