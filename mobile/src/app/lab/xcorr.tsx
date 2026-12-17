import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { XCORR_LIMITS, parseXcorr, showXcorr, solveXcorr, xcorrFactor, type XcorrMode, type XcorrResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; x: string; y: string; mode: XcorrMode }[] = [
  { label: 'Short pair', x: '1, 2, 3', y: '1, 1', mode: 'cross' },
  { label: 'Echo delayed by 3', x: '0, 0, 0, 1, 3, −2, 1', y: '1, 3, −2, 1', mode: 'cross' },
  { label: 'Autocorrelation', x: '1, 2, 3, 4', y: '1, 1', mode: 'auto' },
  { label: 'Barker code', x: '1, 1, 1, −1, −1, 1, −1', y: '1, 1', mode: 'auto' },
];

/** Stem plot of r[l] against the lag, with the peak and the lag being stepped through marked. */
function Stems({ r, width, at }: { r: XcorrResult; width: number; at: number }) {
  const { c } = useTheme();
  const top = 18;
  const h = 140;
  const left = 34;
  const n = r.lags.length;
  const slot = (width - left - 10) / n;
  const maxAbs = Math.max(1e-9, ...r.lags.map((g) => Math.abs(g.value)));
  const hasNeg = r.lags.some((g) => g.value < 0);
  const zero = hasNeg ? top + h / 2 : top + h;
  const scale = (hasNeg ? h / 2 - 12 : h - 14) / maxAbs;
  return (
    <Svg width={width} height={top + h + 24}>
      <Line x1={left} y1={zero} x2={width - 6} y2={zero} stroke={c.text} strokeOpacity={0.4} strokeWidth={1} />
      <SvgText x={left - 4} y={zero + 4} fontSize={10} textAnchor="end" fill={c.text}>
        0
      </SvgText>
      {r.lags.map((g, i) => {
        const x = left + slot * (i + 0.5);
        const y = zero - g.value * scale;
        const isPeak = g.lag === r.peak;
        const isAt = i === at;
        const col = isPeak ? c.accent : c.secondary;
        return (
          <G key={g.lag}>
            {isAt ? <Rect x={x - slot / 2 + 1} y={top - 6} width={slot - 2} height={h + 12} fill={c.warning} fillOpacity={0.15} stroke={c.warning} strokeWidth={1} /> : null}
            <Line x1={x} y1={zero} x2={x} y2={y} stroke={col} strokeWidth={2} />
            <Circle cx={x} cy={y} r={4} fill={col} fillOpacity={isPeak ? 1 : 0.4} stroke={col} strokeWidth={1.5} />
            {n <= 16 || isPeak ? (
              <SvgText x={x} y={g.value < 0 ? y + 14 : y - 7} fontSize={10} textAnchor="middle" fill={c.text}>
                {showXcorr(g.value)}
              </SvgText>
            ) : null}
            <SvgText x={x} y={top + h + 18} fontSize={10} textAnchor="middle" fill={c.text}>
              {showXcorr(g.lag)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

/** x[n] on top and y[n − l] below it, slid to the current lag, with the overlapping samples linked. */
function Slide({ r, width, at }: { r: XcorrResult; width: number; at: number }) {
  const { c } = useTheme();
  const g = r.lags[at]!;
  const x = r.input.x;
  const y = r.input.mode === 'auto' ? r.input.x : r.input.y;
  const sub = r.input.mode === 'auto' ? 'xx' : 'xy';
  const lo = Math.min(0, g.lag);
  const hi = Math.max(x.length - 1, y.length - 1 + g.lag);
  const cells = hi - lo + 1;
  const left = 54;
  const cw = Math.min(40, (width - left - 6) / cells);
  const cx = (n: number) => left + (n - lo) * cw;
  const used = new Set(g.terms.map((t) => t.n));
  const row = (label: string, y0: number, vals: number[], shift: number, col: string) => (
    <G>
      <SvgText x={left - 6} y={y0 + 17} fontSize={11} textAnchor="end" fill={c.text}>
        {label}
      </SvgText>
      {vals.map((v, i) => {
        const n = i + shift;
        const on = used.has(n);
        return (
          <G key={n}>
            <Rect x={cx(n) + 1} y={y0} width={cw - 2} height={24} rx={3} fill={col} fillOpacity={on ? 0.3 : 0.08} stroke={col} strokeWidth={on ? 1.5 : 1} />
            <SvgText x={cx(n) + cw / 2} y={y0 + 16} fontSize={10} textAnchor="middle" fill={c.text}>
              {showXcorr(v)}
            </SvgText>
          </G>
        );
      })}
    </G>
  );
  return (
    <Svg width={width} height={96}>
      {Array.from({ length: cells }, (_, k) => (
        <SvgText key={k} x={cx(k + lo) + cw / 2} y={10} fontSize={9} textAnchor="middle" fill={c.text}>
          {showXcorr(k + lo)}
        </SvgText>
      ))}
      {row('x[n]', 16, x, 0, c.accent)}
      {row(`${sub === 'xx' ? 'x' : 'y'}[${g.lag === 0 ? 'n' : g.lag > 0 ? `n−${g.lag}` : `n+${-g.lag}`}]`, 50, y, g.lag, c.secondary)}
      <SvgText x={left} y={92} fontSize={10} fill={c.text}>
        {`n along the top; products are taken where both rows have a sample`}
      </SvgText>
    </Svg>
  );
}

export default function XcorrLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [x, setX] = useState(e0.x);
  const [y, setY] = useState(e0.y);
  const [mode, setMode] = useState<XcorrMode>(e0.mode);
  const [width, setWidth] = useState(320);
  const parsed = parseXcorr(x, y, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<XcorrResult>(() => solveXcorr(parseXcorr(e0.x, e0.y, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveXcorr(parsed.values));
  const r = last;
  const s = useStepper(r.lags.length, JSON.stringify(r.input));
  const g = r.lags[s.index]!;
  const sub = r.input.mode === 'auto' ? 'xx' : 'xy';

  return (
    <Screen title="Cross-correlation" subtitle="Slide one signal past another, add the products at every lag, and find where they match best." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={x === e.x && mode === e.mode && (e.mode === 'auto' || y === e.y)}
                  onPress={() => {
                    setX(e.x);
                    setY(e.y);
                    setMode(e.mode);
                  }}
                  testID={`xc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Cross-correlation r_xy" selected={mode === 'cross'} onPress={() => setMode('cross')} testID="xc-mode-cross" />
              <Chip label="Autocorrelation r_xx" selected={mode === 'auto'} onPress={() => setMode('auto')} testID="xc-mode-auto" />
            </Row>
            <Input label="x[n] from n = 0" value={x} onChangeText={setX} autoCapitalize="none" autoCorrect={false} testID="xc-x" />
            {mode === 'cross' ? <Input label="y[n] from n = 0" value={y} onChangeText={setY} autoCapitalize="none" autoCorrect={false} testID="xc-y" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="xc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="xc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="xc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`r_${sub}[l] against the lag`}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Correlation values: ${r.lags.map((h) => `lag ${showXcorr(h.lag)}: ${showXcorr(h.value)}`).join(', ')}. Peak at lag ${showXcorr(r.peak)}.`}
            >
              <Stems r={r} width={width} at={s.index} />
              <T variant="smallStrong" testID="xc-step">{`Lag ${showXcorr(g.lag)}: r_${sub}[${showXcorr(g.lag)}] = ${showXcorr(g.value)}`}</T>
              <Slide r={r} width={width} at={s.index} />
            </View>
            <StepControls s={s} note={`l = ${showXcorr(g.lag)}: ${g.terms.length ? g.terms.map((t) => `x[${t.n}] ${sub === 'xx' ? 'x' : 'y'}[${t.n - g.lag}] = ${showXcorr(t.x)}×${xcorrFactor(t.y)}`).join(' + ') : 'no samples overlap'} = ${showXcorr(g.value)}`} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Peak (best match)" />
              <LegendItem color={c.secondary} mark="●" label="Other lags" />
              <LegendItem color={c.warning} mark="▮" label="Lag being shown" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'r_xy[l] = Σ x[n] y[n − l]: y is slid right by l and multiplied with x. It is convolution with y folded, r_xy[l] = x[l] * y[−l], so there are Nx + Ny − 1 lags, and r_yx[l] = r_xy[−l].'}</T>
            <T variant="small">{'If x is y delayed by D samples, r_xy peaks at l = D: this is how radar, sonar and GPS measure delay. The normalised peak r ÷ √(Ex Ey) lies between −1 and 1, and equals 1 only for a scaled, shifted copy.'}</T>
            <T variant="small">{'Autocorrelation is even, r_xx[−l] = r_xx[l], and largest at l = 0, where it equals the energy Σ x[n]². Codes such as Barker sequences have a tall peak and small side lobes.'}</T>
            <T variant="caption" tone="faint">
              {`Finite real sequences that both start at n = 0, up to ${XCORR_LIMITS.maxLength} samples each, no averaging (the unbiased or biased estimates divide by the number of terms). Some books define r_xy[l] = Σ x[n + l] y[n], which is the same thing; others swap x and y, which mirrors the lags.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="xcorr" />
      </Stack>
    </Screen>
  );
}
