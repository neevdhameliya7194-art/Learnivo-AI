import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { parseSyncMotor, showSync, solveSyncMotor, type SyncMotorFields, type SyncMotorResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: ({ label: string } & SyncMotorFields)[] = [
  { label: 'Over-excited', volts: '400', xs: '4', ra: '0', power: '20', emf: '550' },
  { label: 'Under-excited', volts: '400', xs: '4', ra: '0', power: '20', emf: '320' },
  { label: 'With resistance', volts: '6600', xs: '20', ra: '1.5', power: '800', emf: '8500' },
  { label: 'Almost no load', volts: '400', xs: '4', ra: '0', power: '0.5', emf: '600' },
];

/** The armature current against the excitation for this load. */
function VCurve({ r, width }: { r: SyncMotorResult; width: number }) {
  const { c } = useTheme();
  const [x0, x1, y0, y1] = [44, width - 14, 20, 190];
  const [a, b] = [r.curve[0]!.emf, r.curve.at(-1)!.emf];
  const big = Math.max(...r.curve.map((p) => p.current));
  const X = (e: number) => x0 + ((x1 - x0) * (e - a)) / (b - a);
  const Y = (i: number) => y1 - ((y1 - y0) * i) / big;
  const d = r.curve.map((p, i) => `${i ? 'L' : 'M'}${X(p.emf).toFixed(1)},${Y(p.current).toFixed(1)}`).join('');
  const now = { x: X(r.now.emf), y: Y(r.now.current) };
  return (
    <Svg width={width} height={y1 + 44}>
      <Line x1={x0} y1={y0} x2={x0} y2={y1} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={x0} y1={y1} x2={x1} y2={y1} stroke={c.textMuted} strokeWidth={1.5} />
      {[0, big / 2, big].map((v, i) => (
        <SvgText key={i} x={x0 - 5} y={Y(v) + 4} fontSize={12} textAnchor="end" fill={c.text}>
          {String(Number(v.toPrecision(2)))}
        </SvgText>
      ))}
      {/* The words stand at the top: the middle of the curve is always low. */}
      <Line x1={X(r.unity.emf)} y1={y0} x2={X(r.unity.emf)} y2={y1} stroke={c.warning} strokeWidth={2} strokeDasharray="4 4" />
      <SvgText x={X(r.unity.emf) - 8} y={y0 + 8} fontSize={12} textAnchor="end" fill={c.text}>
        lagging
      </SvgText>
      <SvgText x={X(r.unity.emf) + 8} y={y0 + 8} fontSize={12} fill={c.text}>
        leading
      </SvgText>
      <Path d={d} stroke={c.accent} strokeWidth={3.5} fill="none" />
      <Circle cx={now.x} cy={now.y} r={7} fill={c.secondary} stroke={c.card} strokeWidth={2} />
      <SvgText x={x0} y={y1 + 17} fontSize={12} textAnchor="middle" fill={c.text}>
        {showSync(Math.round(a))}
      </SvgText>
      <SvgText x={X(r.unity.emf)} y={y1 + 17} fontSize={12} textAnchor="middle" fill={c.text}>
        {showSync(Math.round(r.unity.emf))}
      </SvgText>
      <SvgText x={x1} y={y1 + 17} fontSize={12} textAnchor="end" fill={c.text}>
        {showSync(Math.round(b))}
      </SvgText>
      <SvgText x={x0 + 6} y={y0 - 6} fontSize={12} fill={c.text}>
        current (A)
      </SvgText>
      <SvgText x={(x0 + x1) / 2} y={y1 + 36} fontSize={12} textAnchor="middle" fill={c.text}>
        excitation, line value (V)
      </SvgText>
    </Svg>
  );
}

/** V on the horizontal, E behind it, and I with its own scale. */
function Phasors({ r, width }: { r: SyncMotorResult; width: number }) {
  const { c } = useTheme();
  const rad = Math.PI / 180;
  const E = { x: r.e * Math.cos(r.now.delta * rad), y: r.e * Math.sin(r.now.delta * rad) };
  const phi = Math.atan2(r.now.iq, r.ip);
  const ox = 24;
  const k = Math.min((width - 74) / Math.max(r.v, E.x), 120 / Math.max(E.y, r.v * 0.2));
  const len = Math.min(96, width * 0.28);
  const I = { x: ox + len * Math.cos(phi), up: len * Math.sin(phi) };
  const base = 20 + Math.max(16, I.up + 12);
  const bottom = Math.max(E.y * k, -I.up);
  const V = { x: ox + r.v * k, y: base };
  const P = { x: ox + E.x * k, y: base + E.y * k };
  const Q = { x: I.x, y: base - I.up };
  const arrow = (to: { x: number; y: number }, from: { x: number; y: number }) => {
    const n = Math.hypot(to.x - from.x, to.y - from.y) || 1;
    const [ux, uy] = [(to.x - from.x) / n, (to.y - from.y) / n];
    return `${to.x},${to.y} ${to.x - ux * 11 - uy * 6},${to.y - uy * 11 + ux * 6} ${to.x - ux * 11 + uy * 6},${to.y - uy * 11 - ux * 6}`;
  };
  const O = { x: ox, y: base };
  const all = [
    { to: V, from: O, color: c.accent, name: 'V', dx: 8, dy: -8 },
    { to: P, from: O, color: c.secondary, name: 'E', dx: 4, dy: 18 },
    { to: Q, from: O, color: c.warning, name: 'I', dx: 6, dy: Q.y <= base ? -6 : 16 },
  ];
  return (
    <Svg width={width} height={base + bottom + 28}>
      <Line x1={P.x} y1={P.y} x2={V.x} y2={V.y} stroke={c.textMuted} strokeWidth={2.5} strokeDasharray="5 4" />
      {all.map((q) => (
        <G key={q.name}>
          <Line x1={q.from.x} y1={q.from.y} x2={q.to.x} y2={q.to.y} stroke={q.color} strokeWidth={3.5} />
          <Polygon points={arrow(q.to, q.from)} fill={q.color} />
          <SvgText x={q.to.x + q.dx} y={q.to.y + q.dy} fontSize={15} fontWeight="700" fill={c.text}>
            {q.name}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function SyncMotorLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<SyncMotorFields>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseSyncMotor(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SyncMotorResult>(() => solveSyncMotor(parseSyncMotor(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSyncMotor(parsed.values));
  const r = last;
  const field = (key: keyof SyncMotorFields, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`sy-${key}`} />
    </View>
  );

  return (
    <Screen title="Synchronous motor" subtitle="Same load, same speed. Turn up the field current, and the power factor changes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`sy-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('volts', 'Line voltage (V)')}
              {field('power', 'Power taken (kW)')}
            </Row>
            <Row gap={space.sm}>
              {field('xs', 'Xs (Ω)')}
              {field('ra', 'Ra (Ω)')}
              {field('emf', 'Excitation E (V)')}
            </Row>
            <T variant="caption" tone="faint">
              Three phases in star. Xs and Ra are for one phase; the voltage and E are line values. The field current sets E.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sy-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sy-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`V-curve. The current falls from ${showSync(r.curve[0]!.current)} A to its smallest value ${showSync(r.unity.current)} A at an excitation of ${showSync(r.unity.emf)} V and then rises again. Now it is ${showSync(r.now.current)} A at ${showSync(r.now.emf)} V.`}
            >
              <VCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="V" label="current for this load" />
              <LegendItem color={c.secondary} mark="●" label="now" />
              <LegendItem color={c.warning} mark="┆" label="power factor 1" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Phasor diagram, one phase</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`E lags V by ${showSync(r.now.delta)} degrees. The current ${r.now.kind === 'unity' ? 'is in step with' : r.now.kind === 'leading' ? 'leads' : 'lags'} V.`}>
              <Phasors r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="V" label="line" />
              <LegendItem color={c.secondary} mark="E" label="excitation" />
              <LegendItem color={c.warning} mark="I" label="current (own scale)" />
              <LegendItem color={c.textMuted} mark="- -" label="drop I·Zs" />
            </Row>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sy-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'E = V − I(Ra + jXs)\nRa = 0:  P = 3VE sin δ / Xs'}
            </T>
            <T variant="small">The speed is always the synchronous speed. The load sets the working part of the current, and the excitation sets the reactive part.</T>
            <T variant="small">Little excitation: the current lags. More excitation: the current falls to its smallest value, at power factor 1. Still more: it rises again and leads.</T>
            <T variant="small">An over-excited motor gives reactive power to the line, like a capacitor. Without a load it is called a synchronous condenser and is used for power factor correction.</T>
            <T variant="caption" tone="faint">
              Steady running with a round rotor and constant Xs. A real machine saturates, so its Xs changes and E does not grow evenly with the field current. The power is measured at the line, so the copper loss is inside it, and iron and friction losses belong to the load. With Ra above 0 the limit for falling out of step is for constant line power.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="syncmotor" />
      </Stack>
    </Screen>
  );
}
