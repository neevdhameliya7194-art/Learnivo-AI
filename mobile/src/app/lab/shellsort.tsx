import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { SHELLSORT_EXAMPLES, SHELL_GAP_NAMES, parseShellSort, solveShellSort, type ShellGaps, type ShellPass, type ShellSortResult } from '@learnivo/shared';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { items: string; kind: ShellGaps; gaps: string };

const KINDS: ShellGaps[] = ['shell', 'knuth', 'hibbard', 'custom'];

/** The list before and after one pass. Values a gap apart share a colour and a letter. */
function PassPicture({ p, width }: { p: ShellPass; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const n = p.before.length;
  const cell = Math.min(46, w / n);
  const tones = [c.accent, c.secondary, c.warning, c.danger];
  const row = (values: number[], y: number, key: string) =>
    values.map((v, i) => {
      const group = i % p.gap;
      const moved = p.before[i] !== p.after[i];
      return (
        <G key={`${key}${i}`}>
          <Rect x={i * cell + 1.5} y={y} width={cell - 3} height={34} rx={4} fill={tones[group % 4]} fillOpacity={0.2} stroke={tones[group % 4]} strokeWidth={moved ? 2.5 : 1} />
          <SvgText x={(i + 0.5) * cell} y={y + 21} fontSize={cell < 24 ? 10 : 13} fontWeight={moved ? '700' : '400'} textAnchor="middle" fill={c.text}>
            {String(v).replace('-', '−')}
          </SvgText>
        </G>
      );
    });
  return (
    <Svg width={cell * n} height={118}>
      <G>
        <SvgText x={2} y={11} fontSize={10} fill={c.textMuted}>
          before
        </SvgText>
        {row(p.before, 16, 'b')}
        <SvgText x={2} y={67} fontSize={10} fill={c.textMuted}>
          after
        </SvgText>
        {row(p.after, 72, 'a')}
        {p.before.map((_, i) => (
          <SvgText key={i} x={(i + 0.5) * cell} y={117} fontSize={10} textAnchor="middle" fill={c.textMuted}>
            {String.fromCharCode(97 + (i % p.gap))}
          </SvgText>
        ))}
      </G>
    </Svg>
  );
}

const E0 = SHELLSORT_EXAMPLES[0];
const START: Fields = { items: E0.items, kind: E0.kind, gaps: E0.gaps };
const solve = (f: Fields) => {
  const v = parseShellSort(f.items, f.kind, f.gaps);
  return v.values ? { r: solveShellSort(v.values) } : { error: v.error };
};

export default function ShellSortLab() {
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ShellSortResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.passes.length, JSON.stringify(r.input));
  const p = r.passes[s.index]!;
  const note = `Pass ${s.index + 1}, gap ${p.gap}: ${p.gap === 1 ? 'plain insertion sort on the whole list' : `${p.gap} groups, each sorted by insertion`}. ${p.notes.length ? `${p.notes.join('; ')}.` : 'Nothing moves.'}`;

  return (
    <Screen title="Shell sort" subtitle="Insertion sort with long strides first: compare values far apart, then shrink the gap to 1." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SHELLSORT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={f.items === e.items && f.kind === e.kind && f.gaps === e.gaps} onPress={() => setF({ items: e.items, kind: e.kind, gaps: e.gaps })} testID={`sh-example-${i}`} />
              ))}
            </Row>
            <Input label="Numbers (2 to 16)" value={f.items} onChangeText={(t) => setF({ ...f, items: t })} autoCorrect={false} testID="sh-items" />
            <T variant="smallStrong">Gaps</T>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k} label={SHELL_GAP_NAMES[k]} selected={f.kind === k} onPress={() => setF({ ...f, kind: k, gaps: k === 'custom' ? f.gaps || r.input.gaps.join(' ') : '' })} testID={`sh-kind-${k}`} />
              ))}
            </Row>
            {f.kind === 'custom' ? <Input label="My gaps, largest first, ending in 1" value={f.gaps} onChangeText={(t) => setF({ ...f, gaps: t })} autoCorrect={false} testID="sh-gaps" /> : null}
            {now.error ? (
              <T variant="small" tone="danger" testID="sh-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sh-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sh-pass">{`Gap ${p.gap}`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Before the pass: ${p.before.join(', ')}. After it: ${p.after.join(', ')}. Values ${p.gap} places apart are in the same group.`}
              style={{ alignItems: 'center' }}
            >
              <PassPicture p={p} width={width} />
            </View>
            <T variant="small" tone="muted">
              Boxes with the same letter are one group. A thick border marks a place whose value changed.
            </T>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Work in each pass</T>
            <MonoTable
              label="Comparisons, shifts and pairs still out of order after each pass"
              header={['Gap', 'Compared', 'Shifts', 'Out of order']}
              rows={[['start', '', '', String(r.startInversions)], ...r.passes.map((x) => [String(x.gap), String(x.comparisons), String(x.shifts), String(x.inversions)])]}
              testID="sh-table"
            />
            <T variant="small">{'“Out of order” counts pairs in the wrong order. A shift in the last pass can only mend one of them, but a shift over a long gap can mend several at once.'}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'For each gap, values that far apart are sorted by insertion. The last gap is always 1, which is ordinary insertion sort on a list that is nearly in order.'}</T>
            <T variant="small">{'A pass with a smaller gap never spoils the order made by a larger one.'}</T>
            <T variant="small">{'The gaps decide the speed. Shell’s halving can take about n² steps, because even gaps never compare odd places with even ones until the last pass. Hibbard’s gaps guarantee about n^1.5.'}</T>
            <T variant="small">{'It sorts in place, but it is not stable: equal values can change order when they are in different groups.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: up to 16 whole numbers. On lists this short, plain insertion sort often needs as few comparisons; the advantage grows with longer lists. One shift is one value moved by one gap.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shellsort" />
      </Stack>
    </Screen>
  );
}
