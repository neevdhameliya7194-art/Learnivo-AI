import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { RECIP_PUMP, parseRecipPump, recipPumpShow, solveRecipPump, type RecipPumpResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const FIELDS = [
  { key: 'bore', label: 'Piston diameter (mm)' },
  { key: 'stroke', label: 'Stroke (mm)' },
  { key: 'rpm', label: 'Speed (rev/min)' },
  { key: 'hs', label: 'Suction lift (m)' },
  { key: 'hd', label: 'Delivery lift (m)' },
  { key: 'ls', label: 'Suction pipe length (m)' },
  { key: 'ds', label: 'Suction pipe diameter (mm)' },
  { key: 'f', label: 'Friction coefficient f, in 4flv²/(2gd)' },
  { key: 'actual', label: 'Measured discharge (L/s), if known' },
] as const;
type Form = Record<(typeof FIELDS)[number]['key'], string>;

const EXAMPLES: { label: string; double: boolean; form: Form }[] = [
  { label: 'Safe speed', double: false, form: { bore: '200', stroke: '400', rpm: '25', hs: '3', hd: '20', ls: '6', ds: '100', f: '0.01', actual: '5' } },
  { label: 'Too fast', double: false, form: { bore: '200', stroke: '400', rpm: '40', hs: '3', hd: '20', ls: '6', ds: '100', f: '0.01', actual: '' } },
  { label: 'Double-acting', double: true, form: { bore: '150', stroke: '300', rpm: '40', hs: '2', hd: '30', ls: '5', ds: '100', f: '0.01', actual: '6.8' } },
  { label: 'Rough, long pipe', double: false, form: { bore: '100', stroke: '200', rpm: '40', hs: '2', hd: '15', ls: '10', ds: '50', f: '0.09', actual: '' } },
];
const show = recipPumpShow;

function SuctionChart({ r, width }: { r: RecipPumpResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 520));
  const left = 40;
  const right = w - 12;
  const top = 14;
  const base = 190;
  const { atm, separation } = RECIP_PUMP;
  const hs = r.suction.map((p) => p.h);
  const lo = Math.min(0, ...hs);
  const hi = Math.max(atm + 1, ...hs);
  const sx = (x: number) => left + x * (right - left);
  const sy = (h: number) => base - ((h - lo) / (hi - lo)) * (base - top);
  const level = atm - r.input.hs;
  return (
    <Svg width={w} height={base + 34}>
      <G>
        <Rect x={left} y={sy(separation)} width={right - left} height={base - sy(separation)} fill={c.danger} fillOpacity={0.12} />
        <Line x1={left} y1={top} x2={left} y2={base} stroke={c.textMuted} />
        <Line x1={left} y1={base} x2={right} y2={base} stroke={c.textMuted} />
        <Line x1={left} y1={sy(atm)} x2={right} y2={sy(atm)} stroke={c.secondary} strokeWidth={1.4} strokeDasharray="6,3" />
        <Line x1={left} y1={sy(level)} x2={right} y2={sy(level)} stroke={c.textMuted} strokeWidth={1.2} strokeDasharray="2,3" />
        <Line x1={left} y1={sy(separation)} x2={right} y2={sy(separation)} stroke={c.danger} strokeWidth={1.4} />
        <Path d={r.suction.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)} ${sy(p.h).toFixed(1)}`).join('')} stroke={c.accent} strokeWidth={2.4} fill="none" />
        <Circle cx={sx(r.lowestAt)} cy={sy(r.lowest)} r={4.5} fill={c.warning} />
        {[atm, separation, ...(lo < 0 ? [0] : []), ...(lo < -3 ? [lo] : [])].map((v) => (
          <SvgText key={v} x={left - 5} y={sy(v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {show(Number(v.toPrecision(3)))}
          </SvgText>
        ))}
        {[0, 50, 100].map((v) => (
          <SvgText key={v} x={sx(v / 100)} y={base + 14} fontSize={10} textAnchor={v === 100 ? 'end' : 'middle'} fill={c.text}>
            {`${v}%`}
          </SvgText>
        ))}
        <SvgText x={(left + right) / 2} y={base + 28} fontSize={10} textAnchor="middle" fill={c.text}>
          Suction stroke done
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RecipPumpLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [form, setForm] = useState<Form>(e0.form);
  const [double, setDouble] = useState(e0.double);
  const [width, setWidth] = useState(320);
  const parsed = parseRecipPump(form, double);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RecipPumpResult>(() => solveRecipPump(parseRecipPump(e0.form, e0.double).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRecipPump(parsed.values));
  const r = last;

  return (
    <Screen title="Reciprocating pump" subtitle="A piston draws water in and pushes it out. Run it too fast and the water in the suction pipe cannot keep up." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={double === ex.double && FIELDS.every((f) => form[f.key] === ex.form[f.key])}
                  onPress={() => {
                    setForm(ex.form);
                    setDouble(ex.double);
                  }}
                  testID={`rp-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Single-acting" selected={!double} onPress={() => setDouble(false)} testID="rp-single" />
              <Chip label="Double-acting" selected={double} onPress={() => setDouble(true)} testID="rp-double" />
            </Row>
            {FIELDS.map((f) => (
              <Input key={f.key} label={f.label} value={form[f.key]} onChangeText={(t) => setForm({ ...form, [f.key]: t })} autoCorrect={false} testID={`rp-${f.key}`} />
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rp-low">
              {`Lowest pressure head in the cylinder ${show(r.lowest)} m absolute; water starts to vaporise and separate at about ${RECIP_PUMP.separation} m.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Absolute pressure head in the cylinder during the suction stroke, in metres of water. It is lowest, ${show(r.lowest)} m, ${show(r.lowestAt * 100)}% of the way through the stroke, and ${show(r.suction[r.suction.length - 1]!.h)} m at the end.`}
            >
              <SuctionChart r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Pressure head in the cylinder (m)" />
              <LegendItem color={c.secondary} mark="- -" label="Atmosphere, 10.3 m" />
              <LegendItem color={c.textMuted} mark="···" label="Atmosphere less the lift" />
              <LegendItem color={c.danger} mark="■" label="Separation, below 2.5 m" />
              <LegendItem color={c.warning} mark="●" label="Lowest point" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <View testID="rp-steps">
              <Stack gap={space.xs}>
                {r.steps.map((x, i) => (
                  <T key={i} variant="small">{`${i + 1}. ${x}`}</T>
                ))}
              </Stack>
            </View>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'Q = ALN/60  (double-acting: 2ALN/60)\nslip = Q theoretical − Q measured\nha = (l/g)(A/a) ω² r cos θ\nhf = 4flv²/(2gd),  v = (A/a) ω r sin θ'}
            </T>
            <T variant="small">{'The discharge depends on the speed and the cylinder, not on the lift. That is the opposite of a centrifugal pump, and it is why this pump suits small flows at high pressure.'}</T>
            <T variant="small">{'The water in the suction pipe is speeded up at the start of every stroke, and that takes pressure. An air vessel close to the cylinder leaves only a short length of water to accelerate, so the pump can run faster.'}</T>
            <T variant="caption" tone="faint">
              {'Simple harmonic motion (a long connecting rod), cold water, no air vessel on the suction side, no valve losses, and the piston rod ignored. The delivery pipe is taken to have an air vessel close to the pump, so its flow is steady and its friction is left out. Once the water separates, the figures for discharge and power no longer hold.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="recippump" />
      </Stack>
    </Screen>
  );
}
