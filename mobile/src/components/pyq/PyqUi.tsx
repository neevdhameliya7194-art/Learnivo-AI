/**
 * Building blocks of the PYQ screens (ADR-279): the filter-and-sort sheet, option tiles, the
 * scrolling chip row and the bottom action bar.
 */
import { pyqItems, pyqYears, type PyqExamId } from '@learnivo/shared';
import type { LucideIcon } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Button, Row, T } from '@/components/ui/core';
import { Sheet } from '@/components/ui/Sheet';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

/** A sheet of filter sections with "Clear filters" and Cancel / Show results. */
export function FilterSheet({ visible, title = 'Filter & sorting', onClose, onApply, onClear, children }: { visible: boolean; title?: string; onClose: () => void; onApply: () => void; onClear: () => void; children: ReactNode }) {
  return (
    <Sheet visible={visible} title={title} onClose={onClose}>
      <Button title="Clear filters" variant="ghost" size="sm" onPress={onClear} style={{ alignSelf: 'flex-start' }} testID="filters-clear" />
      {children}
      <Row>
        <Button title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} testID="filters-cancel" />
        <Button title="Show results" onPress={onApply} style={{ flex: 1 }} testID="filters-apply" />
      </Row>
    </Sheet>
  );
}

/** One titled section of a filter sheet, with its own Clear. */
export function FilterSection({ title, onClear, children }: { title: string; onClear?: () => void; children: ReactNode }) {
  const { c } = useTheme();
  return (
    <View style={[styles.section, { borderColor: c.border, backgroundColor: c.card }]}>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="smallStrong" tone="muted" accessibilityRole="header">
          {title.toUpperCase()}
        </T>
        {onClear ? (
          <Pressable onPress={onClear} accessibilityRole="button" accessibilityLabel={`Clear ${title}`} hitSlop={10} style={styles.clear}>
            <T variant="small" tone="danger">
              Clear
            </T>
          </Pressable>
        ) : null}
      </Row>
      {children}
    </View>
  );
}

export interface Choice<V extends string | number> {
  value: V;
  label: string;
  icon?: LucideIcon;
  detail?: string;
}

/** Tiles to pick one (radio) or several (checkbox) options. */
export function ChoiceTiles<V extends string | number>({ choices, selected, onToggle, multi = true, testID }: { choices: readonly Choice<V>[]; selected: readonly V[]; onToggle: (v: V) => void; multi?: boolean; testID?: string }) {
  const { c } = useTheme();
  return (
    <View style={styles.tiles} accessibilityRole={multi ? undefined : 'radiogroup'}>
      {choices.map((ch) => {
        const on = selected.includes(ch.value);
        const Icon = ch.icon;
        return (
          <Pressable
            key={String(ch.value)}
            onPress={() => onToggle(ch.value)}
            accessibilityRole={multi ? 'checkbox' : 'radio'}
            accessibilityState={{ checked: on }}
            aria-checked={on}
            accessibilityLabel={ch.detail ? `${ch.label}, ${ch.detail}` : ch.label}
            testID={testID ? `${testID}-${ch.value}` : undefined}
            style={[styles.tile, { borderColor: on ? c.accent : c.border, backgroundColor: on ? c.accentSoft : c.bgElevated }]}>
            {Icon ? <Icon size={18} color={on ? c.accent : c.textMuted} /> : null}
            <T variant="smallStrong" tone={on ? 'accent' : 'default'} style={{ textAlign: 'center' }}>
              {ch.label}
            </T>
            {ch.detail ? (
              <T variant="small" tone="muted">
                {ch.detail}
              </T>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** A sideways-scrolling row of chips under a header. */
export function ChipRow({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow} testID={testID}>
      {children}
    </ScrollView>
  );
}

export interface BarAction {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  testID?: string;
}

/** The action bar at the bottom of a PYQ screen. */
export function BottomBar({ actions }: { actions: readonly BarAction[] }) {
  const { c } = useTheme();
  return (
    <View style={[styles.bar, { borderColor: c.border, backgroundColor: c.bgElevated }]}>
      {actions.map((a) => {
        const Icon = a.icon;
        return (
          <Pressable key={a.label} onPress={a.onPress} accessibilityRole="button" accessibilityLabel={a.label} testID={a.testID} style={styles.barItem}>
            <Icon size={20} color={c.accent} />
            <T variant="small" tone="accent" numberOfLines={1}>
              {a.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Four small weekly bars with labels, for the analysis cards. */
export function WeekBars({ values, labels, format, testID }: { values: readonly (number | null)[]; labels: readonly string[]; format: (v: number) => string; testID?: string }) {
  const { c } = useTheme();
  const max = Math.max(1, ...values.map((v) => v ?? 0));
  return (
    <View style={styles.bars} testID={testID}>
      {values.map((v, i) => (
        <View key={i} style={styles.barCol} accessible accessibilityLabel={`${labels[i]}: ${v == null ? 'no data' : format(v)}`}>
          <T variant="small" tone="muted">
            {v == null ? '–' : format(v)}
          </T>
          <View style={[styles.barTrack, { backgroundColor: c.border }]}>
            <View style={{ height: `${Math.round(((v ?? 0) / max) * 100)}%`, backgroundColor: i === values.length - 1 ? c.accent : c.secondary, borderRadius: 4, width: '100%' }} />
          </View>
          <T variant="small" tone="muted" numberOfLines={2} style={{ textAlign: 'center' }}>
            {labels[i]}
          </T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { borderWidth: 1, borderRadius: radius.lg, padding: space.md, gap: space.sm },
  clear: { minHeight: 44, minWidth: 44, alignItems: 'flex-end', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: { minWidth: 96, minHeight: 56, flexGrow: 1, flexBasis: '30%', borderWidth: 1, borderRadius: radius.md, padding: space.sm, alignItems: 'center', justifyContent: 'center', gap: 4 },
  chipRow: { gap: space.xs, paddingVertical: 2, alignItems: 'center' },
  bar: { flexDirection: 'row', borderTopWidth: 1, paddingVertical: 6 },
  barItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, minHeight: 48 },
  bars: { flexDirection: 'row', gap: space.sm, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { height: 72, width: 18, borderRadius: 4, justifyContent: 'flex-end', overflow: 'hidden' },
});

export const PYQ_DAILY_GOAL = 20;

/** One line about what an exam's bank holds. */
export function examSummary(exam: PyqExamId): string {
  const items = pyqItems(exam);
  const official = items.filter((q) => q.official).length;
  const own = items.length - official;
  if (official) {
    const years = pyqYears(exam);
    const papers = new Set(items.flatMap((q) => (q.official ? [q.official.paper.id] : []))).size;
    return `${years[0]} – ${years.at(-1)} • ${papers} Papers • ${items.length.toLocaleString('en-IN')} Qs`;
  }
  return `${own.toLocaleString('en-IN')} practice Qs • past-paper pattern`;
}
