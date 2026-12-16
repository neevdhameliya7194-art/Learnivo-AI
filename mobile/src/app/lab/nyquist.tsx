import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseNyquist, showNyquist, solveNyquist, type NyquistResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; k: string; type: string; ts: string };
const EXAMPLES: Ex[] = [
  { label: 'Type 1, stable', k: '1', type: '1', ts: '1, 0.5' },
  { label: 'Type 1, gain too high', k: '5', type: '1', ts: '1, 0.5' },
  { label: 'Three equal lags', k: '4', type: '0', ts: '1, 1, 1' },
  { label: 'Two lags: never unstable', k: '10', type: '0', ts: '2, 0.5' },
];

/** The polar plot for ω > 0 (solid) and its mirror for ω < 0 (dashed), the unit circle and the critical point −1. */
function Plot({ r, width }: { r: NyquistResult; width: number }) {
  const { c } = useTheme();
  const h = Math.min(320, Math.max(240, width * 0.8));
  // View radius: show −1, the negative-axis crossing and (for type 0) the starting point K.
  // View radius: −1 and the negative-axis crossing stay large on screen; far-off parts of the curve run off the edge.
  const focus = Math.max(1, r.magPc ?? 0);
  let view = Math.max(1.5, focus * 1.6);
  if (r.input.type === 0) view = Math.max(view, Math.min(r.input.k, 4 * focus) * 1.1);
  const scale = Math.min(width, h) / (2.2 * view);
  const cx = width / 2;
  const cy = h / 2;
  const X = (re: number) => cx + re * scale;
  const Y = (im: number) => cy - im * scale;
  const inside = (re: number, im: number) => Math.abs(re) <= view * 1.15 && Math.abs(im) <= (h / 2 / scale) * 0.98;
  const trace = (sign: 1 | -1) => {
    let d = '';
    let pen = false;
    for (const p of r.points) {
      const im = sign * p.im;
      if (!inside(p.re, im)) {
        pen = false;
        continue;
      }
      d += `${pen ? 'L' : 'M'}${X(p.re).toFixed(1)},${Y(im).toFixed(1)} `;
      pen = true;
    }
    return d;
  };
  // An arrow head part way along the ω > 0 branch, pointing the way ω increases.
  const mid = r.points.findIndex((p, i) => i > 0 && inside(p.re, p.im) && Math.hypot(p.re, p.im) < view * 0.6);
  const a = r.points[Math.max(mid, 1)]!;
  const b = r.points[Math.min(Math.max(mid, 1) + 4, r.points.length - 1)]!;
  const ang = Math.atan2(Y(b.im) - Y(a.im), X(b.re) - X(a.re));
  const ax = X(b.re);
  const ay = Y(b.im);
  const head = `M${ax},${ay} L${ax - 9 * Math.cos(ang - 0.4)},${ay - 9 * Math.sin(ang - 0.4)} M${ax},${ay} L${ax - 9 * Math.cos(ang + 0.4)},${ay - 9 * Math.sin(ang + 0.4)}`;
  return (
    <Svg width={width} height={h}>
      <Line x1={0} y1={cy} x2={width} y2={cy} stroke={c.text} strokeWidth={0.8} />
      <Line x1={cx} y1={0} x2={cx} y2={h} stroke={c.text} strokeWidth={0.8} />
      <Circle cx={cx} cy={cy} r={scale} fill="none" stroke={c.text} strokeWidth={0.8} strokeDasharray="3 4" />
      <SvgText x={width - 4} y={cy - 5} fontSize={10} textAnchor="end" fill={c.text}>
        Re
      </SvgText>
      <SvgText x={cx + 5} y={11} fontSize={10} fill={c.text}>
        Im
      </SvgText>
      <Path d={trace(-1)} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="6 4" />
      <Path d={trace(1)} fill="none" stroke={c.accent} strokeWidth={2.5} />
      {mid > 0 ? <Path d={head} stroke={c.accent} strokeWidth={2.5} fill="none" /> : null}
      <G>
        <Circle cx={X(-1)} cy={cy} r={5} fill={c.danger} />
        <SvgText x={X(-1)} y={cy + 17} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          −1
        </SvgText>
      </G>
      {r.magPc !== null ? (
        <G>
          <Circle cx={X(-r.magPc)} cy={cy} r={4} fill="none" stroke={c.text} strokeWidth={2} />
          <SvgText x={X(-r.magPc)} y={cy - 9} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`−${showNyquist(r.magPc)}`}
          </SvgText>
        </G>
      ) : null}
    </Svg>
  );
}

export default function NyquistLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseNyquist(v.k, v.type, v.ts);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<NyquistResult>(() => solveNyquist(parseNyquist(e0.k, e0.type, e0.ts).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveNyquist(parsed.values));
  const r = last;

  return (
    <Screen title="Nyquist plot" subtitle="G(s)H(s) = K ÷ [s^type (1 + sT1)(1 + sT2)…]: the polar plot, where it crosses the negative real axis, the margins and closed-loop stability from the encirclements of −1." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`nq-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="Gain K" value={v.k} onChangeText={set('k')} keyboardType="decimal-pad" testID="nq-k" />
              </View>
              <View style={{ flex: 1, minWidth: 100 }}>
                <Input label="Type (poles at s = 0)" value={v.type} onChangeText={set('type')} keyboardType="number-pad" testID="nq-type" />
              </View>
              <View style={{ flex: 2, minWidth: 160 }}>
                <Input label="Time constants T (s), up to 3" value={v.ts} onChangeText={set('ts')} keyboardType="numbers-and-punctuation" testID="nq-ts" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="nq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="nq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="nq-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Polar plot</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Nyquist plot. ${r.magPc !== null ? `It crosses the negative real axis at minus ${showNyquist(r.magPc)}.` : 'It never crosses the negative real axis.'} The point minus 1 is ${r.stable ? 'not encircled, so the closed loop is stable' : `encircled ${r.n} times clockwise, so the closed loop is unstable`}.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="ω from 0 to ∞ (arrow: increasing ω)" />
              <LegendItem color={c.secondary} mark="╌" label="ω from −∞ to 0 (mirror image)" />
              <LegendItem color={c.danger} mark="●" label="Critical point −1" />
              <LegendItem color={c.text} mark="◯" label="Crossing of the negative real axis; dashed: unit circle" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Nyquist criterion: Z = N + P, where N is the number of clockwise encirclements of −1 + j0, P the open-loop poles in the right half-plane and Z the closed-loop poles there. The closed loop is stable when Z = 0.'}</T>
            <T variant="small">{'If the plot cuts the negative real axis at −a, the gain margin is 1/a and the loop is on the edge of stability at K/a. The phase margin is 180° plus the phase where the plot crosses the unit circle.'}</T>
            <T variant="caption" tone="faint">
              {'Open-loop stable, minimum-phase loops only (poles at the origin and real lags, no zeros or dead time), so P = 0. The detour round poles at the origin is included when counting encirclements; the plot itself is cut off where it runs far off the screen.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="nyquist" />
      </Stack>
    </Screen>
  );
}
