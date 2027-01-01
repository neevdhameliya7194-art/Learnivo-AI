import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { f4, parseEye, solveEye, type EyeInput, type EyeResult, type EyeStage } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Form = { h: string; bits: string; taps: EyeInput['taps'] };

const EXAMPLES: { label: string; f: Form }[] = [
  { label: 'Mild echo', f: { h: '0.2 1 −0.3', bits: '1011001', taps: 3 } },
  { label: 'Eye shut', f: { h: '1 0.7 0.5', bits: '1101001100', taps: 7 } },
  { label: 'Long tail', f: { h: '1 0.4 0.2 0.1', bits: '10110010', taps: 5 } },
  { label: 'Clean channel', f: { h: '1', bits: '10110', taps: 0 } },
];

/** Many patterns drawn on top of each other. Between the sampling instants the line is only a smooth join. */
function Eye({ s, width }: { s: EyeStage; width: number }) {
  const { c } = useTheme();
  const height = 210;
  const [top, bottom] = [14, height - 30];
  const peak = Math.max(...s.traces.flatMap((t) => t.y.map(Math.abs)));
  const mid = (top + bottom) / 2;
  const y = (v: number) => mid - (v / peak) * ((bottom - top) / 2);
  const xs = [14, width / 2, width - 14];
  const curve = (t: EyeStage['traces'][number]) =>
    `M${xs[0]},${y(t.y[0])}` + [0, 1].map((k) => `C${(xs[k]! + xs[k + 1]!) / 2},${y(t.y[k]!)} ${(xs[k]! + xs[k + 1]!) / 2},${y(t.y[k + 1]!)} ${xs[k + 1]},${y(t.y[k + 1]!)}`).join('');
  // Equal lines are drawn once.
  const seen = new Map(s.traces.map((t) => [`${curve(t)}${t.plus}`, t]));
  return (
    <Svg width={width} height={height}>
      {[...seen.entries()].map(([k, t]) => (
        <Path key={k} d={curve(t)} stroke={t.plus ? c.accent : c.secondary} strokeWidth={1.4} strokeOpacity={0.6} strokeDasharray={t.plus ? undefined : '5 3'} fill="none" />
      ))}
      <Line x1={xs[0]} y1={mid} x2={xs[2]} y2={mid} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={xs[1]} y1={top} x2={xs[1]} y2={bottom + 6} stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
      {s.open ? <Line x1={xs[1]} y1={y(s.margin)} x2={xs[1]} y2={y(-s.margin)} stroke={c.warning} strokeWidth={5} /> : null}
      <SvgText x={xs[1]} y={height - 8} textAnchor="middle" fontSize={12} fill={c.text}>
        moment of decision
      </SvgText>
    </Svg>
  );
}

/** The answer to one single +1, as bars. */
function Pulse({ s, width }: { s: EyeStage; width: number }) {
  const { c } = useTheme();
  const step = Math.min(56, (width - 8) / s.h.length);
  const peak = Math.max(...s.h.map(Math.abs));
  const [zero, high] = [70, 44];
  return (
    <Svg width={width} height={140}>
      {s.h.map((v, i) => {
        const size = (Math.abs(v) / peak) * high;
        const x = 4 + i * step;
        const color = i === s.main ? c.accent : c.danger;
        return (
          <G key={i}>
            <Rect x={x + 3} y={v >= 0 ? zero - size : zero} width={step - 6} height={Math.max(size, 1)} fill={color} fillOpacity={0.35} stroke={color} strokeWidth={1.2} />
            <SvgText x={x + step / 2} y={v >= 0 ? zero - size - 5 : zero + size + 13} textAnchor="middle" fontSize={step < 34 ? 9 : 11} fill={c.text}>
              {step < 34 ? String(Number(v.toFixed(2))).replace('-', '−') : String(Number(v.toFixed(3))).replace('-', '−')}
            </SvgText>
            <SvgText x={x + step / 2} y={134} textAnchor="middle" fontSize={11} fill={c.text}>
              {i === s.main ? '0' : i > s.main ? `+${i - s.main}` : `−${s.main - i}`}
            </SvgText>
          </G>
        );
      })}
      <Line x1={4} y1={zero} x2={4 + step * s.h.length} y2={zero} stroke={c.textMuted} strokeWidth={1} />
    </Svg>
  );
}

