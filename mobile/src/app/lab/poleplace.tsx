import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { POLEPLACE_EXAMPLES, parsePolePlace, polePlaceMatrix, polePlaceRootText, showPoly, sig4, solvePolePlace, type PolePlaceResult, type PolePlaceRoot } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

function Cross({ p, X, Y, color }: { p: PolePlaceRoot; X: (v: number) => number; Y: (v: number) => number; color: string }) {
  return (
    <G>
      <Line x1={X(p.re) - 6} y1={Y(p.im) - 6} x2={X(p.re) + 6} y2={Y(p.im) + 6} stroke={color} strokeWidth={2.5} />
      <Line x1={X(p.re) - 6} y1={Y(p.im) + 6} x2={X(p.re) + 6} y2={Y(p.im) - 6} stroke={color} strokeWidth={2.5} />
    </G>
  );
}

/** Open-loop poles (eigenvalues of A) and the placed closed-loop poles on the s-plane. */
function SPlane({ r, width }: { r: PolePlaceResult; width: number }) {
  const { c } = useTheme();
  const h = 220;
  const placed = r.controllable ? r.closedPoles : r.input.poles;
  const pts = [...r.openPoles, ...placed];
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
        {r.openPoles.map((p, i) => (
          <Cross key={`o${i}`} p={p} X={X} Y={Y} color={c.secondary} />
        ))}
        {placed.map((p, i) => (
          <G key={`c${i}`}>
            <Circle cx={X(p.re)} cy={Y(p.im)} r={10} fill="none" stroke={r.controllable ? c.accent : c.danger} strokeWidth={2} strokeDasharray={r.controllable ? undefined : '3 3'} />
            <Cross p={p} X={X} Y={Y} color={r.controllable ? c.accent : c.danger} />
          </G>
        ))}
      </G>
    </Svg>
  );
}

const solve = (a: string, b: string, poles: string) => {
  const p = parsePolePlace(a, b, poles);
  return p.values ? { r: solvePolePlace(p.values) } : { error: p.error };
};

export default function PolePlaceLab() {
  const { c } = useTheme();
  const e0 = POLEPLACE_EXAMPLES[0];
  const [a, setA] = useState<string>(e0.A);
  const [b, setB] = useState<string>(e0.B);
  const [poles, setPoles] = useState<string>(e0.poles);
  const [width, setWidth] = useState(320);
  const now = solve(a, b, poles);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PolePlaceResult>(() => solve(e0.A, e0.B, e0.poles).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const plotWidth = Math.max(260, Math.min(width, 520));

  return (
    <Screen title="Pole placement by state feedback" subtitle="Choose where the closed-loop poles go and find the gain K with Ackermann's formula." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {POLEPLACE_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.A && b === e.B && poles === e.poles}
                  onPress={() => {
                    setA(e.A);
                    setB(e.B);
                    setPoles(e.poles);
                  }}
                  testID={`pp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="A (rows separated by semicolons)" value={a} onChangeText={setA} autoCapitalize="none" autoCorrect={false} testID="pp-a" />
            <Input label="B (a column)" value={b} onChangeText={setB} autoCapitalize="none" autoCorrect={false} testID="pp-b" />
            <Input label="Wanted closed-loop poles (such as −2 ± 4j, −10)" value={poles} onChangeText={setPoles} autoCapitalize="none" autoCorrect={false} testID="pp-poles" />
            {now.error ? (
              <T variant="small" tone="danger" testID="pp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pp-open">
              {`Open loop: det(sI − A) = ${showPoly(r.openPoly)}, poles ${r.openPoles.map(polePlaceRootText).join(', ')}. Wanted: ${showPoly(r.desiredPoly)}.`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`s-plane. Open-loop poles ${r.openPoles.map(polePlaceRootText).join(', ')}. ${r.controllable ? 'Closed-loop poles' : 'Wanted poles, which cannot all be reached'} ${(r.controllable ? r.closedPoles : r.input.poles).map(polePlaceRootText).join(', ')}.`}
            >
              <SPlane r={r} width={plotWidth} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="×" label="open-loop pole (eigenvalue of A)" />
              <LegendItem color={r.controllable ? c.accent : c.danger} mark="⊗" label={r.controllable ? 'closed-loop pole of A − BK' : 'wanted pole that cannot be reached'} />
              <LegendItem color={c.accent} mark="▮" label="left half-plane: stable" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`pp-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
            {r.K ? <T variant="small" tone="muted" testID="pp-k">{`u = −Kx with K = [${r.K.map(sig4).join(' ')}]; A − BK = ${polePlaceMatrix(r.acl!)}.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Every closed-loop pole can be placed by u = −Kx exactly when (A, B) is controllable: Co = [B AB … Aⁿ⁻¹B] has rank n.'}</T>
            <T variant="small">{'Ackermann: K = [0 … 0 1]·Co⁻¹·φ(A), where φ(s) = (s − p1)…(s − pn) is the wanted characteristic polynomial. For n = 2 you can also match the coefficients of det(sI − A + BK) by hand.'}</T>
            <T variant="small">{'In companion (controllable canonical) form, A’s last row holds −a0 … −an−1, and K is simply the wanted coefficients minus the open-loop ones, lowest power first.'}</T>
            <T variant="caption" tone="faint">
              {'One input and order 2 or 3 only. Fast poles need large gains, which real actuators may not deliver; this lab assumes every state is measured (no observer).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="poleplace" />
      </Stack>
    </Screen>
  );
}
