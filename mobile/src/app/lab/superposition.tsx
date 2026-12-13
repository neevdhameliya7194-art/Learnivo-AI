import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Polyline, Text as SvgText } from 'react-native-svg';
import { parseSuperposition, sig4, solveSuperposition, type SuperResult, type SuperState } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  v1: string;
  r1: string;
  v2: string;
  r2: string;
  r3: string;
  is: string;
}

const EXAMPLES: Example[] = [
  { label: 'Two batteries', v1: '12', r1: '2', v2: '6', r2: '3', r3: '6', is: '0' },
  { label: 'Battery and current source', v1: '10', r1: '5', v2: '0', r2: '5', r3: '10', is: '2' },
  { label: 'Opposing sources', v1: '20', r1: '4', v2: '−12', r2: '4', r3: '2', is: '1' },
];

/** A zigzag resistor between two points (horizontal or vertical). */
function zigzag(x1: number, y1: number, x2: number, y2: number): string {
  const n = 6;
  const pts: string[] = [`${x1},${y1}`];
  const dx = (x2 - x1) / (n + 2);
  const dy = (y2 - y1) / (n + 2);
  const horiz = Math.abs(x2 - x1) > Math.abs(y2 - y1);
  pts.push(`${x1 + dx},${y1 + dy}`);
  for (let i = 1; i <= n; i++) {
    const off = (i % 2 ? 1 : -1) * 6;
    pts.push(`${x1 + dx * (i + 0.5) + (horiz ? 0 : off)},${y1 + dy * (i + 0.5) + (horiz ? off : 0)}`);
  }
  pts.push(`${x2 - dx},${y2 - dy}`, `${x2},${y2}`);
  return pts.join(' ');
}

const amps = (x: number) => `${sig4(x)} A`;

