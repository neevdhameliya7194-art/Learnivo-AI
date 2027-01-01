import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { PICARD_EXAMPLES, fmtPicard, parsePicard, picardCurve, picardNumber, picardValue, solvePicard, type PicardFields, type PicardResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The true solution with the current approximation and the one before it. */
function Curves({ r, at }: { r: PicardResult; at: number }) {
  const { c } = useTheme();
  const from = picardNumber(r.input.x0);
  const to = r.input.at;
  const xs = Array.from({ length: 81 }, (_, i) => from + ((to - from) * i) / 80);
  const real = picardCurve(r.input, to, 400);
  const round = (i: number) => xs.map((x) => ({ x, y: picardValue(r.rows[i]!.poly, x - from) }));
  // The scale fits every round, and the true curve while it stays near them.
  const drawn = r.rows.flatMap((_, i) => round(i).map((p) => p.y));
  let lo = Math.min(...drawn);
  let hi = Math.max(...drawn);
  const room = Math.max(hi - lo, 0.1);
  for (const p of real) {
    if (p.y > hi && p.y < hi + room) hi = p.y;
    if (p.y < lo && p.y > lo - room) lo = p.y;
  }
  const pad = (hi - lo || 1) * 0.06;
  lo -= pad;
  hi += pad;
  const left = Math.min(from, to);
  const X = (v: number) => 48 + ((v - left) / Math.abs(to - from)) * 240;
  const Y = (v: number) => 186 - ((v - lo) / (hi - lo)) * 172;
  const line = (pts: { x: number; y: number }[]) => pts.filter((p) => p.y >= lo && p.y <= hi).map((p) => `${X(p.x)},${Y(p.y)}`).join(' ');
  const short = (v: number) => String(Number(v.toPrecision(3))).replace('-', '−');
  return (
    <Svg width={300} height={208}>
      <G>
        <Line x1={48} x2={288} y1={186} y2={186} stroke={c.text} strokeWidth={1.2} />
        <Line x1={48} x2={48} y1={14} y2={186} stroke={c.text} strokeWidth={1.2} />
        <SvgText x={43} y={Y(hi - pad) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {short(hi - pad)}
        </SvgText>
        <SvgText x={43} y={Y(lo + pad) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {short(lo + pad)}
        </SvgText>
        <SvgText x={48} y={202} fontSize={11} textAnchor="middle" fill={c.text}>
          {short(left)}
        </SvgText>
        <SvgText x={288} y={202} fontSize={11} textAnchor="middle" fill={c.text}>
          {short(Math.max(from, to))}
        </SvgText>
        <SvgText x={168} y={202} fontSize={12} textAnchor="middle" fill={c.text}>
          x
        </SvgText>
        <Polyline points={line(real)} fill="none" stroke={c.success} strokeWidth={5} strokeOpacity={0.45} />
        {at > 0 ? <Polyline points={line(round(at - 1))} fill="none" stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" /> : null}
        <Polyline points={line(round(at))} fill="none" stroke={c.secondary} strokeWidth={2.6} />
        <Circle cx={X(from)} cy={Y(picardNumber(r.input.y0))} r={5} fill={c.accent} stroke={c.card} strokeWidth={2} />
      </G>
    </Svg>
  );
}

const START = PICARD_EXAMPLES[0]!.fields;
const INPUTS: { key: 'x0' | 'y0' | 'at' | 'rounds'; label: string }[] = [
  { key: 'x0', label: 'Start x0' },
  { key: 'y0', label: 'y at the start' },
  { key: 'at', label: 'Find y at x =' },
  { key: 'rounds', label: 'Rounds (1 to 5)' },
];

export default function PicardLab() {
  const { c } = useTheme();
  const [t, setT] = useState<PicardFields>(START);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ key: string; r: PicardResult }>(() => ({ key: JSON.stringify(START), r: solvePicard(parsePicard(START).values!) }));
  const parsed = parsePicard(t);
  const key = JSON.stringify(t);
  if (parsed.values && key !== last.key) setLast({ key, r: solvePicard(parsed.values) });
  const r = last.r;
  const s = useStepper(r.rows.length, last.key);
  const row = r.rows[s.index]!;
  const f = fmtPicard;
  const next = row.done ? 'Another round changes nothing, so this is the exact solution.' : `Up to power ${row.settled - 1}, the next round changes nothing.`;
  const note =
    s.index === 0
      ? `Begin with the flat line y = ${row.text}: the starting value everywhere.${row.done ? ` ${next}` : ''}`
      : `Put round ${s.index - 1} into f(x, y) and integrate from the start: y = ${row.text}. ${next}`;

  return (
    <Screen title="Picard’s method" subtitle="Solve a differential equation by integrating again and again." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PICARD_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === key} onPress={() => setT(e.fields)} testID={`pcd-example-${k}`} />
              ))}
            </Row>
            <Input label="y′ = f(x, y), such as 2x - y^2" value={t.f} onChangeText={(v) => setT({ ...t, f: v })} autoCapitalize="none" autoCorrect={false} testID="pcd-f" />
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} testID={`pcd-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pcd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pcd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Round ${row.round}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Round ${row.round} gives ${f(row.value)} at x = ${f(r.input.at)}.`} style={{ alignItems: 'center' }}>
              <Curves r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="this round" />
              <LegendItem color={c.warning} mark="¦" label="the round before" />
              <LegendItem color={c.success} mark="▬" label="true solution" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`y at x = ${f(r.input.at)}`}</T>
            <MonoTable label="Value after each round" header={['Round', 'y', 'Error']} rows={r.rows.map((x) => [String(x.round), f(x.value), r.exact === null ? '–' : f(Number((x.value - r.exact).toPrecision(3)))])} testID="pcd-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'y′ = f(x, y) with y(x0) = y0 says the same as y(x) = y0 + ∫ f(t, y(t)) dt from x0 to x. Put a guess in on the right and a better one comes out on the left.'}</T>
            <T variant="small">{'Each round fixes at least one more term of the Taylor series. The later terms are still changing, so do not trust them yet.'}</T>
            <T variant="small">{'It works best close to the start. The same idea proves that a solution exists and is the only one, when f changes smoothly with y.'}</T>
            <T variant="caption" tone="faint">
              {'Here f is a polynomial, so every integral is exact. The true value comes from 20 000 small Runge–Kutta steps. In practice step methods are used instead, because these polynomials grow quickly.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="picard" />
      </Stack>
    </Screen>
  );
}
