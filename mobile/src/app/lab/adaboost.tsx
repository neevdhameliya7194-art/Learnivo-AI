import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { adaSig, adaStumpText, parseAdaboost, solveAdaboost, type AdaResult, type AdaRound } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Five points', points: '1+ 2+ 3− 4− 5+', rounds: '3' },
  { label: 'A + island', points: '1− 2− 3+ 4+ 5+ 6− 7− 8−', rounds: '4' },
  { label: 'Alternating', points: '1+ 2− 3+ 4− 5+ 6− 7+ 8−', rounds: '6' },
  { label: 'One stump is enough', points: '1− 2− 3− 4+ 5+', rounds: '3' },
];

/** The points on a line, sized by weight, with this round's stump and the boosted score below. */
function Chart({ r, row, width }: { r: AdaResult; row: AdaRound; width: number }) {
  const { c } = useTheme();
  const pts = r.input.points;
  const w = Math.min(width, 360);
  const h = 250;
  const xs = pts.map((p) => p.x);
  const lo = Math.min(...xs) - 1;
  const hi = Math.max(...xs) + 1;
  const px = (x: number) => 16 + ((x - lo) / (hi - lo)) * (w - 32);
  const lineY = 70;
  const zeroY = 195;
  const maxScore = Math.max(...row.score.map((s) => Math.abs(s)), 1e-9);
  const sy = (s: number) => zeroY - (s / maxScore) * 44;
  const tx = px(row.theta);
  // Keep the side labels inside the chart when θ is near an edge.
  const lx = Math.min(Math.max(tx, 40), w - 40);
  return (
    <Svg width={w} height={h}>
      <G>
        <SvgText x={4} y={12} fontSize={10} fill={c.text}>
          {`Round ${row.round}: weights before the update`}
        </SvgText>
        <Line x1={8} y1={lineY} x2={w - 8} y2={lineY} stroke={c.textMuted} strokeWidth={1} />
        <Rect x={row.sign === 1 ? tx : 8} y={24} width={row.sign === 1 ? w - 8 - tx : tx - 8} height={92} fill={c.accent} fillOpacity={0.1} />
        <Line x1={tx} y1={22} x2={tx} y2={118} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" />
        <SvgText x={lx + 4} y={32} fontSize={10} fill={c.text}>
          {`${row.sign === 1 ? '+' : '−'} →`}
        </SvgText>
        <SvgText x={lx - 4} y={32} fontSize={10} fill={c.text} textAnchor="end">
          {`← ${row.sign === 1 ? '−' : '+'}`}
        </SvgText>
        {pts.map((p, i) => {
          const rad = 5 + Math.sqrt(row.weights[i]!) * 20;
          const wrong = row.wrong.includes(i);
          return (
            <G key={`p${p.x}`}>
              <Circle cx={px(p.x)} cy={lineY} r={rad} fill={p.y === 1 ? c.accent : c.secondary} fillOpacity={0.3} stroke={wrong ? c.danger : c.border} strokeWidth={wrong ? 2.5 : 1} />
              <SvgText x={px(p.x)} y={lineY + 4} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
                {p.y === 1 ? '+' : '−'}
              </SvgText>
              <SvgText x={px(p.x)} y={lineY + 40} fontSize={9} fill={c.text} textAnchor="middle">
                {adaSig(p.x)}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={4} y={zeroY - 60} fontSize={10} fill={c.text}>
          {`Boosted score Σαh(x) after round ${row.round}`}
        </SvgText>
        <Line x1={8} y1={zeroY} x2={w - 8} y2={zeroY} stroke={c.textMuted} strokeWidth={1} />
        {pts.map((p, i) => {
          const s = row.score[i]!;
          const right = (s >= 0 ? 1 : -1) === p.y;
          const y = Math.min(sy(s), zeroY);
          return <Rect key={`s${p.x}`} x={px(p.x) - 6} y={y} width={12} height={Math.max(1, Math.abs(sy(s) - zeroY))} fill={right ? c.accent : c.danger} fillOpacity={0.55} stroke={right ? c.accent : c.danger} strokeWidth={1} />;
        })}
        <SvgText x={w - 8} y={zeroY - 4} fontSize={9} fill={c.text} textAnchor="end">
          + above, − below
        </SvgText>
      </G>
    </Svg>
  );
}

export default function AdaboostLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [points, setPoints] = useState(e0.points);
  const [rounds, setRounds] = useState(e0.rounds);
  const [width, setWidth] = useState(320);
  const parsed = parseAdaboost(points, rounds);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AdaResult>(() => solveAdaboost(parseAdaboost(e0.points, e0.rounds).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAdaboost(parsed.values));
  const r = last;
  const s = useStepper(Math.max(1, r.rounds.length), JSON.stringify(r.input));
  const row = r.rounds[Math.min(s.index, r.rounds.length - 1)];

  return (
    <Screen title="AdaBoost" subtitle="Boosting decision stumps on a line: each round reweights the points the last stump got wrong, and the weighted vote gets better." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && rounds === e.rounds}
                  onPress={() => {
                    setPoints(e.points);
                    setRounds(e.rounds);
                  }}
                  testID={`ab-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points: a value then + or −, such as 1+ 2+ 3−" value={points} onChangeText={setPoints} autoCapitalize="none" autoCorrect={false} testID="ab-points" />
            <Input label="Rounds (1 to 10)" value={rounds} onChangeText={setRounds} keyboardType="number-pad" testID="ab-rounds" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ab-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ab-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.stopped ? (
              <T variant="small" testID="ab-stopped">
                {r.stopped}
              </T>
            ) : null}
            {row ? (
              <>
                <T variant="small" testID="ab-round">
                  {Number.isFinite(row.alpha)
                    ? `Round ${row.round}: stump ${adaStumpText(row.theta, row.sign)}. ε = ${adaSig(row.error)}, α = ½ ln((1 − ε)/ε) = ${adaSig(row.alpha)}. Wrong: ${row.wrong.map((i) => adaSig(r.input.points[i]!.x)).join(', ') || 'none'}, now holding half the weight.`
                    : `Round ${row.round}: stump ${adaStumpText(row.theta, row.sign)} gets every point right.`}
                </T>
                <View
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  style={{ alignItems: 'center' }}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`Round ${row.round}: the stump splits at ${adaSig(row.theta)}; ${row.wrong.length} points are wrong. The boosted classifier gets ${r.input.points.length - row.ensembleWrong} of ${r.input.points.length} right.`}
                >
                  <Chart r={r} row={row} width={width} />
                </View>
                <Row wrap gap={space.md}>
                  <LegendItem color={c.accent} mark="●" label="+ point" />
                  <LegendItem color={c.secondary} mark="●" label="− point" />
                  <LegendItem color={c.danger} mark="○" label="Stump wrong / vote wrong" />
                  <LegendItem color={c.warning} mark="┅" label="Threshold θ" />
                </Row>
                <StepControls s={s} note={`Round ${row.round} of ${r.rounds.length}. ${row.ensembleWrong} training point${row.ensembleWrong === 1 ? '' : 's'} wrong after the vote.`} />
              </>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every round</T>
            <MonoTable
              label="Stump, error, alpha and vote errors per round"
              header={['t', 'Stump', 'ε', 'α', 'Wrong']}
              rows={r.rounds.map((x) => [String(x.round), adaStumpText(x.theta, x.sign), adaSig(x.error), Number.isFinite(x.alpha) ? adaSig(x.alpha) : '∞', String(x.ensembleWrong)])}
              testID="ab-table"
            />
            {row ? (
              <MonoTable
                label={`Weights in round ${row.round}`}
                header={['x', 'y', 'w before', 'w after']}
                rows={r.input.points.map((p, i) => [adaSig(p.x), p.y === 1 ? '+' : '−', adaSig(row.weights[i]!), adaSig(row.after[i]!)])}
                testID="ab-weights"
              />
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Start with equal weights 1/n. Each round fit the weak learner with the least weighted error ε, give it the vote α = ½ ln((1 − ε)/ε), multiply wrong points by e^α and right ones by e^−α, then rescale to 1.'}</T>
            <T variant="small">{'After the update the stump just used has error exactly ½, so the next round must find something new. The final classifier is sign(Σ α_t h_t(x)); its training error is at most ∏ 2√(ε_t(1 − ε_t)), which falls fast while every ε < ½.'}</T>
            <T variant="small">{'A stump alone splits the line once, so it cannot separate an island of + points; the weighted vote of a few stumps can.'}</T>
            <T variant="caption" tone="faint">
              {'One input feature and stumps only. Ties go to the smaller threshold, then to + on the right, and a score of exactly 0 counts as +. Real data needs a held-out set: boosting can keep lowering training error while test error rises on noisy labels.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="adaboost" />
      </Stack>
    </Screen>
  );
}
