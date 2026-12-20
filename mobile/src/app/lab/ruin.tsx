import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { fmtRuin, parseRuin, solveRuin, type RuinResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { start: string; target: string; p: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Fair coin, 3 to 10', f: { start: '3', target: '10', p: '0.5' } },
  { label: 'p = 0.45, 10 to 20', f: { start: '10', target: '20', p: '0.45' } },
  { label: 'Roulette red, 18/38', f: { start: '50', target: '100', p: '18/38' } },
  { label: 'In your favour, p = 0.6', f: { start: '2', target: '12', p: '0.6' } },
];

const H = 150;
const PAD = { l: 34, r: 8, t: 10, b: 26 };

/** Bars of one quantity for every starting amount 0…N, with the chosen start highlighted. */
function Chart({ r, width, kind }: { r: RuinResult; width: number; kind: 'win' | 'rounds' }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const N = r.input.target;
  const vals = r.points.map((pt) => (kind === 'win' ? pt.win : pt.rounds));
  const top = kind === 'win' ? 1 : Math.max(1, ...vals, r.fair ? 0 : Math.floor(N / 2) * Math.ceil(N / 2));
  const plotW = w - PAD.l - PAD.r;
  const plotH = H - PAD.t - PAD.b;
  const step = plotW / (N + 1);
  const x = (k: number) => PAD.l + step * k + step / 2;
  const y = (v: number) => PAD.t + plotH * (1 - v / top);
  const labelEvery = Math.max(1, Math.ceil((N + 1) / 10));
  const fairLine = kind === 'win' ? `${x(0)},${y(0)} ${x(N)},${y(1)}` : r.points.map((pt) => `${x(pt.k)},${y(Math.min(top, pt.k * (N - pt.k)))}`).join(' ');
  return (
    <Svg width={w} height={H}>
      <G>
        <Line x1={PAD.l} y1={PAD.t + plotH} x2={w - PAD.r} y2={PAD.t + plotH} stroke={c.textFaint} strokeWidth={1} />
        <Line x1={PAD.l} y1={PAD.t} x2={PAD.l} y2={PAD.t + plotH} stroke={c.textFaint} strokeWidth={1} />
        <SvgText x={PAD.l - 4} y={PAD.t + 4} fontSize={10} textAnchor="end" fill={c.textMuted}>
          {fmtRuin(top)}
        </SvgText>
        <SvgText x={PAD.l - 4} y={PAD.t + plotH} fontSize={10} textAnchor="end" fill={c.textMuted}>
          0
        </SvgText>
      </G>
      {r.points.map((pt, k) => {
        const v = vals[k]!;
        const chosen = pt.k === r.input.start;
        const colour = chosen ? c.accent : c.secondary;
        return (
          <G key={pt.k}>
            <Rect x={x(pt.k) - step * 0.4} y={y(v)} width={step * 0.8} height={Math.max(0, PAD.t + plotH - y(v))} fill={colour} fillOpacity={chosen ? 0.85 : 0.35} stroke={colour} strokeWidth={chosen ? 1.5 : 0.5} />
            {chosen || ((pt.k % labelEvery === 0 || pt.k === N) && Math.abs(pt.k - r.input.start) * step >= 16) ? (
              <SvgText x={x(pt.k)} y={H - 10} fontSize={9} fontWeight={chosen ? 'bold' : 'normal'} textAnchor="middle" fill={chosen ? c.text : c.textMuted}>
                {pt.k}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      {r.fair ? null : <Polyline points={fairLine} fill="none" stroke={c.warning} strokeWidth={1.5} strokeDasharray="4 3" />}
    </Svg>
  );
}

export default function RuinLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseRuin(f.start, f.target, f.p);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RuinResult>(() => solveRuin(parseRuin(e0.f.start, e0.f.target, e0.f.p).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRuin(parsed.values));
  const r = last;
  const N = r.input.target;
  const half = r.points.find((pt) => pt.win >= 0.5);

  return (
    <Screen title="Gambler’s ruin" subtitle="Bet one unit a round until you reach your target or run out of money: how likely each ending is and how long the game lasts." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`gr-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Start with i" value={f.start} onChangeText={(v) => setF({ ...f, start: v })} keyboardType="number-pad" testID="gr-start" />
              </View>
              <View style={{ flexBasis: 100, flexGrow: 1 }}>
                <Input label="Target N (2 to 100)" value={f.target} onChangeText={(v) => setF({ ...f, target: v })} keyboardType="number-pad" testID="gr-target" />
              </View>
              <View style={{ flexBasis: 120, flexGrow: 1 }}>
                <Input label="Chance p of winning a round" value={f.p} onChangeText={(v) => setF({ ...f, p: v })} testID="gr-p" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="gr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="gr-working">
              {r.working}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Chance of reaching ${N} from every start`}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Bar chart of the chance of reaching ${N} for starts 0 to ${N}; from ${r.input.start} it is ${fmtRuin(r.win)}.`}
              style={{ alignItems: 'center' }}
            >
              <Chart r={r} width={width} kind="win" />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="i" label="your start" />
              <LegendItem color={c.secondary} mark="k" label="other starts" />
              {r.fair ? null : <LegendItem color={c.warning} mark="- -" label="a fair game, k/N" />}
            </Row>
            <T variant="small" testID="gr-half">
              {half ? `You need to start with at least ${half.k} to have an even chance of reaching ${N}.` : `No start below ${N} gives an even chance.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Expected length of the game</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Bar chart of the expected number of rounds for starts 0 to ${N}; from ${r.input.start} it is ${fmtRuin(r.rounds)}.`} style={{ alignItems: 'center' }}>
              <Chart r={r} width={width} kind="rounds" />
            </View>
            <T variant="caption" tone="muted">
              {r.fair ? 'In a fair game the expected length is k·(N − k), longest from the middle.' : 'The dashed curve is the fair-game length k·(N − k); unfair odds end the game sooner, because it drifts one way.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'First-step analysis: P(k) = p·P(k + 1) + q·P(k − 1) with P(0) = 0 and P(N) = 1. Its solution is P(i) = (1 − r^i)/(1 − r^N) with r = q/p, or i/N when p = q.'}</T>
            <T variant="small">{'Expected rounds D(k) = 1 + p·D(k + 1) + q·D(k − 1) with D(0) = D(N) = 0, giving i·(N − i) for a fair game.'}</T>
            <T variant="small">{'A fair game keeps your expected money unchanged (it is a martingale): N·P(win) = i. With p < 1/2 the expected money at the end is less than you started with, and as N grows the chance of ruin tends to 1.'}</T>
            <T variant="caption" tone="faint">{'Each round is independent with the same p and a stake of exactly 1. Changing the stake, or betting everything at once (“bold play”), changes the answer and is not covered here.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="ruin" />
      </Stack>
    </Screen>
  );
}
