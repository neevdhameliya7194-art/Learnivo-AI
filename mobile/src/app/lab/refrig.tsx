import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseRefrig, showRefrig, solveRefrig, type RefrigResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cold store', tl: '-5', th: '25', ql: '5', cop: '3' },
  { label: 'Kitchen freezer', tl: '-18', th: '30', ql: '0.3', cop: '2' },
  { label: 'Air conditioner', tl: '20', th: '40', ql: '7', cop: '4.5' },
];

/** An upward arrow whose width grows with the heat or work it carries. */
function Arrow({ x, y1, y2, w, color }: { x: number; y1: number; y2: number; w: number; color: string }) {
  const head = Math.max(8, w + 6);
  return (
    <G>
      <Line x1={x} y1={y1} x2={x} y2={y2 + head * 0.8} stroke={color} strokeWidth={w} />
      <Polygon points={`${x - head / 2},${y2 + head * 0.9} ${x + head / 2},${y2 + head * 0.9} ${x},${y2}`} fill={color} />
    </G>
  );
}

/** Energy flows: Q_L from the cold space and W in, Q_H out to the surroundings. */
function Flows({ r, width }: { r: RefrigResult; width: number }) {
  const { c } = useTheme();
  const h = 250;
  const cx = width / 2;
  const box = Math.min(260, width - 20);
  const scale = (v: number) => 2 + 16 * (v / r.qh);
  return (
    <Svg width={width} height={h}>
      <Rect x={cx - box / 2} y={6} width={box} height={40} rx={10} fill={c.danger} fillOpacity={0.14} stroke={c.danger} strokeWidth={1} />
      <SvgText x={cx} y={31} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`Surroundings ${showRefrig(r.input.th)} °C`}
      </SvgText>
      <Rect x={cx - box / 2} y={h - 46} width={box} height={40} rx={10} fill={c.secondary} fillOpacity={0.16} stroke={c.secondary} strokeWidth={1} />
      <SvgText x={cx} y={h - 21} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {`Cold space ${showRefrig(r.input.tl)} °C`}
      </SvgText>
      <Arrow x={cx} y1={h - 46} y2={152} w={scale(r.input.ql)} color={c.secondary} />
      <Arrow x={cx} y1={98} y2={46} w={scale(r.qh)} color={c.danger} />
      <Circle cx={cx} cy={125} r={26} fill={c.accent} fillOpacity={0.16} stroke={c.accent} strokeWidth={2} />
      <SvgText x={cx} y={129} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        R
      </SvgText>
      <Line x1={cx - 100} y1={125} x2={cx - 34} y2={125} stroke={c.accent} strokeWidth={scale(r.w)} />
      <Polygon points={`${cx - 26},125 ${cx - 36},${125 - 6 - scale(r.w) / 2} ${cx - 36},${125 + 6 + scale(r.w) / 2}`} fill={c.accent} />
      <SvgText x={cx - 104} y={115} fontSize={11} textAnchor="start" fill={c.text}>
        {`W ${showRefrig(r.w)} kW`}
      </SvgText>
      <SvgText x={cx + 16} y={78} fontSize={11} fill={c.text}>
        {`Q_H ${showRefrig(r.qh)} kW`}
      </SvgText>
      <SvgText x={cx + 16} y={178} fontSize={11} fill={c.text}>
        {`Q_L ${showRefrig(r.input.ql)} kW`}
      </SvgText>
    </Svg>
  );
}

function Bar({ label, value, max, color, testID }: { label: string; value: number; max: number; color: string; testID: string }) {
  const { c } = useTheme();
  return (
    <Stack gap={4}>
      <T variant="small" testID={testID}>
        {`${label}: ${showRefrig(value)}`}
      </T>
      <View style={{ height: 12, borderRadius: radius.sm, backgroundColor: c.cardAlt, overflow: 'hidden' }}>
        <View style={{ width: `${Math.max(2, Math.min(100, (value / max) * 100))}%`, height: 12, backgroundColor: color }} />
      </View>
    </Stack>
  );
}

export default function RefrigLab() {
  const { c } = useTheme();
  const [tl, setTl] = useState(EXAMPLES[0]!.tl);
  const [th, setTh] = useState(EXAMPLES[0]!.th);
  const [ql, setQl] = useState(EXAMPLES[0]!.ql);
  const [cop, setCop] = useState(EXAMPLES[0]!.cop);
  const [width, setWidth] = useState(320);
  const parsed = parseRefrig(tl, th, ql, cop);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RefrigResult>(() => solveRefrig(parseRefrig('-5', '25', '5', '3').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRefrig(parsed.values));
  const r = last;
  const field = (label: string, value: string, set: (v: string) => void, id: string) => (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={set} keyboardType="numbers-and-punctuation" testID={id} />
    </View>
  );

  return (
    <Screen title="Refrigerators and heat pumps" subtitle="Power, heat rejected and COP of a refrigerator against the Carnot limit, and the same machine used as a heat pump." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={tl === e.tl && th === e.th && ql === e.ql && cop === e.cop}
                  onPress={() => {
                    setTl(e.tl);
                    setTh(e.th);
                    setQl(e.ql);
                    setCop(e.cop);
                  }}
                  testID={`rf-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Cold space T_L (°C)', tl, setTl, 'rf-tl')}
              {field('Surroundings T_H (°C)', th, setTh, 'rf-th')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Cooling load Q_L (kW)', ql, setQl, 'rf-ql')}
              {field('Actual COP', cop, setCop, 'rf-cop')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="rf-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the energy goes</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${showRefrig(r.input.ql)} kW taken from the cold space plus ${showRefrig(r.w)} kW of work gives ${showRefrig(r.qh)} kW rejected to the surroundings.`}
            >
              <Flows r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="↑" label="Heat taken in, Q_L" />
              <LegendItem color={c.accent} mark="→" label="Work in, W" />
              <LegendItem color={c.danger} mark="↑" label="Heat rejected, Q_H" />
            </Row>
            <T variant="caption" tone="faint">
              Arrow widths grow with the energy each one carries.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">COP against the Carnot limit</T>
            <Bar label="Actual COP" value={r.input.cop} max={r.copCarnot} color={c.accent} testID="rf-bar-actual" />
            <Bar label="Carnot COP" value={r.copCarnot} max={r.copCarnot} color={c.secondary} testID="rf-bar-carnot" />
            <T variant="small" tone="muted" testID="rf-hp">
              {`As a heat pump the same machine delivers ${showRefrig(r.qh)} kW of heat for ${showRefrig(r.w)} kW of work: COP ${showRefrig(r.copHp)}, against a Carnot limit of ${showRefrig(r.copHpCarnot)}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Refrigerator COP = Q_L ÷ W; heat pump COP = Q_H ÷ W = COP_R + 1. Energy balance: Q_H = Q_L + W.'}</T>
            <T variant="small">{'Carnot limits use kelvin: COP_R = T_L ÷ (T_H − T_L) and COP_HP = T_H ÷ (T_H − T_L). A colder cold space or hotter surroundings lowers the COP, so more power is needed.'}</T>
            <T variant="small">{'1 tonne of refrigeration = 3.517 kW, the cooling rate that melts one short ton of ice in a day.'}</T>
            <T variant="caption" tone="faint">
              {'Steady operation, with the cold space and surroundings taken as fixed temperatures. Real cycles need refrigerant property tables (vapour compression), which this lab does not cover.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="refrig" />
      </Stack>
    </Screen>
  );
}
