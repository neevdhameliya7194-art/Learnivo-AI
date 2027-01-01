import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseListSched, solveListSched, type ListSchedResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two loads', code: 'a = load x\nb = a + 1\nc = load y\nd = c * b\nstore x = d', load: '3', mul: '2', add: '1', width: '1' },
  { label: 'Four products', code: 'a = load w\nb = a + a\nc = load x\nd = b * c\ne = load y\nf = d * e\ng = load z\nh = f * g\nstore w = h', load: '3', mul: '2', add: '1', width: '1' },
  { label: 'Two at a time', code: 'a = load w\nb = a + a\nc = load x\nd = b * c\ne = load y\nf = d * e\ng = load z\nh = f * g\nstore w = h', load: '3', mul: '2', add: '1', width: '2' },
  { label: 'A chain', code: 'a = load x\nb = a * 2\nc = b * 3\nd = c + 1\nstore x = d', load: '3', mul: '2', add: '1', width: '1' },
];

/** One row for each instruction: the written order as an outline, the new order as a filled bar. */
function Timeline({ r, step, width }: { r: ListSchedResult; step: number; width: number }) {
  const { c } = useTheme();
  const n = r.latency.length;
  const long = Math.max(r.beforeLength, r.afterLength);
  const [left, top, rowH] = [112, 22, 32];
  const u = (width - left - 4) / long;
  const X = (cycle: number) => left + (cycle - 1) * u;
  const every = long > 24 ? 5 : long > 12 ? 2 : 1;
  const cycle = r.frames[step]!.cycle;
  return (
    <Svg width={width} height={top + n * rowH + 6}>
      <Rect x={X(cycle)} y={top - 4} width={u} height={n * rowH + 4} fill={c.accent} fillOpacity={0.14} />
      {Array.from({ length: long }, (_, k) => k + 1).map((k) => (
        <G key={k}>
          <Line x1={X(k)} y1={top - 4} x2={X(k)} y2={top + n * rowH} stroke={c.border} strokeWidth={1} />
          {(k - 1) % every === 0 ? (
            <SvgText x={X(k) + u / 2} y={12} fontSize={11} textAnchor="middle" fill={c.text}>
              {k}
            </SvgText>
          ) : null}
        </G>
      ))}
      {r.input.code.map((x, i) => {
        const y = top + i * rowH;
        const started = r.after[i]! <= cycle;
        return (
          <G key={i}>
            <SvgText x={2} y={y + 18} fontSize={12} fontWeight={r.after[i] === cycle ? '700' : '400'} fill={c.text}>
              {`${i + 1}  ${x.text.length > 14 ? `${x.text.slice(0, 13)}…` : x.text}`}
            </SvgText>
            <Rect x={X(r.before[i]!) + 1} y={y + 17} width={r.latency[i]! * u - 2} height={8} rx={2} fill={c.warning} fillOpacity={0.25} stroke={c.warning} strokeWidth={1.5} />
            {started ? <Rect x={X(r.after[i]!) + 1} y={y + 3} width={r.latency[i]! * u - 2} height={11} rx={3} fill={c.accent} /> : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function ListSchedLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseListSched(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ListSchedResult>(() => solveListSched(parseListSched(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveListSched(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const field = (key: 'load' | 'mul' | 'add' | 'width', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="numeric" testID={`ls-${key}`} />
    </View>
  );

  return (
    <Screen title="List scheduling" subtitle="How a compiler reorders instructions so the processor waits less." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`ls-example-${i}`} />
              ))}
            </Row>
            <Input label="Instructions, one on each line" value={f.code} onChangeText={(code) => setF({ ...f, code })} multiline autoCorrect={false} autoCapitalize="none" testID="ls-code" />
            <Row gap={space.sm}>
              {field('load', 'Load (cycles)')}
              {field('mul', 'Multiply (cycles)')}
            </Row>
            <Row gap={space.sm}>
              {field('add', 'Add (cycles)')}
              {field('width', 'Starts per cycle')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ls-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ls-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline up to cycle ${r.frames[s.index]!.cycle}. ${r.input.code.map((x, i) => `${x.text}: written order starts in cycle ${r.before[i]}${r.after[i]! <= r.frames[s.index]!.cycle ? `, new order in cycle ${r.after[i]}` : ''}.`).join(' ')}`}
            >
              <Timeline r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="new order" />
              <LegendItem color={c.warning} mark="□" label="written order" />
            </Row>
            <StepControls s={s} note={r.frames[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ls-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'priority = own cycles, or\n  max over followers (wait + priority)'}
            </T>
            <T variant="small">While a slow load runs, the processor can start other work that does not need its result. The program must still compute the same values, so every dependence is kept.</T>
            <T variant="small">Finding the very best order is NP-hard in general. The longest-path rule is quick and usually very close, but it can miss the best one.</T>
            <T variant="caption" tone="faint">
              One basic block without branches. Every unit is pipelined, so a new instruction can start each cycle, and any mix is allowed. Different memory names never overlap, a store takes one cycle, and registers are not renamed, so reusing a name limits the choice.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="listsched" />
      </Stack>
    </Screen>
  );
}
