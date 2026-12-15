import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { MREG_EXAMPLES, parseMreg, showMreg, solveMreg, type MregResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Observed y against fitted ŷ: points on the 45° line are fitted exactly; the current point shows its residual. */
function Plot({ r, index, width }: { r: MregResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const h = Math.min(w, 300);
  const pad = { l: 40, r: 12, t: 12, b: 32 };
  const all = r.rows.flatMap((x) => [x.y, x.fit]);
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  const span = hi - lo || 1;
  lo -= span * 0.08;
  hi += span * 0.08;
  const sx = (v: number) => pad.l + ((v - lo) / (hi - lo)) * (w - pad.l - pad.r);
  const sy = (v: number) => h - pad.b - ((v - lo) / (hi - lo)) * (h - pad.t - pad.b);
  const cur = r.rows[index]!;
  const ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
  return (
    <Svg width={w} height={h}>
      <Line x1={pad.l} y1={h - pad.b} x2={w - pad.r} y2={h - pad.b} stroke={c.border} strokeWidth={1} />
      <Line x1={pad.l} y1={pad.t} x2={pad.l} y2={h - pad.b} stroke={c.border} strokeWidth={1} />
      {ticks.map((t, i) => (
        <G key={i}>
          <SvgText x={sx(t)} y={h - pad.b + 13} fontSize={9} textAnchor="middle" fill={c.text}>
            {showMreg(t)}
          </SvgText>
          <SvgText x={pad.l - 4} y={sy(t) + 3} fontSize={9} textAnchor="end" fill={c.text}>
            {showMreg(t)}
          </SvgText>
        </G>
      ))}
      <SvgText x={(pad.l + w - pad.r) / 2} y={h - 4} fontSize={10} textAnchor="middle" fill={c.text}>
        fitted ŷ
      </SvgText>
      <SvgText x={10} y={pad.t + 8} fontSize={10} fill={c.text}>
        y
      </SvgText>
      <Line x1={sx(lo)} y1={sy(lo)} x2={sx(hi)} y2={sy(hi)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
      <Line x1={sx(cur.fit)} y1={sy(cur.fit)} x2={sx(cur.fit)} y2={sy(cur.y)} stroke={c.danger} strokeWidth={2.5} />
      {r.rows.map((x, i) => (
        <Circle key={i} cx={sx(x.fit)} cy={sy(x.y)} r={i === index ? 7 : 5} fill={c.accent} fillOpacity={i === index ? 0.9 : 0.35} stroke={c.accent} strokeWidth={1.5} />
      ))}
    </Svg>
  );
}

type Form = { x1: string; x2: string; y: string; at: string };
const fromExample = (i: number): Form => {
  const e = MREG_EXAMPLES[i]!;
  return { x1: e.x1, x2: e.x2, y: e.y, at: e.at };
};
const first = fromExample(0);
const solve = (f: Form) => {
  const p = parseMreg(f.x1, f.x2, f.y, f.at);
  return p.values ? { r: solveMreg(p.values) } : { error: p.error };
};

export default function MregLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MregResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const flip = (r.r1y < 0) !== (r.b1 < 0) || (r.r2y < 0) !== (r.b2 < 0);
  const note = `Point ${s.index + 1}: x₁ = ${showMreg(row.x1)}, x₂ = ${showMreg(row.x2)}, y = ${showMreg(row.y)}. Fitted ŷ = ${showMreg(row.fit)}, residual y − ŷ = ${showMreg(row.residual)}.`;

  return (
    <Screen title="Regression with two predictors" subtitle="Fit y = b₀ + b₁x₁ + b₂x₂ to your data by least squares: the normal equations, each coefficient, R² and the residual of every point." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MREG_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(form) === JSON.stringify(fromExample(i))} onPress={() => setForm(fromExample(i))} testID={`mr-example-${i}`} />
              ))}
            </Row>
            <Input label="x₁ values" value={form.x1} onChangeText={set('x1')} keyboardType="numbers-and-punctuation" testID="mr-x1" />
            <Input label="x₂ values" value={form.x2} onChangeText={set('x2')} keyboardType="numbers-and-punctuation" testID="mr-x2" />
            <Input label="y values" value={form.y} onChangeText={set('y')} keyboardType="numbers-and-punctuation" testID="mr-y" />
            <Input label="Predict at x₁, x₂ (optional)" value={form.at} onChangeText={set('at')} keyboardType="numbers-and-punctuation" testID="mr-at" />
            {now.error ? (
              <T variant="small" tone="danger" testID="mr-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mr-fit">
              {`Adjusted R² = ${showMreg(r.adjR2)}, standard error s = ${showMreg(r.se)} on ${r.n - 3} degrees of freedom.`}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Observed y against fitted y for ${r.n} points. ${note}`} style={{ alignItems: 'center' }}>
              <Plot r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="a data point" />
              <LegendItem color={c.secondary} mark="╌" label="perfect fit, y = ŷ" />
              <LegendItem color={c.danger} mark="│" label="residual" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Normal equations</T>
            {r.normal.map((x, i) => (
              <T key={i} variant="small" style={{ fontFamily: 'monospace' }} testID={`mr-normal-${i}`}>
                {x}
              </T>
            ))}
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`mr-step-${i}`}>
                {x}
              </T>
            ))}
            <MonoTable label="Fitted values and residuals" header={['x₁', 'x₂', 'y', 'ŷ', 'y − ŷ']} rows={r.rows.map((x) => [showMreg(x.x1), showMreg(x.x2), showMreg(x.y), showMreg(x.fit), showMreg(x.residual)])} testID="mr-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Simple correlations</T>
            <T variant="small" testID="mr-corr">
              {`r(x₁, y) = ${showMreg(r.r1y)}, r(x₂, y) = ${showMreg(r.r2y)}, r(x₁, x₂) = ${showMreg(r.r12)}.`}
            </T>
            <T variant="small" testID="mr-flip">
              {flip
                ? 'A coefficient has the opposite sign to its simple correlation with y: x₁ and x₂ are correlated, and bᵢ measures the effect of xᵢ with the other predictor held fixed, not its effect alone.'
                : 'Each coefficient has the same sign as its simple correlation with y.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'b₁ is the change in ŷ for one unit more of x₁ with x₂ held fixed. Least squares makes the residuals sum to 0 and makes them uncorrelated with x₁ and x₂.'}</T>
            <T variant="small">{'R² never falls when a predictor is added, so compare models with adjusted R², which charges for each extra coefficient: 1 − (1 − R²)(n − 1)/(n − k − 1), here k = 2.'}</T>
            <T variant="small">{'When x₁ and x₂ are strongly correlated (multicollinearity), D = S₁₁S₂₂ − S₁₂² is small and the coefficients swing wildly with small changes in the data.'}</T>
            <T variant="caption" tone="faint">
              {'Two predictors only, 4 to 20 points. No significance tests, confidence intervals or checks of the assumptions (linearity, constant variance, normal errors); a high R² does not prove cause and effect.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mreg" />
      </Stack>
    </Screen>
  );
}
