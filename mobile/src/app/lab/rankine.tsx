import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseRankine, showSteam, solveRankine, STEAM_DOME, type RankineFields, type RankineResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const AT75 = { p2: '75', hf: '384.44', hfg: '2278.0', sf: '1.2132', sfg: '6.2426', vf: '0.001037' };
const AT10 = { p2: '10', hf: '191.81', hfg: '2392.1', sf: '0.6492', sfg: '7.4996', vf: '0.00101' };
const EXAMPLES: ({ label: string } & RankineFields)[] = [
  { label: '3 MPa, 350 °C', p1: '3', h1: '3116.1', s1: '6.7450', ...AT75, turbine: '100', pump: '100' },
  { label: 'Colder condenser', p1: '3', h1: '3116.1', s1: '6.7450', ...AT10, turbine: '100', pump: '100' },
  { label: 'Hotter steam, 600 °C', p1: '3', h1: '3682.8', s1: '7.5103', ...AT10, turbine: '100', pump: '100' },
  { label: 'Higher pressure, 15 MPa', p1: '15', h1: '3583.1', s1: '6.6796', ...AT10, turbine: '100', pump: '100' },
  { label: 'With losses', p1: '15', h1: '3583.1', s1: '6.6796', ...AT10, turbine: '87', pump: '85' },
];

/** Entropy on the dome at t °C: side 1 is boiling water, side 2 dry steam. */
function dome(t: number, side: 1 | 2) {
  const i = Math.max(1, STEAM_DOME.findIndex((d) => d[0] >= t));
  const [a, b] = [STEAM_DOME[i - 1]!, STEAM_DOME[i]!];
  return a[side] + ((b[side] - a[side]) * (t - a[0])) / (b[0] - a[0]);
}

