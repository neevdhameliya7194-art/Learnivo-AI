import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { parseThickCyl, showThick, solveThickCyl, type ThickFields, type ThickResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; f: ThickFields }[] = [
  { label: 'Pipe: 400 mm bore, 100 mm wall', f: { ri: '200', ro: '300', pi: '8', po: '0', allowable: '' } },
  { label: 'Design for 80 MPa', f: { ri: '100', ro: '150', pi: '30', po: '0', allowable: '80' } },
  { label: 'External pressure only', f: { ri: '50', ro: '75', pi: '0', po: '20', allowable: '100' } },
  { label: 'Thin wall check', f: { ri: '500', ro: '510', pi: '2', po: '0', allowable: '' } },
];

/** Hoop and radial stress across the wall, from the bore to the outside. */
function StressGraph({ r, width }: { r: ThickResult; width: number }) {
  const { c } = useTheme();
  const { ri, ro } = r.input;
  const height = 220;
  const left = 52;
  const right = width - 12;
  const top = 14;
  const bottom = height - 34;
  const N = 40;
  const pts = Array.from({ length: N + 1 }, (_, k) => {
    const x = ri + ((ro - ri) * k) / N;
    return { x, hoop: r.A + r.B / (x * x), radial: r.A - r.B / (x * x) };
  });
  const all = pts.flatMap((p) => [p.hoop, p.radial]).concat(0);
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const pad = (hi - lo) * 0.08 || 1;
  lo -= pad;
  hi += pad;
  const X = (x: number) => left + ((x - ri) / (ro - ri)) * (right - left);
  const Y = (v: number) => bottom - ((v - lo) / (hi - lo)) * (bottom - top);
  const line = (key: 'hoop' | 'radial') => pts.map((p) => `${X(p.x).toFixed(1)},${Y(p[key]).toFixed(1)}`).join(' ');
  const ends = [
    { x: ri, v: r.hoopInner, col: c.accent },
    { x: ro, v: r.hoopOuter, col: c.accent },
    { x: ri, v: r.radialInner, col: c.secondary },
    { x: ro, v: r.radialOuter, col: c.secondary },
  ];
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={top} x2={left} y2={bottom} stroke={c.text} strokeOpacity={0.5} />
      <Line x1={left} y1={Y(0)} x2={right} y2={Y(0)} stroke={c.text} strokeOpacity={0.5} strokeDasharray="4 3" />
      <SvgText x={left - 6} y={Y(0) + 4} fontSize={10} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <SvgText x={left - 6} y={top + 8} fontSize={10} textAnchor="end" fill={c.text}>
        {showThick(hi)}
      </SvgText>
      <SvgText x={left - 6} y={bottom} fontSize={10} textAnchor="end" fill={c.text}>
        {showThick(lo)}
      </SvgText>
      <Polyline points={line('hoop')} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Polyline points={line('radial')} fill="none" stroke={c.secondary} strokeWidth={2.5} strokeDasharray="6 3" />
      {ends.map((e, i) => (
        <G key={i}>
          <Circle cx={X(e.x)} cy={Y(e.v)} r={4} fill={e.col} />
          <SvgText x={X(e.x) + (e.x === ri ? 7 : -7)} y={Y(e.v) + (i < 2 ? -7 : 14)} fontSize={11} fontWeight="bold" textAnchor={e.x === ri ? 'start' : 'end'} fill={c.text}>
            {showThick(e.v)}
          </SvgText>
        </G>
      ))}
      <SvgText x={left} y={bottom + 16} fontSize={10} textAnchor="start" fill={c.text}>
        {`r = ${showThick(ri)} (bore)`}
      </SvgText>
      <SvgText x={right} y={bottom + 16} fontSize={10} textAnchor="end" fill={c.text}>
        {`r = ${showThick(ro)} mm (outside)`}
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 30} fontSize={10} textAnchor="middle" fill={c.text}>
        Stress in MPa across the wall (tension above the dashed zero line)
      </SvgText>
    </Svg>
  );
}

export default function ThickCylinderLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<ThickFields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseThickCyl(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ThickResult>(() => solveThickCyl(parseThickCyl(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveThickCyl(parsed.values));
  const r = last;
  const field = (key: keyof ThickFields, label: string) => (
    <View key={key} style={{ flexGrow: 1, flexBasis: 140 }}>
      <Input label={label} value={f[key]} onChangeText={(t) => setF((v) => ({ ...v, [key]: t }))} keyboardType="decimal-pad" testID={`tk-${key}`} />
    </View>
  );

  return (
    <Screen title="Thick cylinders (Lamé)" subtitle="When the wall is thick, the hoop stress is not uniform: Lamé's equations give the radial and hoop stress at every radius." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`tk-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('ri', 'Inner radius ri (mm)')}
              {field('ro', 'Outer radius ro (mm)')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('pi', 'Internal pressure pi (MPa)')}
              {field('po', 'External pressure po (MPa)')}
              {field('allowable', 'Allowable stress (MPa, optional)')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'1 MPa = 1 N/mm². Radii, not diameters: a 400 mm bore has ri = 200 mm.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="tk-constants">{`A = ${showThick(r.A)} MPa, B = ${showThick(r.B)} N; longitudinal stress (closed ends) ${showThick(r.longitudinal)} MPa; largest shear ${showThick(r.shearMax)} MPa at the bore.`}</T>
            {r.safe !== null ? (
              <T variant="smallStrong" tone={r.safe ? undefined : 'danger'} testID="tk-safe">
                {`${r.safe ? 'Safe' : 'Not safe'}: bore hoop stress ${showThick(Math.abs(r.hoopInner))} MPa against ${showThick(r.input.allowable!)} MPa allowed.${r.roNeeded !== null ? ` Least outer radius ${showThick(r.roNeeded)} mm.` : ''}`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Stress across the wall</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Graph of stress across the wall. Hoop stress falls from ${showThick(r.hoopInner)} MPa at the bore to ${showThick(r.hoopOuter)} MPa outside; radial stress goes from ${showThick(r.radialInner)} to ${showThick(r.radialOuter)} MPa.`}
            >
              <StressGraph r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="Hoop stress σθ = A + B/r²" />
              <LegendItem color={c.secondary} mark="- -" label="Radial stress σr = A − B/r²" />
            </Row>
            <MonoTable
              label="Stresses at six radii"
              header={['r (mm)', 'σr (MPa)', 'σθ (MPa)']}
              rows={r.table.map((p) => [showThick(p.r), showThick(p.radial), showThick(p.hoop)])}
              testID="tk-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="tk-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'σr = A − B/r² and σθ = A + B/r². Find A and B from the two surfaces: σr = −pi at the bore and σr = −po outside. Their sum σr + σθ = 2A is the same at every radius.'}</T>
            <T variant="small">{'With internal pressure the hoop stress is largest at the bore, so that is where a thick cylinder fails first. Making the wall thicker helps less and less: however thick, the bore hoop stress stays above p, so σ must exceed p.'}</T>
            <T variant="small">{'Use the thin-cylinder formula only when the wall is under about a twentieth of the diameter; for thicker walls it underestimates the bore stress.'}</T>
            <T variant="caption" tone="faint">
              {'Elastic, homogeneous material, long cylinder away from the ends, and uniform pressures. Compound cylinders (shrink fits), autofrettage and failure theories are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="thickcyl" />
      </Stack>
    </Screen>
  );
}
