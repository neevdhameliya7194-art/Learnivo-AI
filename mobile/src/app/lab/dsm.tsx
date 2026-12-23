import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseDsm, solveDsm, type DsmResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Web shop', text: 'Tests: Code Specs\nCode: Design Database\nDesign: Specs Prices\nDatabase: Specs Design\nPrices: Design Specs\nSpecs:\nRelease: Tests Code' },
  { label: 'No circle', text: 'Roof: Walls\nWalls: Base\nPaint: Walls Roof\nBase: Plan\nGarden: Plan\nPlan:' },
  { label: 'Car', text: 'Engine: Body Gearbox\nGearbox: Engine Wheels\nBody: Style Engine\nStyle:\nWheels: Style Brakes\nBrakes: Wheels\nPrice: Engine Body Brakes' },
];

function Matrix({ r, order, sorted, width }: { r: DsmResult; order: number[]; sorted: boolean; width: number }) {
  const { c } = useTheme();
  const { names, needs } = r.input;
  const n = names.length;
  const left = Math.min(110, Math.max(...names.map((x) => x.length)) * 8 + 10);
  const size = Math.min(38, (width - left - 4) / n);
  const top = 24;
  let start = 0;
  return (
    <Svg width={width} height={top + n * size + 6}>
      {order.map((t, i) => (
        <G key={t}>
          <SvgText x={left - 6} y={top + (i + 0.5) * size + 4} fontSize={13} textAnchor="end" fill={c.text}>
            {names[t]}
          </SvgText>
          <SvgText x={left + (i + 0.5) * size} y={16} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
            {names[t]!.slice(0, 2)}
          </SvgText>
          <Rect x={left + i * size} y={top + i * size} width={size} height={size} fill={c.textMuted} fillOpacity={0.3} />
        </G>
      ))}
      {Array.from({ length: n + 1 }, (_, i) => (
        <G key={i}>
          <Line x1={left} y1={top + i * size} x2={left + n * size} y2={top + i * size} stroke={c.border} strokeWidth={1} />
          <Line x1={left + i * size} y1={top} x2={left + i * size} y2={top + n * size} stroke={c.border} strokeWidth={1} />
        </G>
      ))}
      {sorted
        ? r.blocks.map((b) => {
            const at = start;
            start += b.tasks.length;
            return b.tasks.length > 1 ? <Rect key={at} x={left + at * size} y={top + at * size} width={b.tasks.length * size} height={b.tasks.length * size} fill={c.secondary} fillOpacity={0.14} stroke={c.secondary} strokeWidth={3} /> : null;
          })
        : null}
      {order.flatMap((t, i) =>
        order.map((u, j) => {
          if (!needs[t]!.includes(u)) return null;
          const [x, y] = [left + (j + 0.5) * size, top + (i + 0.5) * size];
          return j > i ? (
            <G key={`${t}-${u}`}>
              <Line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} stroke={c.danger} strokeWidth={3.5} />
              <Line x1={x - 6} y1={y + 6} x2={x + 6} y2={y - 6} stroke={c.danger} strokeWidth={3.5} />
            </G>
          ) : (
            <Circle key={`${t}-${u}`} cx={x} cy={y} r={6} fill={c.accent} />
          );
        }),
      )}
    </Svg>
  );
}

export default function DsmLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [sorted, setSorted] = useState(true);
  const [width, setWidth] = useState(320);
  const parsed = parseDsm(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<DsmResult>(() => solveDsm(parseDsm(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveDsm(parsed.values));
  const { names, needs } = r.input;
  const order = sorted ? r.order : names.map((_, i) => i);

  return (
    <Screen title="Design structure matrix" subtitle="Which task first, when some of them need each other?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`ds-example-${i}`} />
              ))}
            </Row>
            <Input label="One task per line, then what it needs" value={text} onChangeText={setText} multiline autoCorrect={false} testID="ds-tasks" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ds-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ds-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Row wrap gap={space.xs}>
              <Chip label="New order" selected={sorted} onPress={() => setSorted(true)} testID="ds-new" />
              <Chip label="As typed" selected={!sorted} onPress={() => setSorted(false)} testID="ds-old" />
            </Row>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Matrix in the order ${order.map((t) => names[t]).join(', ')}. ${names.map((x, i) => (needs[i]!.length ? `${x} needs ${needs[i]!.map((j) => names[j]).join(', ')}` : `${x} needs nothing`)).join('. ')}.`}>
              <Matrix r={r} order={order} sorted={sorted} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="needs an earlier task" />
              <LegendItem color={c.danger} mark="×" label="feedback: not there yet" />
              {sorted && r.blocks.some((b) => b.tasks.length > 1) ? <LegendItem color={c.secondary} mark="□" label="block, do it together" /> : null}
            </Row>
            <T variant="small" testID="ds-guess">
              {r.guesses.length ? `Start with a guess: ${r.guesses.map((g) => `${names[g.from]} for ${names[g.task]}`).join(', ')}. Then go round the block until nothing changes.` : 'Every task finds what it needs. Nothing has to be guessed or done twice.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What can run side by side</T>
            <MonoTable label="Steps" header={['step', 'tasks']} rows={Array.from({ length: r.steps }, (_, i) => [String(i + 1), r.blocks.filter((b) => b.step === i + 1).map((b) => (b.tasks.length > 1 ? `(${b.tasks.map((t) => names[t]).join(' ')})` : names[b.tasks[0]!]!)).join(', ')])} testID="ds-steps" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Read along a row: a mark says that the task needs a result from the task of that column. Some books swap rows and columns, so check first.</T>
            <T variant="small">Marks left of the diagonal are fine. A mark on the right means that the task starts before its input is ready, and may have to be repeated.</T>
            <T variant="small">Partitioning sorts the tasks. Tasks in a circle cannot be sorted; they form a block and belong in one team. The same matrix shows modules that depend on each other in a program.</T>
            <T variant="caption" tone="faint">
              All marks count the same. Inside a block the order has the fewest feedback marks possible; there may be other orders that are just as good. Durations and the number of repeats are not modelled.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dsm" />
      </Stack>
    </Screen>
  );
}
