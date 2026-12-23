import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseLms, showLms, solveLms, type LmsFields, type LmsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: ({ label: string } & LmsFields)[] = [
  { label: 'Learns quickly', system: '0.8 -0.4', xs: '1 -1 1 1 -1 -1 1', mu: '0.3', steps: '30' },
  { label: 'Small step', system: '0.8 -0.4', xs: '1 -1 1 1 -1 -1 1', mu: '0.03', steps: '30' },
  { label: 'Runs away', system: '0.8 -0.4', xs: '1 -1 1 1 -1 -1 1', mu: '1.1', steps: '30' },
  { label: 'Blind input', system: '0.8 -0.4', xs: '1', mu: '0.2', steps: '30' },
  { label: 'Three taps', system: '1 0.5 -0.3', xs: '1 0 -1 2 0 -2 1', mu: '0.15', steps: '50' },
];

/** Weights (solid) on their way to the unknown system (dashed), and the size of the error below. */
function Learning({ r, index, width }: { r: LmsResult; index: number; width: number }) {
  const { c } = useTheme();
  const colors = [c.accent, c.secondary, c.warning];
  const height = 270;
  const [top, mid, bottom] = [14, 168, 250];
  const n = r.steps.length;
  const h = r.input.system;
  const reach = Math.max(...h.map(Math.abs), 0.1);
  // A filter that runs away is cut off at the edge of the drawing.
  const all = [...h, 0, ...r.steps.flatMap((q) => q.after)];
  const hi = Math.min(Math.max(...all), 2.5 * reach);
  const lo = Math.max(Math.min(...all), -2.5 * reach);
  const x = (k: number) => 40 + (k / n) * (width - 50);
  const y = (v: number) => top + ((hi - Math.max(lo, Math.min(hi, v))) / (hi - lo)) * (mid - top - 14);
  const eMax = Math.min(Math.max(...r.steps.map((q) => Math.abs(q.e)), 1e-9), 6 * Math.max(...r.steps.slice(0, 3).map((q) => Math.abs(q.d)), reach));
  const bar = Math.max(1.5, ((width - 50) / n) * 0.7);
  return (
    <Svg width={width} height={height}>
      <Rect x={40} y={top} width={width - 50} height={mid - top - 14} fill={c.cardAlt} />
      <Line x1={40} y1={y(0)} x2={width - 10} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={x(index + 1)} y1={top} x2={x(index + 1)} y2={bottom} stroke={c.danger} strokeWidth={1.5} strokeDasharray="4,3" />
      {h.map((v, k) => (
        <G key={k}>
          <Line x1={40} y1={y(v)} x2={width - 10} y2={y(v)} stroke={colors[k]} strokeWidth={1.8} strokeDasharray="6,5" />
          <Polyline points={[0, ...r.steps.map((q) => q.after[k]!)].map((q, i) => `${x(i)},${y(q)}`).join(' ')} fill="none" stroke={colors[k]} strokeWidth={3} />
        </G>
      ))}
      {[...new Set([hi, 0, lo])].map((v) => (
        <SvgText key={v} x={35} y={y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {showLms(Number(v.toPrecision(2)))}
        </SvgText>
      ))}
      {r.steps.map((q, i) => {
        const tall = (Math.min(Math.abs(q.e), eMax) / eMax) * (bottom - mid - 4);
        return <Rect key={i} x={x(i + 1) - bar / 2} y={bottom - tall} width={bar} height={tall} fill={i === index ? c.danger : c.textMuted} fillOpacity={i === index ? 0.9 : 0.6} />;
      })}
      <Line x1={40} y1={bottom} x2={width - 10} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={35} y={bottom - 26} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        |e|
      </SvgText>
      <SvgText x={40} y={bottom + 15} fontSize={12} fill={c.text}>
        start
      </SvgText>
      <SvgText x={width - 10} y={bottom + 15} fontSize={12} textAnchor="end" fill={c.text}>
        {`${n} step${n === 1 ? '' : 's'}`}
      </SvgText>
    </Svg>
  );
}

export default function LmsFilterLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<LmsFields>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseLms(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveLms(parseLms(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveLms(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const colors = [c.accent, c.secondary, c.warning];

  return (
    <Screen title="LMS adaptive filter" subtitle="A filter that corrects its own weights after every sample until it behaves like an unknown system." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`lm-example-${i}`} />
              ))}
            </Row>
            <Input label="Unknown system h0 h1 h2 (1 to 3 taps)" value={f.system} onChangeText={(system) => setF({ ...f, system })} autoCorrect={false} testID="lm-system" />
            <Input label="Input samples, repeated again and again" value={f.xs} onChangeText={(xs) => setF({ ...f, xs })} autoCorrect={false} testID="lm-xs" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Step size μ" value={f.mu} onChangeText={(mu) => setF({ ...f, mu })} keyboardType="decimal-pad" testID="lm-mu" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Steps (1 to 60)" value={f.steps} onChangeText={(steps) => setF({ ...f, steps })} keyboardType="number-pad" testID="lm-steps" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The weights of the filter over ${r.steps.length} steps, with the unknown values as dashed lines, and the error of every step as a bar. After step ${s.index + 1} the weights are ${r.steps[s.index]!.after.map(showLms).join(', ')}.`}
            >
              <Learning r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              {r.input.system.map((_, k) => (
                <LegendItem key={k} color={colors[k]!} mark={`w${k}`} label={`goes to h${k} (dashed)`} />
              ))}
              <LegendItem color={c.danger} mark="e" label="this step" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">How large may μ be?</T>
            <T variant="small" testID="lm-limit">{`Largest eigenvalue of the input’s autocorrelation matrix: ${showLms(r.lambda)}. The textbook rule for random inputs asks for μ below 2 ÷ ${showLms(r.lambda)} = ${showLms(r.limit)}.`}</T>
            <T variant="small" testID="lm-pass">{`For this repeated list the exact test is: one pass through the list multiplies the weight error, in the long run, by ${showLms(r.pass)}. ${r.pass > 1 + 1e-6 ? 'That is above 1, so the error grows.' : r.smallest < 1e-9 * r.lambda ? 'A part of the error is never seen, because the input is too simple.' : 'That is below 1, so the error dies out.'}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'y = Σ w[k]·x[n−k],   e = d − y\nw[k] ← w[k] + μ·e·x[n−k]'}
            </T>
            <T variant="small">Every step moves the weights a little against the slope of e². No matrix is inverted and nothing must be known beforehand, only the wanted signal d.</T>
            <T variant="small">A small μ learns slowly. A large one learns fast, but with noise its weights keep shaking, and above the limit the filter runs away. The rule 2 ÷ λ can be too generous, as the third example shows, so much smaller steps are used in practice.</T>
            <T variant="small">The input must be varied enough. A constant input shows only the sum of the taps, so many different filters give no error.</T>
            <T variant="small">Echo cancelling in phone calls, noise cancelling and equalisers for changing channels work in this way.</T>
            <T variant="caption" tone="faint">
              No noise is added, and the filter has as many taps as the unknown system. In practice neither is true, and a small error always stays. In the drawing, a filter that runs away is cut off at the edge.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lmsfilter" />
      </Stack>
    </Screen>
  );
}
