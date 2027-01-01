import { type MindNode, type VisualCheckMark, type VisualSection } from '@learnivo/shared';
import { useMemo } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { T } from '@/components/ui/core';
import { FadeIn } from '@/components/ui/motion';
import { useTheme } from '@/theme/ThemeProvider';

type Compare = Extract<VisualSection, { kind: 'compare' }>;
type Formula = Extract<VisualSection, { kind: 'formula' }>;

/** Side-by-side comparison; scrolls sideways on narrow screens instead of squashing columns. */
export function CompareTable({ s }: { s: Compare }) {
  const { c } = useTheme();
  const colW = 150;
  return (
    <ScrollView horizontal tabIndex={0} accessibilityLabel={`${s.title}: comparison table. Scroll sideways if it is wider than the screen.`} showsHorizontalScrollIndicator={false} contentContainerStyle={{ minWidth: '100%' }}>
      <View accessibilityRole="none" style={[styles.table, { borderColor: c.border, minWidth: 120 + colW * s.columns.length }]}>
        <View style={[styles.tr, { backgroundColor: c.accentSoft }]}>
          <View style={[styles.th, { width: 120 }]} />
          {s.columns.map((col) => (
            <View key={col} style={[styles.th, { flex: 1, minWidth: colW }]}>
              <T variant="smallStrong" style={{ color: c.accent }}>
                {col}
              </T>
            </View>
          ))}
        </View>
        {s.rows.map((r, i) => (
          <View key={r.label} style={[styles.tr, { borderTopColor: c.border, borderTopWidth: StyleSheet.hairlineWidth }, i % 2 === 1 && { backgroundColor: c.glass }]}>
            <View style={[styles.td, { width: 120 }]}>
              <T variant="smallStrong">{r.label}</T>
            </View>
            {r.cells.map((cell, j) => (
              <View key={j} style={[styles.td, { flex: 1, minWidth: colW }]}>
                <T variant="small" tone="muted">
                  {cell}
                </T>
              </View>
            ))}
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/** A formula in large type with each symbol defined, and a worked example. */
export function FormulaCard({ s, mark }: { s: Formula; mark?: VisualCheckMark }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 12 }}>
      <View style={[styles.formula, { backgroundColor: c.bgElevated, borderColor: c.glassBorder }]}>
        <T variant="h2" selectable style={{ fontFamily: 'monospace', textAlign: 'center', color: c.accent }}>
          {s.formula}
        </T>
      </View>
      <View style={{ gap: 6 }}>
        {s.symbols.map((x) => (
          <View key={x.symbol} style={styles.sym}>
            <View style={[styles.symTag, { backgroundColor: c.accentSoft }]}>
              <T variant="smallStrong" style={{ color: c.accent, fontFamily: 'monospace' }}>
                {x.symbol}
              </T>
            </View>
            <T variant="small" style={{ flex: 1 }}>
              {x.meaning}
              {x.unit && /[a-z0-9]/i.test(x.unit) ? <T variant="small" tone="faint">{`  ·  ${x.unit}`}</T> : null}
            </T>
          </View>
        ))}
      </View>
      {s.example ? (
        <View style={[styles.example, { borderLeftColor: c.secondary }]}>
          <T variant="caption" style={{ color: c.secondary }}>
            Worked example
          </T>
          <T variant="small" tone="muted">
            {s.example}
          </T>
          {mark ? (
            <T variant="caption" testID="viz-example-mark" style={{ color: mark.verdict === 'correct' ? c.accent : c.warning }}>
              {mark.verdict === 'correct' ? '✓ A second AI checked these numbers' : mark.verdict === 'wrong' ? `Corrected by a second AI${mark.reason ? `: ${mark.reason}` : ''}` : `Not confirmed by a second AI; double-check it${mark.reason ? ` (${mark.reason})` : ''}`}
            </T>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Read-only mind map (same layout as the Mind maps tool); scrolls sideways when wide. */
/**
 * A compact mind map that fits a phone: the centre idea, then each branch on a connected rail with its
 * ideas as chips. The full zoomable canvas is one tap away (Open), so nothing here scrolls sideways.
 */
export function MiniMindMap({ nodes }: { nodes: MindNode[] }) {
  const { c } = useTheme();
  const root = nodes.find((n) => n.parentId === null);
  const branches = useMemo(() => (root ? nodes.filter((n) => n.parentId === root.id) : []), [nodes, root]);
  if (!root) return null;
  const label = nodes.map((n) => n.label).join(', ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`Mind map: ${label}`} style={styles.map}>
      <View style={[styles.center, { backgroundColor: c.accent }]}>
        <T variant="bodyStrong" tone="onAccent" style={{ textAlign: 'center' }}>
          {root.label}
        </T>
      </View>
      <View style={styles.rail}>
        <View style={[styles.railLine, { backgroundColor: c.accent }]} />
        {branches.map((b, i) => {
          const kids = nodes.filter((n) => n.parentId === b.id);
          return (
            <FadeIn key={b.id} delay={60 * i} offset={6}>
              <View style={styles.branch}>
                <View style={[styles.tick, { backgroundColor: c.accent }]} />
                <View style={[styles.branchCard, { backgroundColor: c.accentSoft, borderColor: c.accent }]}>
                  <T variant="smallStrong">{b.label}</T>
                  {kids.length ? (
                    <View style={styles.chips}>
                      {kids.map((k) => (
                        <View key={k.id} style={[styles.chip, { backgroundColor: c.bgElevated, borderColor: c.border }]}>
                          <T variant="caption">{k.label}</T>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </View>
              </View>
            </FadeIn>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  table: { borderWidth: 1, borderRadius: 16, overflow: 'hidden', width: '100%' },
  tr: { flexDirection: 'row' },
  th: { paddingHorizontal: 12, paddingVertical: 10 },
  td: { paddingHorizontal: 12, paddingVertical: 10 },
  formula: { borderRadius: 18, borderWidth: 1, paddingVertical: 22, paddingHorizontal: 16 },
  sym: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  symTag: { minWidth: 40, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, alignItems: 'center' },
  example: { borderLeftWidth: 3, paddingLeft: 12, gap: 4 },
  map: { gap: 12 },
  center: { alignSelf: 'flex-start', borderRadius: 14, paddingHorizontal: 16, paddingVertical: 10, maxWidth: '100%' },
  rail: { paddingLeft: 14, gap: 10 },
  railLine: { position: 'absolute', left: 14, top: -12, bottom: 22, width: 2, borderRadius: 1, opacity: 0.6 },
  branch: { flexDirection: 'row', alignItems: 'flex-start' },
  tick: { width: 14, height: 2, marginTop: 20, opacity: 0.6 },
  branchCard: { flex: 1, borderWidth: 1, borderRadius: 14, padding: 12, gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
});
