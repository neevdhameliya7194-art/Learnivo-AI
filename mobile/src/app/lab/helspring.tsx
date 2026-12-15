import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtHelSpring, parseHelSpring, solveHelSpring, wahlFactor, type HelSpringResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { d: string; D: string; n: string; W: string; G: string; tau: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Textbook: 6 mm wire, 500 N', f: { d: '6', D: '36', n: '10', W: '500', G: '80', tau: '420' } },
  { label: 'Heavy spring, 2 kN', f: { d: '10', D: '60', n: '8', W: '2000', G: '80', tau: '500' } },
  { label: 'Light spring, C = 10', f: { d: '4', D: '40', n: '12', W: '150', G: '80', tau: '350' } },
  { label: 'Overloaded', f: { d: '8', D: '40', n: '6', W: '3000', G: '80', tau: '420' } },
  { label: 'Tight coil, C = 2.4', f: { d: '5', D: '12', n: '6', W: '1200', G: '80', tau: '600' } },
];

const f4 = fmtHelSpring;

/** A side view of a coil spring between two plates: a zigzag of the wire with circles for the wire section. */
function coilPath(x: number, top: number, bottom: number, coils: number, halfWidth: number): string {
  const segs = Math.max(2, Math.round(coils * 2));
  const step = (bottom - top) / segs;
  let d = `M ${x} ${top}`;
  for (let k = 1; k <= segs; k++) {
    const side = k === segs ? 0 : k % 2 === 1 ? halfWidth : -halfWidth;
    d += ` L ${(x + side).toFixed(1)} ${(top + step * k).toFixed(1)}`;
  }
  return d;
}