export default function EyeLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Form>(EXAMPLES[0]!.f);
  const [after, setAfter] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseEye(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EyeResult>(() => solveEye(parseEye(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEye(parsed.values));
  const r = last;
  const s = after && r.after ? r.after : r.before;

  return (
    <Screen title="Eye diagram" subtitle="How far do neighbouring symbols blur each other?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip key={x.label} label={x.label} selected={JSON.stringify(x.f) === JSON.stringify(f)} onPress={() => setF(x.f)} testID={`ey-example-${i}`} />
              ))}
            </Row>
            <Input label="Channel: what one single +1 becomes" value={f.h} onChangeText={(h) => setF({ ...f, h })} autoCorrect={false} testID="ey-h" />
            <Input label="Bits to send (1 is sent as +1, 0 as −1)" value={f.bits} onChangeText={(bits) => setF({ ...f, bits })} keyboardType="number-pad" testID="ey-bits" />
            <T variant="small" tone="muted">
              Equaliser
            </T>
            <Row wrap gap={space.xs}>
              {([0, 3, 5, 7] as const).map((n) => (
                <Chip key={n} label={n ? `${n} taps` : 'None'} selected={f.taps === n} onPress={() => setF({ ...f, taps: n })} testID={`ey-taps-${n}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ey-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ey-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.after ? (
              <Row wrap gap={space.xs}>
                <Chip label="Before the equaliser" selected={!after} onPress={() => setAfter(false)} testID="ey-before" />
                <Chip label="After it" selected={after} onPress={() => setAfter(true)} testID="ey-after" />
              </Row>
            ) : null}
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              testID="ey-eye"
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Eye diagram ${s === r.after ? 'after' : 'before'} the equaliser. ${s.open ? `The eye is open by ${f4(2 * s.margin)} at the moment of decision.` : 'The eye is shut.'}`}
            >
              <Eye s={s} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="a 1 is decided" />
              <LegendItem color={c.secondary} mark="0" label="a 0 is decided (dashed)" />
              <LegendItem color={c.warning} mark="↕" label="opening that is always left" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One single +1 arrives as</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Values from ${s.main} symbols before the decision: ${s.h.map(f4).join(', ')}.`}>
              <Pulse s={s} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="0" label="the symbol itself" />
              <LegendItem color={c.danger} mark="±" label="blur on symbols before and after" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Your bits</T>
            <MonoTable
              label="Every bit, the sample that arrives and the bit that is read"
              testID="ey-table"
              header={r.after ? ['sent', 'sample', 'read', 'equalised', 'read'] : ['sent', 'sample', 'read']}
              rows={r.input.bits.map((b, i) => [
                String(b),
                f4(r.before.samples[i]!),
                `${r.before.decided[i]}${r.before.decided[i] === b ? '' : ' ✗'}`,
                ...(r.after ? [f4(r.after.samples[i]!), `${r.after.decided[i]}${r.after.decided[i] === b ? '' : ' ✗'}`] : []),
              ])}
            />
            <T variant="small" testID="ey-errors">
              {`Wrong bits: ${r.before.errors}${r.after ? ` before the equaliser, ${r.after.errors} after it` : ''}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="ey-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Intersymbol interference is not noise. It comes from the signal itself, so sending with more power does not help: the blur grows as well.</T>
            <T variant="small">Peak distortion compares all the blur with the main value. Below 1 the eye is open and, without noise, no bit can be read wrongly.</T>
            <T variant="small">A zero-forcing equaliser makes the nearest neighbours exactly 0. Values farther away can remain, and noise grows by the sum of the squared taps.</T>
            <T variant="caption" tone="faint">
              The lab works with one sample for each symbol and no noise. Lines between the sampling instants are only smooth joins, not the true waveform. Nothing is sent before the first bit or after the last one. If the eye was shut at the start, more taps do not always help.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="eyeisi" />
      </Stack>
    </Screen>
  );
}
