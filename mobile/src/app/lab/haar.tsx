import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseHaar, showHaar, solveHaar, type HaarResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Four samples', samples: '9 7 3 5', threshold: '0' },
  { label: 'A step with noise', samples: '2 3 2 1 10 9 11 10', threshold: '2' },
  { label: 'Slow wave', samples: '0 4 7 9 10 9 7 4 0 −4 −7 −9 −10 −9 −7 −4', threshold: '3' },
  { label: 'One spike', samples: '1 1 1 9 1 1 1 1', threshold: '0' },
];

/** Bars above and below a zero line; names stand beside each strip. */
function Strip({ values, y, height, width, colour, name, faded }: { values: number[]; y: number; height: number; width: number; colour: string; name: string; faded?: boolean[] }) {
  const { c } = useTheme();
  const top = Math.max(0, ...values);
  const low = Math.min(0, ...values);
  const span = top - low || 1;
  const Y = (v: number) => y + 18 + ((top - v) / span) * (height - 22);
  const w = width / values.length;
  return (
    <G>
      <SvgText x={2} y={y + 12} fontSize={12} fontWeight="700" fill={c.text}>
        {name}
      </SvgText>
      {values.map((v, i) => (
        <Rect key={i} x={i * w + 1.5} y={Math.min(Y(v), Y(0))} width={w - 3} height={Math.max(1, Math.abs(Y(v) - Y(0)))} fill={colour} fillOpacity={faded?.[i] ? 0.15 : 0.75} stroke={colour} strokeWidth={1} />
      ))}
      <Line x1={0} y1={Y(0)} x2={width} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} />
    </G>
  );
}

/** The samples with the rebuilt signal over them, then the averages and details of one level. */
function Bars({ r, index, width }: { r: HaarResult; index: number; width: number }) {
  const { c } = useTheme();
  const { samples, threshold } = r.input;
  const all = [...samples, ...r.rebuilt, 0];
  const [top, low] = [Math.max(...all), Math.min(...all)];
  const l = r.levels[index]!;
  const Y = (v: number) => 18 + ((top - v) / (top - low || 1)) * 88;
  const w = width / samples.length;
  return (
    <Svg width={width} height={300}>
      <SvgText x={2} y={12} fontSize={12} fontWeight="700" fill={c.text}>
        samples and rebuilt signal
      </SvgText>
      {samples.map((v, i) => (
        <Rect key={i} x={i * w + 1.5} y={Math.min(Y(v), Y(0))} width={w - 3} height={Math.max(1, Math.abs(Y(v) - Y(0)))} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
      ))}
      <Line x1={0} y1={Y(0)} x2={width} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Polyline points={r.rebuilt.flatMap((v, i) => [`${i * w},${Y(v)}`, `${(i + 1) * w},${Y(v)}`]).join(' ')} fill="none" stroke={c.danger} strokeWidth={2.5} />
      <Strip values={l.approx} y={118} height={88} width={width} colour={c.secondary} name={`level ${l.level} averages`} />
      <Strip values={l.detail} y={210} height={88} width={width} colour={c.warning} name={`level ${l.level} details`} faded={l.detail.map((d) => Math.abs(d) < threshold)} />
    </Svg>
  );
}

export default function HaarLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseHaar(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HaarResult>(() => solveHaar(parseHaar(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHaar(parsed.values));
  const r = last;
  const s = useStepper(r.levels.length, JSON.stringify(r.input));
  const l = r.levels[s.index]!;

  return (
    <Screen title="Haar wavelet transform" subtitle="Averages and differences, again and again: see where a signal changes, and store less." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={f.samples === x.samples && f.threshold === x.threshold} onPress={() => setF(x)} testID={`hw-example-${i}`} />
              ))}
            </Row>
            <Input label="2, 4, 8 or 16 samples" value={f.samples} onChangeText={(samples) => setF({ ...f, samples })} autoCorrect={false} testID="hw-samples" />
            <Input label="Drop details smaller than (0 keeps all)" value={f.threshold} onChangeText={(threshold) => setF({ ...f, threshold })} keyboardType="decimal-pad" testID="hw-threshold" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hw-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bars of the samples ${r.input.samples.map(showHaar).join(', ')} with the rebuilt signal ${r.rebuilt.map(showHaar).join(', ')}. Level ${l.level} averages ${l.approx.map(showHaar).join(', ')} and details ${l.detail.map(showHaar).join(', ')}.`}
            >
              <Bars r={r} index={s.index} width={width} />
            </View>
            <StepControls s={s} note={l.note} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▮" label="samples" />
              <LegendItem color={c.danger} mark="—" label="rebuilt" />
              <LegendItem color={c.secondary} mark="a" label="averages" />
              <LegendItem color={c.warning} mark="d" label="details; pale ones are dropped" />
            </Row>
            <T variant="caption" tone="faint">
              Each strip has its own scale, so compare sizes in the numbers.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="hw-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'a = (x + y) ÷ √2    x = (a + d) ÷ √2\nd = (x − y) ÷ √2    y = (a − d) ÷ √2'}
            </T>
            <T variant="small">A detail is large where the signal jumps and zero where it is flat. Unlike a sine wave, a wavelet is short, so it also tells you where the change is.</T>
            <T variant="small">Each level halves the number of averages, so the whole transform takes about 2n sums: O(n), less than the O(n log n) of the FFT.</T>
            <T variant="caption" tone="faint">
              Some books use (x + y) ÷ 2 and (x − y) ÷ 2 instead. The method is the same, but then energy is not kept. Pairs are fixed: a jump between two pairs shows up only at a coarser level. Smoother wavelets, such as those of Daubechies, are not covered.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="haar" />
      </Stack>
    </Screen>
  );
}
