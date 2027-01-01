import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { gbPredict, parseGb, showGb, solveGb, type GbResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Step', points: '1 2, 2 4, 3 9, 4 9', rate: '0.5', rounds: '4' },
  { label: 'Hill', points: '1 1, 2 3, 3 6, 4 9, 5 8, 6 5, 7 2, 8 1', rate: '0.5', rounds: '12' },
  { label: 'One odd point', points: '1 2, 2 3, 3 2, 4 12, 5 3, 6 2, 7 3', rate: '1', rounds: '10' },
  { label: 'Slow learner', points: '1 1, 2 3, 3 6, 4 9, 5 8, 6 5, 7 2, 8 1', rate: '0.1', rounds: '12' },
];

/** Points and the staircase after k trees; lines between them are the residuals that are left. */
function Fit({ r, k, width }: { r: GbResult; k: number; width: number }) {
  const { c } = useTheme();
  const h = 230;
  const { x: xs, y: ys } = r.input;
  const [x0, x1] = [xs[0]!, xs.at(-1)!];
  const pad = (x1 - x0) * 0.06;
  const [y0, y1] = [Math.min(...ys), Math.max(...ys)];
  const gap = (y1 - y0 || 1) * 0.12;
  const x = (v: number) => 40 + ((v - x0 + pad) / (x1 - x0 + 2 * pad)) * (width - 50);
  const y = (v: number) => h - 26 - ((v - y0 + gap) / (y1 - y0 + 2 * gap || 1)) * (h - 38);
  const cuts = [...new Set(r.rounds.slice(0, k).map((t) => t.stump.split))].sort((a, b) => a - b);
  const edges = [x0 - pad, ...cuts, x1 + pad];
  const stairs = edges.slice(1).flatMap((e, i) => {
    const v = gbPredict(r, (edges[i]! + e) / 2, k);
    return [`${x(edges[i]!)},${y(v)}`, `${x(e)},${y(v)}`];
  });
  const cut = k ? r.rounds[k - 1]!.stump.split : null;
  return (
    <Svg width={width} height={h}>
      <Line x1={x(x0 - pad)} y1={h - 24} x2={x(x1 + pad)} y2={h - 24} stroke={c.textMuted} strokeWidth={1} />
      {cut !== null ? <Line x1={x(cut)} y1={10} x2={x(cut)} y2={h - 24} stroke={c.secondary} strokeWidth={2} strokeDasharray="4,4" /> : null}
      {xs.map((v, i) => (
        <Line key={i} x1={x(v)} y1={y(ys[i]!)} x2={x(v)} y2={y(gbPredict(r, v, k))} stroke={c.warning} strokeWidth={2.5} />
      ))}
      <Polyline points={stairs.join(' ')} fill="none" stroke={c.accent} strokeWidth={3} />
      {xs.map((v, i) => (
        <Circle key={i} cx={x(v)} cy={y(ys[i]!)} r={5} fill={c.text} />
      ))}
      {[x0, x1].map((v, i) => (
        <SvgText key={i} x={x(v)} y={h - 8} fontSize={12} textAnchor="middle" fill={c.text}>
          {showGb(v)}
        </SvgText>
      ))}
      {(y0 === y1 ? [y0] : [y0, y1]).map((v) => (
        <SvgText key={v} x={35} y={y(v) + 4} fontSize={12} textAnchor="end" fill={c.text}>
          {showGb(v)}
        </SvgText>
      ))}
    </Svg>
  );
}

