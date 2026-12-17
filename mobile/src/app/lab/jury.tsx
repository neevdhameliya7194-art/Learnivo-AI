import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseJury, showJury, showJuryRoot, solveJury, type JuryResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Stable quartic', text: '1 −1.2 0.07 0.3 −0.08' },
  { label: 'Gain too high', text: '1 −0.264 1.16' },
  { label: 'Root at 1.2', text: '1 −1.3 −0.08 0.24' },
  { label: 'Fails in the table', text: '1 0 1.17 −0.242' },
  { label: 'Close to the edge', text: '1 −2.5 2.37 −1 0.16' },
];

/** The z-plane: the unit circle and every root of P(z). */
function ZPlane({ r, size }: { r: JuryResult; size: number }) {
  const { c } = useTheme();
  const R = Math.max(1.3, r.maxMag * 1.15);
  const mid = size / 2;
  const scale = (size / 2 - 18) / R;
  const X = (re: number) => mid + re * scale;
  const Y = (im: number) => mid - im * scale;
  return (
    <Svg width={size} height={size}>
      <Line x1={8} y1={mid} x2={size - 8} y2={mid} stroke={c.text} strokeOpacity={0.45} />
      <Line x1={mid} y1={8} x2={mid} y2={size - 8} stroke={c.text} strokeOpacity={0.45} />
      <Circle cx={mid} cy={mid} r={scale} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2} />
      <SvgText x={X(1) + 4} y={mid + 14} fontSize={11} fill={c.text}>
        1
      </SvgText>
      <SvgText x={X(-1) - 4} y={mid + 14} fontSize={11} textAnchor="end" fill={c.text}>
        −1
      </SvgText>
      <SvgText x={mid + 5} y={Y(1) - 4} fontSize={11} fill={c.text}>
        j
      </SvgText>
      <SvgText x={size - 10} y={mid - 6} fontSize={11} textAnchor="end" fill={c.text}>
        Re
      </SvgText>
      <SvgText x={mid + 6} y={16} fontSize={11} fill={c.text}>
        Im
      </SvgText>
      {r.roots.map((z, i) => {
        const inside = z.mag < 1 - 1e-9;
        const col = inside ? c.accent : c.danger;
        const x = X(z.re);
        const y = Y(z.im);
        return (
          <G key={i}>
            <Line x1={x - 6} y1={y - 6} x2={x + 6} y2={y + 6} stroke={col} strokeWidth={3} />
            <Line x1={x - 6} y1={y + 6} x2={x + 6} y2={y - 6} stroke={col} strokeWidth={3} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function JuryLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(300);
  const parsed = parseJury(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<JuryResult>(() => solveJury(parseJury(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveJury(parsed.values));
  const r = last;
  const cols = r.degree + 1;
  const size = Math.min(width, 300);
  const outside = r.roots.filter((z) => z.mag >= 1 - 1e-9).length;

  return (
    <Screen title="Jury stability test" subtitle="Is a sampled-data (discrete-time) system stable? The Jury conditions check that every root of P(z) lies inside the unit circle, without solving for the roots." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`jy-example-${i}`} />
              ))}
            </Row>
            <Input label="Coefficients of P(z), highest power of z first" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="jy-coeffs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="jy-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Degree 1 to 6. Type 0 for a missing power: z³ + 1.17z − 0.242 is 1 0 1.17 −0.242.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="small" testID="jy-poly">{`P(z) = ${r.poly}${r.flipped ? ' (multiplied by −1 so the leading coefficient is positive)' : ''}`}</T>
            <T variant="h3" testID="jy-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.conditions.map((k, i) => (
              <T key={i} variant="small" tone={k.ok ? undefined : 'danger'} testID="jy-cond">
                {`${k.ok ? '✓' : '✗'} ${i + 1}. ${k.label}: ${k.detail}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Jury table</T>
            {r.table.length ? (
              <MonoTable
                label="Jury table rows"
                header={['Row', ...Array.from({ length: cols }, (_, k) => `col ${k + 1}`)]}
                rows={r.table.map((t) => [t.name, ...Array.from({ length: cols }, (_, k) => (k < t.values.length ? showJury(t.values[k]!) : ''))])}
                testID="jy-table"
              />
            ) : (
              <T variant="small" tone="muted">
                {'A first-order P(z) needs no table: the first three conditions decide it.'}
              </T>
            )}
            <T variant="caption" tone="faint">
              {'Each new row: first × entry − last × mirror entry, e.g. bₖ = a₀·aₖ − aₙ·aₙ₋ₖ. Stop at the row of three.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Check: the roots in the z-plane</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`z-plane with the unit circle. ${r.roots.length} roots, ${outside} on or outside the circle. Largest magnitude ${showJury(r.maxMag)}.`}
              style={{ alignItems: 'center' }}
            >
              <ZPlane r={r} size={size} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="×" label="Root inside the unit circle" />
              <LegendItem color={c.danger} mark="×" label="Root on or outside it" />
            </Row>
            <T variant="small" testID="jy-roots">{`Roots: ${r.roots.map(showJuryRoot).join(', ')}. Largest |z| = ${showJury(r.maxMag)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A discrete-time system is stable when every pole lies strictly inside the unit circle |z| = 1, the z-plane version of the left half of the s-plane.'}</T>
            <T variant="small">{'Check the cheap conditions first: P(1) > 0, (−1)ⁿP(−1) > 0 and |a₀| < aₙ. If any fails, stop: the system is not stable. Only then build the table, n − 2 more conditions |first| > |last|.'}</T>
            <T variant="small">{'For a second-order P(z) = z² + a₁z + a₀ the whole test is |a₀| < 1 and 1 ± a₁ + a₀ > 0, which gives the gain range of a loop directly.'}</T>
            <T variant="caption" tone="faint">
              {'Strict inequalities: a root exactly on the circle counts as not stable (marginal). Some books write the table in the opposite order or with the opposite sign; the magnitudes compared are the same. Roots are found numerically, to about 4 significant figures.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="jury" />
      </Stack>
    </Screen>
  );
}
