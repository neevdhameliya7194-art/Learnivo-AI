import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parsePID, showPID, solvePID, type PIDResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; K: string; t1: string; t2: string; kp: string; ki: string; kd: string; tEnd: string };
const EXAMPLES: Ex[] = [
  { label: 'P only', K: '1', t1: '1', t2: '0.5', kp: '10', ki: '0', kd: '0', tEnd: '6' },
  { label: 'PD', K: '1', t1: '1', t2: '0.5', kp: '10', ki: '0', kd: '1', tEnd: '6' },
  { label: 'PID', K: '1', t1: '1', t2: '0.5', kp: '5', ki: '4', kd: '0.5', tEnd: '10' },
  { label: 'Too much Ki', K: '1', t1: '1', t2: '0.5', kp: '1', ki: '10', kd: '0', tEnd: '20' },
];

/** y(t) against the set point, with the ±2% band around the final value and the peak marked. */
function Response({ r, width }: { r: PIDResult; width: number }) {
  const { c } = useTheme();
  const h = 200;
  const left = 34;
  const right = width - 8;
  const top = 10;
  const bottom = h - 22;
  const raw = r.y.filter(Number.isFinite);
  // Clip runaway responses so the start stays readable.
  const hi = Math.min(Math.max(1.1, ...raw, r.final * 1.1), 3);
  const lo = Math.max(Math.min(0, ...raw), -2);
  const X = (t: number) => left + (t / r.input.tEnd) * (right - left);
  const Y = (v: number) => bottom - ((Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : hi)) - lo) / (hi - lo)) * (bottom - top);
  // Draw only until the output first leaves the chart (an unstable loop runs away).
  const out = r.y.findIndex((v) => !Number.isFinite(v) || v > hi || v < lo);
  const end = out < 0 ? r.t.length - 1 : out;
  const every = Math.max(1, Math.floor(r.t.length / 400));
  const idx = r.t.map((_, i) => i).filter((i) => i <= end && (i % every === 0 || i === end));
  const pts = idx.map((i) => `${X(r.t[i]!)},${Y(r.y[i]!)}`).join(' ');
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => f * r.input.tEnd);
  return (
    <Svg width={width} height={h}>
      {[lo, 0, 1, hi].filter((v, i, a) => a.indexOf(v) === i).map((v) => (
        <G key={`y${v}`}>
          <Line x1={left} x2={right} y1={Y(v)} y2={Y(v)} stroke={c.border} strokeWidth={0.6} />
          <SvgText x={left - 4} y={Y(v) + 3} fontSize={9} textAnchor="end" fill={c.text}>
            {showPID(v)}
          </SvgText>
        </G>
      ))}
      {ticks.map((t) => (
        <SvgText key={`t${t}`} x={X(t)} y={bottom + 14} fontSize={9} textAnchor="middle" fill={c.text}>
          {`${showPID(t)} s`}
        </SvgText>
      ))}
      {r.stable ? <Rect x={left} width={right - left} y={Y(r.final * 1.02)} height={Math.max(1, Y(r.final * 0.98) - Y(r.final * 1.02))} fill={c.secondary} fillOpacity={0.25} /> : null}
      <Line x1={left} x2={right} y1={Y(1)} y2={Y(1)} stroke={c.text} strokeWidth={1.2} strokeDasharray="5 4" />
      {r.stable && r.settlingTime !== undefined ? <Line x1={X(r.settlingTime)} x2={X(r.settlingTime)} y1={top} y2={bottom} stroke={c.secondary} strokeWidth={1} strokeDasharray="3 3" /> : null}
      <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={2.2} />
      {r.stable && r.overshoot > 0 ? <Circle cx={X(r.peakTime)} cy={Y(r.peak)} r={4} fill={c.danger} /> : null}
      {out >= 0 ? (
        <SvgText x={Math.min(X(r.t[end]!) + 4, right - 4)} y={top + 12} fontSize={10} textAnchor={X(r.t[end]!) > right - 120 ? 'end' : 'start'} fill={c.text}>
          {`off the chart at ${showPID(r.t[end]!)} s`}
        </SvgText>
      ) : null}
    </Svg>
  );
}

export default function PIDLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parsePID(v.K, v.t1, v.t2, v.kp, v.ki, v.kd, v.tEnd);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PIDResult>(() => solvePID(parsePID(e0.K, e0.t1, e0.t2, e0.kp, e0.ki, e0.kd, e0.tEnd).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePID(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 90 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="PID controller" subtitle="Tune Kp, Ki and Kd on a second-order plant and watch the step response: rise time, overshoot, settling time, steady-state error and stability." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`pid-example-${i}`} />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {'Plant G(s) = K / ((τ1s + 1)(τ2s + 1)), unity feedback, unit step in the set point.'}
            </T>
            <Row wrap gap={space.sm}>
              {field('K', 'K', 'pid-k')}
              {field('τ1 (s)', 't1', 'pid-t1')}
              {field('τ2 (s)', 't2', 'pid-t2')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Kp', 'kp', 'pid-kp')}
              {field('Ki', 'ki', 'pid-ki')}
              {field('Kd', 'kd', 'pid-kd')}
              {field('Time (s)', 'tEnd', 'pid-time')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pid-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pid-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="pid-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step response</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={
                r.stable
                  ? `Output rising from 0 to ${showPID(r.final)}, peak ${showPID(r.peak)} at ${showPID(r.peakTime)} seconds.`
                  : 'Output growing or oscillating without settling.'
              }
            >
              <Response r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Output y(t)" />
              <LegendItem color={c.text} mark="┅" label="Set point" />
              <LegendItem color={c.secondary} mark="▬" label="±2% band and settling time" />
              <LegendItem color={c.danger} mark="●" label="Peak" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Kp speeds up the response but leaves a steady-state error 1/(1 + K·Kp) and adds overshoot. Ki removes that error but too much makes the loop oscillate or go unstable. Kd adds damping, so overshoot falls.'}</T>
            <T variant="small">{'Stability comes from the characteristic equation, not the simulation: for a cubic a3s³ + a2s² + a1s + a0, every coefficient positive and a2·a1 > a3·a0 (Routh).'}</T>
            <T variant="caption" tone="faint">
              {'Ideal linear model: no actuator limits (so no integral wind-up), no noise, no dead time, and the derivative acts on the measurement so a step causes no derivative kick. Times are read from a fine RK4 simulation of the chosen length.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pid" />
      </Stack>
    </Screen>
  );
}
