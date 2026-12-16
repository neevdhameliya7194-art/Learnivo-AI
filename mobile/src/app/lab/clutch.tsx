import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseClutch, showClutch, solveClutch, type ClutchResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; dOut: string; dIn: string; w: string; mu: string; n: string; alpha: string; rpm: string };
const EXAMPLES: Ex[] = [
  { label: 'Single plate, both sides', dOut: '300', dIn: '200', w: '4000', mu: '0.3', n: '2', alpha: '90', rpm: '1500' },
  { label: 'Multi-plate, 6 surfaces', dOut: '200', dIn: '120', w: '1500', mu: '0.25', n: '6', alpha: '90', rpm: '1000' },
  { label: 'Cone clutch 12.5°', dOut: '320', dIn: '280', w: '1000', mu: '0.25', n: '1', alpha: '12.5', rpm: '1000' },
];

/** The friction ring face-on with both friction radii, and the pressure across the lining for each theory. */
function Lining({ r, width }: { r: ClutchResult; width: number }) {
  const { c } = useTheme();
  const R = r.input.dOut / 2;
  const ri = r.input.dIn / 2;
  const h = 200;
  const ringBox = Math.min(170, width * 0.42);
  const k = (ringBox / 2 - 6) / R;
  const cx = ringBox / 2;
  const cy = h / 2 - 8;
  const ring = `M${cx - R * k},${cy} A${R * k},${R * k} 0 1 0 ${cx + R * k},${cy} A${R * k},${R * k} 0 1 0 ${cx - R * k},${cy} Z M${cx - ri * k},${cy} A${ri * k},${ri * k} 0 1 1 ${cx + ri * k},${cy} A${ri * k},${ri * k} 0 1 1 ${cx - ri * k},${cy} Z`;
  // Pressure chart on the right: r from 0 to R across, p from 0 to the largest pressure up.
  const x0 = ringBox + 34;
  const x1 = width - 10;
  const y0 = h - 34;
  const y1 = 16;
  const pTop = Math.max(r.wear.pMax, r.pressure.pMax) * 1.1;
  const X = (x: number) => x0 + (x / R) * (x1 - x0);
  const Y = (p: number) => y0 - (p / pTop) * (y0 - y1);
  const pts = Array.from({ length: 41 }, (_, i) => ri + ((R - ri) * i) / 40);
  const wearPath = pts.map((x, i) => `${i ? 'L' : 'M'}${X(x)},${Y(r.c / x)}`).join(' ');
  const wearFill = `${wearPath} L${X(R)},${y0} L${X(ri)},${y0} Z`;
  return (
    <Svg width={width} height={h}>
      <Path d={ring} fill={c.secondary} fillOpacity={0.18} fillRule="evenodd" stroke={c.text} strokeWidth={1} />
      <Circle cx={cx} cy={cy} r={r.pressure.radius * k} fill="none" stroke={c.secondary} strokeWidth={2} strokeDasharray="5 3" />
      <Circle cx={cx} cy={cy} r={r.wear.radius * k} fill="none" stroke={c.accent} strokeWidth={2} />
      <Circle cx={cx} cy={cy} r={2.5} fill={c.text} />
      <SvgText x={cx} y={h - 20} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`${showClutch(r.input.dIn)} to ${showClutch(r.input.dOut)} mm`}
      </SvgText>
      <SvgText x={cx} y={h - 6} fontSize={10} textAnchor="middle" fill={c.text}>
        {`Rf ${showClutch(r.wear.radius)} / ${showClutch(r.pressure.radius)} mm`}
      </SvgText>
      <G>
        <Line x1={x0} y1={y0} x2={x1} y2={y0} stroke={c.text} strokeWidth={1} />
        <Line x1={x0} y1={y0} x2={x0} y2={y1} stroke={c.text} strokeWidth={1} />
        <Path d={wearFill} fill={c.accent} fillOpacity={0.15} />
        <Path d={wearPath} fill="none" stroke={c.accent} strokeWidth={2.5} />
        <Line x1={X(ri)} y1={Y(r.pressure.pMax)} x2={X(R)} y2={Y(r.pressure.pMax)} stroke={c.secondary} strokeWidth={2.5} strokeDasharray="5 3" />
        <Line x1={X(ri)} y1={y0} x2={X(ri)} y2={Y(r.wear.pMax)} stroke={c.text} strokeWidth={0.8} strokeDasharray="2 3" />
        <Line x1={X(R)} y1={y0} x2={X(R)} y2={Y(r.wear.pMin)} stroke={c.text} strokeWidth={0.8} strokeDasharray="2 3" />
        <SvgText x={X(ri)} y={y0 + 13} fontSize={10} textAnchor="middle" fill={c.text}>
          r
        </SvgText>
        <SvgText x={X(R)} y={y0 + 13} fontSize={10} textAnchor="middle" fill={c.text}>
          R
        </SvgText>
        <SvgText x={(x0 + x1) / 2} y={y0 + 27} fontSize={10} textAnchor="middle" fill={c.text}>
          radius
        </SvgText>
        <SvgText x={x0 - 6} y={y1 + 4} fontSize={10} textAnchor="end" fill={c.text}>
          p
        </SvgText>
        <SvgText x={Math.min(X(ri) + 4, x1 - 70)} y={Math.max(Y(r.wear.pMax) - 4, y1 + 2)} fontSize={10} fontWeight="700" fill={c.text}>
          {`${showClutch(r.wear.pMax)} N/mm²`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ClutchLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseClutch(v.dOut, v.dIn, v.w, v.mu, v.n, v.alpha, v.rpm);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ClutchResult>(() => solveClutch(parseClutch(e0.dOut, e0.dIn, e0.w, e0.mu, e0.n, e0.alpha, e0.rpm).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveClutch(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="decimal-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Clutches: plate and cone" subtitle="Single plate, multi-plate and cone clutches: torque and power under uniform pressure and uniform wear, the friction radius and the pressure on the lining." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`cl-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Outer diameter D (mm)', 'dOut', 'cl-dout')}
              {field('Inner diameter d (mm)', 'dIn', 'cl-din')}
              {field('Axial force W (N)', 'w', 'cl-w')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Friction μ', 'mu', 'cl-mu')}
              {field('Pairs of contact surfaces n', 'n', 'cl-n')}
              {field('Semi-cone angle α (90 = plate)', 'alpha', 'cl-alpha')}
              {field('Speed N (rpm)', 'rpm', 'cl-rpm')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cl-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cl-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="cl-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The lining and its pressure</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Friction ring from ${showClutch(r.input.dIn)} to ${showClutch(r.input.dOut)} millimetres. Friction radius ${showClutch(r.wear.radius)} millimetres under uniform wear and ${showClutch(r.pressure.radius)} under uniform pressure. Under uniform wear the pressure falls from ${showClutch(r.wear.pMax)} at the inner edge to ${showClutch(r.wear.pMin)} newtons per square millimetre at the outer edge; under uniform pressure it is ${showClutch(r.pressure.pMax)} everywhere.`}
            >
              <Lining r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="━" label="Uniform wear: p = C/r and its friction radius" />
              <LegendItem color={c.secondary} mark="╌" label="Uniform pressure and its friction radius" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'T = nμW·Rf, divided by sin α for a cone. Uniform pressure (new clutch): Rf = (2/3)(R³ − r³)/(R² − r²). Uniform wear (worn clutch): p·r = constant, Rf = (R + r)/2, and the largest pressure is at the inner radius.'}</T>
            <T variant="small">{'Uniform pressure always gives a little more torque, so designs use uniform wear to be safe. A single plate with both sides working has n = 2; a multi-plate clutch with n1 and n2 discs on the two shafts has n = n1 + n2 − 1.'}</T>
            <T variant="caption" tone="faint">
              {'One μ for every surface, the axial force fully transmitted to each pair, and no allowance for heat, spring losses or the extra force needed to engage a cone clutch while it slips.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="clutch" />
      </Stack>
    </Screen>
  );
}
