import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { MOMENTS_EXAMPLES, parseMoments, sig4, solveMoments, type MomentsResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Bars (or a histogram for classes) scaled as densities, with the normal curve of the same mean and σ. */
function Shape({ r, width }: { r: MomentsResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const h = 200;
  const left = 10;
  const right = 10;
  const top = 10;
  const bottom = 28;
  const rows = r.input.rows;
  const n = r.n!;
  const grouped = r.input.grouped;
  const xs = rows.map((x) => x.x);
  const minGap = xs.length > 1 ? Math.min(...xs.slice(1).map((x, i) => x - xs[i]!)) : 1;
  const lo = Math.min(grouped ? rows[0]!.lo! : xs[0]! - minGap / 2, r.mean - 3.2 * r.sd);
  const hi = Math.max(grouped ? rows.at(-1)!.hi! : xs.at(-1)! + minGap / 2, r.mean + 3.2 * r.sd);
  // Density of each bar, so bars and the normal curve share one scale.
  const bars = rows.map((x) => {
    const a = grouped ? x.lo! : x.x - minGap / 2;
    const b = grouped ? x.hi! : x.x + minGap / 2;
    return { a, b, d: x.f / n / (b - a) };
  });
  const normal = (x: number) => Math.exp(-(((x - r.mean) / r.sd) ** 2) / 2) / (r.sd * Math.sqrt(2 * Math.PI));
  const peak = Math.max(...bars.map((b) => b.d), normal(r.mean)) * 1.08;
  const px = (x: number) => left + ((w - left - right) * (x - lo)) / (hi - lo);
  const py = (d: number) => top + (h - top - bottom) * (1 - d / peak);
  const curve = Array.from({ length: 121 }, (_, i) => lo + ((hi - lo) * i) / 120).map((x) => `${px(x)},${py(normal(x))}`);
  return (
    <Svg width={w} height={h}>
      <Line x1={left} y1={py(0)} x2={w - right} y2={py(0)} stroke={c.textMuted} strokeWidth={1} />
      {bars.map((b, i) => (
        <Rect key={i} x={px(b.a) + 1} y={py(b.d)} width={Math.max(1, px(b.b) - px(b.a) - 2)} height={py(0) - py(b.d)} fill={c.accent} fillOpacity={0.3} stroke={c.accent} strokeWidth={1} />
      ))}
      <Polyline points={curve.join(' ')} fill="none" stroke={c.secondary} strokeWidth={2} />
      <Line x1={px(r.mean)} y1={top} x2={px(r.mean)} y2={py(0)} stroke={c.text} strokeWidth={1.5} />
      {r.median !== null ? <Line x1={px(r.median)} y1={top} x2={px(r.median)} y2={py(0)} stroke={c.warning} strokeWidth={1.5} strokeDasharray="5 4" /> : null}
      <G>
        <SvgText x={px(lo)} y={h - 10} fontSize={10} textAnchor="start" fill={c.text}>
          {sig4(lo)}
        </SvgText>
        <SvgText x={px(r.mean)} y={h - 10} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {`mean ${sig4(r.mean)}`}
        </SvgText>
        <SvgText x={px(hi)} y={h - 10} fontSize={10} textAnchor="end" fill={c.text}>
          {sig4(hi)}
        </SvgText>
      </G>
    </Svg>
  );
}

const solve = (mode: 'data' | 'moments', text: string, origin: string) => {
  const p = parseMoments(mode, text, origin);
  return p.values ? { r: solveMoments(p.values) } : { error: p.error };
};

export default function MomentsLab() {
  const { c } = useTheme();
  const e0 = MOMENTS_EXAMPLES[0];
  const [mode, setMode] = useState<'data' | 'moments'>(e0.mode);
  const [text, setText] = useState<string>(e0.text);
  const [origin, setOrigin] = useState<string>(e0.origin);
  const [width, setWidth] = useState(320);
  const now = solve(mode, text, origin);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MomentsResult>(() => solve(e0.mode, e0.text, e0.origin).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const [, mu2, mu3, mu4] = r.central;

  return (
    <Screen title="Moments: skewness and kurtosis" subtitle="Moments about an assumed mean, central moments by the conversion formulas, β1 and β2, and what they say about the shape of the data." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MOMENTS_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && text === e.text && origin === e.origin}
                  onPress={() => {
                    setMode(e.mode);
                    setText(e.text);
                    setOrigin(e.origin);
                  }}
                  testID={`mo-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Data" selected={mode === 'data'} onPress={() => setMode('data')} testID="mo-mode-data" />
              <Chip label="Moments about A" selected={mode === 'moments'} onPress={() => setMode('moments')} testID="mo-mode-moments" />
            </Row>
            <Input
              label={mode === 'data' ? 'Numbers, or one "value: frequency" or "10-20: frequency" per line' : 'μ′1, μ′2, μ′3, μ′4 about A'}
              value={text}
              onChangeText={setText}
              multiline={mode === 'data'}
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: mode === 'data' ? 110 : undefined, fontFamily: 'monospace' }}
              testID="mo-text"
            />
            <Input label={mode === 'data' ? 'Assumed mean A (optional)' : 'A, the point the moments are about'} value={origin} onChangeText={setOrigin} keyboardType="numbers-and-punctuation" testID="mo-origin" />
            {now.error ? (
              <T variant="small" tone="danger" testID="mo-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="mo-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        {r.input.mode === 'data' ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">{`The table, with A = ${sig4(r.A)}`}</T>
              <MonoTable
                label="Moment table"
                header={[r.input.grouped ? 'Class' : 'x', 'f', 'd', 'fd', 'fd²', 'fd³', 'fd⁴']}
                rows={[...r.table.map((t) => [t.label, sig4(t.f), sig4(t.d), ...t.fd.map(sig4)]), ['Σ', ...r.sums.slice(0, 1).map(sig4), '', ...r.sums.slice(1).map(sig4)]]}
                testID="mo-table"
              />
              {r.input.grouped ? (
                <T variant="caption" tone="faint">
                  x is the mid-value of each class.
                </T>
              ) : null}
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`mo-step-${i}`}>
                {s}
              </T>
            ))}
            <T variant="smallStrong" testID="mo-shape">{`Skewness: ${r.skew}. Kurtosis: ${r.kurt}.`}</T>
            {r.pearson !== null && Math.abs(r.pearson) > 1e-9 && Math.abs(r.gamma1) > 1e-9 && Math.sign(r.pearson) !== Math.sign(r.gamma1) ? (
              <T variant="small" tone="muted" testID="mo-disagree">
                {'Pearson’s coefficient and γ1 have opposite signs here. They measure skew in different ways, and when the skew is this slight neither sign means much.'}
              </T>
            ) : null}
          </Stack>
        </Card>

        {r.input.mode === 'data' ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Shape against a normal curve</T>
              <View
                onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`The data as bars with a normal curve of mean ${sig4(r.mean)} and standard deviation ${sig4(r.sd)}. ${r.skew}; ${r.kurt}.`}
              >
                <Shape r={r} width={width} />
              </View>
              <Row wrap gap={space.md}>
                <LegendItem color={c.accent} mark="■" label="data (area = share of N)" />
                <LegendItem color={c.secondary} mark="━" label="normal, same mean and σ" />
                <LegendItem color={c.text} mark="│" label="mean" />
                {r.median !== null ? <LegendItem color={c.warning} mark="┆" label="median" /> : null}
              </Row>
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'μ2 = μ′2 − μ′1², μ3 = μ′3 − 3μ′2μ′1 + 2μ′1³, μ4 = μ′4 − 4μ′3μ′1 + 6μ′2μ′1² − 3μ′1⁴. The choice of A changes the working, never the answers.'}</T>
            <T variant="small">{`β1 = μ3²/μ2³ measures skew (its sign comes from μ3). β2 = μ4/μ2² is 3 for a normal curve: above 3 is leptokurtic, below is platykurtic. Here μ2 = ${sig4(mu2)}, μ3 = ${sig4(mu3)}, μ4 = ${sig4(mu4)}.`}</T>
            <T variant="small">{'Karl Pearson’s coefficient 3(mean − median)/σ gives the direction of skew without any third moment.'}</T>
            <T variant="caption" tone="faint">
              {'Moments here divide by N (the population form used in most textbooks); software that divides by N − 1 or corrects for bias gives slightly different values. Classes use mid-values, without Sheppard’s corrections.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="moments" />
      </Stack>
    </Screen>
  );
}
