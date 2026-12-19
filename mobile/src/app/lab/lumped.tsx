import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { LUMPED_EXAMPLES, LUMPED_SHAPES, parseLumped, showLumped, solveLumped, type LumpedResult, type LumpedShape } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SHAPES: LumpedShape[] = ['sphere', 'cylinder', 'plate'];

/** Temperature against time, with the fluid temperature, your time and the target time marked. */
function Curve({ r, width }: { r: LumpedResult; width: number }) {
  const { c } = useTheme();
  const h = 170;
  const { ti, tinf, t, target } = r.input;
  const lo = Math.min(ti, tinf);
  const hi = Math.max(ti, tinf);
  const end = r.curve.at(-1)!.t;
  const X = (x: number) => 14 + (x / end) * (width - 28);
  const Y = (v: number) => 14 + ((hi - v) / (hi - lo)) * (h - 28);
  const pts = r.curve.map((p) => `${X(p.t).toFixed(1)},${Y(p.temp).toFixed(1)}`).join(' ');
  return (
    <Svg width={width} height={h}>
      <Line x1={14} y1={Y(tinf)} x2={width - 14} y2={Y(tinf)} stroke={c.textFaint} strokeWidth={1.5} strokeDasharray="5 4" />
      <SvgText x={width - 16} y={Y(tinf) + (ti > tinf ? -5 : 13)} fontSize={10} textAnchor="end" fill={c.text}>
        {`T∞ = ${showLumped(tinf)} °C`}
      </SvgText>
      <Line x1={X(r.tau)} y1={10} x2={X(r.tau)} y2={h - 10} stroke={c.textFaint} strokeWidth={1} />
      <SvgText x={X(r.tau) + 3} y={ti > tinf ? h - 14 : 22} fontSize={10} fill={c.text}>
        τ
      </SvgText>
      <Line x1={X(r.tTarget)} y1={10} x2={X(r.tTarget)} y2={h - 10} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="4 3" />
      <Polyline points={pts} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      <Circle cx={X(r.tTarget)} cy={Y(target)} r={4.5} fill={c.secondary} />
      <Circle cx={X(t)} cy={Y(r.tempAt)} r={5} fill={c.text} />
    </Svg>
  );
}

export default function LumpedLab() {
  const { c } = useTheme();
  const e0 = LUMPED_EXAMPLES[0]!;
  const [shape, setShape] = useState<LumpedShape>(e0.shape);
  const [size, setSize] = useState(e0.size);
  const [rho, setRho] = useState(e0.rho);
  const [cp, setCp] = useState(e0.c);
  const [k, setK] = useState(e0.k);
  const [h, setH] = useState(e0.h);
  const [ti, setTi] = useState(e0.ti);
  const [tinf, setTinf] = useState(e0.tinf);
  const [t, setT] = useState(e0.t);
  const [target, setTarget] = useState(e0.target);
  const [width, setWidth] = useState(320);
  const parsed = parseLumped(shape, size, rho, cp, k, h, ti, tinf, t, target);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LumpedResult>(() => solveLumped(parseLumped(e0.shape, e0.size, e0.rho, e0.c, e0.k, e0.h, e0.ti, e0.tinf, e0.t, e0.target).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLumped(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 96 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Lumped heat capacity" subtitle="How fast a small body heats or cools in a fluid when its inside stays at one temperature: the Biot number, the time constant and the exponential curve." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {LUMPED_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={shape === e.shape && size === e.size && rho === e.rho && cp === e.c && k === e.k && h === e.h && ti === e.ti && tinf === e.tinf && t === e.t && target === e.target}
                  onPress={() => {
                    setShape(e.shape);
                    setSize(e.size);
                    setRho(e.rho);
                    setCp(e.c);
                    setK(e.k);
                    setH(e.h);
                    setTi(e.ti);
                    setTinf(e.tinf);
                    setT(e.t);
                    setTarget(e.target);
                  }}
                  testID={`lu-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {SHAPES.map((s) => (
                <Chip key={s} label={LUMPED_SHAPES[s].name} selected={shape === s} onPress={() => setShape(s)} testID={`lu-shape-${s}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field(`${LUMPED_SHAPES[shape].size.replace(/^\w/, (x) => x.toUpperCase())} (mm)`, size, setSize, 'lu-size')}
              {field('h (W/m²·K)', h, setH, 'lu-h')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Density (kg/m³)', rho, setRho, 'lu-rho')}
              {field('c (J/kg·K)', cp, setCp, 'lu-c')}
              {field('k (W/m·K)', k, setK, 'lu-k')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Initial Ti (°C)', ti, setTi, 'lu-ti')}
              {field('Fluid T∞ (°C)', tinf, setTinf, 'lu-tinf')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Time t (s)', t, setT, 'lu-t')}
              {field('Target T (°C)', target, setTarget, 'lu-target')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lu-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lu-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="lu-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Temperature against time</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Temperature falls or rises exponentially from ${showLumped(r.input.ti)} °C toward ${showLumped(r.input.tinf)} °C with time constant ${showLumped(r.tau)} s. At ${showLumped(r.input.t)} s it is ${showLumped(r.tempAt)} °C; it reaches ${showLumped(r.input.target)} °C at ${showLumped(r.tTarget)} s.`}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Body temperature" />
              <LegendItem color={c.text} mark="●" label="Your time" />
              <LegendItem color={c.secondary} mark="●" label="Target reached" />
              <LegendItem color={c.textFaint} mark="τ" label="One time constant" />
            </Row>
            <T variant="small" tone="muted" testID="lu-fraction">
              {`By ${showLumped(r.input.t)} s, ${showLumped(r.fraction * 100)}% of the starting difference has gone. After τ it is 63.2%, after 3τ 95%, after 5τ 99.3%.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Check Bi = h·Lc/k first. Below 0.1 the conduction inside is fast compared with the convection outside, so the body is nearly at one temperature.'}</T>
            <T variant="small">{'(T − T∞)/(Ti − T∞) = e^(−t/τ) with τ = ρ·c·Lc/h. Small, light, high-c bodies with low h respond slowly; thermocouple beads are made tiny so τ is short.'}</T>
            <T variant="caption" tone="faint">
              {'Constant properties and h, no radiation, no internal heat generation. A long cylinder ignores its ends and a plate is cooled on both faces. Bi ≥ 0.1 needs Heisler charts or a series solution, which this lab does not do.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lumped" />
      </Stack>
    </Screen>
  );
}
