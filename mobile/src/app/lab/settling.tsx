import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Polygon, Text as SvgText } from 'react-native-svg';
import { fmtSettling, parseSettling, settlingDrag, solveSettling, type SettlingResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { d: string; rhoS: string; rhoF: string; mu: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Steel ball in glycerine', f: { d: '2', rhoS: '7800', rhoF: '1260', mu: '1.41' } },
  { label: 'Sand grain in water', f: { d: '0.1', rhoS: '2650', rhoF: '1000', mu: '0.001' } },
  { label: 'Raindrop in air', f: { d: '1', rhoS: '1000', rhoF: '1.2', mu: '1.8e-5' } },
  { label: 'Steel ball in water', f: { d: '10', rhoS: '7800', rhoF: '1000', mu: '0.001' } },
  { label: 'Oil drop rising in water', f: { d: '0.5', rhoS: '850', rhoF: '1000', mu: '0.001' } },
];

const f4 = fmtSettling;

function Arrow({ x, y1, y2, color, label, side }: { x: number; y1: number; y2: number; color: string; label: string; side: 1 | -1 }) {
  const { c } = useTheme();
  const dir = y2 > y1 ? 1 : -1;
  return (
    <G>
      <Line x1={x} y1={y1} x2={x} y2={y2 - dir * 6} stroke={color} strokeWidth={3} />
      <Polygon points={`${x - 6},${y2 - dir * 8} ${x + 6},${y2 - dir * 8} ${x},${y2}`} fill={color} />
      <SvgText x={x + side * 9} y={(y1 + y2) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor={side > 0 ? 'start' : 'end'} fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
}

/** The sphere at its terminal speed: net weight (or lift) balanced by drag. */
function SphereForces({ r, width }: { r: SettlingResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 170;
  const cx = w / 2;
  const cy = h / 2;
  const rad = 24;
  const down = !r.rises;
  return (
    <Svg width={w} height={h}>
      <Circle cx={cx} cy={cy} r={rad} fill={c.secondary} fillOpacity={0.3} stroke={c.secondary} strokeWidth={2} />
      <Arrow x={cx - 10} y1={down ? cy + rad : cy - rad} y2={down ? cy + rad + 44 : cy - rad - 44} color={c.danger} label={down ? 'net weight W′' : 'net lift'} side={-1} />
      <Arrow x={cx + 10} y1={down ? cy - rad : cy + rad} y2={down ? cy - rad - 44 : cy + rad + 44} color={c.accent} label="drag" side={1} />
      <SvgText x={12} y={18} fontSize={10} fill={c.text}>
        {`${r.rises ? 'rises' : 'falls'} at ${f4(r.v)} m/s`}
      </SvgText>
      <SvgText x={12} y={32} fontSize={10} fill={c.text}>
        {`W′ = drag = ${f4(r.weight)} N`}
      </SvgText>
    </Svg>
  );
}

/** Drag against speed: the drag curve and Stokes' straight line, with the net weight; they cross at the terminal speeds. */
function DragChart({ r, width }: { r: SettlingResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 440);
  const h = 210;
  const left = 40;
  const right = w - 12;
  const top = 14;
  const bottom = h - 30;
  const vMax = Math.min(r.vStokes, r.v * 3) * 1.15;
  const fMax = r.weight * 2;
  const X = (v: number) => left + (v / vMax) * (right - left);
  const Y = (F: number) => bottom - (Math.min(F, fMax) / fMax) * (bottom - top);
  const d = r.input.d / 1000;
  const curve: string[] = [];
  const stokes: string[] = [];
  for (let i = 0; i <= 80; i++) {
    const v = (vMax * i) / 80;
    curve.push(`${i ? 'L' : 'M'} ${X(v).toFixed(1)} ${Y(settlingDrag(r.input, v)).toFixed(1)}`);
    stokes.push(`${i ? 'L' : 'M'} ${X(v).toFixed(1)} ${Y(3 * Math.PI * r.input.mu * d * v).toFixed(1)}`);
  }
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={bottom} x2={left} y2={top} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={Y(r.weight)} x2={right} y2={Y(r.weight)} stroke={c.danger} strokeWidth={1.5} strokeDasharray="5 3" />
      <Path d={stokes.join(' ')} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="2 3" />
      <Path d={curve.join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} />
      <Circle cx={X(r.v)} cy={Y(r.weight)} r={5} fill={c.accent} />
      <SvgText x={X(r.v)} y={bottom + 13} fontSize={9} textAnchor="middle" fill={c.text}>
        {`vt ${f4(r.v)}`}
      </SvgText>
      {r.vStokes <= vMax ? <Circle cx={X(r.vStokes)} cy={Y(r.weight)} r={4} fill={c.secondary} /> : null}
      <SvgText x={left - 4} y={Y(r.weight) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        W′
      </SvgText>
      <SvgText x={right} y={h - 4} fontSize={10} textAnchor="end" fill={c.text}>
        speed v (m/s) →  force ↑
      </SvgText>
    </Svg>
  );
}

export default function SettlingLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseSettling(f.d, f.rhoS, f.rhoF, f.mu);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SettlingResult>(() => solveSettling(parseSettling(e0.f.d, e0.f.rhoS, e0.f.rhoF, e0.f.mu).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSettling(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 120, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" autoCapitalize="none" testID={testID} />
    </View>
  );

  return (
    <Screen title="Falling sphere: Stokes' law" subtitle="How fast a sphere sinks or rises through a still fluid: Stokes’ law where it holds, the drag curve where it does not, and the balance of drag against net weight." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`st-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Diameter d (mm)', 'd', 'st-d')}
              {field('Sphere density ρs (kg/m³)', 'rhoS', 'st-rhos')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Fluid density ρf (kg/m³)', 'rhoF', 'st-rhof')}
              {field('Viscosity μ (Pa·s)', 'mu', 'st-mu')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="st-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="st-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Forces at terminal speed</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The sphere ${r.rises ? 'rises' : 'falls'} at ${f4(r.v)} m/s, where the drag of ${f4(r.weight)} N exactly balances the net ${r.rises ? 'lift' : 'weight'}.`}
              style={{ alignItems: 'center' }}
            >
              <SphereForces r={r} width={width} />
            </View>
            <T variant="h3">Drag against speed</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Drag grows with speed. It reaches the net weight of ${f4(r.weight)} N at ${f4(r.v)} m/s on the drag curve${r.stokesValid ? '' : `, while Stokes' straight line would not reach it until ${f4(r.vStokes)} m/s`}.`}
              style={{ alignItems: 'center' }}
            >
              <DragChart r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="—" label="drag curve (Schiller–Naumann, then Cd 0.44)" />
              <LegendItem color={c.secondary} mark="···" label="Stokes 3πμdv" />
              <LegendItem color={c.danger} mark="- -" label="net weight W′" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Falling sphere working"
              rows={[
                ['W′ = |ρs − ρf|·g·πd³/6', `${f4(r.weight)} N`],
                ["Stokes' v = Δρ·g·d²/(18μ)", `${f4(r.vStokes)} m/s`],
                ['Re at that speed', f4(r.reStokes)],
                ['Terminal speed vt', `${f4(r.v)} m/s`],
                ['Re = ρf·vt·d/μ', f4(r.re)],
                ['Cd at vt', f4(r.cd)],
                ['Range', r.regime],
                ['τ = ρs·d²/(18μ)', `${f4(r.tau)} s`],
              ]}
              testID="st-working"
            />
            <T variant="small" testID="st-tau">
              {r.stokesValid
                ? `In the Stokes range the sphere reaches 99% of its terminal speed after about 4.6τ = ${f4(4.6 * r.tau)} s, so in a falling-ball viscometer the timing can start soon after release: μ = Δρ·g·d²/(18v).`
                : 'Outside the Stokes range the simple time constant and the falling-ball viscometer formula do not apply.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'At terminal speed the forces balance: weight − buoyancy = drag. Stokes’ law (drag 3πμdv) gives v = (ρs − ρf)g d²/(18μ): doubling the diameter makes a fine particle settle four times as fast.'}</T>
            <T variant="small">{'Stokes’ law holds only for creeping flow, Re below about 1. Check Re with the answer: for raindrops or large balls it overestimates hugely, and drag then grows with v² (Cd near 0.44).'}</T>
            <T variant="small">{'A sphere lighter than the fluid rises at the speed a heavier one with the same density difference would sink.'}</T>
            <T variant="caption" tone="faint">{'A rigid, smooth sphere alone in an unbounded still fluid, with g = 9.81 m/s². Drag uses Schiller–Naumann below Re = 1000 and Cd = 0.44 up to 200 000; wall effects, hindered settling, added mass, deforming drops and bubbles, and the drag crisis are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="settling" />
      </Stack>
    </Screen>
  );
}
