import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { COOLTOWER_EXAMPLES, cooltowerMakeup, fmtCooltower, parseCooltower, solveCooltower, type CooltowerFields, type CooltowerResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The three temperatures as levels, with range and approach between them. */
function Levels({ r }: { r: CooltowerResult }) {
  const { c } = useTheme();
  const { hot, cold, wet } = r.input;
  const Y = (v: number) => 24 + ((hot - v) / (hot - wet)) * 140;
  const f = fmtCooltower;
  const lines = [
    { v: hot, name: 'hot water', color: c.danger },
    { v: cold, name: 'cold water', color: c.accent },
    { v: wet, name: 'wet bulb', color: c.secondary },
  ];
  // Labels keep a readable distance when two levels are close.
  const mid = Math.min(Math.max(Y(cold), 24 + 18), 164 - 18);
  return (
    <Svg width={300} height={188}>
      <G>
        <Rect x={104} y={Y(hot)} width={56} height={Y(cold) - Y(hot)} fill={c.accent} fillOpacity={0.25} />
        <Rect x={104} y={Y(cold)} width={56} height={Y(wet) - Y(cold)} fill={c.secondary} fillOpacity={0.25} />
        {lines.map((l) => (
          <G key={l.name}>
            <Line x1={96} x2={168} y1={Y(l.v)} y2={Y(l.v)} stroke={l.color} strokeWidth={3} />
            <SvgText x={90} y={(l.v === cold ? mid : Y(l.v)) + 4} fontSize={12} textAnchor="end" fill={c.text}>
              {`${l.name} ${f(l.v)}`}
            </SvgText>
          </G>
        ))}
        <SvgText x={176} y={(Y(hot) + mid) / 2 + 4} fontSize={12} fill={c.text}>
          {`range ${f(r.range)} °C`}
        </SvgText>
        <SvgText x={176} y={(mid + Y(wet)) / 2 + 4} fontSize={12} fill={c.text}>
          {`approach ${f(r.approach)} °C`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** Make-up water against the cycles of concentration. */
function Curve({ r }: { r: CooltowerResult }) {
  const { c } = useTheme();
  const { evaporation: e, driftLoss: d } = r;
  const end = Math.max(10, r.input.cycles);
  const start = Math.min(1.5, r.input.cycles);
  const top = cooltowerMakeup(e, d, start);
  const X = (v: number) => 44 + ((v - start) / (end - start)) * 240;
  const Y = (v: number) => 146 - (v / top) * 128;
  const pts = Array.from({ length: 81 }, (_, i) => start + ((end - start) * i) / 80);
  const ticks = [2, 4, 6, 8, 10, 15, 20].filter((v) => v <= end && v >= start && (end <= 12 || v % 5 === 0));
  return (
    <Svg width={300} height={182}>
      <G>
        <Line x1={44} x2={288} y1={146} y2={146} stroke={c.text} strokeWidth={1.2} />
        <Line x1={44} x2={44} y1={12} y2={146} stroke={c.text} strokeWidth={1.2} />
        <Line x1={44} x2={288} y1={Y(e)} y2={Y(e)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
        <Polyline points={pts.map((v) => `${X(v)},${Y(cooltowerMakeup(e, d, v))}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Circle cx={X(r.input.cycles)} cy={Y(r.makeup)} r={6} fill={c.accent} stroke={c.card} strokeWidth={2} />
        {ticks.map((v) => (
          <SvgText key={v} x={X(v)} y={161} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(v)}
          </SvgText>
        ))}
        <SvgText x={166} y={177} fontSize={12} textAnchor="middle" fill={c.text}>
          cycles of concentration
        </SvgText>
        <SvgText x={39} y={Y(top) + 5} fontSize={11} textAnchor="end" fill={c.text}>
          {fmtCooltower(Number(top.toPrecision(3)))}
        </SvgText>
        <SvgText x={39} y={150} fontSize={11} textAnchor="end" fill={c.text}>
          0
        </SvgText>
      </G>
    </Svg>
  );
}

const INPUTS: { key: keyof CooltowerFields; label: string }[] = [
  { key: 'hot', label: 'Hot water in (°C)' },
  { key: 'cold', label: 'Cold water out (°C)' },
  { key: 'wet', label: 'Wet-bulb air (°C)' },
  { key: 'flow', label: 'Water flow (m³/h)' },
  { key: 'cycles', label: 'Cycles wanted' },
  { key: 'drift', label: 'Drift (% of flow)' },
];
const START = COOLTOWER_EXAMPLES[0]!.fields;

export default function CoolingTowerLab() {
  const { c } = useTheme();
  const [t, setT] = useState<CooltowerFields>(START);
  const parsed = parseCooltower(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CooltowerResult>(() => solveCooltower(parseCooltower(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCooltower(parsed.values));
  const r = last;
  const i = r.input;
  const f = fmtCooltower;
  const short = r.reached < i.cycles - 1e-9;

  return (
    <Screen title="Cooling tower" subtitle="Water cools by letting a little of itself evaporate." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {COOLTOWER_EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`ctw-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`ctw-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ctw-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ctw-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Temperatures</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Water cooled from ${f(i.hot)} to ${f(i.cold)} degrees, with the wet bulb at ${f(i.wet)} degrees.`} style={{ alignItems: 'center' }}>
              <Levels r={r} />
            </View>
            <T variant="small" testID="ctw-eff">{`Effectiveness: ${f(r.range)} ÷ (${f(r.range)} + ${f(r.approach)}) = ${f(r.effectiveness)}%.`}</T>
            <T variant="small" testID="ctw-heat">{`Heat rejected: ${f(i.flow)} × 1000 × 4.187 × ${f(r.range)} ÷ 3600 = ${f(r.heat)} kW, or ${f(r.tons)} tons of refrigeration.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The water it uses</T>
            <T variant="small" testID="ctw-evap">{`Evaporation: 0.00085 × 1.8 × ${f(i.flow)} × ${f(r.range)} = ${f(r.evaporation)} m³/h.`}</T>
            <T variant="small" testID="ctw-drift">{`Drift (drops blown away): ${f(i.drift)}% of ${f(i.flow)} = ${f(r.driftLoss)} m³/h.`}</T>
            <T variant="small" testID="ctw-blow">
              {short ? `Blowdown: none. Drift alone carries so much salt away that the water reaches only ${f(r.reached)} cycles, not ${f(i.cycles)}.` : `Blowdown (drained on purpose): ${f(r.evaporation)} ÷ (${f(i.cycles)} − 1) − ${f(r.driftLoss)} = ${f(r.blowdown)} m³/h.`}
            </T>
            <T variant="small" testID="ctw-makeup">{`Make-up: ${f(r.evaporation)} + ${f(r.driftLoss)} + ${f(r.blowdown)} = ${f(r.makeup)} m³/h, ${f((100 * r.makeup) / i.flow)}% of the flow.`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Make-up water against cycles of concentration. It falls towards ${f(r.evaporation)} cubic metres an hour.`} style={{ alignItems: 'center' }}>
              <Curve r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="●" label="make-up water in m³/h" />
              <LegendItem color={c.warning} mark="¦" label="evaporation alone" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The wet-bulb temperature is the limit, not the air temperature. The approach says how close the tower comes to it, so it tells more about the tower than the range does.'}</T>
            <T variant="small">{'Evaporation leaves the salts behind. The cycles of concentration say how many times saltier the water in the tower is than the fresh water.'}</T>
            <T variant="small">{'The first few cycles save most of the water. After about 6 the curve is nearly flat, while the risk of scale goes on growing.'}</T>
            <T variant="caption" tone="faint">
              {'The evaporation rule is an estimate used in energy audits; the true value depends on the air. Many books leave drift out of the blowdown. Here it counts, because drift carries salt too. Steady running, no leaks.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="cooltower" />
      </Stack>
    </Screen>
  );
}
