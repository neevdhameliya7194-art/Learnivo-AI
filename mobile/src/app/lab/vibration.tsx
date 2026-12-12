import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseVibration, sig4, solveVibration, type VibResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  m: string;
  k: string;
  c: string;
  x0: string;
  v0: string;
}

const EXAMPLES: Example[] = [
  { label: 'Light damping', m: '5', k: '2000', c: '20', x0: '10', v0: '0' },
  { label: 'No damping', m: '1', k: '100', c: '0', x0: '5', v0: '0' },
  { label: 'Critical', m: '1', k: '100', c: '20', x0: '5', v0: '0' },
  { label: 'Overdamped', m: '1', k: '100', c: '50', x0: '5', v0: '0' },
];

/** x(t) with the decaying envelope ±A e^(−ζωn t) when the system oscillates. */
function Plot({ r, width }: { r: VibResult; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const left = 44;
  const right = 10;
  const top = 12;
  const bottom = 30;
  const env = r.amp !== null && r.kind !== 'undamped' ? r.amp : null;
  const maxAbs = Math.max(...r.curve.map(([, x]) => Math.abs(x)), env ?? 0) || 1;
  const px = (t: number) => left + ((width - left - right) * t) / r.tEnd;
  const py = (x: number) => top + ((h - top - bottom) * (1 - x / maxAbs)) / 2;
  const line = r.curve.map(([t, x]) => `${px(t).toFixed(1)},${py(x).toFixed(1)}`).join(' ');
  const envelope = (sign: 1 | -1) =>
    r.curve.map(([t]) => `${px(t).toFixed(1)},${py(sign * env! * Math.exp(-r.zeta * r.wn * t)).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={left} y1={py(0)} x2={width - right} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={left - 4} y={py(maxAbs) + 4} fontSize={10} fill={c.text} textAnchor="end">
          {sig4(maxAbs)}
        </SvgText>
        <SvgText x={left - 4} y={py(0) + 4} fontSize={10} fill={c.text} textAnchor="end">
          0
        </SvgText>
        <SvgText x={left - 4} y={py(-maxAbs) + 4} fontSize={10} fill={c.text} textAnchor="end">
          {`−${sig4(maxAbs)}`}
        </SvgText>
        <SvgText x={width - right} y={h - 10} fontSize={10} fill={c.text} textAnchor="end">
          {`t = ${sig4(r.tEnd)} s`}
        </SvgText>
        <SvgText x={left} y={h - 10} fontSize={10} fill={c.text}>
          0 s
        </SvgText>
        {env !== null ? (
          <G>
            <Polyline points={envelope(1)} fill="none" stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
            <Polyline points={envelope(-1)} fill="none" stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" />
          </G>
        ) : null}
        <Polyline points={line} fill="none" stroke={c.accent} strokeWidth={2.2} />
      </G>
    </Svg>
  );
}

export default function VibrationLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [m, setM] = useState(e0.m);
  const [k, setK] = useState(e0.k);
  const [cd, setC] = useState(e0.c);
  const [x0, setX0] = useState(e0.x0);
  const [v0, setV0] = useState(e0.v0);
  const [width, setWidth] = useState(320);
  const parsed = parseVibration(m, k, cd, x0, v0);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VibResult>(() => solveVibration(parseVibration(e0.m, e0.k, e0.c, e0.x0, e0.v0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVibration(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setM(e.m);
    setK(e.k);
    setC(e.c);
    setX0(e.x0);
    setV0(e.v0);
  };
  const dash = (v: number | null) => (v === null ? '—' : sig4(v));

  return (
    <Screen title="Free vibration" subtitle="A mass on a spring with a viscous damper: natural frequency, damping ratio, logarithmic decrement and the motion x(t)." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={m === e.m && k === e.k && cd === e.c && x0 === e.x0 && v0 === e.v0} onPress={() => apply(e)} testID={`vb-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Mass m (kg)" value={m} onChangeText={setM} keyboardType="decimal-pad" testID="vb-m" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Stiffness k (N/m)" value={k} onChangeText={setK} keyboardType="decimal-pad" testID="vb-k" />
              </View>
            </Row>
            <Input label="Damping coefficient c (N·s/m)" value={cd} onChangeText={setC} keyboardType="decimal-pad" testID="vb-c" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Start displacement x₀ (mm)" value={x0} onChangeText={setX0} keyboardType="numbers-and-punctuation" testID="vb-x0" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Start velocity v₀ (mm/s)" value={v0} onChangeText={setV0} keyboardType="numbers-and-punctuation" testID="vb-v0" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Results"
              header={['Quantity', 'Value']}
              rows={[
                ['ωn (rad/s)', sig4(r.wn)],
                ['fn (Hz)', sig4(r.fn)],
                ['cc (N·s/m)', sig4(r.cc)],
                ['ζ', sig4(r.zeta)],
                ['ωd (rad/s)', dash(r.wd)],
                ['δ', dash(r.kind === 'undamped' ? 0 : r.delta)],
              ]}
              testID="vb-table"
            />
            <Stack gap={space.xs} testID="vb-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Displacement x(t) in mm</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of displacement against time for ${sig4(r.tEnd)} seconds: ${r.kind}, starting at ${sig4(r.input.x0)} mm.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="∿" label="x(t)" />
              {r.amp !== null && r.kind !== 'undamped' ? <LegendItem color={c.warning} mark="┄" label="Envelope ±A·e^(−ζωn t)" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'m x″ + c x′ + k x = 0. ωn = √(k/m), cc = 2√(km) = 2mωn, ζ = c/cc. ζ < 1 oscillates at ωd = ωn√(1 − ζ²); ζ = 1 returns fastest without overshoot; ζ > 1 creeps back slowly.'}</T>
            <T variant="small">{'Logarithmic decrement δ = ln(xₙ/xₙ₊₁) = 2πζ/√(1 − ζ²). Over n cycles, δ = (1/n) ln(x₀/xₙ), which is how ζ is measured from a recorded decay.'}</T>
            <T variant="caption" tone="faint">
              {'One degree of freedom, linear spring and viscous (velocity-proportional) damping, no external force. Dry friction gives a straight-line decay instead, and forced vibration needs the frequency response.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vibration" />
      </Stack>
    </Screen>
  );
}
