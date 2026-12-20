import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { fmtBurstPred, parseBurstPred, solveBurstPred, type BurstPredResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { alpha: string; tau0: string; bursts: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Textbook: α = 1/2, τ(1) = 10', f: { alpha: '0.5', tau0: '10', bursts: '6 4 6 4 13 13 13' } },
  { label: 'Trust history: α = 0.2', f: { alpha: '0.2', tau0: '10', bursts: '6 4 6 4 13 13 13' } },
  { label: 'A sudden long burst', f: { alpha: '0.5', tau0: '5', bursts: '4 5 4 5 30 5 4 5' } },
  { label: 'α = 1, last burst only', f: { alpha: '1', tau0: '8', bursts: '3 9 3 9 3 9' } },
];

const f4 = fmtBurstPred;

/** Measured bursts as bars and the predictions made before each one as a line, plus the next prediction. */
function BurstChart({ r, width }: { r: BurstPredResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const h = 210;
  const left = 34;
  const right = w - 10;
  const top = 14;
  const bottom = h - 34;
  const n = r.rows.length;
  const slots = n + 1;
  const max = Math.max(...r.rows.map((x) => Math.max(x.t, x.tau)), r.nextPrediction) * 1.15 || 1;
  const slotW = (right - left) / slots;
  const X = (i: number) => left + slotW * (i + 0.5);
  const Y = (v: number) => bottom - (v / max) * (bottom - top);
  const preds = [...r.rows.map((x) => x.tau), r.nextPrediction];
  const barW = Math.min(26, slotW * 0.55);
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left - 4} y={top + 4} fontSize={9} textAnchor="end" fill={c.text}>
        {f4(max)}
      </SvgText>
      <SvgText x={left - 4} y={bottom} fontSize={9} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      {r.rows.map((row, i) => (
        <G key={`b${row.n}`}>
          <Rect x={X(i) - barW / 2} y={Y(row.t)} width={barW} height={bottom - Y(row.t)} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.2} />
          <SvgText x={X(i)} y={bottom + 13} fontSize={9} textAnchor="middle" fill={c.text}>
            {String(row.n)}
          </SvgText>
        </G>
      ))}
      <SvgText x={X(n)} y={bottom + 13} fontSize={9} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`${n + 1}?`}
      </SvgText>
      <Polyline points={preds.map((v, i) => `${X(i)},${Y(v)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2} />
      {preds.map((v, i) => (
        <Circle key={`p${i}`} cx={X(i)} cy={Y(v)} r={i === n ? 5 : 3.5} fill={i === n ? c.card : c.accent} stroke={c.accent} strokeWidth={2} />
      ))}
      <SvgText x={Math.min(X(n), right - 4)} y={Math.max(Y(r.nextPrediction) - 9, top + 8)} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        {`τ = ${f4(r.nextPrediction)}`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={h - 6} fontSize={10} textAnchor="middle" fill={c.text}>
        burst number (ms on the vertical axis)
      </SvgText>
    </Svg>
  );
}

/** How much each burst and the first guess count in the next prediction. */
function WeightBars({ r, width }: { r: BurstPredResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const shown = r.weights.slice(0, 8);
  const rowH = 20;
  const h = shown.length * rowH + 10;
  const left = 46;
  const right = w - 70;
  const max = Math.max(...r.weights.map((x) => x.weight), 1e-9);
  return (
    <Svg width={w} height={h}>
      {shown.map((x, k) => {
        const y = 4 + k * rowH;
        const isTau = x.label === 'τ(1)';
        const color = isTau ? c.warning : c.secondary;
        return (
          <G key={x.label}>
            <SvgText x={left - 6} y={y + 12} fontSize={10} textAnchor="end" fill={c.text}>
              {x.label}
            </SvgText>
            <Rect x={left} y={y + 2} width={Math.max(1, (x.weight / max) * (right - left))} height={rowH - 6} fill={color} fillOpacity={0.4} stroke={color} strokeWidth={1} />
            <SvgText x={right + 4} y={y + 12} fontSize={10} fill={c.text}>
              {`${f4(x.weight * 100)}%`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function BurstPredLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseBurstPred(f.alpha, f.tau0, f.bursts);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BurstPredResult>(() => solveBurstPred(parseBurstPred(e0.f.alpha, e0.f.tau0, e0.f.bursts).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBurstPred(parsed.values));
  const r = last;
  const n = r.rows.length;
  const hiddenWeights = r.weights.length - 8;

  return (
    <Screen title="Burst prediction for SJF" subtitle="How shortest-job-first guesses the next CPU burst: exponential averaging τ(n+1) = α·t(n) + (1 − α)·τ(n), the weight each past burst gets, and the α that would have guessed best." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`bp-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="Weight α (0 to 1)" value={f.alpha} onChangeText={(v) => setF({ ...f, alpha: v })} keyboardType="decimal-pad" testID="bp-alpha" />
              </View>
              <View style={{ flexBasis: 110, flexGrow: 1 }}>
                <Input label="First guess τ(1) (ms)" value={f.tau0} onChangeText={(v) => setF({ ...f, tau0: v })} keyboardType="decimal-pad" testID="bp-tau0" />
              </View>
            </Row>
            <Input label="Measured bursts t(1), t(2), … (ms)" value={f.bursts} onChangeText={(v) => setF({ ...f, bursts: v })} testID="bp-bursts" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Guesses against what happened</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Measured bursts ${r.rows.map((x) => f4(x.t)).join(', ')} ms as bars; predictions made before each one ${r.rows.map((x) => f4(x.tau)).join(', ')} ms as a line, then ${f4(r.nextPrediction)} ms for burst ${n + 1}.`}
              style={{ alignItems: 'center' }}
            >
              <BurstChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="measured burst t" />
              <LegendItem color={c.accent} mark="●" label="prediction τ made before it" />
              <LegendItem color={c.accent} mark="○" label="next prediction" />
            </Row>
            <MonoTable
              label="Prediction steps"
              header={['n', 'τ(n)', 't(n)', 't − τ', 'τ(n+1)']}
              rows={r.rows.map((x) => [String(x.n), f4(x.tau), f4(x.t), f4(x.error), f4(x.next)])}
              testID="bp-steps"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`What τ(${n + 1}) is made of`}</T>
            <T variant="small">{`Unrolled, τ(${n + 1}) = α·t(${n}) + (1 − α)α·t(${Math.max(n - 1, 1)}) + … + (1 − α)^${n}·τ(1). Each step back in time multiplies the weight by 1 − α = ${f4(1 - r.input.alpha)}.`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Weights in the next prediction: ${r.weights.map((x) => `${x.label} ${f4(x.weight * 100)}%`).join(', ')}.`} style={{ alignItems: 'center' }}>
              <WeightBars r={r} width={width} />
            </View>
            {hiddenWeights > 0 ? <T variant="caption" tone="muted">{`${hiddenWeights} older term${hiddenWeights === 1 ? '' : 's'} not drawn; together they weigh ${f4(r.weights.slice(8).reduce((s, x) => s + x.weight, 0) * 100)}%.`}</T> : null}
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="■" label="a measured burst" />
              <LegendItem color={c.warning} mark="■" label="the first guess τ(1)" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Which α would have guessed best?</T>
            <MonoTable label="Mean absolute error for each α" header={['α', 'mean |t − τ| (ms)']} rows={r.sweep.map((s) => [f4(s.alpha), f4(s.mae)])} testID="bp-sweep" />
            <T variant="small" testID="bp-best">{`For these bursts α = ${f4(r.bestAlpha)} had the smallest mean error, ${f4(r.bestMae)} ms. That is hindsight: a scheduler has to pick α before the bursts arrive.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'SJF and SRTF need the length of the next CPU burst, which is unknown. The scheduler predicts it from past bursts of the same process: τ(n+1) = α·t(n) + (1 − α)·τ(n).'}</T>
            <T variant="small">{'α = 0 ignores the measurements; α = 1 trusts only the last burst. α = 1/2, the usual textbook value, weighs the last burst and all older history equally.'}</T>
            <T variant="small">{'The weights α, α(1 − α), α(1 − α)², … shrink geometrically and, with (1 − α)ⁿ for τ(1), always add up to 1, so the prediction stays between the smallest and largest value it averages.'}</T>
            <T variant="caption" tone="faint">{'A model of one process’s bursts only. Real schedulers measure bursts in clock ticks and often use simpler estimates; the best α shown is found after the fact and does not predict future bursts.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="burstpred" />
      </Stack>
    </Screen>
  );
}