/** The network with the switched-off sources drawn as a short (voltage) or a gap (current). */
function Network({ r, st, width }: { r: SuperResult; st: SuperState; width: number }) {
  const { c } = useTheme();
  const h = 230;
  const top = 46;
  const bot = 196;
  const mid = (top + bot) / 2;
  const w = Math.max(260, width);
  const xV1 = 0.07 * w;
  const xA1 = 0.4 * w;
  const xA2 = 0.6 * w;
  const xR3 = 0.44 * w;
  const xIs = 0.56 * w;
  const xV2 = 0.93 * w;
  const on = (k: 'v1' | 'v2' | 'is') => (st.key === 'all' ? r.input[k] !== 0 : st.key === k);
  const wire = { stroke: c.text, strokeWidth: 1.6 } as const;
  const vSource = (x: number, label: string, value: number, active: boolean) =>
    active ? (
      <G>
        <Line x1={x} y1={top} x2={x} y2={mid - 16} {...wire} />
        <Line x1={x} y1={mid + 16} x2={x} y2={bot} {...wire} />
        <Circle cx={x} cy={mid} r={16} fill={c.accent} fillOpacity={0.15} stroke={c.accent} strokeWidth={2} />
        <SvgText x={x} y={mid - 4} fontSize={12} fill={c.text} textAnchor="middle">
          +
        </SvgText>
        <SvgText x={x} y={mid + 11} fontSize={12} fill={c.text} textAnchor="middle">
          −
        </SvgText>
        <SvgText x={x + (x < w / 2 ? 6 : -6)} y={mid + 34} fontSize={11} fill={c.text} textAnchor={x < w / 2 ? 'start' : 'end'}>
          {`${label} ${sig4(value)} V`}
        </SvgText>
      </G>
    ) : (
      <G>
        <Line x1={x} y1={top} x2={x} y2={bot} stroke={c.secondary} strokeWidth={2.5} />
        <SvgText x={x + (x < w / 2 ? 6 : -6)} y={mid + 34} fontSize={11} fill={c.text} textAnchor={x < w / 2 ? 'start' : 'end'}>
          {`${label} shorted`}
        </SvgText>
      </G>
    );
  const isActive = on('is');
  return (
    <Svg width={w} height={h}>
      <G>
        {/* Top and bottom rails */}
        <Line x1={xV1} y1={bot} x2={xV2} y2={bot} {...wire} />
        <Line x1={xV1} y1={top} x2={0.12 * w} y2={top} {...wire} />
        <Polyline points={zigzag(0.12 * w, top, 0.35 * w, top)} fill="none" stroke={c.text} strokeWidth={1.6} />
        <Line x1={0.35 * w} y1={top} x2={0.65 * w} y2={top} {...wire} />
        <Polyline points={zigzag(0.65 * w, top, 0.88 * w, top)} fill="none" stroke={c.text} strokeWidth={1.6} />
        <Line x1={0.88 * w} y1={top} x2={xV2} y2={top} {...wire} />
        <SvgText x={0.235 * w} y={top - 12} fontSize={11} fill={c.text} textAnchor="middle">
          {`R1 ${sig4(r.input.r1)} Ω`}
        </SvgText>
        <SvgText x={0.765 * w} y={top - 12} fontSize={11} fill={c.text} textAnchor="middle">
          {`R2 ${sig4(r.input.r2)} Ω`}
        </SvgText>
        <SvgText x={0.235 * w} y={top + 20} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
          {`I1 ${amps(st.i1)} →`}
        </SvgText>
        <SvgText x={0.765 * w} y={top + 20} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
          {`← I2 ${amps(st.i2)}`}
        </SvgText>
        <Circle cx={(xA1 + xA2) / 2} cy={top} r={3.5} fill={c.text} />
        <SvgText x={(xA1 + xA2) / 2} y={top - 10} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
          {`A: ${sig4(st.va)} V`}
        </SvgText>
        {/* R3 */}
        <Polyline points={zigzag(xR3, top, xR3, bot)} fill="none" stroke={c.text} strokeWidth={1.6} />
        <SvgText x={xR3 - 10} y={mid - 6} fontSize={11} fill={c.text} textAnchor="end">
          {`R3 ${sig4(r.input.r3)} Ω`}
        </SvgText>
        <SvgText x={xR3 - 10} y={mid + 10} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="end">
          {`I3 ${amps(st.i3)} ↓`}
        </SvgText>
        {/* Current source */}
        {r.input.is !== 0 ? (
          isActive ? (
            <G>
              <Line x1={xIs} y1={top} x2={xIs} y2={mid - 15} {...wire} />
              <Line x1={xIs} y1={mid + 15} x2={xIs} y2={bot} {...wire} />
              <Circle cx={xIs} cy={mid} r={15} fill={c.accent} fillOpacity={0.15} stroke={c.accent} strokeWidth={2} />
              <Line x1={xIs} y1={mid + 9} x2={xIs} y2={mid - 6} stroke={c.text} strokeWidth={1.6} />
              <Polygon points={`${xIs - 4},${mid - 4} ${xIs + 4},${mid - 4} ${xIs},${mid - 10}`} fill={c.text} />
              <SvgText x={xIs + 19} y={mid + 4} fontSize={11} fill={c.text}>
                {`Is ${amps(r.input.is)}`}
              </SvgText>
            </G>
          ) : (
            <G>
              <Line x1={xIs} y1={top} x2={xIs} y2={mid - 14} {...wire} />
              <Line x1={xIs} y1={mid + 14} x2={xIs} y2={bot} {...wire} />
              <SvgText x={xIs + 6} y={mid + 4} fontSize={11} fill={c.text}>
                Is open
              </SvgText>
            </G>
          )
        ) : null}
        {vSource(xV1, 'V1', r.input.v1, on('v1'))}
        {vSource(xV2, 'V2', r.input.v2, on('v2'))}
        <SvgText x={w / 2} y={h - 8} fontSize={11} fill={c.text} textAnchor="middle">
          {st.label}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function SuperpositionLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v1, setV1] = useState(e0.v1);
  const [r1, setR1] = useState(e0.r1);
  const [v2, setV2] = useState(e0.v2);
  const [r2, setR2] = useState(e0.r2);
  const [r3, setR3] = useState(e0.r3);
  const [is, setIs] = useState(e0.is);
  const [view, setView] = useState(0);
  const [width, setWidth] = useState(320);
  const parsed = parseSuperposition(v1, r1, v2, r2, r3, is);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuperResult>(() => solveSuperposition(parseSuperposition(e0.v1, e0.r1, e0.v2, e0.r2, e0.r3, e0.is).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) {
    setLast(solveSuperposition(parsed.values));
    setView(0);
  }
  const r = last;
  const views = [r.total, ...r.cases];
  const st = views[Math.min(view, views.length - 1)]!;
  const apply = (e: Example) => {
    setV1(e.v1);
    setR1(e.r1);
    setV2(e.v2);
    setR2(e.r2);
    setR3(e.r3);
    setIs(e.is);
  };

  return (
    <Screen title="Superposition theorem" subtitle="Find a current in a network with several sources by switching them on one at a time, then adding the parts." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={v1 === e.v1 && r1 === e.r1 && v2 === e.v2 && r2 === e.r2 && r3 === e.r3 && is === e.is}
                  onPress={() => apply(e)}
                  testID={`sp-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="V1 (V)" value={v1} onChangeText={setV1} keyboardType="numbers-and-punctuation" testID="sp-v1" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="R1 (Ω)" value={r1} onChangeText={setR1} keyboardType="decimal-pad" testID="sp-r1" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="V2 (V, 0 for none)" value={v2} onChangeText={setV2} keyboardType="numbers-and-punctuation" testID="sp-v2" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="R2 (Ω)" value={r2} onChangeText={setR2} keyboardType="decimal-pad" testID="sp-r2" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="R3 (Ω), node A to the bottom line" value={r3} onChangeText={setR3} keyboardType="decimal-pad" testID="sp-r3" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Is into A (A, 0 for none)" value={is} onChangeText={setIs} keyboardType="numbers-and-punctuation" testID="sp-is" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs} testID="sp-steps">
              {r.steps.map((s) => (
                <T key={s} variant="small">
                  {s}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The network, one source at a time</T>
            <Row wrap gap={space.xs}>
              {views.map((v, i) => (
                <Chip key={v.label} label={v.label} selected={st === v} onPress={() => setView(i)} testID={`sp-view-${i}`} />
              ))}
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${st.label}: node A at ${sig4(st.va)} volts, I1 ${amps(st.i1)}, I2 ${amps(st.i2)}, I3 ${amps(st.i3)} down through R3.`}
            >
              <Network r={r} st={st} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Source switched on" />
              <LegendItem color={c.secondary} mark="■" label="Voltage source off: a short circuit" />
              <LegendItem color={c.text} mark="┆" label="Current source off: an open circuit" />
            </Row>
            <T variant="small" testID="sp-view">
              {`${st.label}: V_A = ${sig4(st.va)} V, I1 = ${amps(st.i1)}, I2 = ${amps(st.i2)}, I3 = ${amps(st.i3)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'In a linear network, any current or voltage is the sum of the parts caused by each independent source acting alone.'}</T>
            <T variant="small">{'To switch a source off, keep its internal resistance: a voltage source becomes a short circuit, a current source an open circuit. Dependent sources are never switched off.'}</T>
            <T variant="small">{'Keep the signs: a part flowing the other way is negative. Power is I²R, which is not linear, so add the currents first and square after.'}</T>
            <T variant="caption" tone="faint">
              {'The sources here are ideal and the network is fixed: two voltage sources with series resistors, R3 from node A to the common line, and an optional current source into A. Superposition fails for diodes and other non-linear parts.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="superposition" />
      </Stack>
    </Screen>
  );
}
