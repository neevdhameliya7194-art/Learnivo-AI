import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { DIFF_AMP_VT, diffAmpShare, diffAmpShow, parseDiffAmp, solveDiffAmp, type DiffAmpResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const FIELDS = [
  { key: 'vcc', label: 'VCC (V)' },
  { key: 'vee', label: 'VEE (V, typed as a positive number)' },
  { key: 'rc', label: 'RC, each side (kΩ)' },
  { key: 're', label: 'RE, shared tail resistor (kΩ)' },
  { key: 'beta', label: 'β of both transistors' },
  { key: 'v1', label: 'Input v1 (mV)' },
  { key: 'v2', label: 'Input v2 (mV)' },
] as const;
type Form = Record<(typeof FIELDS)[number]['key'], string>;

const EXAMPLES: { label: string; form: Form }[] = [
  { label: '1 mA tail', form: { vcc: '15', vee: '15', rc: '10', re: '14.3', beta: '100', v1: '2', v2: '-2' } },
  { label: 'Same noise on both', form: { vcc: '15', vee: '15', rc: '10', re: '14.3', beta: '100', v1: '10', v2: '10' } },
  { label: 'Signal too big', form: { vcc: '12', vee: '12', rc: '6.8', re: '10', beta: '150', v1: '60', v2: '0' } },
  { label: 'Saturated', form: { vcc: '10', vee: '10', rc: '12', re: '4.7', beta: '100', v1: '2', v2: '0' } },
];

const show = diffAmpShow;

function Curve({ r, width }: { r: DiffAmpResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 520));
  const h = 210;
  const left = 34;
  const right = w - 10;
  const top = 14;
  const base = 172;
  const span = Math.max(130, Math.min(Math.abs(r.vd) * 1.25, 1250));
  const sx = (v: number) => left + ((v + span) / (2 * span)) * (right - left);
  const sy = (f: number) => base - f * (base - top);
  const line = (side: 1 | -1) => Array.from({ length: 101 }, (_, i) => `${i ? 'L' : 'M'}${sx(-span + (2 * span * i) / 100).toFixed(1)} ${sy(diffAmpShare(side * (-span + (2 * span * i) / 100))).toFixed(1)}`).join('');
  const f1 = diffAmpShare(r.vd);
  return (
    <Svg width={w} height={h}>
      <G>
        <Rect x={sx(-DIFF_AMP_VT)} y={top} width={sx(DIFF_AMP_VT) - sx(-DIFF_AMP_VT)} height={base - top} fill={c.accent} fillOpacity={0.12} />
        <Line x1={left} y1={base} x2={right} y2={base} stroke={c.textMuted} />
        <Line x1={left} y1={top} x2={left} y2={base} stroke={c.textMuted} />
        <Line x1={sx(0)} y1={top} x2={sx(0)} y2={base} stroke={c.textFaint} strokeDasharray="2,3" />
        <Path d={line(1)} stroke={c.accent} strokeWidth={2.2} fill="none" />
        <Path d={line(-1)} stroke={c.secondary} strokeWidth={2.2} strokeDasharray="6,3" fill="none" />
        <Line x1={sx(r.vd)} y1={top} x2={sx(r.vd)} y2={base} stroke={c.warning} strokeWidth={1.4} />
        <Circle cx={sx(r.vd)} cy={sy(f1)} r={4.5} fill={c.accent} />
        <Circle cx={sx(r.vd)} cy={sy(1 - f1)} r={4.5} fill={c.secondary} />
        {[
          { v: 0, t: '0' },
          { v: 0.5, t: 'I/2' },
          { v: 1, t: 'I' },
        ].map((k) => (
          <SvgText key={k.t} x={left - 5} y={sy(k.v) + 4} fontSize={10} textAnchor="end" fill={c.text}>
            {k.t}
          </SvgText>
        ))}
        {[-span, 0, span].map((v, i) => (
          <SvgText key={i} x={sx(v)} y={base + 14} fontSize={10} textAnchor={i === 0 ? 'start' : i === 1 ? 'middle' : 'end'} fill={c.text}>
            {show(v)}
          </SvgText>
        ))}
        <SvgText x={(left + right) / 2} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
          v1 − v2 (mV)
        </SvgText>
      </G>
    </Svg>
  );
}

export default function DiffAmpLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(EXAMPLES[0]!.form);
  const [width, setWidth] = useState(320);
  const parsed = parseDiffAmp(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DiffAmpResult>(() => solveDiffAmp(parseDiffAmp(EXAMPLES[0]!.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDiffAmp(parsed.values));
  const r = last;
  const share = diffAmpShare(r.vd);

  return (
    <Screen title="Differential amplifier: gain and CMRR" subtitle="Two matched transistors share one tail current: they amplify the difference between two inputs and ignore what is common to both." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip key={ex.label} label={ex.label} selected={FIELDS.every((f) => form[f.key] === ex.form[f.key])} onPress={() => setForm(ex.form)} testID={`da-example-${i}`} />
              ))}
            </Row>
            {FIELDS.map((f) => (
              <Input key={f.key} label={f.label} value={form[f.key]} onChangeText={(t) => setForm({ ...form, [f.key]: t })} autoCorrect={false} testID={`da-${f.key}`} />
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="da-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="da-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="da-out">
              {!r.active
                ? 'The gains below do not apply until both transistors are active.'
                : r.small
                  ? `Output at the second collector: ${show(r.vo)} mV (${show(r.voD)} mV from the difference, ${show(r.voC)} mV from the common part). Differential input resistance ${show(r.rin)} kΩ.`
                  : `The difference of ${show(r.vd)} mV is not small beside 26 mV, so the straight-line gain does not hold: transistor 1 already takes ${show(share * 100)}% of the tail current.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Share of the tail current against the input difference. At ${show(r.vd)} mV transistor 1 takes ${show(share * 100)}% and transistor 2 takes ${show((1 - share) * 100)}%.`}
            >
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="—" label="Current in transistor 1" />
              <LegendItem color={c.secondary} mark="- -" label="Current in transistor 2" />
              <LegendItem color={c.warning} mark="|" label="Your input" />
              <LegendItem color={c.accent} mark="■" label="Nearly straight: within ±26 mV" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <View testID="da-steps">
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
              {'re = 26 mV / IE,  IE = I/2\nAd = RC / (2re)      (one output)\nAc = RC / (2RE + re) (one output)\nCMRR = Ad/Ac = RE/re + ½'}
            </T>
            <T variant="small">
              {'Try changing RE: the tail current falls as RE grows, re rises with it, and the CMRR does not move. With a plain resistor only a larger VEE helps. That is why real circuits, including the first stage of every op-amp, replace RE by a current source with a very large resistance.'}
            </T>
            <T variant="caption" tone="faint">
              {'Matched npn transistors at room temperature (26 mV), VBE = 0.7 V, IC ≈ IE, and no output resistance, source resistance or load. Mismatch between real transistors lowers the CMRR. The curve shows the current shared between the two sides for a steady tail current.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="diffamp" />
      </Stack>
    </Screen>
  );
}
