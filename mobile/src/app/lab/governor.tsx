import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { fmtGovernor, governorSpeed, parseGovernor, solveGovernor, type GovernorPosition, type GovernorResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { l: string; m: string; M: string; F: string; r1: string; r2: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: 'Textbook: 250 mm arms, 5 kg balls', f: { l: '250', m: '5', M: '15', F: '0', r1: '150', r2: '200' } },
  { label: 'Same, 10 N friction', f: { l: '250', m: '5', M: '15', F: '10', r1: '150', r2: '200' } },
  { label: '300 mm arms, 18 kg load', f: { l: '300', m: '6', M: '18', F: '0', r1: '200', r2: '240' } },
  { label: 'No load: a Watt governor', f: { l: '200', m: '3', M: '0', F: '0', r1: '100', r2: '150' } },
  { label: 'Heavy load, 20 N friction', f: { l: '250', m: '5', M: '25', F: '20', r1: '150', r2: '200' } },
];

const f4 = fmtGovernor;

/** One drawing of the governor: spindle, top pivot, upper and lower arms, balls and the sleeve 2h below. */
function Mechanism({ p, cx, top, scale, color, label, sleeveColor }: { p: GovernorPosition; cx: number; top: number; scale: number; color: string; label: string; sleeveColor: string }) {
  const { c } = useTheme();
  const r = p.r * scale;
  const h = p.h * scale;
  const sleeveY = top + 2 * h;
  return (
    <G>
      <Line x1={cx - r} y1={top + h} x2={cx} y2={top} stroke={color} strokeWidth={2.5} />
      <Line x1={cx + r} y1={top + h} x2={cx} y2={top} stroke={color} strokeWidth={2.5} />
      <Line x1={cx - r} y1={top + h} x2={cx} y2={sleeveY} stroke={color} strokeWidth={2.5} />
      <Line x1={cx + r} y1={top + h} x2={cx} y2={sleeveY} stroke={color} strokeWidth={2.5} />
      <Circle cx={cx - r} cy={top + h} r={9} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={2} />
      <Circle cx={cx + r} cy={top + h} r={9} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={2} />
      <Rect x={cx - 13} y={sleeveY - 6} width={26} height={14} fill={sleeveColor} fillOpacity={0.3} stroke={sleeveColor} strokeWidth={1.5} />
      <Circle cx={cx} cy={top} r={3.5} fill={c.text} />
      <SvgText x={cx} y={top - 8} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {label}
      </SvgText>
      <SvgText x={cx + r + 12} y={top + h + 4} fontSize={9} fill={c.text}>
        {`r ${f4(p.r)}`}
      </SvgText>
      <SvgText x={cx + 16} y={sleeveY + 5} fontSize={9} fill={c.text}>
        {`${f4(p.N)} rpm`}
      </SvgText>
    </G>
  );
}

function GovernorPicture({ r, width }: { r: GovernorResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 420);
  const h = 250;
  const top = 26;
  const scale = Math.min((h - top - 24) / (2 * r.low.h), (w / 2 - 34) / (r.high.r * 1.15));
  const xa = w * 0.27;
  const xb = w * 0.73;
  const sleeveA = top + 2 * r.low.h * scale;
  const sleeveB = top + 2 * r.high.h * scale;
  return (
    <Svg width={w} height={h}>
      <Line x1={xa} y1={top - 4} x2={xa} y2={h - 6} stroke={c.textMuted} strokeWidth={3} />
      <Line x1={xb} y1={top - 4} x2={xb} y2={h - 6} stroke={c.textMuted} strokeWidth={3} />
      <Mechanism p={r.low} cx={xa} top={top} scale={scale} color={c.secondary} label="lowest" sleeveColor={c.warning} />
      <Mechanism p={r.high} cx={xb} top={top} scale={scale} color={c.accent} label="highest" sleeveColor={c.warning} />
      <Line x1={xa + 14} y1={sleeveA} x2={xb - 20} y2={sleeveA} stroke={c.danger} strokeWidth={1} strokeDasharray="3 3" />
      <Line x1={xb - 20} y1={sleeveB} x2={xb - 20} y2={sleeveA} stroke={c.danger} strokeWidth={1.8} />
      <SvgText x={xb - 24} y={(sleeveA + sleeveB) / 2 + 4} fontSize={10} fontWeight="bold" textAnchor="end" fill={c.text}>
        {`lift ${f4(r.lift)} mm`}
      </SvgText>
    </Svg>
  );
}

