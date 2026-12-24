import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { parseShearSec, shearSecShow, shearSecStrips, solveShearSec, type ShearSecKind, type ShearSecResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Form = Record<'v' | 'd' | 'b' | 'tf' | 'tw' | 'y', string>;
const KINDS: { kind: ShearSecKind; label: string }[] = [
  { kind: 'rect', label: 'Rectangle' },
  { kind: 'circle', label: 'Circle' },
  { kind: 'i', label: 'I-section' },
  { kind: 't', label: 'T-section' },
];
const EXAMPLES: { label: string; kind: ShearSecKind; form: Form }[] = [
  { label: 'Rolled I-beam', kind: 'i', form: { v: '200', d: '400', b: '180', tf: '16', tw: '10', y: '100' } },
  { label: 'Timber beam', kind: 'rect', form: { v: '60', d: '300', b: '200', tf: '16', tw: '10', y: '75' } },
  { label: 'Round bar', kind: 'circle', form: { v: '50', d: '200', b: '150', tf: '16', tw: '10', y: '50' } },
  { label: 'T-section', kind: 't', form: { v: '50', d: '200', b: '150', tf: '30', tw: '25', y: '30' } },
];
const show = shearSecShow;

function Diagram({ r, width }: { r: ShearSecResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(270, Math.min(width, 520));
  const top = 20;
  const h = 200;
  const p = r.input;
  const broad = p.kind === 'circle' ? p.d : p.b;
  const scale = Math.min(h / p.d, (w * 0.4) / broad);
  const H = p.d * scale;
  const cx = w * 0.23;
  const x0 = w * 0.5;
  const sy = (y: number) => top + y * scale;
  const sx = (t: number) => x0 + (t / r.max.tau) * (w - x0 - 14);
  const curve = `M${x0} ${top}${r.profile.map((q) => `L${sx(q.tau).toFixed(1)} ${sy(q.y).toFixed(1)}`).join('')}L${x0} ${top + H}Z`;
  return (
    <Svg width={w} height={top + H + 34}>
      <G>
        {p.kind === 'circle' ? (
          <Circle cx={cx} cy={top + H / 2} r={H / 2} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={1.6} />
        ) : (
          shearSecStrips(p).map((k, i) => <Rect key={i} x={cx - (k.width * scale) / 2} y={sy(k.top)} width={k.width * scale} height={(k.bottom - k.top) * scale} fill={c.secondary} fillOpacity={0.2} stroke={c.secondary} strokeWidth={1.4} />)
        )}
        <Path d={curve} fill={c.accent} fillOpacity={0.22} stroke={c.accent} strokeWidth={2} />
        <Line x1={x0} y1={top} x2={x0} y2={top + H} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={4} y1={sy(r.na)} x2={w - 6} y2={sy(r.na)} stroke={c.text} strokeDasharray="7,3,2,3" />
        <Line x1={4} y1={sy(p.y)} x2={w - 6} y2={sy(p.y)} stroke={c.warning} strokeWidth={1.6} strokeDasharray="4,3" />
        <Circle cx={sx(r.at.tau)} cy={sy(p.y)} r={4.5} fill={c.warning} />
        <SvgText x={cx} y={12} fontSize={10} textAnchor="middle" fill={c.text}>
          Section
        </SvgText>
        <SvgText x={(x0 + w) / 2} y={12} fontSize={10} textAnchor="middle" fill={c.text}>
          Shear stress (N/mm²)
        </SvgText>
        <SvgText x={x0} y={top + H + 16} fontSize={10} textAnchor="middle" fill={c.text}>
          0
        </SvgText>
        <SvgText x={w - 14} y={top + H + 16} fontSize={10} textAnchor="end" fill={c.text}>
          {show(r.max.tau)}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function ShearSecLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [kind, setKind] = useState<ShearSecKind>(e0.kind);
  const [form, setForm] = useState<Form>(e0.form);
  const [width, setWidth] = useState(320);
  const parsed = parseShearSec(kind, form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ShearSecResult>(() => solveShearSec(parseShearSec(e0.kind, e0.form).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveShearSec(parsed.values));
  const r = last;
  const flanged = kind === 'i' || kind === 't';
  const fields: { key: keyof Form; label: string }[] = [
    { key: 'v', label: 'Shear force V (kN)' },
    { key: 'd', label: kind === 'circle' ? 'Diameter (mm)' : 'Overall depth (mm)' },
    ...(kind === 'circle' ? [] : [{ key: 'b' as const, label: flanged ? 'Flange width (mm)' : 'Width (mm)' }]),
    ...(flanged ? [{ key: 'tf' as const, label: 'Flange thickness (mm)' }, { key: 'tw' as const, label: 'Web thickness (mm)' }] : []),
    { key: 'y', label: 'Level to look at, down from the top (mm)' },
  ];

  return (
    <Screen title="Shear stress in beams" subtitle="A shear force is not spread evenly over a beam section: the stress is zero at the top and bottom and largest near the middle." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((ex, i) => (
                <Chip
                  key={ex.label}
                  label={ex.label}
                  selected={kind === ex.kind && fields.every((f) => form[f.key] === ex.form[f.key])}
                  onPress={() => {
                    setKind(ex.kind);
                    setForm(ex.form);
                  }}
                  testID={`sh-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">Section</T>
            <Row wrap gap={space.xs}>
              {KINDS.map((k) => (
                <Chip key={k.kind} label={k.label} selected={kind === k.kind} onPress={() => setKind(k.kind)} testID={`sh-kind-${k.kind}`} />
              ))}
            </Row>
            {fields.map((f) => (
              <Input key={f.key} label={f.label} value={form[f.key]} onChangeText={(t) => setForm({ ...form, [f.key]: t })} autoCorrect={false} testID={`sh-${f.key}`} />
            ))}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sh-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sh-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="sh-at">
              {`At ${show(r.at.y)} mm from the top the stress is ${show(r.at.tau)} N/mm².${r.webShare === undefined ? '' : ` The web carries ${show(r.webShare * 100)}% of the shear force.`}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The section beside its shear stress diagram. Zero at the top and bottom, ${show(r.max.tau)} newtons per square millimetre at ${show(r.max.y)} mm from the top.`}
            >
              <Diagram r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="Shear stress over the depth" />
              <LegendItem color={c.text} mark="-·-" label="Neutral axis" />
              <LegendItem color={c.warning} mark="- -" label="Your level" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <View testID="sh-steps">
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
              {'τ = VQ / (Ib)\nQ = area above the level × distance of its\n    centre from the neutral axis\nrectangle: 1.5 V/A    circle: 4/3 V/A'}
            </T>
            <T variant="small">{'Bending stress is largest at the top and bottom, where shear stress is zero, and shear stress is largest near the neutral axis, where bending stress is zero.'}</T>
            <T variant="small">{'Where the width changes suddenly, Q does not, so the stress jumps in the ratio of the widths. The web of an I-beam carries nearly all the shear, so designers often use V/(depth × web thickness).'}</T>
            <T variant="caption" tone="faint">
              {'Vertical shear stress averaged across the width, for a straight elastic beam loaded through its shear centre. In wide flanges this average means little: the main shear there runs sideways. The rounded corners of rolled sections are ignored.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="shearsec" />
      </Stack>
    </Screen>
  );
}
