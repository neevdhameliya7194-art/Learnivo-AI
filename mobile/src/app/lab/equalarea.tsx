import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { eqAreaDeg, EQAREA_SPAN, parseEqArea, showEqArea, solveEqArea, type EqAreaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Fault on one of two lines', pm: '1', p1: '2.1', p2: '0.808', p3: '1.5', h: '5', f: '50', tc: '0.2' },
  { label: 'No power during the fault', pm: '1', p1: '2.1', p2: '0', p3: '2.1', h: '5', f: '50', tc: '0.3' },
  { label: 'Light load', pm: '0.5', p1: '2', p2: '0.9', p3: '1.5', h: '4', f: '50', tc: '0.5' },
  { label: 'Too weak afterwards', pm: '1', p1: '2', p2: '0.4', p3: '1.05', h: '4', f: '50', tc: '0.1' },
];
type Fields = Omit<(typeof EXAMPLES)[number], 'label'>;
const FIELDS: { key: keyof Fields; label: string }[][] = [
  [
    { key: 'pm', label: 'Turbine power (pu)' },
    { key: 'p1', label: 'Peak before (pu)' },
  ],
  [
    { key: 'p2', label: 'Peak in fault (pu)' },
    { key: 'p3', label: 'Peak after (pu)' },
  ],
  [
    { key: 'h', label: 'H (MJ/MVA)' },
    { key: 'f', label: 'f (Hz)' },
    { key: 'tc', label: 'Cleared at (s)' },
  ],
];

function Curves({ r, width }: { r: EqAreaResult; width: number }) {
  const { c } = useTheme();
  const { pm, p1, p2, p3 } = r.input;
  const h = 240;
  const x = (d: number) => 30 + (d / Math.PI) * (width - 44);
  const y = (p: number) => h - 26 - (p / p1) * (h - 44);
  const curve = (p: number) => Array.from({ length: 73 }, (_, i) => `${x((i * Math.PI) / 72)},${y(p * Math.sin((i * Math.PI) / 72))}`).join(' ');
  const area = (p: number, a: number, b: number) => `M${x(a)},${y(pm)} ${Array.from({ length: 41 }, (_, i) => a + ((b - a) * i) / 40).map((d) => `L${x(d)},${y(p * Math.sin(d))}`).join(' ')} L${x(b)},${y(pm)} Z`;
  const end = Math.min(r.deltaC, Math.PI);
  const far = r.stable ? r.peak! : r.deltaMax;
  // Cleared below the new balance angle, the rotor still speeds up for a moment.
  const cross = Math.asin(pm / p3);
  const brake = Math.max(end, cross);
  return (
    <Svg width={width} height={h}>
      <Path d={area(p2, r.delta0, end)} fill={c.warning} fillOpacity={0.3} />
      {end < cross ? <Path d={area(p3, end, cross)} fill={c.warning} fillOpacity={0.3} /> : null}
      {brake < far ? <Path d={area(p3, brake, far)} fill={c.accent} fillOpacity={0.3} /> : null}
      <Line x1={x(0)} y1={y(0)} x2={x(Math.PI)} y2={y(0)} stroke={c.textMuted} strokeWidth={1} />
      <Polyline points={curve(p1)} fill="none" stroke={c.textMuted} strokeWidth={1.5} strokeDasharray="5,4" />
      <Polyline points={curve(p2)} fill="none" stroke={c.warning} strokeWidth={2.5} />
      <Polyline points={curve(p3)} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Line x1={x(0)} y1={y(pm)} x2={x(Math.PI)} y2={y(pm)} stroke={c.text} strokeWidth={2} />
      {r.deltaCr !== null ? <Line x1={x(r.deltaCr)} y1={y(p1)} x2={x(r.deltaCr)} y2={y(0)} stroke={c.secondary} strokeWidth={2} strokeDasharray="3,3" /> : null}
      <Circle cx={x(r.delta0)} cy={y(pm)} r={4.5} fill={c.text} />
      {[0, 90, 180].map((d) => (
        <SvgText key={d} x={x((d * Math.PI) / 180)} y={h - 8} fontSize={12} textAnchor={d === 180 ? 'end' : 'middle'} fill={c.text}>
          {`${d}°`}
        </SvgText>
      ))}
      <SvgText x={26} y={y(pm) + 4} fontSize={12} fontWeight="700" textAnchor="end" fill={c.text}>
        {showEqArea(pm, 2)}
      </SvgText>
    </Svg>
  );
}

