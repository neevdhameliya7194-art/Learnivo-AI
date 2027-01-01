import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseSecretary, secretaryShow, solveSecretary, SECRETARY_LIMITS, type SecretaryResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '10 candidates', n: '10', r: '3' },
  { label: '100, the 37% rule', n: '100', r: '37' },
  { label: 'Too hasty', n: '20', r: '1' },
  { label: 'Too choosy', n: '20', r: '16' },
];

const show = secretaryShow;

function Chance({ r, width }: { r: SecretaryResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 190;
  const left = 34;
  const base = 152;
  const top = 12;
  const n = r.input.n;
  const yMax = Math.max(0.5, r.bestP * 1.1);
  const sx = (k: number) => left + (k / Math.max(1, n - 1)) * (w - left - 14);
  const sy = (p: number) => base - (p / yMax) * (base - top);
  return (
    <Svg width={w} height={h}>
      <G>
        <Line x1={left} y1={base} x2={w - 8} y2={base} stroke={c.textMuted} />
        <Line x1={left} y1={top} x2={left} y2={base} stroke={c.textMuted} />
        <Line x1={left} y1={sy(1 / Math.E)} x2={w - 8} y2={sy(1 / Math.E)} stroke={c.textFaint} strokeDasharray="3,3" />
        <SvgText x={left - 4} y={sy(1 / Math.E) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          1/e
        </SvgText>
        <SvgText x={left - 4} y={base + 4} fontSize={10} textAnchor="end" fill={c.text}>
          0
        </SvgText>
        <Path d={r.curve.map((p, k) => `${k ? 'L' : 'M'}${sx(k).toFixed(1)} ${sy(p).toFixed(1)}`).join('')} stroke={c.accent} strokeWidth={2.2} fill="none" />
        {n <= 30 ? r.curve.map((p, k) => <Circle key={k} cx={sx(k)} cy={sy(p)} r={2.6} fill={c.accent} />) : null}
        <Line x1={sx(r.bestR)} y1={sy(r.bestP)} x2={sx(r.bestR)} y2={base} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4,3" />
        <Circle cx={sx(r.bestR)} cy={sy(r.bestP)} r={5} fill={c.secondary} />
        <Circle cx={sx(r.input.r)} cy={sy(r.p)} r={7} fill="none" stroke={c.warning} strokeWidth={2.5} />
        <SvgText x={left} y={base + 14} fontSize={10} fill={c.text}>
          0
        </SvgText>
        <SvgText x={w - 14} y={base + 14} fontSize={10} textAnchor="end" fill={c.text}>
          {String(n - 1)}
        </SvgText>
        <SvgText x={(left + w) / 2} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
          candidates let go by first
        </SvgText>
      </G>
    </Svg>
  );
}

/** One random order as bars: the taller, the better the candidate. */
function Order({ r, width }: { r: SecretaryResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 96;
  const n = r.input.n;
  const bw = (w - 4) / n;
  return (
    <Svg width={w} height={h}>
      <G>
        {r.play.ranks.map((rank, i) => {
          const tall = 10 + (70 * (n - rank)) / Math.max(1, n - 1);
          const col = i === r.play.pick ? c.warning : i < r.input.r ? c.textFaint : c.accent;
          return (
            <G key={i}>
              <Rect x={2 + i * bw} y={h - 14 - tall} width={Math.max(0.8, bw - (n > 60 ? 0.4 : 2))} height={tall} fill={col} fillOpacity={i === r.play.pick ? 0.9 : i > r.play.pick ? 0.15 : 0.45} />
              {n <= 20 ? (
                <SvgText x={2 + i * bw + bw / 2 - 1} y={h - 2} fontSize={10} fontWeight={i === r.play.pick ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {String(rank)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <Line x1={2 + r.input.r * bw - 1} y1={4} x2={2 + r.input.r * bw - 1} y2={h - 12} stroke={c.secondary} strokeWidth={2} strokeDasharray="4,3" />
      </G>
    </Svg>
  );
}

export default function SecretaryLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [k, setK] = useState(e0.r);
  const [attempt, setAttempt] = useState(1);
  const [width, setWidth] = useState(320);
  const parsed = parseSecretary(n, k, String(attempt));
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SecretaryResult>(() => solveSecretary(parseSecretary(e0.n, e0.r, '1').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSecretary(parsed.values));
  const r = last;

  return (
    <Screen title="Secretary problem: when to stop looking" subtitle="Candidates come one at a time in random order, and a “no” is final. How many should you let go by before you start saying yes?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={n === ex.n && k === ex.r}
                  onPress={() => {
                    setN(ex.n);
                    setK(ex.r);
                  }}
                  testID={`sec-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Number of candidates" value={n} onChangeText={setN} keyboardType="number-pad" testID="sec-n" />
            <Input label="Let this many go by first" value={k} onChangeText={setK} keyboardType="number-pad" testID="sec-r" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sec-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sec-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Chance of getting the best candidate against the number let go by. It peaks at ${r.bestR} with ${show(r.bestP)}.`}
            >
              <Chance r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Chance of getting the best" />
              <LegendItem color={c.secondary} mark="●" label="Best rule" />
              <LegendItem color={c.warning} mark="○" label="Your rule" />
            </Row>
            <T variant="small" testID="sec-sim">
              {`Played out in ${SECRETARY_LIMITS.runs} random orders, your rule won ${show(r.simulated * 100)}% of the time; the formula says ${show(r.p * 100)}%.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Random order ${r.input.attempt}`}</T>
            <T variant="small" testID="sec-story" accessibilityLiveRegion="polite">
              {r.story}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Candidates in the order they come. ${r.story}`}>
              <Order r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textFaint} mark="■" label="Let go by" />
              <LegendItem color={c.accent} mark="■" label="Interviewed (faint: never seen)" />
              <LegendItem color={c.warning} mark="■" label="Taken" />
            </Row>
            <T variant="caption" tone="muted">
              Taller is better. Up to 20 candidates, the number below is the rank: 1 is the best.
            </T>
            <Button title="Another random order" variant="secondary" onPress={() => setAttempt((a) => (a % SECRETARY_LIMITS.maxTry) + 1)} testID="sec-again" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'P(r) = (r/n)·[1/r + 1/(r+1) + … + 1/(n−1)]\nbest r ≈ n/e ≈ 0.37n\nbest chance → 1/e ≈ 0.368'}
            </T>
            <T variant="small">
              {'Why: if the best candidate comes at place k > r, you get them exactly when the best of the first k − 1 was among the r you let go by, which has chance r/(k − 1). Each place k has chance 1/n; add them up.'}
            </T>
            <T variant="caption" tone="faint">
              {'Assumes you know n, every order is equally likely, you can only compare with those already seen, and only the very best counts as a win. If second best is nearly as good for you, start saying yes earlier.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="secretary" />
      </Stack>
    </Screen>
  );
}