function SpringPicture({ r, width }: { r: HelSpringResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 230;
  const base = h - 26;
  const scale = (h - 70) / r.freeLength;
  const half = Math.min(42, Math.max(14, (r.input.D / r.freeLength) * (h - 70) * 0.5));
  const drawCoils = Math.min(r.totalCoils, 24);
  const free = base - r.freeLength * scale;
  const loaded = base - (r.freeLength - r.delta) * scale;
  const solid = base - r.solidLength * scale;
  const xa = w * 0.27;
  const xb = w * 0.68;
  const plate = (x: number, y: number, key: string) => <Rect key={key} x={x - half - 12} y={y - 5} width={2 * half + 24} height={5} fill={c.text} fillOpacity={0.55} />;
  return (
    <Svg width={w} height={h}>
      <Line x1={8} y1={base} x2={w - 8} y2={base} stroke={c.text} strokeWidth={2} />
      <Line x1={8} y1={solid} x2={w - 8} y2={solid} stroke={c.warning} strokeWidth={1.2} strokeDasharray="5 4" />
      <SvgText x={w - 10} y={solid - 4} fontSize={9} textAnchor="end" fill={c.text}>
        {`solid ${f4(r.solidLength)} mm`}
      </SvgText>
      <G>
        <Path d={coilPath(xa, free, base, drawCoils, half)} fill="none" stroke={c.secondary} strokeWidth={2.2} />
        {plate(xa, free, 'pa')}
        <SvgText x={xa} y={h - 8} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {`free ${f4(r.freeLength)} mm`}
        </SvgText>
      </G>
      <G>
        <Path d={coilPath(xb, loaded, base, drawCoils, half)} fill="none" stroke={c.accent} strokeWidth={2.2} />
        {plate(xb, loaded, 'pb')}
        <Line x1={xb} y1={loaded - 34} x2={xb} y2={loaded - 8} stroke={c.danger} strokeWidth={2.5} />
        <Path d={`M ${xb - 6} ${loaded - 15} L ${xb} ${loaded - 7} L ${xb + 6} ${loaded - 15} Z`} fill={c.danger} />
        <SvgText x={xb + 10} y={loaded - 24} fontSize={10} fontWeight="bold" fill={c.text}>
          {`W = ${f4(r.input.W)} N`}
        </SvgText>
        <SvgText x={xb} y={h - 8} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
          loaded
        </SvgText>
      </G>
      <Line x1={xa + half + 14} y1={free} x2={xb + half + 14} y2={free} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={xb + half + 20} y1={free} x2={xb + half + 20} y2={loaded} stroke={c.danger} strokeWidth={1.5} />
      <SvgText x={Math.min(xb + half + 24, w - 40)} y={(free + loaded) / 2 + 4} fontSize={10} fontWeight="bold" fill={c.text}>
        {`δ ${f4(r.delta)}`}
      </SvgText>
    </Svg>
  );
}

/** The Wahl factor K and the direct-shear factor Ks against the spring index C. */
function WahlCurve({ r, width }: { r: HelSpringResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 200;
  const left = 36;
  const bottom = h - 28;
  const top = 10;
  const cMax = Math.max(16, Math.ceil(r.C) + 1);
  const kMax = Math.max(1.9, r.K + 0.05);
  const X = (x: number) => left + ((x - 2) / (cMax - 2)) * (w - left - 12);
  const Y = (k: number) => bottom - ((k - 1) / (kMax - 1)) * (bottom - top);
  const wahl: string[] = [];
  const direct: string[] = [];
  for (let i = 0; i <= 120; i++) {
    const C = 2 + ((cMax - 2) * i) / 120;
    const K = wahlFactor(C);
    if (K <= kMax) wahl.push(`${wahl.length ? 'L' : 'M'} ${X(C).toFixed(1)} ${Y(K).toFixed(1)}`);
    direct.push(`${direct.length ? 'L' : 'M'} ${X(C).toFixed(1)} ${Y(1 + 0.5 / C).toFixed(1)}`);
  }
  return (
    <Svg width={w} height={h}>
      <Rect x={X(4)} y={top} width={X(12) - X(4)} height={bottom - top} fill={c.accent} fillOpacity={0.1} />
      <SvgText x={(X(4) + X(12)) / 2} y={top + 12} fontSize={9} textAnchor="middle" fill={c.text}>
        usual range 4 to 12
      </SvgText>
      <Line x1={left} y1={bottom} x2={w - 8} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={bottom} x2={left} y2={top} stroke={c.textMuted} strokeWidth={1} />
      <Path d={direct.join(' ')} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" />
      <Path d={wahl.join(' ')} fill="none" stroke={c.danger} strokeWidth={2} />
      <Circle cx={X(r.C)} cy={Y(r.K)} r={5} fill={c.danger} />
      <SvgText x={X(r.C) + 8} y={Y(r.K) - 6} fontSize={10} fontWeight="bold" fill={c.text}>
        {`C ${f4(r.C)}, K ${f4(r.K)}`}
      </SvgText>
      {[2, 4, 8, 12, 16].filter((v) => v <= cMax).map((v) => (
        <SvgText key={v} x={X(v)} y={bottom + 12} fontSize={9} textAnchor="middle" fill={c.text}>
          {String(v)}
        </SvgText>
      ))}
      <SvgText x={left - 4} y={bottom + 3} fontSize={9} textAnchor="end" fill={c.text}>
        1
      </SvgText>
      <SvgText x={left - 4} y={Y(1.5) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        1.5
      </SvgText>
      <SvgText x={w - 10} y={bottom + 24} fontSize={10} textAnchor="end" fill={c.text}>
        spring index C = D/d
      </SvgText>
    </Svg>
  );
}

export default function HelSpringLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseHelSpring(f.d, f.D, f.n, f.W, f.G, f.tau);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HelSpringResult>(() => solveHelSpring(parseHelSpring(e0.f.d, e0.f.D, e0.f.n, e0.f.W, e0.f.G, e0.f.tau).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHelSpring(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 110, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={testID} />
    </View>
  );

  return (
    <Screen title="Helical spring" subtitle="A close-coiled compression spring under an axial load: spring index, Wahl factor, shear stress, deflection, stiffness, energy stored, and the solid and free lengths." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`hs-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Wire diameter d (mm)', 'd', 'hs-d')}
              {field('Mean coil diameter D (mm)', 'D', 'hs-coil')}
              {field('Active coils n', 'n', 'hs-n')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Load W (N)', 'W', 'hs-w')}
              {field('Rigidity G (GPa)', 'G', 'hs-g')}
              {field('Allowable τ (MPa)', 'tau', 'hs-tau')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="hs-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The spring</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`A spring of free length ${f4(r.freeLength)} mm shortens by ${f4(r.delta)} mm under ${f4(r.input.W)} N. Its solid length is ${f4(r.solidLength)} mm.`}
              style={{ alignItems: 'center' }}
            >
              <SpringPicture r={r} width={width} />
            </View>
            <T variant="h3">Wahl factor</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Wahl factor against spring index. At C = ${f4(r.C)} the Wahl factor is ${f4(r.K)} and the direct-shear factor is ${f4(r.ks)}.`}
              style={{ alignItems: 'center' }}
            >
              <WahlCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="~" label="free spring" />
              <LegendItem color={c.accent} mark="~" label="loaded spring" />
              <LegendItem color={c.warning} mark="- -" label="solid length" />
              <LegendItem color={c.danger} mark="—" label="Wahl factor K" />
              <LegendItem color={c.secondary} mark="- -" label="direct shear Ks" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Helical spring working"
              header={['Quantity', 'Value']}
              rows={[
                ['Spring index C = D/d', f4(r.C)],
                ['Direct-shear factor Ks', f4(r.ks)],
                ['Wahl factor K', f4(r.K)],
                ['8WD/(πd³) (MPa)', f4(r.tauNominal)],
                ['τ with Ks (MPa)', f4(r.tauDirect)],
                ['τ with K (MPa)', f4(r.tau)],
                ['Deflection δ (mm)', f4(r.delta)],
                ['Stiffness k (N/mm)', f4(r.k)],
                ['Energy stored (J)', f4(r.energy)],
                ['Largest safe load (N)', f4(r.maxLoad)],
                ['Free length / D', f4(r.slenderness)],
              ]}
              testID="hs-working"
            />
            <T variant="small" testID="hs-buckle">
              {r.slenderness > 4
                ? `Free length / D = ${f4(r.slenderness)} is above 4: this spring may buckle sideways unless it is guided by a rod or a tube.`
                : `Free length / D = ${f4(r.slenderness)} is 4 or less, so buckling is not usually a concern.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The wire of a close-coiled spring is twisted, not bent: the torque on it is W·D/2, so the basic stress is 8WD/(πd³). The Wahl factor adds the direct shear and the extra stress on the inside of the curved wire.'}</T>
            <T variant="small">{'Deflection δ = 8WD³n/(Gd⁴), so stiffness grows with d⁴ and falls with D³ and with the number of coils. Halving the coils doubles the stiffness; springs in series add like resistors in parallel.'}</T>
            <T variant="small">{'Keep the index C between about 4 and 12, leave some gap between coils at the working load, and guide long slender springs.'}</T>
            <T variant="caption" tone="faint">{'Assumes a close-coiled spring (small helix angle) of round wire under a steady axial load, with squared and ground ends (two inactive coils) and a 15% clearance added to the deflection for the free length. Fatigue, surge, end effects of other end styles and the change of D under load are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="helspring" />
      </Stack>
    </Screen>
  );
}