function ErrorBars({ r, k, width }: { r: GbResult; k: number; width: number }) {
  const { c } = useTheme();
  const h = 130;
  const all = [r.baseMse, ...r.rounds.map((t) => t.mse)];
  const step = (width - 20) / all.length;
  const top = all[0] || 1;
  return (
    <Svg width={width} height={h}>
      {all.map((v, i) => {
        const tall = (v / top) * (h - 40);
        return (
          <G key={i}>
            <Line x1={10 + step * (i + 0.5)} y1={h - 20} x2={10 + step * (i + 0.5)} y2={h - 20 - tall} stroke={i === k ? c.accent : c.secondary} strokeWidth={Math.min(22, step * 0.7)} />
            {i === 0 || i === all.length - 1 || (all.length <= 14 && i % 2 === 0) ? (
              <SvgText x={10 + step * (i + 0.5)} y={h - 5} fontSize={12} textAnchor="middle" fill={c.text}>
                {String(i)}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function GradientBoostingLab() {
  const { c } = useTheme();
  const [t, setT] = useState<{ points: string; rate: string; rounds: string }>(EXAMPLES[0]!);
  const [width, setWidth] = useState(320);
  const parsed = parseGb(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<GbResult>(() => solveGb(parseGb(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveGb(parsed.values));
  const s = useStepper(r.rounds.length + 1, JSON.stringify(r.input));
  const k = s.index;
  const round = k ? r.rounds[k - 1]! : null;
  const note = round
    ? `Tree ${k}: x < ${showGb(round.stump.split)} gives ${showGb(round.stump.left)}, otherwise ${showGb(round.stump.right)}. Add ${showGb(r.input.rate)} times that. Mean squared error: ${showGb(round.mse)}.`
    : `Start with the mean of y: ${showGb(r.base)}. Mean squared error: ${showGb(r.baseMse)}.`;

  return (
    <Screen title="Boosted trees" subtitle="Many tiny trees, each one repairing what the others left over." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={t.points === e.points && t.rate === e.rate && t.rounds === e.rounds} onPress={() => setT(e)} testID={`gb-example-${i}`} />
              ))}
            </Row>
            <Input label="Points: x and y, with commas between points" value={t.points} onChangeText={(v) => setT({ ...t, points: v })} multiline testID="gb-points" />
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Input label="Learning rate" value={t.rate} onChangeText={(v) => setT({ ...t, rate: v })} testID="gb-rate" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Trees" value={t.rounds} onChangeText={(v) => setT({ ...t, rounds: v })} testID="gb-rounds" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.input.x.length} points and the staircase prediction after ${k} trees.`}>
              <Fit r={r} k={k} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.text} mark="●" label="points" />
              <LegendItem color={c.accent} mark="—" label="prediction F" />
              <LegendItem color={c.warning} mark="│" label="residual y − F" />
              {k ? <LegendItem color={c.secondary} mark="┆" label="newest split" /> : null}
            </Row>
            <StepControls s={s} note={note} />
            <MonoTable
              label="Points in this round"
              header={k ? ['x', 'y', 'learned', 'new F'] : ['x', 'y', 'F', 'y − F']}
              rows={r.input.x.map((x, i) => (round ? [showGb(x), showGb(r.input.y[i]!), showGb(round.residual[i]!), showGb(round.pred[i]!)] : [showGb(x), showGb(r.input.y[i]!), showGb(r.base), showGb(r.input.y[i]! - r.base)]))}
              testID="gb-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Training error after each tree</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Mean squared error from ${showGb(r.baseMse)} down to ${showGb(r.rounds.at(-1)!.mse)}.`}>
              <ErrorBars r={r} k={k} width={width} />
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'F₀ = mean of y\ntree learns y − F\nF ← F + rate · tree'}
            </T>
            <T variant="small">For squared error the residual y − F is the negative gradient of the loss. That is where the name comes from; other losses only change what the tree learns.</T>
            <T variant="small">A small rate needs more trees and usually predicts new points better. The training error keeps falling even when the model only learns noise, so stop by looking at separate test data.</T>
            <T variant="small">Random forests grow big trees side by side and take the mean. Boosting grows small trees one after another.</T>
            <T variant="caption" tone="faint">
              One input and one split per tree. XGBoost and LightGBM grow deeper trees, use second derivatives and add penalties against overfitting.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gradboost" />
      </Stack>
    </Screen>
  );
}
