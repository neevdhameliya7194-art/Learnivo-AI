import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { CHIMNEY_EXAMPLES, chimneyFlow, fmtChimney, parseChimney, solveChimney, type ChimneyFields, type ChimneyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 330;
const H = 210;
const LEFT = 40;
const BASE = H - 36;
const px = (t: number) => LEFT + (t / 800) * (W - LEFT - 14);
const py = (share: number) => BASE - share * (BASE - 24);

/** Gas carried through each square metre, against the temperature of the gases. */
function Plot({ r }: { r: ChimneyResult }) {
  const { c } = useTheme();
  const { air, ratio, gas } = r.input;
  const line = Array.from({ length: 161 }, (_, i) => i * 5)
    .map((t, i) => `${i ? 'L' : 'M'} ${px(t).toFixed(1)} ${py(chimneyFlow(t, air, ratio)).toFixed(1)}`)
    .join(' ');
  return (
    <Svg width={W} height={H}>
      <G>
        <Line x1={LEFT} y1={BASE} x2={W - 14} y2={BASE} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={LEFT} y1={16} x2={LEFT} y2={BASE} stroke={c.textMuted} strokeWidth={1.4} />
        {[0, 0.5, 1].map((v) => (
          <SvgText key={v} x={LEFT - 6} y={py(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${v * 100}%`}
          </SvgText>
        ))}
        {[0, 200, 400, 600, 800].map((v) => (
          <SvgText key={v} x={px(v)} y={BASE + 16} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(v)}
          </SvgText>
        ))}
        <SvgText x={(LEFT + W) / 2} y={H - 4} fontSize={12} textAnchor="middle" fill={c.text}>
          temperature of the gases, °C
        </SvgText>
        <Line x1={px(r.best)} y1={py(1)} x2={px(r.best)} y2={BASE} stroke={c.secondary} strokeWidth={1.8} strokeDasharray="5 4" />
        <Path d={line} fill="none" stroke={c.accent} strokeWidth={2.6} />
        <Circle cx={px(gas)} cy={py(r.share / 100)} r={6.5} fill={c.warning} stroke={c.card} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

const START = CHIMNEY_EXAMPLES[0]!.fields;

export default function ChimneyLab() {
  const { c } = useTheme();
  const [t, setT] = useState<ChimneyFields>(START);
  const parsed = parseChimney(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChimneyResult>(() => solveChimney(parseChimney(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveChimney(parsed.values));
  const r = last;
  const f = fmtChimney;

  return (
    <Screen title="Chimney draught" subtitle="Hot gas is lighter than cold air. A tall chimney turns that into suction for the fire." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CHIMNEY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`chm-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Height (m)" value={t.height} onChangeText={(height) => setT({ ...t, height })} keyboardType="decimal-pad" testID="chm-height" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Losses (%)" value={t.loss} onChangeText={(loss) => setT({ ...t, loss })} keyboardType="decimal-pad" testID="chm-loss" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Air outside (°C)" value={t.air} onChangeText={(air) => setT({ ...t, air })} testID="chm-air" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Flue gases (°C)" value={t.gas} onChangeText={(gas) => setT({ ...t, gas })} keyboardType="decimal-pad" testID="chm-gas" />
              </View>
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Air per kg fuel (kg)" value={t.ratio} onChangeText={(ratio) => setT({ ...t, ratio })} keyboardType="decimal-pad" testID="chm-ratio" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Fuel (kg per hour)" value={t.fuel} onChangeText={(fuel) => setT({ ...t, fuel })} keyboardType="decimal-pad" testID="chm-fuel" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="chm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="chm-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How much gas the chimney carries</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Gas carried away against gas temperature. The most is carried at ${f(r.best)} degrees Celsius. At ${f(r.input.gas)} degrees it is ${f(r.share)} percent of that.`} style={{ alignItems: 'center' }}>
              <Plot r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="mass of gas per second" />
              <LegendItem color={c.warning} mark="●" label="this chimney" />
              <LegendItem color={c.secondary} mark="- -" label="greatest" />
            </Row>
            <T variant="small" testID="chm-best">{`The most gas goes through at ${f(r.best)} °C. At ${f(r.input.gas)} °C it is ${f(r.share)} % of that.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Step by step</T>
            <T variant="small" testID="chm-work">{`Air: 353 / ${f(r.input.air + 273.15)} = ${f(r.airDensity)} kg/m³. Gases: ${f(r.gasDensity)} kg/m³. Draught: ${f(r.input.height)} × (${f(r.airDensity)} − ${f(r.gasDensity)}) = ${f(r.draught)} kg/m², which is the same as mm of water.`}</T>
            <T variant="small">{`That equals a column of ${f(r.column)} m of hot gas. The fuel makes ${f(r.flow)} kg of gas per second.`}</T>
            <MonoTable label="Draught at other gas temperatures" header={['gases °C', 'draught mm', 'flow %']} rows={r.rows.map((q) => [String(q.gas), q.draught > 0 ? q.draught.toFixed(1) : '—', q.share.toFixed(0)])} testID="chm-table" />
            <T variant="small" testID="chm-heat">{`Only ${f(r.efficiency)} % of the heat that the gases carry off becomes draught.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"h = 353 H [1/Ta − (m + 1)/(m Tg)]   mm of water\nV = √(2 g H₁)\nmost gas when Tg = 2 Ta (m + 1)/m"}
            </T>
            <T variant="small">{"Draught grows in step with the height, and with hotter gases. On a cold day the same chimney pulls better, because the air outside is heavier."}</T>
            <T variant="small">{"Hotter gas moves faster but is also thinner. Past a certain temperature the second effect wins and less mass goes through."}</T>
            <T variant="small">{"That temperature is a limit, not a goal. Heat that leaves by the chimney is lost, so real boilers cool the gases with an economiser and an air preheater and use fans to replace the lost draught."}</T>
            <T variant="small">{"Use kelvin in the formulas. The speed uses the draught left after friction."}</T>
            <T variant="caption" tone="faint">
              {"The gases are taken at one mean temperature over the whole height, with nearly the same molar mass as air, at a pressure of 1 atm. Friction in the furnace, the ducts and the chimney is one percentage that you choose. Rules on clean air often ask for a taller chimney than the draught does."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chimney" />
      </Stack>
    </Screen>
  );
}
