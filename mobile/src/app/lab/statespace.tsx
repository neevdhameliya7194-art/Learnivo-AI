import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseStateSpace, sig4, solveStateSpace, type StateSpaceResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  a: string;
  b: string;
  c: string;
}

const EXAMPLES: Example[] = [
  { label: 'Canonical form', a: '0 1; -2 -3', b: '0; 1', c: '1 0' },
  { label: 'Uncontrollable', a: '-1 0; 0 -2', b: '1; 0', c: '1 1' },
  { label: 'Unobservable', a: '0 1; -2 -3', b: '0; 1', c: '1 1' },
  { label: 'Third order', a: '0 1 0; 0 0 1; -6 -11 -6', b: '0; 0; 1', c: '1 0 0' },
];

/** Poles (×) and zeros (○) of G(s) on the s-plane; the left half-plane is shaded. */
function SPlane({ r, width }: { r: StateSpaceResult; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const pts = [...r.poles, ...r.zeros];
  const reach = Math.max(1, ...pts.map((p) => Math.abs(p.re)), ...pts.map((p) => Math.abs(p.im))) * 1.25;
  const cx = width / 2;
  const cy = h / 2;
  const scale = Math.min(width / 2 - 16, h / 2 - 16) / reach;
  const X = (re: number) => cx + re * scale;
  const Y = (im: number) => cy - im * scale;
  const tick = Number(sig4(reach / 1.25));
  return (
    <Svg width={width} height={h}>
      <G>
        <Rect x={0} y={0} width={cx} height={h} fill={c.accent} fillOpacity={0.08} />
        <Line x1={0} y1={cy} x2={width} y2={cy} stroke={c.textMuted} strokeWidth={1} />
        <Line x1={cx} y1={0} x2={cx} y2={h} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={width - 6} y={cy - 6} fontSize={11} fill={c.text} textAnchor="end">
          Re
        </SvgText>
        <SvgText x={cx + 6} y={12} fontSize={11} fill={c.text}>
          jω
        </SvgText>
        <SvgText x={X(-tick)} y={cy + 24} fontSize={10} fill={c.text} textAnchor="middle">
          {sig4(-tick)}
        </SvgText>
        <SvgText x={X(tick)} y={cy + 24} fontSize={10} fill={c.text} textAnchor="middle">
          {sig4(tick)}
        </SvgText>
        <Line x1={X(-tick)} y1={cy - 4} x2={X(-tick)} y2={cy + 4} stroke={c.textMuted} />
        <Line x1={X(tick)} y1={cy - 4} x2={X(tick)} y2={cy + 4} stroke={c.textMuted} />
        {r.zeros.map((z, i) => (
          <Circle key={`z${i}`} cx={X(z.re)} cy={Y(z.im)} r={8} fill="none" stroke={c.secondary} strokeWidth={2.5} />
        ))}
        {r.poles.map((p, i) => {
          const hidden = r.cancelled.some((q) => q.re === p.re && q.im === p.im);
          const col = hidden ? c.warning : p.re > 1e-6 ? c.danger : c.text;
          return (
            <G key={`p${i}`}>
              <Line x1={X(p.re) - 6} y1={Y(p.im) - 6} x2={X(p.re) + 6} y2={Y(p.im) + 6} stroke={col} strokeWidth={2.5} />
              <Line x1={X(p.re) - 6} y1={Y(p.im) + 6} x2={X(p.re) + 6} y2={Y(p.im) - 6} stroke={col} strokeWidth={2.5} />
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function StateSpaceLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [cm, setC] = useState(e0.c);
  const [width, setWidth] = useState(320);
  const parsed = parseStateSpace(a, b, cm);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StateSpaceResult>(() => solveStateSpace(parseStateSpace(e0.a, e0.b, e0.c).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStateSpace(parsed.values));
  const r = last;
  const apply = (e: Example) => {
    setA(e.a);
    setB(e.b);
    setC(e.c);
  };
  const names = r.n === 2 ? ['B', 'AB'] : ['B', 'AB', 'A²B'];
  const onames = r.n === 2 ? ['C', 'CA'] : ['C', 'CA', 'CA²'];

  return (
    <Screen title="State space" subtitle="ẋ = Ax + Bu, y = Cx: test controllability and observability, find the transfer function, and see the poles and zeros." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={a === e.a && b === e.b && cm === e.c} onPress={() => apply(e)} testID={`ss-example-${i}`} />
              ))}
            </Row>
            <Input label="A (2 × 2 or 3 × 3, rows separated by ;)" value={a} onChangeText={setA} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ss-a" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="B (column)" value={b} onChangeText={setB} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ss-b" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="C (row)" value={cm} onChangeText={setC} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ss-c" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ss-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ss-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="ss-g">
              {r.gText}
            </T>
            <MonoTable label="Controllability matrix Qc, one column per product" header={names} rows={r.qc.map((row) => row.map(sig4))} testID="ss-qc" />
            <MonoTable label="Observability matrix Qo, one row per product" header={['Row', ...Array.from({ length: r.n }, (_, i) => `x${i + 1}`)]} rows={r.qo.map((row, i) => [onames[i]!, ...row.map(sig4)])} testID="ss-qo" />
            <Stack gap={space.xs} testID="ss-steps">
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
            <T variant="h3">Poles and zeros of G(s)</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`s-plane. ${r.steps[2]} ${r.steps[3]}`}
            >
              <SPlane r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.text} mark="×" label="Pole" />
              <LegendItem color={c.secondary} mark="○" label="Zero" />
              <LegendItem color={c.warning} mark="×" label="Pole a zero cancels" />
              <LegendItem color={c.danger} mark="×" label="Right half-plane pole" />
            </Row>
            <T variant="caption" tone="muted">
              The shaded left half-plane is where poles of a stable system lie.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Kalman tests: controllable when Qc = [B AB … Aⁿ⁻¹B] has rank n; observable when Qo = [C; CA; …; CAⁿ⁻¹] has rank n. With one input and output, rank n means det ≠ 0.'}</T>
            <T variant="small">{'G(s) = C(sI − A)⁻¹B = C·adj(sI − A)·B ÷ det(sI − A). The poles of G are eigenvalues of A, but an uncontrollable or unobservable mode cancels with a zero and disappears from G(s).'}</T>
            <T variant="small">{'So a transfer function can look stable while a hidden internal mode is not: internal stability needs every eigenvalue of A in the left half-plane.'}</T>
            <T variant="caption" tone="faint">
              {'One input, one output, order 2 or 3, no D term. Poles and zeros are found numerically and shown to 4 significant figures; ranks use a small tolerance, so nearly dependent columns may count as dependent.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="statespace" />
      </Stack>
    </Screen>
  );
}