/** Equilibrium speed against height: the Porter curve, the Watt curve and the friction band, with the working range marked. */
function SpeedCurve({ r, width }: { r: GovernorResult; width: number }) {
  const { c } = useTheme();
  const { m, M, F } = r.input;
  const w = Math.min(Math.max(width, 280), 420);
  const h = 210;
  const left = 40;
  const bottom = h - 30;
  const top = 12;
  const hMin = r.high.h * 0.8;
  const hMax = r.low.h * 1.15;
  const nMax = governorSpeed(m, M, hMin, F) * 1.05;
  const X = (hh: number) => left + ((hh - hMin) / (hMax - hMin)) * (w - left - 12);
  const Y = (n: number) => bottom - (n / nMax) * (bottom - top);
  const curve = (s: number, mass: number) => {
    const pts: string[] = [];
    for (let i = 0; i <= 80; i++) {
      const hh = hMin + ((hMax - hMin) * i) / 80;
      pts.push(`${i ? 'L' : 'M'} ${X(hh).toFixed(1)} ${Y(governorSpeed(m, mass, hh, s)).toFixed(1)}`);
    }
    return pts.join(' ');
  };
  return (
    <Svg width={w} height={h}>
      <Rect x={X(r.high.h)} y={top} width={X(r.low.h) - X(r.high.h)} height={bottom - top} fill={c.accent} fillOpacity={0.1} />
      <Line x1={left} y1={bottom} x2={w - 8} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={bottom} x2={left} y2={top} stroke={c.textMuted} strokeWidth={1} />
      <Path d={curve(0, 0)} fill="none" stroke={c.secondary} strokeWidth={1.5} strokeDasharray="5 4" />
      {F > 0 ? (
        <G>
          <Path d={curve(F, M)} fill="none" stroke={c.warning} strokeWidth={1.3} strokeDasharray="2 3" />
          <Path d={curve(-F, M)} fill="none" stroke={c.warning} strokeWidth={1.3} strokeDasharray="2 3" />
        </G>
      ) : null}
      <Path d={curve(0, M)} fill="none" stroke={c.danger} strokeWidth={2} />
      <Circle cx={X(r.low.h)} cy={Y(r.low.N)} r={4.5} fill={c.danger} />
      <Circle cx={X(r.high.h)} cy={Y(r.high.N)} r={4.5} fill={c.danger} />
      <SvgText x={X(r.low.h) + 6} y={Y(r.low.N) - 8} fontSize={10} fontWeight="bold" fill={c.text}>
        {`N1 ${f4(r.low.N)}`}
      </SvgText>
      <SvgText x={X(r.high.h) + 6} y={Y(r.high.N) - 8} fontSize={10} fontWeight="bold" fill={c.text}>
        {`N2 ${f4(r.high.N)}`}
      </SvgText>
      <SvgText x={left - 4} y={bottom + 3} fontSize={9} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      <SvgText x={left - 4} y={Y(nMax * 0.9) + 3} fontSize={9} textAnchor="end" fill={c.text}>
        {f4(Math.round(nMax * 0.9))}
      </SvgText>
      <SvgText x={X(r.high.h)} y={bottom + 12} fontSize={9} textAnchor="middle" fill={c.text}>
        {f4(r.high.h)}
      </SvgText>
      <SvgText x={X(r.low.h)} y={bottom + 12} fontSize={9} textAnchor="middle" fill={c.text}>
        {f4(r.low.h)}
      </SvgText>
      <SvgText x={w - 10} y={bottom + 26} fontSize={10} textAnchor="end" fill={c.text}>
        height h (mm), speed in rpm
      </SvgText>
    </Svg>
  );
}

