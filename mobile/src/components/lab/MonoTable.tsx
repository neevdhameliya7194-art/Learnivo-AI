import { ScrollView, View } from 'react-native';
import { T } from '@/components/ui/core';

// Non-breaking spaces: ordinary runs of spaces are collapsed in a browser.
const NB = String.fromCharCode(160);

/**
 * A small table in fixed-width text, columns lined up, scrolling sideways when it is wide.
 * `divider` puts a bar before that column (for an augmented matrix).
 */
export function MonoTable({ header, rows, label, divider, testID }: { header?: string[]; rows: string[][]; label: string; divider?: number; testID?: string }) {
  const all = header ? [header, ...rows] : rows;
  const cols = Math.max(0, ...all.map((r) => r.length));
  const widths = Array.from({ length: cols }, (_, j) => Math.max(...all.map((r) => (r[j] ?? '').length)));
  const line = (r: string[]) => r.map((cell, j) => `${divider === j ? `|${NB}` : ''}${NB.repeat(widths[j]! - cell.length)}${cell}`).join(NB.repeat(2));
  return (
    <ScrollView horizontal tabIndex={0} accessibilityLabel={`${label}. Scroll sideways if it is wider than the screen.`}>
      <View testID={testID}>
        {header ? (
          <T variant="mono" tone="muted" numberOfLines={1}>
            {line(header)}
          </T>
        ) : null}
        {rows.map((r, i) => (
          <T key={i} variant="mono" numberOfLines={1}>
            {line(r)}
          </T>
        ))}
      </View>
    </ScrollView>
  );
}
