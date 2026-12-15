import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polyline, Text as SvgText } from 'react-native-svg';
import { ODE2_EXAMPLES, parseOde2, sig4, solveOde2, type Ode2Result } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** y(x) from the formula as a line, with Runge–Kutta values as dots on top. */
function Plot({ r, width }: { r: Ode2Result; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const h = 220;
  const left = 46;
  const right = 10;
  const top = 10;
  const bottom = 26;
  const ys = r.curve.map((p) => p.y);
  let lo = Math.min(0, ...ys);
  let hi = Math.max(0, ...ys);
  if (hi - lo < 1e-9) {
    hi += 1;
    lo -= 1;
  }
  const px = (x: number) => left + ((w - left - right) * x) / r.input.xEnd;
  const py = (y: number) => top + ((h - top - bottom) * (hi - y)) / (hi - lo);
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={py(0)} x2={w - right} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
      <Line x1={left} y1={top} x2={left} y2={h - bottom} stroke={c.textMuted} strokeWidth={1} />
      <SvgText x={left - 4} y={top + 8} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(hi)}
      </SvgText>
      <SvgText x={left - 4} y={h - bottom} fontSize={10} textAnchor="end" fill={c.text}>
        {sig4(lo)}
      </SvgText>
      <SvgText x={left} y={h - 8} fontSize={10} textAnchor="middle" fill={c.text}>
        0
      </SvgText>
      <SvgText x={w - right} y={h - 8} fontSize={10} textAnchor="end" fill={c.text}>
        {`x = ${sig4(r.input.xEnd)}`}
      </SvgText>
      <Polyline points={r.curve.map((p) => `${px(p.x)},${py(p.y)}`).join(' ')} fill="none" stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
      <G>
        {r.rk4.map((p, i) => (
          <Circle key={i} cx={px(p.x)} cy={py(p.y)} r={3} fill={c.secondary} />
        ))}
      </G>
    </Svg>
  );
}

type Form = { a: string; b: string; c: string; f: string; y0: string; v0: string; xEnd: string };
const first: Form = { ...ODE2_EXAMPLES[0] };

const solve = (f: Form) => {
  const p = parseOde2(f.a, f.b, f.c, f.f, f.y0, f.v0, f.xEnd);
  return p.values ? { r: solveOde2(p.values) } : { error: p.error };
};

export default function Ode2Lab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Ode2Result>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const same = (e: (typeof ODE2_EXAMPLES)[number]) => (Object.keys(first) as (keyof Form)[]).every((k) => form[k] === e[k]);

  return (
    <Screen title="ODEs with constant coefficients" subtitle="a y″ + b y′ + c y = f(x): the complementary function from the auxiliary equation, the particular integral by the 1/f(D) rules, and the curve from initial values." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ODE2_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={same(e)} onPress={() => setForm({ a: e.a, b: e.b, c: e.c, f: e.f, y0: e.y0, v0: e.v0, xEnd: e.xEnd })} testID={`od-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="a (y″)" value={form.a} onChangeText={set('a')} keyboardType="numbers-and-punctuation" testID="od-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="b (y′)" value={form.b} onChangeText={set('b')} keyboardType="numbers-and-punctuation" testID="od-b" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="c (y)" value={form.c} onChangeText={set('c')} keyboardType="numbers-and-punctuation" testID="od-c" />
              </View>
            </Row>
            <Input label="f(x): numbers, x, x^2, e^(kx), sin(wx), cos(wx)" value={form.f} onChangeText={set('f')} autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="od-f" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="y(0)" value={form.y0} onChangeText={set('y0')} keyboardType="numbers-and-punctuation" testID="od-y0" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="y′(0)" value={form.v0} onChangeText={set('v0')} keyboardType="numbers-and-punctuation" testID="od-v0" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Plot to x" value={form.xEnd} onChangeText={set('xEnd')} keyboardType="numbers-and-punctuation" testID="od-xend" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="od-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Leave y(0) and y′(0) empty for the general solution only.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="od-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <T variant="smallStrong">1. Auxiliary equation</T>
            <T variant="small" testID="od-aux">{`${r.auxText}. ${r.rootsText}`}</T>
            <T variant="smallStrong">2. Complementary function</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="od-cf">
              {`y_c = ${r.cfText}`}
            </T>
            <T variant="smallStrong">3. Particular integral</T>
            {r.piSteps.length ? (
              r.piSteps.map((x, i) => (
                <T key={i} variant="small" testID={`od-pi-${i}`}>
                  {x}
                </T>
              ))
            ) : (
              <T variant="small">The right side is 0, so there is no particular integral.</T>
            )}
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="od-pi">
              {`y_p = ${r.piText}`}
            </T>
            <T variant="smallStrong">4. General solution</T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="od-general">
              {r.general}
            </T>
            {r.solution ? (
              <>
                <T variant="smallStrong">5. Constants from y(0) and y′(0)</T>
                <T variant="small" testID="od-constants">{`C₁ = ${sig4(r.c1!)}, C₂ = ${sig4(r.c2!)}`}</T>
              </>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The solution curve</T>
            {r.solution ? (
              <>
                <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`y from x = 0 to ${sig4(r.input.xEnd)}, ending at y = ${sig4(r.yEnd!)}.`}>
                  <Plot r={r} width={width} />
                </View>
                <Row wrap gap={space.md}>
                  <LegendItem color={c.accent} mark="━" label="the formula" />
                  <LegendItem color={c.secondary} mark="●" label="Runge–Kutta, 2000 steps" />
                </Row>
                <T variant="small" testID="od-rk">{`Largest gap between the formula and Runge–Kutta: ${r.maxRkError! < 1e-6 ? 'less than one part in a million' : sig4(r.maxRkError!)}.`}</T>
              </>
            ) : (
              <T variant="small" testID="od-nocurve">
                Give y(0) and y′(0) to fix C₁ and C₂ and draw the curve.
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Roots m₁ ≠ m₂: C₁e^(m₁x) + C₂e^(m₂x). Equal roots m: (C₁ + C₂x)e^(mx). Complex α ± βi: e^(αx)(C₁cos βx + C₂sin βx).'}</T>
            <T variant="small">{'1/f(D) e^(kx) = e^(kx)/f(k); for sin and cos put D² = −w². When that makes the bottom zero, multiply by x and differentiate the bottom (resonance: the answer grows like x·cos wx).'}</T>
            <T variant="small">{'The constants come last: from y(0) and y′(0) applied to the whole solution, not to the complementary function alone.'}</T>
            <T variant="caption" tone="faint">
              {'Right sides here are sums of constants, x, x², e^(kx), sin(wx) and cos(wx); products such as x·e^(x) or e^(x)·sin(x) are not handled. Numbers are shown to 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ode2" />
      </Stack>
    </Screen>
  );
}
