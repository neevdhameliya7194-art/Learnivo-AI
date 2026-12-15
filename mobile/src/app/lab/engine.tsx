import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ENGINE_EXAMPLES, parseEngine, sig4, solveEngine, type EngineResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Where the heat from the fuel goes: brake power, friction, and heat to the exhaust and coolant. */
function EnergyBalance({ r, width }: { r: EngineResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const h = 196;
  const x0 = 10;
  const full = w - 20;
  const scale = full / r.heat;
  const rows = [
    { label: `Heat from the fuel ${sig4(r.heat)} kW`, value: r.heat, color: c.secondary },
    { label: `Indicated power ${sig4(r.IP)} kW`, value: r.IP, color: c.warning },
    { label: `Brake power ${sig4(r.BP)} kW`, value: r.BP, color: c.accent },
  ];
  const parts = [
    { value: r.BP, color: c.accent, name: 'brake' },
    { value: r.FP, color: c.warning, name: 'friction' },
    { value: r.heat - r.IP, color: c.secondary, name: 'exhaust and coolant' },
  ];
  let x = x0;
  return (
    <Svg width={w} height={h}>
      {rows.map((row, i) => (
        <G key={row.label}>
          <SvgText x={x0} y={16 + i * 44} fontSize={12} fill={c.text}>
            {row.label}
          </SvgText>
          <Rect x={x0} y={22 + i * 44} width={Math.max(row.value * scale, 1)} height={14} fill={row.color} fillOpacity={0.3} stroke={row.color} strokeWidth={1.5} />
        </G>
      ))}
      <Line x1={x0} y1={148} x2={x0 + full} y2={148} stroke={c.textMuted} strokeWidth={1} />
      {parts.map((p) => {
        const pw = Math.max(p.value * scale, 0);
        const start = x;
        x += pw;
        return (
          <G key={p.name}>
            <Rect x={start} y={154} width={pw} height={16} fill={p.color} fillOpacity={0.45} />
            {pw > 34 ? (
              <SvgText x={start + pw / 2} y={186} fontSize={11} textAnchor="middle" fill={c.text}>
                {`${sig4((p.value / r.heat) * 100)}%`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

type Key = 'D' | 'L' | 'N' | 'cylinders' | 'strokes' | 'imep' | 'T' | 'fuel' | 'CV';
type Form = Record<Key, string>;
const KEYS: Key[] = ['D', 'L', 'N', 'cylinders', 'strokes', 'imep', 'T', 'fuel', 'CV'];
const toForm = (e: (typeof ENGINE_EXAMPLES)[number]): Form => Object.fromEntries(KEYS.map((k) => [k, e[k]])) as Form;
const first = toForm(ENGINE_EXAMPLES[0]);
const solve = (f: Form) => {
  const p = parseEngine(f);
  return p.values ? { r: solveEngine(p.values) } : { error: p.error };
};

function Field({ label, value, onChange, testID }: { label: string; value: string; onChange: (v: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={onChange} keyboardType="numbers-and-punctuation" testID={testID} />
    </View>
  );
}

export default function EngineLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const set = (k: Key) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EngineResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;

  return (
    <Screen title="IC engine performance" subtitle="An engine on a test bed: indicated and brake power, friction, efficiencies and fuel consumption." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ENGINE_EXAMPLES.map((e, i) => {
                const f = toForm(e);
                return <Chip key={e.label} label={e.label} selected={KEYS.every((k) => form[k] === f[k])} onPress={() => setForm(f)} testID={`en-example-${i}`} />;
              })}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Four-stroke" selected={form.strokes === '4'} onPress={() => set('strokes')('4')} testID="en-four" />
              <Chip label="Two-stroke" selected={form.strokes === '2'} onPress={() => set('strokes')('2')} testID="en-two" />
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="Bore D (mm)" value={form.D} onChange={set('D')} testID="en-d" />
              <Field label="Stroke L (mm)" value={form.L} onChange={set('L')} testID="en-l" />
              <Field label="Cylinders" value={form.cylinders} onChange={set('cylinders')} testID="en-n" />
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="Speed N (rpm)" value={form.N} onChange={set('N')} testID="en-speed" />
              <Field label="IMEP (bar)" value={form.imep} onChange={set('imep')} testID="en-imep" />
              <Field label="Brake torque (N·m)" value={form.T} onChange={set('T')} testID="en-t" />
            </Row>
            <Row wrap gap={space.sm}>
              <Field label="Fuel used (kg/h)" value={form.fuel} onChange={set('fuel')} testID="en-fuel" />
              <Field label="Calorific value (kJ/kg)" value={form.CV} onChange={set('CV')} testID="en-cv" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="en-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="en-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Energy balance</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Of ${sig4(r.heat)} kilowatts of heat from the fuel, ${sig4(r.BP)} reach the shaft, ${sig4(r.FP)} are lost to friction and ${sig4(r.heat - r.IP)} go to the exhaust and coolant.`}
            >
              <EnergyBalance r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="brake power (useful)" />
              <LegendItem color={c.warning} mark="■" label="friction power" />
              <LegendItem color={c.secondary} mark="■" label="heat to exhaust and coolant" />
            </Row>
            <T variant="small" testID="en-extra">
              {`Indicated thermal efficiency ${sig4(r.etaInd * 100)}%, BMEP ${sig4(r.bmep)} bar, ${sig4(r.input.cylinders * r.Vs * 1e6)} cc in all.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`en-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Indicated power is what the gas does on the pistons (from the indicator diagram’s mean effective pressure); brake power is what the shaft delivers (from the dynamometer torque). The difference is friction power, and ηm = BP/IP.'}</T>
            <T variant="small">{'A four-stroke cylinder has one power stroke every two revolutions, a two-stroke cylinder one every revolution. A lower BSFC means a more economical engine: BSFC = 3600/(η_bth × CV).'}</T>
            <T variant="caption" tone="faint">
              {'Test-bed figures at one steady speed and load. Volumetric efficiency, air–fuel ratio and the split between exhaust and coolant losses need more measurements and are not shown.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="engine" />
      </Stack>
    </Screen>
  );
}
