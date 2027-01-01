import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseActSel, solveActSel, type ActSelResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Eleven activities', text: 'a1:1-4 a2:3-5 a3:0-6 a4:5-7 a5:3-9 a6:5-9 a7:6-10 a8:8-11 a9:8-12 a10:2-14 a11:12-16' },
  { label: 'Earliest start loses', text: 'Long:0-10 B:1-3 C:4-6 D:7-9' },
  { label: 'Shortest loses', text: 'P:0-5 Q:4-6 R:5-10' },
];

function Timeline({ r, width, at }: { r: ActSelResult; width: number; at: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 560));
  const left = 48;
  const row = 20;
  const lo = Math.min(...r.items.map((x) => x.start));
  const hi = Math.max(...r.items.map((x) => x.finish));
  const base = r.steps.length * row + 6;
  const sx = (t: number) => left + ((t - lo) / (hi - lo)) * (w - left - 12);
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => lo + f * (hi - lo));
  const cur = r.steps[at]!;
  return (
    <Svg width={w} height={base + 22}>
      <G>
        {ticks.map((t, i) => (
          <G key={i}>
            <Line x1={sx(t)} y1={2} x2={sx(t)} y2={base} stroke={c.border} />
            <SvgText x={sx(t)} y={base + 14} fontSize={10} textAnchor={i === 4 ? 'end' : 'middle'} fill={c.text}>
              {String(Number(t.toPrecision(4)))}
            </SvgText>
          </G>
        ))}
        {r.steps.map((s, i) => {
          const y = 4 + i * row;
          const seen = i <= at;
          const col = !seen ? c.textFaint : s.taken ? c.accent : c.danger;
          return (
            <G key={s.item.name}>
              <SvgText x={left - 6} y={y + 12} fontSize={10} fontWeight={i === at ? '700' : '400'} textAnchor="end" fill={c.text}>
                {s.item.name}
              </SvgText>
              <Rect
                x={sx(s.item.start)}
                y={y + 1}
                width={sx(s.item.finish) - sx(s.item.start)}
                height={row - 6}
                rx={3}
                fill={col}
                fillOpacity={seen ? (s.taken ? 0.45 : 0.15) : 0.12}
                stroke={i === at ? c.text : col}
                strokeWidth={i === at ? 2 : 1}
                strokeDasharray={seen && !s.taken ? '4,3' : undefined}
              />
            </G>
          );
        })}
        {cur.free !== undefined ? <Line x1={sx(cur.free)} y1={0} x2={sx(cur.free)} y2={base} stroke={c.warning} strokeWidth={2} strokeDasharray="5,3" /> : null}
      </G>
    </Svg>
  );
}

export default function ActSelLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseActSel(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ActSelResult>(() => solveActSel(parseActSel(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.items)) setLast(solveActSel(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.items));
  const list = (xs: { name: string }[]) => xs.map((x) => x.name).join(', ');

  return (
    <Screen title="Activity selection: one room, most bookings" subtitle="Many activities want the same room. Which ones do you accept to fit in as many as possible?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={text === ex.text} onPress={() => setText(ex.text)} testID={`as-example-${i}`} />
              ))}
            </Row>
            <Input label="Activities (name:start-finish)" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" multiline testID="as-items" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="as-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="as-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline of ${r.items.length} activities sorted by finish time. Accepted: ${list(r.chosen)}.`}
            >
              <Timeline r={r} width={width} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Taken" />
              <LegendItem color={c.danger} mark="- -" label="Skipped" />
              <LegendItem color={c.textFaint} mark="■" label="Not looked at yet" />
              <LegendItem color={c.warning} mark="|" label="Room free from here" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Other greedy rules</T>
            <MonoTable
              label="How many activities each greedy rule accepts"
              header={['Rule', 'Accepted']}
              rows={[
                ['Earliest finish', String(r.chosen.length)],
                ['Earliest start', String(r.byStart.length)],
                ['Shortest first', String(r.byLength.length)],
              ]}
              testID="as-rules"
            />
            <T variant="small" testID="as-others">
              {`Earliest start takes ${list(r.byStart)}. Shortest first takes ${list(r.byLength)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rooms for everybody</T>
            <T variant="small" testID="as-rooms">
              {Array.from({ length: r.roomCount }, (_, k) => `Room ${k + 1}: ${list(r.items.filter((_x, i) => r.rooms[i] === k + 1))}.`).join(' ')}
            </T>
            <T variant="small">{`At time ${r.busiest}, ${r.roomCount} activit${r.roomCount === 1 ? 'y is' : 'ies are'} running at once, so fewer rooms can never be enough.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'sort by finish time\nlast = −∞\nfor each activity:\n  if start ≥ last: take it, last = finish'}
            </T>
            <T variant="small">
              {'Why it is optimal: the activity that finishes first leaves the most time for the rest, so any best answer can swap its first activity for this one and stay just as good (the exchange argument). Sorting costs O(n log n) and the sweep O(n).'}
            </T>
            <T variant="caption" tone="faint">
              {'Every activity counts the same here. If they have different values, greedy can fail and dynamic programming is needed. An activity may start at the very moment another finishes.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="actsel" />
      </Stack>
    </Screen>
  );
}