/** Temperature against entropy: the dome of water and the four changes of state. */
function TsDiagram({ r, width }: { r: RankineResult; width: number }) {
  const { c } = useTheme();
  const { s1, sf, sfg } = r.input;
  const height = 270;
  const [left, right, top, bottom] = [34, width - 12, 20, 230];
  const x = (s: number) => left + (s / 9.4) * (right - left);
  const y = (t: number) => bottom - (t / 680) * (bottom - top);
  const [cold, hot] = [r.cold - 273.15, r.hot - 273.15];
  const [wet, dry] = [dome(hot, 1), dome(hot, 2)];
  // The temperature of superheated steam is only estimated here, from a typical specific heat.
  const t1 = s1 > dry ? Math.min(660, r.hot * Math.exp((s1 - dry) / (r.input.p1 > 12 ? 3.9 : 2.6)) - 273.15) : hot;
  const s2 = r.x2 === null ? sf + sfg : sf + r.x2 * sfg;
  const pumpTop = cold + 14;
  const line = (pts: [number, number][]) => pts.map(([s, t], i) => `${i ? 'L' : 'M'}${x(s).toFixed(1)},${y(t).toFixed(1)}`).join(' ');
  const heating: [number, number][] = [[sf, pumpTop], ...STEAM_DOME.filter((d) => d[0] > pumpTop && d[0] < hot).map((d) => [d[1], d[0]] as [number, number]), [wet, hot]];
  if (s1 > dry) heating.push([dry, hot], [dry + (s1 - dry) * 0.6, hot + (t1 - hot) * 0.5], [s1, t1]);
  else heating.push([s1, hot]);
  const points: { n: string; s: number; t: number; dx: number; dy: number }[] = [
    { n: '1', s: s1, t: t1, dx: 12, dy: 4 },
    { n: '2', s: s2, t: cold, dx: 13, dy: -5 },
    { n: '3', s: sf, t: cold, dx: -12, dy: 7 },
    { n: '4', s: sf, t: pumpTop, dx: -12, dy: -5 },
  ];
  return (
    <Svg width={width} height={height}>
      <Line x1={left} y1={bottom} x2={right} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top - 8} x2={left} y2={bottom} stroke={c.textMuted} strokeWidth={1} />
      {[200, 400, 600].map((t) => (
        <SvgText key={t} x={left - 5} y={y(t) + 4} fontSize={11} textAnchor="end" fill={c.text}>
          {t}
        </SvgText>
      ))}
      {[2, 4, 6, 8].map((s) => (
        <SvgText key={s} x={x(s)} y={bottom + 15} fontSize={11} textAnchor="middle" fill={c.text}>
          {s}
        </SvgText>
      ))}
      <SvgText x={left + 6} y={top + 2} fontSize={12} fill={c.text}>
        T (°C)
      </SvgText>
      <SvgText x={(left + right) / 2} y={bottom + 32} fontSize={12} textAnchor="middle" fill={c.text}>
        entropy s (kJ/kg·K)
      </SvgText>
      <Path d={`${line([...STEAM_DOME.map((d) => [d[1], d[0]] as [number, number]), ...[...STEAM_DOME].reverse().map((d) => [d[2], d[0]] as [number, number])])} Z`} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={1.5} />
      <Path d={line(heating)} stroke={c.danger} strokeWidth={3.5} fill="none" />
      <Path d={line([[s2, cold], [sf, cold]])} stroke={c.accent} strokeWidth={3.5} fill="none" />
      <Path d={line([[s1, t1], [s2, cold]])} stroke={c.warning} strokeWidth={3.5} strokeDasharray={Math.abs(s2 - s1) > 0.01 ? '6,4' : undefined} fill="none" />
      <Path d={line([[sf, cold], [sf, pumpTop]])} stroke={c.warning} strokeWidth={3.5} fill="none" />
      {points.map((p) => (
        <G key={p.n}>
          <Circle cx={x(p.s)} cy={y(p.t)} r={4.5} fill={c.text} />
          <SvgText x={x(p.s) + p.dx} y={y(p.t) + p.dy} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
            {p.n}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

/** Where the heat of the boiler goes: one bar cut into net work and heat to the condenser. */
function HeatBar({ r, width }: { r: RankineResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(40, width * r.efficiency);
  return (
    <Svg width={width} height={62}>
      <Path d={`M1,24 H${w} V58 H1 Z`} fill={c.warning} fillOpacity={0.28} stroke={c.warning} strokeWidth={1.5} />
      <Path d={`M${w},24 H${width - 1} V58 H${w} Z`} fill={c.accent} fillOpacity={0.2} stroke={c.accent} strokeWidth={1.5} />
      <SvgText x={2} y={15} fontSize={12} fill={c.text}>
        {`Heat in: ${showSteam(r.heatIn)} kJ/kg`}
      </SvgText>
      <SvgText x={w / 2} y={46} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {showSteam(r.net)}
      </SvgText>
      <SvgText x={(w + width) / 2} y={46} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`${showSteam(r.heatOut)} lost`}
      </SvgText>
    </Svg>
  );
}

export default function RankineLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState<RankineFields>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRankine(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RankineResult>(() => solveRankine(parseRankine(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRankine(parsed.values));
  const r = last;
  const field = (key: keyof RankineFields, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="decimal-pad" testID={`rk-${key}`} />
    </View>
  );

  return (
    <Screen title="Rankine steam cycle" subtitle="How a power station turns heat into work with water and steam." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`rk-example-${i}`} />
              ))}
            </Row>
            <T variant="smallStrong">Steam from the boiler (state 1)</T>
            <Row gap={space.sm}>
              {field('p1', 'p1 (MPa)')}
              {field('h1', 'h1 (kJ/kg)')}
              {field('s1', 's1 (kJ/kg·K)')}
            </Row>
            <T variant="smallStrong">Condenser row of the steam table</T>
            <Row gap={space.sm}>
              {field('p2', 'p2 (kPa)')}
              {field('hf', 'hf')}
              {field('hfg', 'hfg')}
            </Row>
            <Row gap={space.sm}>
              {field('sf', 'sf')}
              {field('sfg', 'sfg')}
              {field('vf', 'vf (m³/kg)')}
            </Row>
            <Row gap={space.sm}>
              {field('turbine', 'Turbine efficiency (%)')}
              {field('pump', 'Pump efficiency (%)')}
            </Row>
            <T variant="caption" tone="faint">
              Read the values from your steam table. If it gives hg and sg, use hfg = hg − hf and sfg = sg − sf. 1 MPa = 10 bar.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Temperature against entropy. Water is heated and boiled at about ${Math.round(r.hot - 273.15)} °C, the steam expands in the turbine down to ${Math.round(r.cold - 273.15)} °C, becomes water in the condenser and is pumped back.`}
            >
              <TsDiagram r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="4→1" label="boiler, heat in" />
              <LegendItem color={c.warning} mark="1→2" label="turbine, and pump 3→4" />
              <LegendItem color={c.accent} mark="2→3" label="condenser, heat out" />
              <LegendItem color={c.secondary} mark="∩" label="water and steam together" />
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`Of ${showSteam(r.heatIn)} kJ heat, ${showSteam(r.net)} become work and ${showSteam(r.heatOut)} leave in the condenser.`}>
              <HeatBar r={r} width={width} />
            </View>
            {r.notes.map((n, i) => (
              <T key={i} variant="small" testID="rk-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="rk-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x2 = (s1 − sf) / sfg,  h2 = hf + x2·hfg\nw_turbine = h1 − h2,  w_pump = vf·(p1 − p2)\nη = (w_turbine − w_pump) / (h1 − h4)'}
            </T>
            <T variant="small">Three things raise the efficiency: a colder condenser, hotter steam, and a higher boiler pressure. All three make the heat enter hotter, on average, or leave colder.</T>
            <T variant="small">A colder condenser or a higher pressure also makes the steam wetter at the end of the turbine. Hotter steam makes it drier.</T>
            <T variant="caption" tone="faint">
              One turbine, no reheating and no feed-water heating. Pressure losses in pipes are left out. In the drawing, the height of point 1 is only estimated and the pump step 3→4 is drawn larger than it is. The lab needs steam that is wet after an ideal turbine.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rankine" />
      </Stack>
    </Screen>
  );
}
