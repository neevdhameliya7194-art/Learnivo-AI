import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polyline, Text as SvgText } from 'react-native-svg';
import { flywheelSigned, fmtFlywheel, parseFlywheel, solveFlywheel, type FlywheelResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { N: string; areas: string; cs: string; R: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Six areas, 300 rpm, 2%', f: { N: '300', areas: '+600 −1000 +800 −700 +900 −600', cs: '2', R: '1' } },
  { label: 'Punching press, 150 rpm', f: { N: '150', areas: '−8000 +8000 +8000 −8000', cs: '2', R: '0.8' } },
  { label: 'Four-stroke engine, 8 areas', f: { N: '600', areas: '−90 +1230 −840 +960 −990 +750 −1080 +60', cs: '1', R: '0.5' } },
  { label: 'Same engine, 3% band', f: { N: '600', areas: '−90 +1230 −840 +960 −990 +750 −1080 +60', cs: '3', R: '0.5' } },
  { label: 'Two areas only', f: { N: '250', areas: '+500 −500', cs: '4', R: '0.6' } },
];

const f4 = fmtFlywheel;

/** The turning moment diagram drawn as one half-wave per area: equal widths, so each lobe's height follows its energy. */
function TorqueDiagram({ r, width }: { r: FlywheelResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 190;
  const left = 14;
  const right = w - 14;
  const mid = 100;
  const amp = 64;
  const n = r.input.areas.length;
  const seg = (right - left) / n;
  const big = Math.max(...r.input.areas.map(Math.abs));
  return (
    <Svg width={w} height={h}>
      {r.input.areas.map((a, i) => {
        const x0 = left + i * seg;
        const peak = (a / big) * amp;
        const pts: string[] = [`M ${x0.toFixed(1)} ${mid}`];
        for (let k = 1; k <= 24; k++) {
          const t = k / 24;
          pts.push(`L ${(x0 + t * seg).toFixed(1)} ${(mid - peak * Math.sin(Math.PI * t)).toFixed(1)}`);
        }
        const color = a > 0 ? c.accent : c.danger;
        return (
          <G key={`lobe-${i}`}>
            <Path d={`${pts.join(' ')} Z`} fill={color} fillOpacity={0.22} stroke={color} strokeWidth={2} />
            <SvgText x={x0 + seg / 2} y={a > 0 ? mid - Math.abs(peak) - 6 : mid + Math.abs(peak) + 13} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {flywheelSigned(a)}
            </SvgText>
          </G>
        );
      })}
      <Line x1={left} y1={mid} x2={right} y2={mid} stroke={c.text} strokeWidth={1.2} strokeDasharray="5 3" />
      {r.points.map((p, i) => (
        <G key={`pt-${p.name}`}>
          <Circle cx={left + i * seg} cy={mid} r={3} fill={c.text} />
          <SvgText x={left + i * seg + 3} y={mid + (r.input.areas[i]! > 0 ? 13 : -6)} fontSize={10} fontWeight="bold" fill={c.text}>
            {p.name}
          </SvgText>
        </G>
      ))}
      <Circle cx={right} cy={mid} r={3} fill={c.text} />
      <SvgText x={right - 2} y={mid + (r.input.areas[n - 1]! > 0 ? 13 : -6)} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        A
      </SvgText>
      <SvgText x={left} y={h - 6} fontSize={10} fill={c.text}>
        crank angle → (one cycle); dashed line = mean resisting torque
      </SvgText>
    </Svg>
  );
}

/** Energy at each point relative to A, with the greatest and least marked and ΔE between them. */
function EnergyChart({ r, width }: { r: FlywheelResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 200;
  const left = 46;
  const right = w - 40;
  const top = 16;
  const bottom = h - 26;
  const n = r.points.length;
  const span = r.maxEnergy - r.minEnergy || 1;
  const X = (i: number) => left + (i / n) * (right - left);
  const Y = (e: number) => bottom - ((e - r.minEnergy) / span) * (bottom - top);
  const all = [...r.points.map((p) => p.energy), 0];
  const line = all.map((e, i) => `${X(i).toFixed(1)},${Y(e).toFixed(1)}`).join(' ');
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={Y(r.maxEnergy)} x2={right + 6} y2={Y(r.maxEnergy)} stroke={c.accent} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={left} y1={Y(r.minEnergy)} x2={right + 6} y2={Y(r.minEnergy)} stroke={c.danger} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={right + 14} y1={Y(r.maxEnergy)} x2={right + 14} y2={Y(r.minEnergy)} stroke={c.warning} strokeWidth={2} />
      <SvgText x={right + 18} y={(Y(r.maxEnergy) + Y(r.minEnergy)) / 2 - 4} fontSize={10} fontWeight="bold" fill={c.text}>
        ΔE
      </SvgText>
      <SvgText x={right + 18} y={(Y(r.maxEnergy) + Y(r.minEnergy)) / 2 + 9} fontSize={9} fill={c.text}>
        {f4(r.dE)}
      </SvgText>
      <Polyline points={line} fill="none" stroke={c.secondary} strokeWidth={2} />
      {all.map((e, i) => {
        const isMax = i < n && r.maxNames.includes(r.points[i]!.name);
        const isMin = i < n && r.minNames.includes(r.points[i]!.name);
        const name = i < n ? r.points[i]!.name : 'A';
        return (
          <G key={`e-${i}`}>
            <Circle cx={X(i)} cy={Y(e)} r={isMax || isMin ? 5.5 : 3.5} fill={isMax ? c.accent : isMin ? c.danger : c.secondary} />
            <SvgText x={X(i)} y={Y(e) + (isMin ? 16 : -9)} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {name}
            </SvgText>
          </G>
        );
      })}
      <SvgText x={left - 5} y={Y(r.maxEnergy) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        {flywheelSigned(r.maxEnergy)}
      </SvgText>
      <SvgText x={left - 5} y={Y(r.minEnergy) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        {flywheelSigned(r.minEnergy)}
      </SvgText>
      <SvgText x={left} y={h - 6} fontSize={10} fill={c.text}>
        flywheel energy at each point, relative to A (J)
      </SvgText>
    </Svg>
  );
}

export default function FlywheelLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseFlywheel(f.N, f.areas, f.cs, f.R);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FlywheelResult>(() => solveFlywheel(parseFlywheel(e0.f.N, e0.f.areas, e0.f.cs, e0.f.R).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFlywheel(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 110, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={testID} />
    </View>
  );

  return (
    <Screen title="Flywheel and turning moment" subtitle="Size a flywheel from the areas of a turning moment diagram: the energy at each point, the maximum fluctuation of energy, the moment of inertia for a given speed band and the mass of a rim." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`fw-example-${k}`} />
              ))}
            </Row>
            <Input
              label="Areas above (+) and below (−) the mean torque line, in order (J)"
              value={f.areas}
              onChangeText={(v) => setF({ ...f, areas: v })}
              autoCapitalize="none"
              autoCorrect={false}
              testID="fw-areas"
            />
            <Row wrap gap={space.sm}>
              {field('Mean speed N (rpm)', 'N', 'fw-speed')}
              {field('Speed band Cs (% of N)', 'cs', 'fw-cs')}
              {field('Rim radius R (m)', 'R', 'fw-radius')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fw-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Turning moment diagram</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One cycle split into ${r.input.areas.length} areas: ${r.input.areas.map((a, i) => `${r.points[i]!.name} to ${i + 1 < r.points.length ? r.points[i + 1]!.name : 'A'} ${a > 0 ? 'gains' : 'loses'} ${f4(Math.abs(a))} J`).join(', ')}.`}
              style={{ alignItems: 'center' }}
            >
              <TorqueDiagram r={r} width={width} />
            </View>
            <T variant="h3">Energy round the cycle</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Energy relative to A: ${r.points.map((p) => `${p.name} ${flywheelSigned(p.energy)} J`).join(', ')}. Greatest at ${r.maxNames.join(' and ')}, least at ${r.minNames.join(' and ')}, a fluctuation of ${f4(r.dE)} J.`}
              style={{ alignItems: 'center' }}
            >
              <EnergyChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="+" label="energy gained (torque above mean); greatest energy" />
              <LegendItem color={c.danger} mark="−" label="energy lost (torque below mean); least energy" />
              <LegendItem color={c.warning} mark="|" label="ΔE" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Energy at each point"
              header={['Point', 'Energy − energy at A (J)', 'Note']}
              rows={r.points.map((p) => [p.name, flywheelSigned(p.energy), r.maxNames.includes(p.name) ? 'greatest' : r.minNames.includes(p.name) ? 'least' : ''])}
              testID="fw-table"
            />
            <MonoTable
              label="Flywheel working"
              rows={[
                ['ΔE = greatest − least', `${f4(r.dE)} J`],
                ['ω = 2πN/60', `${f4(r.omega)} rad/s`],
                ['Cs', f4(r.cs)],
                ['I = ΔE/(ω²·Cs)', `${f4(r.I)} kg·m²`],
                ['m = I/R²', `${f4(r.mass)} kg`],
                ['N2 to N1', `${f4(r.N2)} to ${f4(r.N1)} rpm`],
                ['Energy stored ½Iω²', `${f4(r.ke)} J`],
              ]}
              testID="fw-working"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Where the engine torque is above the mean resisting torque the extra work speeds the flywheel up; where it is below, the flywheel gives energy back. Each area between the curve and the mean line is that energy.'}</T>
            <T variant="small">{'Start at A with energy E and add the areas in order. The flywheel runs fastest at the point of greatest energy and slowest at the least. ΔE is the difference, not the largest single area.'}</T>
            <T variant="small">{'ΔE = I·ω²·Cs = 2·KE·Cs. Halving the allowed speed band doubles the inertia needed; doubling the speed cuts it to a quarter, so flywheels sit on fast shafts.'}</T>
            <T variant="caption" tone="faint">{'Treats the rim as a thin ring (I = m·R², ignoring the arms and hub) and ω as the mean speed. Areas must already be in joules (multiply mm² of a drawing by its torque and angle scales first). Stresses in the rim and the full dynamics of a varying speed are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="flywheel" />
      </Stack>
    </Screen>
  );
}
