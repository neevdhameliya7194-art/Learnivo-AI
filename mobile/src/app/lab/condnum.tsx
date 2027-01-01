import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { CONDNUM_EXAMPLES, fmtCondNum, parseCondNum, solveCondNum, type CondNumFields, type CondNumResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const W = 320;
const H = 250;

/** Both lines near the crossing, and every place the crossing can move to. */
function Plot({ r }: { r: CondNumResult }) {
  const { c } = useTheme();
  const { a, b } = r.input;
  const spread = Math.max(...r.corners.flatMap((q) => [Math.abs(q[0] - r.x[0]), Math.abs(q[1] - r.x[1])]));
  const half = Math.max(1.35 * spread, 0.6 * Math.max(Math.abs(r.x[0]), Math.abs(r.x[1])));
  const k = H / 2 / half;
  const px = (v: number) => W / 2 + (v - r.x[0]) * k;
  const py = (v: number) => H / 2 - (v - r.x[1]) * k;
  const far = 3 * half;
  const line = (i: 0 | 1, shift: number) => {
    const [u, v] = a[i];
    const n = Math.hypot(u, v);
    // A point on the shifted line, then along its direction.
    const [x0, y0] = [r.x[0] + (u * shift) / (n * n), r.x[1] + (v * shift) / (n * n)];
    return { x1: px(x0 - (v / n) * far), y1: py(y0 + (u / n) * far), x2: px(x0 + (v / n) * far), y2: py(y0 - (u / n) * far) };
  };
  const region = `${r.corners.map((q, i) => `${i ? 'L' : 'M'} ${px(q[0]).toFixed(1)} ${py(q[1]).toFixed(1)}`).join(' ')} Z`;
  const colours = [c.accent, c.secondary];
  return (
    <Svg width={W} height={H}>
      <G>
        <Rect x={1} y={1} width={W - 2} height={H - 2} rx={8} fill="none" stroke={c.textMuted} strokeOpacity={0.5} />
        {([0, 1] as const).flatMap((i) => [-r.delta, r.delta].map((d) => <Line key={`${i}${d}`} {...line(i, d)} stroke={colours[i]} strokeWidth={1} strokeDasharray="4 4" />))}
        {([0, 1] as const).map((i) => (
          <Line key={`${b[i]}-${i}`} {...line(i, 0)} stroke={colours[i]} strokeWidth={2.6} />
        ))}
        <Path d={region} fill={c.warning} fillOpacity={0.35} stroke={c.warning} strokeWidth={1.5} />
        <Circle cx={W / 2} cy={H / 2} r={5} fill={c.text} />
        <Circle cx={px(r.worst[0])} cy={py(r.worst[1])} r={5.5} fill={c.danger} stroke={c.card} strokeWidth={1.5} />
      </G>
    </Svg>
  );
}

type Key = 'a11' | 'a12' | 'b1' | 'a21' | 'a22' | 'b2';
const BOXES: { key: Key; label: string }[][] = [
  [{ key: 'a11', label: 'Eq 1: x' }, { key: 'a12', label: 'Eq 1: y' }, { key: 'b1', label: 'Eq 1: right' }],
  [{ key: 'a21', label: 'Eq 2: x' }, { key: 'a22', label: 'Eq 2: y' }, { key: 'b2', label: 'Eq 2: right' }],
];

const START = CONDNUM_EXAMPLES[0]!.fields;

export default function CondNumLab() {
  const { c } = useTheme();
  const [t, setT] = useState<CondNumFields>(START);
  const parsed = parseCondNum(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<CondNumResult>(() => solveCondNum(parseCondNum(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveCondNum(parsed.values));
  const r = last;
  const f = fmtCondNum;
  const pair = (v: [number, number]) => `(${f(v[0])}, ${f(v[1])})`;

  return (
    <Screen title="Ill-conditioned equations" subtitle="A tiny error in the data, a huge error in the answer. The condition number warns you." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {CONDNUM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`cnd-example-${i}`} />
              ))}
            </Row>
            {BOXES.map((row) => (
              <Row key={row[0]!.key} gap={space.sm}>
                {row.map((q) => (
                  <View key={q.key} style={{ flex: 1 }}>
                    <Input label={q.label} value={t[q.key]} onChangeText={(v) => setT({ ...t, [q.key]: v })} testID={`cnd-${q.key}`} />
                  </View>
                ))}
              </Row>
            ))}
            <Input label="Possible error of the right sides (% of the larger one)" value={t.percent} onChangeText={(percent) => setT({ ...t, percent })} keyboardType="decimal-pad" testID="cnd-percent" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="cnd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="cnd-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the lines can cross</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Two lines cross at ${pair(r.x)} at an angle of ${f(r.angle)} degrees. With the errors the crossing can be as far off as ${pair(r.worst)}.`} style={{ alignItems: 'center' }}>
              <Plot r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="equation 1" />
              <LegendItem color={c.secondary} mark="2" label="equation 2" />
              <LegendItem color={c.warning} mark="◆" label="possible crossings" />
              <LegendItem color={c.danger} mark="●" label="furthest off" />
            </Row>
            <T variant="small" testID="cnd-worst">{`Each right side may be off by ${f(r.delta)}. The crossing can then move from ${pair(r.x)} to ${pair(r.worst)}. The lines meet at ${f(r.angle)}°.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The condition number</T>
            <T variant="small" testID="cnd-work">{`‖A‖ = ${f(r.norm)} and ‖A⁻¹‖ = ${f(r.inverseNorm)} (largest row sums), so κ = ${f(r.kappa)}. The determinant is ${f(r.det)}.`}</T>
            <MonoTable label="The inverse matrix" rows={r.inverse.map((row) => row.map(f))} testID="cnd-inverse" />
            <T variant="small" testID="cnd-bound">{`It allows a change of at most ${f(r.kappa)} × ${f(r.input.percent)} % = ${f(r.bound)} %. The worst case here is ${f(r.worstPercent)} %.`}</T>
            <T variant="small">{r.digits < 1 ? 'Less than one digit of accuracy is lost.' : `About ${Math.round(r.digits)} of the digits in the data ${Math.round(r.digits) === 1 ? 'is' : 'are'} lost in the answer.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"κ = ‖A‖ · ‖A⁻¹‖\n‖Δx‖ / ‖x‖ ≤ κ · ‖Δb‖ / ‖b‖"}
            </T>
            <T variant="small">{"Lines that cross at a wide angle fix their crossing well. Lines that are nearly parallel let it slide far along them."}</T>
            <T variant="small">{"A condition number of 10ᵏ costs about k digits. With data good to 3 digits and κ = 1000, nothing in the answer can be trusted."}</T>
            <T variant="small">{"A small determinant is not the warning sign. Multiply an equation system by 0.01 and the determinant falls 10 000 times, but the lines and κ stay the same."}</T>
            <T variant="small">{"Checking by putting the answer back is not enough: when κ is large, a wrong answer can fit both equations almost perfectly."}</T>
            <T variant="caption" tone="faint">
              {"Two equations, and errors on the right sides only; errors in the matrix matter in the same way. κ depends on the norm that is used (here the largest row sum), and the bound is often higher than the change that really happens."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="condnum" />
      </Stack>
    </Screen>
  );
}
