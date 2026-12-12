import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Text as SvgText } from 'react-native-svg';
import { parsePsychro, psychroSatPressure, solvePsychro, type PsychroMode, type PsychroResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mode: PsychroMode; t: string; x: string; p: string }[] = [
  { label: 'Summer afternoon', mode: 'rh', t: '35', x: '40', p: '101.325' },
  { label: 'Sling psychrometer', mode: 'wb', t: '30', x: '22', p: '101.325' },
  { label: 'Hill station (80 kPa)', mode: 'rh', t: '20', x: '60', p: '80' },
  { label: 'Monsoon', mode: 'rh', t: '30', x: '85', p: '101.325' },
  { label: 'Cold dry air', mode: 'rh', t: '5', x: '10', p: '101.325' },
];

const fmt = (x: number) => String(Number(x.toPrecision(4))).replace('-', '−');
const ratio = (pv: number, p: number) => (0.621945 * pv) / (p - pv);

/** A psychrometric chart: humidity ratio against dry bulb with relative-humidity curves. */
function Chart({ r, width, step }: { r: PsychroResult; width: number; step: number }) {
  const { c } = useTheme();
  const w = Math.max(280, width);
  const h = 230;
  const padL = 34;
  const padR = 10;
  const top = 12;
  const base = h - 28;
  const { t, p } = r.input;
  const tMax = Math.max(45, Math.ceil((t + 5) / 5) * 5);
  const yMax = Math.max(30, Math.ceil((r.w * 1000 * 1.3) / 5) * 5);
  const X = (x: number) => padL + (x / tMax) * (w - padL - padR);
  const Y = (g: number) => base - (Math.min(g, yMax) / yMax) * (base - top);
  const curve = (phi: number) => {
    let d = '';
    for (let i = 0; i <= 60; i++) {
      const x = (tMax * i) / 60;
      const g = ratio(phi * psychroSatPressure(x), p) * 1000;
      d += `${i ? 'L' : 'M'} ${X(x).toFixed(1)} ${Y(g).toFixed(1)} `;
      if (g > yMax) break;
    }
    return d;
  };
  const px = X(t);
  const py = Y(r.w * 1000);
  const ticks = Array.from({ length: tMax / 10 + 1 }, (_, i) => i * 10);
  return (
    <Svg width={w} height={h}>
      <G>
        {[0.2, 0.4, 0.6, 0.8].map((phi) => (
          <Path key={phi} d={curve(phi)} stroke={c.text} strokeOpacity={0.35} strokeWidth={1} fill="none" />
        ))}
        <Path d={curve(1)} stroke={c.secondary} strokeWidth={2.5} fill="none" />
        <Line x1={padL} y1={base} x2={w - padR} y2={base} stroke={c.text} strokeWidth={1} />
        <Line x1={padL} y1={top} x2={padL} y2={base} stroke={c.text} strokeWidth={1} />
        {ticks.map((x) => (
          <SvgText key={x} x={X(x)} y={base + 14} fontSize={10} fill={c.text} textAnchor="middle">
            {String(x)}
          </SvgText>
        ))}
        <SvgText x={w - padR} y={h - 2} fontSize={10} fill={c.text} textAnchor="end">
          dry bulb °C
        </SvgText>
        <SvgText x={4} y={top + 8} fontSize={10} fill={c.text}>
          {String(yMax)}
        </SvgText>
        <SvgText x={4} y={base} fontSize={10} fill={c.text}>
          0
        </SvgText>
        <SvgText x={padL + 4} y={top + 10} fontSize={10} fill={c.text}>
          ω g/kg
        </SvgText>
        {r.dew !== null ? <Line x1={X(r.dew)} y1={py} x2={px} y2={py} stroke={c.danger} strokeWidth={step === 3 ? 3 : 1.5} strokeDasharray="5 3" /> : null}
        {r.dew !== null ? <Circle cx={X(r.dew)} cy={py} r={4} fill={c.danger} /> : null}
        {r.wb !== null ? <Line x1={X(r.wb)} y1={Y(ratio(psychroSatPressure(r.wb), p) * 1000)} x2={px} y2={py} stroke={c.warning} strokeWidth={step === 4 ? 3 : 1.5} /> : null}
        {r.wb !== null ? <Circle cx={X(r.wb)} cy={Y(ratio(psychroSatPressure(r.wb), p) * 1000)} r={4} fill={c.warning} /> : null}
        <Circle cx={px} cy={py} r={6} fill={c.accent} stroke={c.text} strokeWidth={1.5} />
        <SvgText x={px + 8} y={py + 14} fontSize={11} fill={c.text} fontWeight="bold">
          {`${fmt(r.rh)} %`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function PsychroLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<PsychroMode>(e0.mode);
  const [t, setT] = useState(e0.t);
  const [x, setX] = useState(e0.x);
  const [p, setP] = useState(e0.p);
  const [width, setWidth] = useState(320);
  const parsed = parsePsychro(mode, t, x, p);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PsychroResult>(() => solvePsychro(parsePsychro(e0.mode, e0.t, e0.x, e0.p).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePsychro(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));

  return (
    <Screen title="Psychrometry of moist air" subtitle="Humidity ratio, dew point, wet bulb, enthalpy and specific volume from a dry bulb and a relative humidity or wet bulb." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && t === e.t && x === e.x && p === e.p}
                  onPress={() => {
                    setMode(e.mode);
                    setT(e.t);
                    setX(e.x);
                    setP(e.p);
                  }}
                  testID={`ps-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Relative humidity known" selected={mode === 'rh'} onPress={() => setMode('rh')} testID="ps-mode-rh" />
              <Chip label="Wet bulb known" selected={mode === 'wb'} onPress={() => setMode('wb')} testID="ps-mode-wb" />
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Dry bulb (°C)" value={t} onChangeText={setT} keyboardType="numeric" testID="ps-t" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label={mode === 'rh' ? 'Relative humidity (%)' : 'Wet bulb (°C)'} value={x} onChangeText={setX} keyboardType="numeric" testID="ps-x" />
              </View>
            </Row>
            <Input label="Total pressure (kPa)" value={p} onChangeText={setP} keyboardType="numeric" testID="ps-p" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ps-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ps-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="ps-summary">{`pv = ${fmt(r.pv)} kPa, v = ${fmt(r.v)} m³/kg dry air, degree of saturation ${fmt(r.mu)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">On the psychrometric chart</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Psychrometric chart with the air at ${r.input.t} °C and ${fmt(r.rh)} % relative humidity, humidity ratio ${fmt(r.w * 1000)} grams per kilogram.`}
            >
              <Chart r={r} width={width} step={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="The air" />
              <LegendItem color={c.secondary} mark="—" label="Saturation (100 %)" />
              <LegendItem color={c.text} mark="—" label="20, 40, 60, 80 %" />
              <LegendItem color={c.danger} mark="┄" label="Cooling to the dew point" />
              <LegendItem color={c.warning} mark="—" label="Wet-bulb line" />
            </Row>
            <StepControls s={s} note={r.steps[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.steps.map((l, i) => (
              <T key={i} variant="small" testID={`ps-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Relative humidity compares the vapour pressure with its saturation value at the same temperature; the humidity ratio ω is the actual mass of water per kg of dry air and stays fixed when air is heated or cooled without adding or removing water.'}</T>
            <T variant="small">{'Dew point ≤ wet bulb ≤ dry bulb, with all three equal only for saturated air. A larger wet-bulb depression means drier air.'}</T>
            <T variant="small">{'Enthalpy and volume are per kg of dry air, because the dry air passes through a process unchanged while the water content may change.'}</T>
            <T variant="caption" tone="faint">
              {'ASHRAE relations with the Hyland–Wexler saturation pressure over liquid water, 0–60 °C. The wet bulb is the thermodynamic (adiabatic saturation) temperature; a real sling psychrometer reads close to it. Dew points and wet bulbs below 0 °C are reported as such, not computed. Values can differ slightly from a printed chart or steam table.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="psychro" />
      </Stack>
    </Screen>
  );
}
