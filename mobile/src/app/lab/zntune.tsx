import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { fmtZn, parseZn, solveZn, ZN_EXAMPLES, znAnswer, znUltimate, type ZnMode, type ZnResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type P3 = [string, string, string];
const LABELS: Record<ZnMode, string[]> = {
  step: ['Plant gain K', 'Dead time L, s', 'Time constant T, s'],
  swing: ['Ultimate gain Ku', 'Period Tu, s'],
};

/** The closed loop for each controller, the chosen one drawn thick. */
function Loops({ r, chosen, width }: { r: ZnResult; chosen: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const end = r.responses[0]!.points.at(-1)!.t;
  const high = Math.max(1.2, ...r.responses.map((x) => x.peak)) * 1.05;
  const X = (t: number) => 30 + (t / end) * (w - 42);
  const Y = (y: number) => 172 - (y / high) * 156;
  const path = (i: number) => r.responses[i]!.points.map((p, k) => `${k ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  return (
    <Svg width={w} height={206}>
      <G>
        <Line x1={30} x2={w - 12} y1={Y(0)} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={30} x2={30} y1={12} y2={Y(0)} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={30} x2={w - 12} y1={Y(1)} y2={Y(1)} stroke={c.warning} strokeWidth={1.8} strokeDasharray="6 4" />
        {r.responses.map((_, i) => (i === chosen ? null : <Path key={i} d={path(i)} fill="none" stroke={c.textMuted} strokeOpacity={0.55} strokeWidth={1.3} />))}
        <Path d={path(chosen)} fill="none" stroke={c.accent} strokeWidth={2.8} />
        {[0, 1].map((y) => (
          <SvgText key={y} x={24} y={Y(y) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {y}
          </SvgText>
        ))}
        <SvgText x={30} y={190} fontSize={11} fill={c.text}>
          0
        </SvgText>
        <SvgText x={w - 12} y={190} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtZn(end)} s`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** A steady swing with one period marked. */
function Swing({ tu, width }: { tu: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 460);
  const X = (periods: number) => 14 + (periods / 3) * (w - 28);
  const wave = Array.from({ length: 181 }, (_, i) => `${i ? 'L' : 'M'}${X(i / 60).toFixed(1)},${(84 - 46 * Math.sin((2 * Math.PI * i) / 60)).toFixed(1)}`).join('');
  const [a, b] = [X(0.25), X(1.25)];
  return (
    <Svg width={w} height={148}>
      <G>
        <Line x1={14} x2={w - 14} y1={84} y2={84} stroke={c.warning} strokeWidth={1.6} strokeDasharray="6 4" />
        <Path d={wave} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Path d={`M${a},36 V22 M${b},36 V22 M${a},26 H${b}`} stroke={c.text} strokeWidth={1.5} fill="none" />
        <SvgText x={(a + b) / 2} y={17} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
          {`Tu = ${fmtZn(tu)} s`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ZnTuneLab() {
  const { c } = useTheme();
  const [mode, setMode] = useState<ZnMode>('step');
  const [p, setP] = useState<P3>(ZN_EXAMPLES[0]!.p);
  const [kind, setKind] = useState(2);
  const [width, setWidth] = useState(320);
  const parsed = parseZn(mode, p);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZnResult>(() => solveZn(parseZn('step', ZN_EXAMPLES[0]!.p).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveZn(parsed.values));
  const r = last;
  const f = fmtZn;
  const s = r.settings[kind]!;
  const loop = r.responses[kind];
  const [k, l, t] = r.input.p;
  const limit = r.input.mode === 'step' ? znUltimate(k, l, t) : null;

  return (
    <Screen title="Ziegler–Nichols tuning" subtitle="Two simple experiments on a plant give the first settings for a P, PI or PID controller." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ZN_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && JSON.stringify(p) === JSON.stringify(e.p)}
                  onPress={() => {
                    setMode(e.mode);
                    setP(e.p);
                  }}
                  testID={`zn-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Experiment</T>
            <Row wrap gap={space.xs}>
              <Chip label="Step test, loop open" selected={mode === 'step'} onPress={() => (mode === 'step' ? undefined : (setMode('step'), setP(ZN_EXAMPLES[0]!.p)))} testID="zn-mode-step" />
              <Chip label="Steady swing, loop closed" selected={mode === 'swing'} onPress={() => (mode === 'swing' ? undefined : (setMode('swing'), setP(ZN_EXAMPLES[2]!.p)))} testID="zn-mode-swing" />
            </Row>
            <Row wrap gap={space.sm}>
              {LABELS[mode].map((label, i) => (
                <View key={label} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={label} value={p[i]} onChangeText={(v) => setP(p.map((x, j) => (j === i ? v : x)) as P3)} keyboardType="decimal-pad" testID={`zn-p${i}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="zn-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {r.settings.map((x, i) => (
                <Chip key={x.kind} label={x.kind} selected={i === kind} onPress={() => setKind(i)} testID={`zn-kind-${i}`} />
              ))}
            </Row>
            <T variant="h3" testID="zn-answer" accessibilityLiveRegion="polite">
              {znAnswer(s)}
            </T>
            <MonoTable label="Settings for each controller" header={['', 'Kp', 'Ti', 'Td', 'Ki', 'Kd']} rows={r.settings.map((x) => [x.kind, f(x.kp), x.ti ? f(x.ti) : '—', x.td ? f(x.td) : '—', x.ti ? f(x.ki) : '—', x.td ? f(x.kd) : '—'])} testID="zn-table" />
            <T variant="caption" tone="muted">
              {'Ki = Kp ÷ Ti and Kd = Kp × Td, for a controller with three separate gains.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{loop ? 'The closed loop after a step in the set point' : 'The experiment'}</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={loop ? `With the ${s.kind} controller the output rises to ${f(loop.peak)} and settles at ${f(loop.final)}. The set point is 1.` : `A steady swing with the period ${f(l)} seconds. Its middle is a little off the set point.`}
              style={{ alignItems: 'center' }}
            >
              {loop ? <Loops r={r} chosen={kind} width={width} /> : <Swing tu={l} width={width} />}
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="~" label={loop ? `${s.kind} controller` : 'output'} />
              <LegendItem color={c.warning} mark="–" label={loop ? 'set point' : 'middle of the swing'} />
              {loop ? <LegendItem color={c.textMuted} mark="~" label="the other two" /> : null}
            </Row>
            {loop && limit ? (
              <>
                <T variant="small" testID="zn-loop">{`Highest value ${f(loop.peak)}, which is ${Number(loop.overshoot.toPrecision(2))}% above the final value ${f(loop.final)}.${s.kind === 'P' ? ' P control alone never reaches the set point: that needs the I part.' : ''}`}</T>
                <T variant="small" testID="zn-limit">{`With P control alone this plant would swing for ever at Ku = ${f(limit.ku)}, with the period Tu = ${f(limit.tu)} s. The other experiment would find these two numbers.`}</T>
              </>
            ) : (
              <T variant="small" testID="zn-how">{`Use P control only and raise the gain slowly. At Ku = ${f(k)} the output swings with the same height for ever, around a value a little below the set point. Ku and Tu do not describe the whole plant, so the tuned loop cannot be drawn from them.`}</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {r.input.mode === 'step' ? 'P    T/(KL)\nPI   0.9·T/(KL)   Ti = L/0.3\nPID  1.2·T/(KL)   Ti = 2L   Td = L/2' : 'P    0.5·Ku\nPI   0.45·Ku   Ti = Tu/1.2\nPID  0.6·Ku    Ti = Tu/2   Td = Tu/8'}
            </T>
            <T variant="small">{'These are starting values. They aim at swings that shrink to about a quarter each time, so expect a large overshoot. For a calmer loop, lower Kp and raise Ti.'}</T>
            <T variant="small">{'Do not try the steady swing on a plant that could be damaged by it. A step test is gentler.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: a plant with one lag and a dead time, no limits on the controller output and no noise. The D part acts on the output only, which avoids a kick when the set point jumps. The curves are worked out in small time steps, so the overshoot is given to two figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="zntune" />
      </Stack>
    </Screen>
  );
}
