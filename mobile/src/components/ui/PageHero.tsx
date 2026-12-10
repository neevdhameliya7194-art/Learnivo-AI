import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { DarkScope } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { T } from './core';
import { GradientFill } from './Gradient';

/**
 * The midnight-navy header panel at the top of the main tabs (the same look as Home's hero).
 * It is always dark, in both themes, so everything inside uses the dark palette.
 */
export function PageHero({ eyebrow, title, subtitle, icon: Icon, right, children, testID }: { eyebrow?: string; title: string; subtitle?: string; icon?: LucideIcon; right?: ReactNode; children?: ReactNode; testID?: string }) {
  return (
    <View style={styles.hero} testID={testID}>
      <GradientFill
        colors={['#0B1325', '#10263F', '#0C3B44']}
        glows={[
          { color: '#25E8C0', x: '100%', y: '0%', r: '70%', opacity: 0.3 },
          { color: '#818CF8', x: '0%', y: '100%', r: '60%', opacity: 0.22 },
        ]}
      />
      <DarkScope>
        <View style={{ gap: space.md }}>
          <View style={styles.top}>
            {Icon ? (
              <View style={styles.icon}>
                <Icon size={22} color="#25E8C0" />
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }}>
              {eyebrow ? (
                <T variant="caption" style={styles.eyebrow}>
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
      </DarkScope>
    </View>
  );
}

/** A small glass number tile inside a PageHero (e.g. "12 · cards due"). */
export function HeroStat({ value, label, icon: Icon, testID }: { value: string | number; label: string; icon?: LucideIcon; testID?: string }) {
  return (
    <View style={styles.stat} testID={testID}>
      {Icon ? <Icon size={16} color="#25E8C0" /> : null}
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
  hero: { borderRadius: 24, overflow: 'hidden', padding: space.lg, borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)', marginTop: space.md, backgroundColor: '#0B1325' },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(37,232,192,0.12)', borderWidth: 1, borderColor: 'rgba(37,232,192,0.35)' },
  eyebrow: { color: '#25E8C0', letterSpacing: 1.2, textTransform: 'uppercase' },
  stat: { flex: 1, minWidth: 0, gap: 2, padding: space.md, borderRadius: radius.lg, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.08)' },
});
