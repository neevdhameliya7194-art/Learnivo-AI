import { Shuffle } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { parseNumberList, SORT_INFO, sortFrames, type SortAlgorithm, type SortFrame } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const ALGOS = Object.keys(SORT_INFO) as SortAlgorithm[];
const START = '38, 27, 43, 3, 9, 82, 10, 15';

function randomList(n = 8): string {
  return Array.from({ length: n }, () => Math.floor(Math.random() * 99) + 1).join(', ');
}

export default function SortingLab() {
  const [text, setText] = useState(START);
  const [algo, setAlgo] = useState<SortAlgorithm>('bubble');
  const parsed = useMemo(() => parseNumberList(text), [text]);
  // Keep showing the last valid list while the student is mid-edit.
  const [values, setValues] = useState<number[]>(() => parseNumberList(START).values);
  if (!parsed.error && parsed.values.join(',') !== values.join(',')) setValues(parsed.values);
  const frames = useMemo(() => sortFrames(values, algo), [values, algo]);
  const s = useStepper(frames.length, `${algo}|${values.join(',')}`);
  const f = frames[s.index]!;
  const info = SORT_INFO[algo];

  return (
    <Screen title="Sorting" subtitle="Step through how each algorithm puts a list in order" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Input label="Numbers (2–16, separated by commas or spaces)" value={text} onChangeText={setText} error={parsed.error} testID="sort-input" />
            <Row wrap>
              <Button title="Random list" icon={Shuffle} variant="secondary" size="sm" onPress={() => setText(randomList())} testID="sort-random" />
            </Row>
            <Row wrap gap={space.xs}>
              {ALGOS.map((a) => (
                <Chip key={a} label={SORT_INFO[a].name} selected={algo === a} onPress={() => setAlgo(a)} testID={`sort-${a}`} />
              ))}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.md}>
            <Bars f={f} />
            <Legend />
            <Row wrap gap={space.lg}>
              <T variant="smallStrong" testID="sort-comparisons">
                Comparisons: {f.comparisons}
              </T>
              <T variant="smallStrong">Writes: {f.writes}</T>
            </Row>
            <StepControls s={s} note={f.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">{info.name}</T>
            <T variant="small">
              Time: best {info.best} · average {info.average} · worst {info.worst}
            </T>
            <T variant="small">
              Extra space {info.space} · {info.stable ? 'stable (equal values keep their order)' : 'not stable (equal values can swap order)'}
            </T>
            <T variant="small" tone="muted">
              Try an already sorted list and a reversed one: the comparison count shows the best and worst cases.
            </T>
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}

function Bars({ f }: { f: SortFrame }) {
  const { c } = useTheme();
  const min = Math.min(...f.array, 0);
  const max = Math.max(...f.array, 1);
  const span = max - min || 1;
  const sorted = new Set(f.sorted);
  const changed = new Set(f.changed ?? []);
  const compare = new Set(f.compare ?? []);
  const label = f.array
    .map((v, i) => {
      const tags = [compare.has(i) && 'comparing', changed.has(i) && 'just moved', f.pivot === i && 'pivot', sorted.has(i) && 'in place'].filter(Boolean);
      return tags.length ? `${v} (${tags.join(', ')})` : String(v);
    })
    .join(', ');
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`List: ${label}`} testID="sort-bars" style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 190 }}>
      {f.array.map((v, i) => {
        const inRange = !f.range || (i >= f.range[0] && i <= f.range[1]);
        const color = compare.has(i) ? c.warning : changed.has(i) ? c.secondary : f.pivot === i ? c.danger : sorted.has(i) ? c.accent : c.textFaint;
        const mark = compare.has(i) ? '?' : changed.has(i) ? '↕' : f.pivot === i ? 'P' : sorted.has(i) ? '✓' : '';
        return (
          <View key={i} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
            <T variant="caption" style={{ color: c.text, minHeight: 16 }}>
              {mark}
            </T>
            <View style={{ width: '100%', height: 12 + ((v - min) / span) * 130, backgroundColor: color, borderRadius: radius.sm / 2, opacity: inRange ? 1 : 0.35 }} />
            <T variant="caption" numberOfLines={1} adjustsFontSizeToFit style={{ color: c.text }}>
              {v}
            </T>
          </View>
        );
      })}
    </View>
  );
}

function Legend() {
  const { c } = useTheme();
  return (
    <Row wrap gap={space.md}>
      <LegendItem color={c.warning} mark="?" label="Comparing" />
      <LegendItem color={c.secondary} mark="↕" label="Just moved" />
      <LegendItem color={c.danger} mark="P" label="Pivot" />
      <LegendItem color={c.accent} mark="✓" label="In final place" />
    </Row>
  );
}
