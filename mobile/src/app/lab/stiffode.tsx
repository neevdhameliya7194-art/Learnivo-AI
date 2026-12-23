import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, ClipPath, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseStiff, showStiff, solveStiff, STIFF_METHODS, type StiffInput, type StiffMethod, type StiffResult, type StiffVerdict } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const BASE = { lambda: '50', c: '50', y0: '0', h: '0.03', steps: '10' };
const EXAMPLES = [
  { label: 'It swings', ...BASE },
  { label: 'Too large a step', ...BASE, h: '0.044' },
  { label: 'Small step', ...BASE, h: '0.01', steps: '20' },
  { label: 'Exactly 2/λ', ...BASE, h: '0.04' },
  { label: 'Huge step', ...BASE, h: '0.2', steps: '6' },
];

const WORDS: Record<StiffVerdict, string> = { smooth: 'settles', swings: 'swings, settles', stuck: 'swings for ever', grows: 'grows' };

type Colors = ReturnType<typeof useTheme>['c'];
const methodColors = (c: Colors): Record<StiffMethod, string> => ({ forward: c.danger, backward: c.accent, trapezium: c.secondary, rk4: c.warning });

function Chart({ r, on, width }: { r: StiffResult; on: StiffMethod[]; width: number }) {
  const { c } = useTheme();
  const color = methodColors(c);
  const h = 260;
  const left = 46;
  const right = 12;
  const top = 14;
  const bottom = 36;
  const { steps, y0 } = r.input;
  const gap = Math.abs(y0 - r.final);
  // The picture shows up to 2.5 times the first distance around the final value; what grows leaves it.
  const seen = on.flatMap((m) => r.runs[m].y.map((v) => Math.abs(v - r.final)));
  const reach = Math.min(2.5 * gap, Math.max(gap, ...seen)) * 1.08;
  const lowest = Math.min(y0, r.final, ...on.flatMap((m) => r.runs[m].y));
  const highest = Math.max(y0, r.final, ...on.flatMap((m) => r.runs[m].y));
  const lo = Math.max(r.final - reach, lowest - gap * 0.08);
  const hi = Math.min(r.final + reach, highest + gap * 0.08);
  const x = (k: number) => left + (k / steps) * (width - left - right);
  const y = (v: number) => h - bottom - ((v - lo) / (hi - lo)) * (h - top - bottom);
  // Far outside values are cut, so that the numbers in the path stay small.
  const cut = (v: number) => Math.max(-2 * h, Math.min(3 * h, y(v)));
  const { lambda, h: dt } = r.input;
  const exact = Array.from({ length: 121 }, (_, i) => {
    const k = (steps * i) / 120;
    return `${x(k)},${y(r.final + (y0 - r.final) * Math.exp(-lambda * dt * k))}`;
  }).join(' ');
  const every = steps > 20 ? 10 : steps > 10 ? 5 : steps > 6 ? 2 : 1;
  return (
    <Svg width={width} height={h}>
      <Defs>
        <ClipPath id="stiff-plot">
          <Rect x={left} y={top} width={width - left - right + 6} height={h - top - bottom} />
        </ClipPath>
      </Defs>
      <Rect x={left} y={top} width={width - left - right} height={h - top - bottom} fill="none" stroke={c.border} strokeWidth={1} />
      <Line x1={left} y1={y(r.final)} x2={width - right} y2={y(r.final)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="4,4" />
      <G clipPath="url(#stiff-plot)">
        <Polyline points={exact} fill="none" stroke={c.text} strokeWidth={5} strokeOpacity={0.25} />
        {on.map((m) => (
          <G key={m}>
            <Polyline points={r.runs[m].y.map((v, k) => `${x(k)},${cut(v)}`).join(' ')} fill="none" stroke={color[m]} strokeWidth={2} />
            {r.runs[m].y.map((v, k) => (v >= lo && v <= hi ? <Circle key={k} cx={x(k)} cy={y(v)} r={3.5} fill={color[m]} /> : null))}
          </G>
        ))}
      </G>
      {[
        { v: y0, key: 'start' },
        { v: r.final, key: 'final' },
      ].map(({ v, key }) => (
        <SvgText key={key} x={left - 5} y={y(v) + 4} fontSize={11} fontWeight="700" textAnchor="end" fill={c.text}>
          {showStiff(Number(v.toPrecision(3)))}
        </SvgText>
      ))}
      {Array.from({ length: Math.floor(steps / every) + 1 }, (_, i) => i * every).map((k) => (
        <SvgText key={k} x={x(k)} y={h - bottom + 14} fontSize={11} textAnchor="middle" fill={c.text}>
          {String(k)}
        </SvgText>
      ))}
      <SvgText x={(left + width - right) / 2} y={h - 5} fontSize={12} textAnchor="middle" fill={c.text}>
        {`step number (each step is ${showStiff(dt)})`}
      </SvgText>
    </Svg>
  );
}

export default function StiffOdeLab() {
  const { c } = useTheme();
  const color = methodColors(c);
  const [f, setF] = useState(BASE);
  const [on, setOn] = useState<StiffMethod[]>(['forward', 'backward']);
  const [width, setWidth] = useState(320);
  const parsed = parseStiff(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveStiff(parseStiff(BASE).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveStiff(parsed.values));
  const field = (key: keyof StiffInput, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF({ ...f, [key]: t })} testID={`se-${key}`} />
    </View>
  );

  return (
    <Screen title="Stiff equations" subtitle="y′ = −λy + c always settles at c/λ. A numerical method may not, if its step is too large." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...e }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(e) === JSON.stringify(f)} onPress={() => setF(e)} testID={`se-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('lambda', 'λ')}
              {field('c', 'Constant c')}
              {field('y0', 'Start y(0)')}
            </Row>
            <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
              {field('h', 'Step h')}
              {field('steps', 'Number of steps')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="se-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="se-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="caption" tone="muted">
              Methods in the picture
            </T>
            <Row wrap gap={space.xs}>
              {STIFF_METHODS.map((m) => (
                <Chip key={m.id} label={m.name} selected={on.includes(m.id)} onPress={() => setOn(on.includes(m.id) ? on.filter((v) => v !== m.id) : [...on, m.id])} testID={`se-show-${m.id}`} />
              ))}
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The exact solution goes from ${showStiff(r.input.y0)} to ${showStiff(r.final)}. ${on.map((m) => `${r.runs[m].name}: ${WORDS[r.runs[m].verdict]}`).join('. ')}.`}
            >
              <Chart r={r} on={on} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="▬" label="exact" />
              {STIFF_METHODS.filter((m) => on.includes(m.id)).map((m) => (
                <LegendItem key={m.id} color={color[m.id]} mark="●" label={m.name} />
              ))}
            </Row>
            <MonoTable
              label="Factor of one step and behaviour of every method"
              header={['Method', 'factor', '']}
              rows={STIFF_METHODS.map((m) => [m.name, showStiff(Number(r.runs[m.id].factor.toFixed(4))), WORDS[r.runs[m.id].verdict]])}
              testID="se-factors"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable
              label="Values of every method at every step"
              header={['t', 'exact', 'forward', 'backward', 'trapez.', 'RK4']}
              rows={r.exact.map((v, k) => [showStiff(k * r.input.h), showStiff(v), ...STIFF_METHODS.map((m) => showStiff(r.runs[m.id].y[k]!))])}
              testID="se-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'forward:   y₁ = y₀ + h·f(y₀)\nbackward:  y₁ = y₀ + h·f(y₁)\ntrapezium: y₁ = y₀ + h·(f(y₀) + f(y₁))/2'}
            </T>
            <T variant="small">Each step multiplies the distance to the final value by a factor. If its size is below 1, the method is stable.</T>
            <T variant="small">{`Forward Euler needs h < 2/λ, and RK4 needs h < 2.785/λ (here ${showStiff(r.maxRk4)}). Backward Euler and the trapezium rule are stable with every step, but a stable answer can still be inaccurate.`}</T>
            <T variant="small">Implicit methods must solve an equation in every step, because the new value is on both sides. For stiff problems that is worth it.</T>
            <T variant="small">A system is stiff when a very fast part and a slow part are mixed, as in chemical reactions and circuits. The fast part is soon over, yet it still limits the step of an explicit method.</T>
            <T variant="caption" tone="faint">
              This one equation shows the stability limit only. In real systems λ is an eigenvalue and may be complex, and implicit steps need Newton’s method. Solvers also change the step size while they run.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stiffode" />
      </Stack>
    </Screen>
  );
}
