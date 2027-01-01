import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { LEVDUR_EXAMPLES, fmtLevdur, parseLevdur, solveLevdur, type LevdurFields, type LevdurResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Error power for order 0, 1, 2…: one bar each, the current order at full strength. */
function ErrorBars({ r, order }: { r: LevdurResult; order: number }) {
  const { c } = useTheme();
  const bars = [r.input.r[0]!, ...r.rounds.map((x) => x.error)];
  const w = 280 / bars.length;
  return (
    <Svg width={300} height={172}>
      <G>
        <Line x1={8} x2={292} y1={138} y2={138} stroke={c.textMuted} strokeWidth={1} />
        {bars.map((e, i) => {
          const h = Math.max(1.5, (e / bars[0]!) * 108);
          return (
            <G key={i}>
              <Rect x={10 + i * w + 4} y={138 - h} width={w - 8} height={h} rx={3} fill={i === order ? c.accent : c.secondary} fillOpacity={i === order ? 1 : 0.35} />
              <SvgText x={10 + (i + 0.5) * w} y={132 - h} fontSize={11} textAnchor="middle" fill={c.text}>
                {fmtLevdur(e)}
              </SvgText>
              <SvgText x={10 + (i + 0.5) * w} y={154} fontSize={12} fontWeight={i === order ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {i}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={150} y={169} fontSize={11} textAnchor="middle" fill={c.text}>
          order of the predictor
        </SvgText>
      </G>
    </Svg>
  );
}

/** The latest samples as stems, and the guess for the next one. */
function Guess({ recent, next }: { recent: number[]; next: number }) {
  const { c } = useTheme();
  const all = [...recent, next];
  const top = Math.max(...all.map(Math.abs), 1e-9);
  const X = (i: number) => 30 + (i * 240) / Math.max(1, all.length - 1);
  const Y = (v: number) => 70 - (v / top) * 44;
  return (
    <Svg width={300} height={142}>
      <G>
        <Line x1={10} x2={290} y1={70} y2={70} stroke={c.textMuted} strokeWidth={1} />
        {all.map((v, i) => {
          const guess = i === all.length - 1;
          return (
            <G key={i}>
              <Line x1={X(i)} x2={X(i)} y1={70} y2={Y(v)} stroke={guess ? c.warning : c.accent} strokeWidth={2.5} strokeDasharray={guess ? '5 3' : undefined} />
              <Circle cx={X(i)} cy={Y(v)} r={5.5} fill={guess ? c.card : c.accent} stroke={guess ? c.warning : c.accent} strokeWidth={2.5} />
              <SvgText x={X(i)} y={v >= 0 ? Y(v) - 10 : Y(v) + 20} fontSize={12} fontWeight={guess ? '700' : '400'} textAnchor="middle" fill={c.text}>
                {fmtLevdur(v)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = LEVDUR_EXAMPLES[0]!.fields;

export default function LevinsonDurbinLab() {
  const { c } = useTheme();
  const [t, setT] = useState<LevdurFields>(START);
  const parsed = parseLevdur(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LevdurResult>(() => solveLevdur(parseLevdur(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLevdur(parsed.values));
  const r = last;
  const f = fmtLevdur;
  const s = useStepper(r.rounds.length, JSON.stringify(r.input));
  const round = r.rounds[s.index]!;
  const before = s.index ? r.rounds[s.index - 1]!.error : r.input.r[0]!;
  const old = s.index ? r.rounds[s.index - 1]!.a : [];
  const note = `Order ${round.order}: k${round.order} = ${f(round.gap)} ÷ ${f(before)} = ${f(round.k)}. The error falls from ${f(before)} to ${f(round.error)}.`;
  const gone = Math.abs(round.k) < 1e-9;

  return (
    <Screen title="Levinson–Durbin" subtitle="Predict the next sample of a signal from the ones before it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {LEVDUR_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`lvd-example-${i}`} />
              ))}
            </Row>
            <Input label="Autocorrelation r0, r1, r2… (order up to 6)" value={t.r} onChangeText={(v) => setT({ ...t, r: v })} autoCorrect={false} testID="lvd-r" />
            <Input label="Latest samples, newest last (may be empty)" value={t.recent} onChangeText={(v) => setT({ ...t, recent: v })} autoCorrect={false} testID="lvd-recent" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lvd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lvd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="lvd-gain">
              {`Prediction gain r0 ÷ E = ${f(r.gain)}, or ${f(r.gainDb)} dB.`}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Error power by order: ${[r.input.r[0]!, ...r.rounds.map((x) => x.error)].map((e, i) => `order ${i}, ${f(e)}`).join('; ')}.`} style={{ alignItems: 'center' }}>
              <ErrorBars r={r} order={round.order} />
            </View>
            <StepControls s={s} note={note} />
            <MonoTable label={`Coefficients at order ${round.order}`} header={['', 'before', 'now']} rows={round.a.map((v, i) => [`a${i + 1}`, i < old.length ? f(old[i]!) : '·', f(v)])} testID="lvd-table" />
            <T variant="small" testID="lvd-why">
              {gone ? 'k is 0: the older sample adds nothing that the newer ones did not already tell.' : `The new coefficient is k itself. Each older one changes: a ← a − k × (its mirror image in the old list).`}
            </T>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="error at this order" />
              <LegendItem color={c.secondary} mark="■" label="other orders" />
            </Row>
          </Stack>
        </Card>

        {r.next === null ? null : (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3" testID="lvd-next">{`Best guess for the next sample: ${f(r.next)}`}</T>
              <View accessible accessibilityRole="image" accessibilityLabel={`Latest samples ${r.input.recent.map(f).join(', ')}; guess ${f(r.next)}.`} style={{ alignItems: 'center' }}>
                <Guess recent={r.input.recent} next={r.next} />
              </View>
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="●" label="samples you have" />
                <LegendItem color={c.warning} mark="○" label="the guess" />
              </Row>
            </Stack>
          </Card>
        )}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'k = (r[m] − Σ a[i] r[m−i]) / E\na[m] = k\na[i] ← a[i] − k a[m−i]\nE ← E (1 − k²)'}
            </T>
            <T variant="small">{'It solves p equations in about p² steps, where ordinary elimination needs about p³. Every smaller order comes free on the way.'}</T>
            <T variant="small">{'A phone does not send the voice itself. It sends the predictor and a rough version of the error about 50 times a second.'}</T>
            <T variant="caption" tone="faint">
              {'Every |k| must be below 1; that also makes the speech filter stable. Many books write the predictor with a minus sign, which flips the signs of a and k. The signal is taken as steady while r is measured.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="levdur" />
      </Stack>
    </Screen>
  );
}