function Swing({ r, width }: { r: EqAreaResult; width: number }) {
  const { c } = useTheme();
  const h = 190;
  const x = (t: number) => 40 + (t / EQAREA_SPAN) * (width - 54);
  const shown = r.swing.filter((p) => p.t <= EQAREA_SPAN && p.d <= Math.PI);
  // Below 0° the grid drives the machine for a moment; make room for that when it happens.
  const low = Math.min(...shown.map((p) => p.d)) < 0 ? -Math.PI / 2 : 0;
  const y = (d: number) => h - 26 - ((d - low) / (Math.PI - low)) * (h - 40);
  return (
    <Svg width={width} height={h}>
      {(low ? [-90, 0, 90, 180] : [0, 90, 180]).map((d) => (
        <G key={d}>
          <Line x1={x(0)} y1={y((d * Math.PI) / 180)} x2={x(EQAREA_SPAN)} y2={y((d * Math.PI) / 180)} stroke={c.border} strokeWidth={1} />
          <SvgText x={35} y={y((d * Math.PI) / 180) + 4} fontSize={12} textAnchor="end" fill={c.text}>
            {`${showEqArea(d)}°`}
          </SvgText>
        </G>
      ))}
      <Line x1={x(0)} y1={y(r.deltaMax)} x2={x(EQAREA_SPAN)} y2={y(r.deltaMax)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="6,4" />
      <Line x1={x(r.input.tc)} y1={y(Math.PI)} x2={x(r.input.tc)} y2={y(low)} stroke={c.warning} strokeWidth={2} strokeDasharray="3,3" />
      <Polyline points={shown.map((p) => `${x(p.t)},${y(p.d)}`).join(' ')} fill="none" stroke={c.secondary} strokeWidth={2.5} />
      {[0, 0.5, 1, 1.5].map((t) => (
        <SvgText key={t} x={x(t)} y={h - 8} fontSize={12} textAnchor={t === 1.5 ? 'end' : 'middle'} fill={c.text}>
          {`${t} s`}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function EqualAreaLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(EXAMPLES[0]!);
  const [width, setWidth] = useState(320);
  const parsed = parseEqArea(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState<EqAreaResult>(() => solveEqArea(parseEqArea(EXAMPLES[0]!).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveEqArea(parsed.values));
  const same = (e: Fields) => FIELDS.flat().every(({ key }) => e[key] === t[key]);

  return (
    <Screen title="Equal-area criterion" subtitle="A short circuit speeds a generator up. How fast must it be cleared?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={same(e)} onPress={() => setT(e)} testID={`eq-example-${i}`} />
              ))}
            </Row>
            {FIELDS.map((row) => (
              <Row key={row[0]!.key} gap={space.sm} style={{ alignItems: 'flex-end' }}>
                {row.map((f) => (
                  <View key={f.key} style={{ flex: 1 }}>
                    <Input label={f.label} value={t[f.key]} onChangeText={(v) => setT({ ...t, [f.key]: v })} testID={`eq-${f.key}`} />
                  </View>
                ))}
              </Row>
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="eq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="eq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Power against rotor angle before, during and after the fault. The rotor starts at ${eqAreaDeg(r.delta0)} and the fault is cleared at ${eqAreaDeg(r.deltaC)}.`}>
              <Curves r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="- -" label="before" />
              <LegendItem color={c.warning} mark="—" label="during the fault" />
              <LegendItem color={c.accent} mark="—" label="after" />
              <LegendItem color={c.text} mark="—" label="turbine power" />
              {r.deltaCr !== null ? <LegendItem color={c.secondary} mark="┆" label="critical angle" /> : null}
            </Row>
            <T variant="small" testID="eq-areas">
              {`Area gained in the fault: ${showEqArea(r.gained)}. Area available to brake: ${showEqArea(Math.max(0, r.available))}. ${r.stable ? 'The braking area is large enough.' : 'The braking area is too small.'}`}
            </T>
            <MonoTable
              label="Angles"
              header={['angle', 'value']}
              rows={[
                ['start δ₀', eqAreaDeg(r.delta0)],
                ['at clearing', eqAreaDeg(r.deltaC)],
                ['critical', r.deltaCr === null ? '—' : eqAreaDeg(r.deltaCr)],
                ['no way back δmax', eqAreaDeg(r.deltaMax)],
              ]}
              testID="eq-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Swing curve</T>
            <View accessible accessibilityRole="image" accessibilityLabel={r.stable ? `The rotor angle swings between limits and reaches ${eqAreaDeg(r.peak!)}.` : 'The rotor angle grows without limit.'}>
              <Swing r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="—" label="rotor angle" />
              <LegendItem color={c.warning} mark="┆" label="fault cleared" />
              <LegendItem color={c.danger} mark="- -" label="no way back" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'(H/πf)·δ″ = Pm − P·sin δ\n\ncos δcr = [Pm(δmax − δ₀)\n  + P₃cos δmax − P₂cos δ₀]\n  ÷ (P₃ − P₂)\n\nP₂ = 0:\ntcr = √(2H(δcr − δ₀) ÷ (πf·Pm))'}
            </T>
            <T variant="small">Above its curve the turbine line speeds the rotor up; below the curve the grid brakes it. The two areas must match before δmax is reached.</T>
            <T variant="small">Angles in the formula are in radians. Fast breakers, a heavier rotor and a strong line afterwards all help.</T>
            <T variant="caption" tone="faint">
              One machine on a very strong grid, constant turbine power, no resistance, no damping and no voltage regulator. Only the first swing is judged. Real studies simulate every machine step by step.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="equalarea" />
      </Stack>
    </Screen>
  );
}