export default function GovernorLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseGovernor(f.l, f.m, f.M, f.F, f.r1, f.r2);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GovernorResult>(() => solveGovernor(parseGovernor(e0.f.l, e0.f.m, e0.f.M, e0.f.F, e0.f.r1, e0.f.r2).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGovernor(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Fields, testID: string) => (
    <View style={{ flexBasis: 110, flexGrow: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={testID} />
    </View>
  );

  return (
    <Screen title="Porter governor" subtitle="A loaded centrifugal governor with equal arms: height, equilibrium speed at the lowest and highest ball positions, range of speed, sleeve lift and the effect of sleeve friction." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`gv-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Arm length l (mm)', 'l', 'gv-l')}
              {field('Each ball m (kg)', 'm', 'gv-m')}
              {field('Sleeve load M (kg)', 'M', 'gv-load')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Sleeve friction F (N)', 'F', 'gv-f')}
              {field('Lowest radius r1 (mm)', 'r1', 'gv-r1')}
              {field('Highest radius r2 (mm)', 'r2', 'gv-r2')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="gv-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The governor</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`At the lowest position the balls turn at radius ${f4(r.low.r)} mm, height ${f4(r.low.h)} mm, ${f4(r.low.N)} rpm. At the highest they turn at ${f4(r.high.r)} mm, height ${f4(r.high.h)} mm, ${f4(r.high.N)} rpm. The sleeve lifts ${f4(r.lift)} mm.`}
              style={{ alignItems: 'center' }}
            >
              <GovernorPicture r={r} width={width} />
            </View>
            <T variant="h3">Speed against height</T>
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Equilibrium speed falls as the height grows. Between heights ${f4(r.high.h)} and ${f4(r.low.h)} mm the Porter governor runs from ${f4(r.high.N)} down to ${f4(r.low.N)} rpm; a Watt governor at the same heights would run at ${f4(r.high.Nwatt)} to ${f4(r.low.Nwatt)} rpm.`}
              style={{ alignItems: 'center' }}
            >
              <SpeedCurve r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="/\" label="lowest position" />
              <LegendItem color={c.accent} mark="/\" label="highest position" />
              <LegendItem color={c.warning} mark="▭" label="sleeve" />
              <LegendItem color={c.danger} mark="—" label="Porter speed" />
              <LegendItem color={c.secondary} mark="- -" label="Watt speed (no load)" />
              {r.input.F > 0 ? <LegendItem color={c.warning} mark="···" label="rising and falling speed with friction" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Porter governor working"
              header={['Quantity', 'Lowest', 'Highest']}
              rows={[
                ['Ball radius r (mm)', f4(r.low.r), f4(r.high.r)],
                ['Height h (mm)', f4(r.low.h), f4(r.high.h)],
                ['Arm angle to axis (°)', f4(r.low.angle), f4(r.high.angle)],
                ['Speed N (rpm)', f4(r.low.N), f4(r.high.N)],
                ['About to rise (rpm)', f4(r.low.Nrise), f4(r.high.Nrise)],
                ['About to fall (rpm)', f4(r.low.Nfall), f4(r.high.Nfall)],
                ['Watt, no load (rpm)', f4(r.low.Nwatt), f4(r.high.Nwatt)],
              ]}
              testID="gv-working"
            />
            <T variant="small" testID="gv-load-effect">
              {r.input.M > 0
                ? `The central load multiplies every speed by √((m + M)/m) = ${f4(Math.sqrt((r.input.m + r.input.M) / r.input.m))} compared with a Watt governor of the same height, so the governor can be smaller and still run fast.`
                : 'With no central load this is a Watt governor: the speed depends only on the height, N² ≈ 895/h with h in metres.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Height h is the vertical distance from the ball centre down to where the arms meet the axis: h = √(l² − r²). Faster spinning throws the balls out, h falls and the sleeve rises to close the fuel or steam valve.'}</T>
            <T variant="small">{'With equal arms pivoted on the axis, ω² = g(m + M)/(m·h). A heavy central load raises the speed for a given height, so the Porter governor is far more useful at engine speeds than the simple Watt governor.'}</T>
            <T variant="small">{'Sleeve friction F must be overcome before the sleeve moves: it rises only at the (mg + Mg + F) speed and falls only at the (mg + Mg − F) speed. Between those speeds the governor does nothing, which is its insensitiveness.'}</T>
            <T variant="caption" tone="faint">{'Assumes equal upper and lower arms pivoted on the axis (tan β / tan α = 1), point-mass balls, a massless frame and g = 9.81 m/s². Unequal or offset arms, the governor effort and power, stability and hunting, and spring-loaded governors (Hartnell, Proell) are not covered.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="governor" />
      </Stack>
    </Screen>
  );
}
