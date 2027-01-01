import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { MEDIANFILT_EXAMPLES, MEDIANFILT_WINDOWS, fmtMedianFilt, parseMedianFilt, solveMedianFilt, type MedianFiltFields, type MedianFiltResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const H = 190;

/** The signal as bars, the median as a thick line and the average as a dashed one. */
function Plot({ r, at }: { r: MedianFiltResult; at: number }) {
  const { c } = useTheme();
  const { x, window } = r.input;
  const lo = Math.min(0, ...x);
  const hi = Math.max(1, ...x);
  const step = (W - 40) / x.length;
  const X = (n: number) => 34 + (n + 0.5) * step;
  const Y = (v: number) => 12 + ((hi - v) / (hi - lo)) * (H - 34);
  const half = (window - 1) / 2;
  const from = Math.max(0, at - half);
  const to = Math.min(x.length - 1, at + half);
  const path = (v: number[]) => v.map((y, n) => `${X(n)},${Y(y)}`).join(' ');
  return (
    <Svg width={W} height={H}>
      <G>
        <Rect x={X(from) - step / 2} y={4} width={(to - from + 1) * step} height={H - 24} rx={5} fill={c.warning} fillOpacity={0.14} stroke={c.warning} strokeWidth={1.5} />
        {[...new Set([lo, hi])].map((v) => (
          <SvgText key={v} x={29} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {fmtMedianFilt(v)}
          </SvgText>
        ))}
        <Line x1={34} y1={Y(0)} x2={W - 6} y2={Y(0)} stroke={c.textMuted} strokeWidth={1} />
        {x.map((v, n) => (
          <Rect key={n} x={X(n) - step * 0.3} y={Math.min(Y(v), Y(0))} width={step * 0.6} height={Math.max(1, Math.abs(Y(v) - Y(0)))} fill={c.textMuted} fillOpacity={0.35} />
        ))}
        <Polyline points={path(r.steps.map((s) => s.mean))} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 4" />
        <Polyline points={path(r.steps.map((s) => s.median))} fill="none" stroke={c.accent} strokeWidth={3} />
        <Circle cx={X(at)} cy={Y(r.steps[at]!.median)} r={5} fill={c.accent} />
        <SvgText x={X(at)} y={H - 6} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`n = ${at}`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = MEDIANFILT_EXAMPLES[0]!.fields;

export default function MedianFiltLab() {
  const { c } = useTheme();
  const [t, setT] = useState<MedianFiltFields>(START);
  const parsed = parseMedianFilt(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MedianFiltResult>(() => solveMedianFilt(parseMedianFilt(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMedianFilt(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;

  return (
    <Screen title="Median filter" subtitle="Take the middle value, not the average, and a spike disappears." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MEDIANFILT_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`mdf-example-${i}`} />
              ))}
            </Row>
            <Input label="Samples (5 to 24)" value={t.x} onChangeText={(x) => setT({ ...t, x })} autoCorrect={false} testID="mdf-x" />
            <Row wrap gap={space.xs}>
              {MEDIANFILT_WINDOWS.map((w) => (
                <Chip key={w} label={`Window ${w}`} selected={t.window === w} onPress={() => setT({ ...t, window: w })} testID={`mdf-window-${w}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mdf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mdf-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Slide the window along</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Input ${r.input.x.map(fmtMedianFilt).join(', ')}. Median output ${r.steps.map((q) => fmtMedianFilt(q.median)).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Plot r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="▮" label="input" />
              <LegendItem color={c.accent} mark="━" label="median" />
              <LegendItem color={c.secondary} mark="╍" label="average" />
              <LegendItem color={c.warning} mark="□" label="window" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every sample</T>
            <MonoTable label="Input, median and average of every sample" header={['n', 'input', 'median', 'average']} rows={r.steps.map((q) => [String(q.n), fmtMedianFilt(r.input.x[q.n]!), fmtMedianFilt(q.median), fmtMedianFilt(q.mean)])} testID="mdf-table" />
            <T variant="small" testID="mdf-burst">{`On a flat signal a window of ${r.input.window} removes a burst of up to ${r.burst} wrong ${r.burst === 1 ? 'sample' : 'samples'} completely.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"y[n] = middle of sorted x[n−r] … x[n+r]\nwindow N = 2r + 1"}
            </T>
            <T variant="small">{"One wild value can pull an average as far as it likes. It cannot move the middle of a sorted list by more than one place."}</T>
            <T variant="small">{"A sharp edge stays sharp, because the samples on either side of it are already in order. An average turns it into a ramp."}</T>
            <T variant="small">{"A fast wave can be damaged or even turned upside down. The filter is not linear, so it has no frequency response."}</T>
            <T variant="caption" tone="faint">
              {"Past the ends the first or last sample is repeated; other programs may use zeros. Random hiss spread over every sample is better removed by an average. Pictures use a square window, such as 3 × 3."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="medianfilt" />
      </Stack>
    </Screen>
  );
}
