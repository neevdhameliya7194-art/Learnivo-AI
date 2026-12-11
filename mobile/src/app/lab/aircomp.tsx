import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parseAircomp, showAircomp, solveAircomp, type AircompResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two-stage workshop', p1: '100', p2: '900', t1: '27', n: '1.3', v: '5', stages: '2', cl: '5' },
  { label: 'Single stage', p1: '100', p2: '700', t1: '20', n: '1.25', v: '2', stages: '1', cl: '4' },
  { label: 'Three-stage high pressure', p1: '100', p2: '6400', t1: '25', n: '1.35', v: '1', stages: '3', cl: '3' },
];

type Pt = [number, number];

/** Points along pVⁿ = constant from (v0, pa) up to pressure pb. */
function polytrope(v0: number, pa: number, pb: number, n: number): Pt[] {
  const pts: Pt[] = [];
  for (let i = 0; i <= 40; i++) {
    const p = pa + ((pb - pa) * i) / 40;
    pts.push([v0 * Math.pow(pa / p, 1 / n), p]);
  }
  return pts;
}

/** p–V diagram per unit volume drawn in: one stage, the chosen stages with intercooling, and the isothermal curve. */
function PvDiagram({ r, width }: { r: AircompResult; width: number }) {
  const { c } = useTheme();
  const h = 250;
  const left = 46;
  const bottom = 30;
  const top = 26;
  const right = 12;
  const { p1, p2, n } = r.input;
  const pMax = p2 * 1.05;
  // High pressure ratios crowd every curve against the pressure axis, so they use log scales.
  const log = r.ratio > 12;
  const vMin = (p1 / p2) * 0.85;
  const pMin = p1 * 0.85;
  const fx = (v: number) => (log ? Math.log(v / vMin) / Math.log(1.08 / vMin) : v / 1.08);
  const fy = (p: number) => (log ? Math.log(p / pMin) / Math.log(pMax / pMin) : p / pMax);
  const x = (v: number) => left + fx(v) * (width - left - right);
  const y = (p: number) => h - bottom - fy(p) * (h - bottom - top);
  const path = (pts: Pt[]) => pts.map(([v, p], i) => `${i ? 'L' : 'M'}${x(v).toFixed(1)},${y(p).toFixed(1)}`).join(' ');
  const iso: Pt[] = [];
  for (let i = 0; i <= 60; i++) {
    const p = p1 + ((p2 - p1) * i) / 60;
    iso.push([p1 / p, p]);
  }
  const single = polytrope(1, p1, p2, n);
  const staged: Pt[] = [];
  for (let k = 0; k < r.pressures.length - 1; k++) {
    const pa = r.pressures[k]!;
    const pb = r.pressures[k + 1]!;
    staged.push(...polytrope(p1 / pa, pa, pb, n));
    if (k < r.pressures.length - 2) staged.push([p1 / pb, pb]);
  }
  return (
    <Svg width={width} height={h}>
      <G>
        <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={left} y1={h - bottom} x2={width - right} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={left - 4} y={y(p2) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {showAircomp(p2)}
        </SvgText>
        <SvgText x={left - 4} y={y(p1) + 4} fontSize={10} textAnchor="end" fill={c.text}>
          {showAircomp(p1)}
        </SvgText>
        <SvgText x={4} y={12} fontSize={10} fill={c.text}>
          {log ? 'p (kPa), log scales' : 'p (kPa)'}
        </SvgText>
        <SvgText x={x(1)} y={h - bottom + 14} fontSize={10} textAnchor="middle" fill={c.text}>
          V1
        </SvgText>
        <SvgText x={width - right} y={h - 4} fontSize={10} textAnchor="end" fill={c.text}>
          volume
        </SvgText>
        <Line x1={left} y1={y(p2)} x2={x(1)} y2={y(p2)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="2 4" />
        <Line x1={left} y1={y(p1)} x2={x(1)} y2={y(p1)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="2 4" />
        <Path d={path(single)} stroke={c.danger} strokeWidth={2} strokeDasharray="6 4" fill="none" />
        <Path d={path(iso)} stroke={c.secondary} strokeWidth={2} fill="none" />
        {r.pressures.length > 2 ? <Path d={path(staged)} stroke={c.accent} strokeWidth={3} fill="none" /> : null}
      </G>
    </Svg>
  );
}

function Bar({ label, value, max, color, testID }: { label: string; value: number; max: number; color: string; testID: string }) {
  const { c } = useTheme();
  return (
    <Stack gap={4}>
      <T variant="small" testID={testID}>
        {`${label}: ${showAircomp(value)} kJ/min`}
      </T>
      <View style={{ height: 12, borderRadius: radius.sm, backgroundColor: c.cardAlt, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(2, Math.min(100, (value / max) * 100))}%`, height: 12, backgroundColor: color }} />
      </View>
    </Stack>
  );
}

export default function AircompLab() {
  const { c } = useTheme();
  const first = EXAMPLES[0]!;
  const [p1, setP1] = useState(first.p1);
  const [p2, setP2] = useState(first.p2);
  const [t1, setT1] = useState(first.t1);
  const [n, setN] = useState(first.n);
  const [v, setV] = useState(first.v);
  const [stages, setStages] = useState(first.stages);
  const [cl, setCl] = useState(first.cl);
  const [width, setWidth] = useState(320);
  const parsed = parseAircomp(p1, p2, t1, n, v, stages, cl);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AircompResult>(() => solveAircomp(parseAircomp(first.p1, first.p2, first.t1, first.n, first.v, first.stages, first.cl).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAircomp(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (x: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );
  const twoOrMore = r.input.stages > 1 ? r.work : r.otherWork;
  const twoLabel = r.input.stages > 1 ? `${r.input.stages} stages` : '2 stages';

  return (
    <Screen title="Reciprocating air compressor" subtitle="Work, power and delivery temperature of a one- to four-stage compressor with intercooling, isothermal efficiency and volumetric efficiency." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={p1 === e.p1 && p2 === e.p2 && t1 === e.t1 && n === e.n && v === e.v && stages === e.stages && cl === e.cl}
                  onPress={() => {
                    setP1(e.p1);
                    setP2(e.p2);
                    setT1(e.t1);
                    setN(e.n);
                    setV(e.v);
                    setStages(e.stages);
                    setCl(e.cl);
                  }}
                  testID={`ac-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Stages</T>
            <Row wrap gap={space.xs}>
              {['1', '2', '3', '4'].map((s) => (
                <Chip key={s} label={s} selected={stages === s} onPress={() => setStages(s)} testID={`ac-stages-${s}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Suction pressure p1 (kPa)', p1, setP1, 'ac-p1')}
              {field('Delivery pressure p2 (kPa)', p2, setP2, 'ac-p2')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Suction temperature (°C)', t1, setT1, 'ac-t1')}
              {field('Index n (pVⁿ = constant)', n, setN, 'ac-n')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Air drawn in (m³/min)', v, setV, 'ac-v')}
              {field('Clearance (% of swept volume)', cl, setCl, 'ac-cl')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ac-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ac-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="ac-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">p–V diagram</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Compression from ${showAircomp(r.input.p1)} to ${showAircomp(r.input.p2)} kPa: the one-stage curve, ${r.input.stages > 1 ? `the ${r.input.stages}-stage curve with intercooling back to the isothermal line, ` : ''}and the isothermal curve, which needs the least work.`}
            >
              <PvDiagram r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="- -" label="One stage, pVⁿ = C" />
              {r.input.stages > 1 ? <LegendItem color={c.accent} mark="—" label={`${r.input.stages} stages, intercooled`} /> : null}
              <LegendItem color={c.secondary} mark="—" label="Isothermal, pV = C" />
            </Row>
            <T variant="caption" tone="faint">
              {r.ratio > 12 ? 'Pressure ratios above 12 are drawn on log scales so the curves do not crowd together; on a plain p–V diagram the' : 'The'} work per cycle is the area between the curve and the pressure axis. Intercooling brings the air back to the isothermal line, so each extra stage cuts off a slice of that area.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Work compared</T>
            <Bar label="1 stage" value={r.singleWork} max={r.singleWork} color={c.danger} testID="ac-bar-single" />
            <Bar label={twoLabel} value={twoOrMore} max={r.singleWork} color={c.accent} testID="ac-bar-staged" />
            <Bar label="Isothermal (least possible)" value={r.isoWork} max={r.singleWork} color={c.secondary} testID="ac-bar-iso" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Work of N stages with perfect intercooling: W = N·n/(n − 1)·p1V1·[(p2/p1)^((n − 1)/(N·n)) − 1]. Divide kJ/min by 60 for kW.'}</T>
            <T variant="small">{'Least work needs equal pressure ratios: each stage compresses by (p2/p1)^(1/N), so for two stages p_mid = √(p1·p2). Each stage then does equal work and delivers at the same temperature.'}</T>
            <T variant="small">{'Isothermal efficiency = p1V1 ln(p2/p1) ÷ actual work. Volumetric efficiency = 1 + c − c(p2/p1)^(1/n): clearance air re-expands and takes up part of the stroke.'}</T>
            <T variant="caption" tone="faint">
              {'Ideal model: air as a perfect gas (R = 0.287, cp = 1.005 kJ/kg·K), no pressure drop in valves or intercoolers, and perfect intercooling back to the suction temperature. Mechanical and motor losses are not included.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="aircomp" />
      </Stack>
    </Screen>
  );
}
