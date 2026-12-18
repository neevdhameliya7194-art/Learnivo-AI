import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ldaSig, parseLda, solveLda, type LdaResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; a: string; b: string; test: string }[] = [
  { label: 'Five and five tutorial set', a: '4, 1; 2, 4; 2, 3; 3, 6; 4, 4', b: '9, 10; 6, 8; 9, 5; 8, 7; 10, 8', test: '5, 5' },
  { label: 'Two slanted clouds', a: '1, 2; 2, 3; 3, 3; 4, 5; 5, 5', b: '1, 0; 2, 1; 3, 1; 3, 2; 5, 3; 6, 5', test: '' },
  { label: 'Overlapping classes', a: '2, 3; 3, 4; 4, 4; 3, 2', b: '6, 5; 7, 7; 8, 6; 6, 7; 4, 3.5', test: '5, 4.5' },
  { label: 'Split by height', a: '0, 0; 1, 0; 0, 1; 1, 1', b: '0, 4; 1, 4; 0, 5; 1, 5', test: '0.5, 2' },
];

/** Both classes on equal axes, Fisher's direction through the midpoint of the means, and the decision boundary at right angles. */
function Plot({ r, width }: { r: LdaResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 340);
  const all = [...r.rows.map((p) => [p.x, p.y] as [number, number]), ...(r.input.test ? [r.input.test] : [])];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const half = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-9) * 0.62;
  const k = size / 2 / half;
  const X = (x: number) => size / 2 + (x - cx) * k;
  const Y = (y: number) => size / 2 - (y - cy) * k;
  const mx = (r.meanA[0] + r.meanB[0]) / 2;
  const my = (r.meanA[1] + r.meanB[1]) / 2;
  const [ux, uy] = r.unit;
  const L = half * 3;
  return (
    <Svg width={size} height={size}>
      <G>
        <Rect x={0} y={0} width={size} height={size} fill="none" stroke={c.text} strokeOpacity={0.15} />
        <Line x1={X(mx - L * ux)} y1={Y(my - L * uy)} x2={X(mx + L * ux)} y2={Y(my + L * uy)} stroke={c.accent} strokeWidth={2.5} />
        <Line x1={X(mx + L * uy)} y1={Y(my - L * ux)} x2={X(mx - L * uy)} y2={Y(my + L * ux)} stroke={c.warning} strokeWidth={2} strokeDasharray="6 4" />
        {r.rows.map((p, i) => {
          // Foot of the perpendicular from the point to the w line through the midpoint.
          const t = (p.x - mx) * ux + (p.y - my) * uy;
          return <Line key={`d${i}`} x1={X(p.x)} y1={Y(p.y)} x2={X(mx + t * ux)} y2={Y(my + t * uy)} stroke={c.textMuted} strokeWidth={1} strokeDasharray="2 3" />;
        })}
        {r.rows.map((p, i) =>
          p.cls === 'A' ? (
            <Circle key={`p${i}`} cx={X(p.x)} cy={Y(p.y)} r={6} fill={c.accent} fillOpacity={0.45} stroke={p.predicted === p.cls ? c.text : c.danger} strokeWidth={p.predicted === p.cls ? 1.2 : 2.5} />
          ) : (
            <Rect key={`p${i}`} x={X(p.x) - 5.5} y={Y(p.y) - 5.5} width={11} height={11} fill={c.secondary} fillOpacity={0.45} stroke={p.predicted === p.cls ? c.text : c.danger} strokeWidth={p.predicted === p.cls ? 1.2 : 2.5} />
          ),
        )}
        <SvgText x={X(r.meanA[0]) - 5} y={Y(r.meanA[1]) + 5} fontSize={14} fontWeight="bold" fill={c.text}>
          ✕
        </SvgText>
        <SvgText x={X(r.meanB[0]) - 5} y={Y(r.meanB[1]) + 5} fontSize={14} fontWeight="bold" fill={c.text}>
          ✕
        </SvgText>
        <SvgText x={X(r.meanA[0]) + 8} y={Y(r.meanA[1]) - 6} fontSize={12} fontWeight="bold" fill={c.text}>
          mA
        </SvgText>
        <SvgText x={X(r.meanB[0]) + 8} y={Y(r.meanB[1]) - 6} fontSize={12} fontWeight="bold" fill={c.text}>
          mB
        </SvgText>
        {r.input.test ? (
          <G>
            <Circle cx={X(r.input.test[0])} cy={Y(r.input.test[1])} r={7} fill="none" stroke={c.text} strokeWidth={2} />
            <Circle cx={X(r.input.test[0])} cy={Y(r.input.test[1])} r={2.5} fill={c.text} />
          </G>
        ) : null}
      </G>
    </Svg>
  );
}

export default function FisherLdaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [test, setTest] = useState(e0.test);
  const [width, setWidth] = useState(320);
  const parsed = parseLda(a, b, test);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LdaResult>(() => solveLda(parseLda(e0.a, e0.b, e0.test).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLda(parsed.values));
  const r = last;
  const lower = r.upper === 'A' ? 'B' : 'A';

  return (
    <Screen title="Fisher's linear discriminant" subtitle="Find the one direction that best separates two classes of 2-D points: means, scatter matrices, Sw⁻¹ (mA − mB) and the threshold." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && test === e.test}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setTest(e.test);
                  }}
                  testID={`lda-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Class A points as x, y separated by semicolons" value={a} onChangeText={setA} autoCorrect={false} multiline testID="lda-a" />
            <Input label="Class B points as x, y separated by semicolons" value={b} onChangeText={setB} autoCorrect={false} multiline testID="lda-b" />
            <Input label="New point to classify (optional), x, y" value={test} onChangeText={setTest} autoCorrect={false} testID="lda-test" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lda-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lda-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="lda-ratio">
              {`Fisher ratio J = ${ldaSig(r.J)}. The direction is ${ldaSig(r.angle)}° above the x axis; the decision boundary is the line at right angles to it through the midpoint of the two means.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The two classes and the boundary</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Class A circles and class B squares, Fisher's direction at ${ldaSig(r.angle)} degrees and the decision boundary at right angles. ${r.wrong} training points are on the wrong side.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Class A" />
              <LegendItem color={c.secondary} mark="■" label="Class B" />
              <LegendItem color={c.text} mark="✕" label="Class mean" />
              <LegendItem color={c.accent} mark="━" label="Fisher's direction w" />
              <LegendItem color={c.warning} mark="┅" label="Decision boundary" />
              <LegendItem color={c.danger} mark="□" label="Misclassified (red outline)" />
              {r.input.test ? <LegendItem color={c.text} mark="◉" label="New point" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`lda-line-${i}`}>
                {l}
              </T>
            ))}
            <MonoTable
              label={`Scores: above ${ldaSig(r.threshold)} is class ${r.upper}, below is class ${lower}`}
              header={['Class', 'x', 'y', 'Score', 'Predicted']}
              rows={r.rows.map((p) => [p.cls, ldaSig(p.x), ldaSig(p.y), ldaSig(p.score), p.predicted === p.cls ? p.predicted : `${p.predicted} ✗`])}
              testID="lda-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Fisher looks for the direction w where the projected class means are far apart compared with the spread inside each class: it maximises J(w) = (wᵀ(mA − mB))² / (wᵀ Sw w).'}</T>
            <T variant="small">{'The answer is w ∝ Sw⁻¹ (mA − mB). Only the direction matters, so any multiple of w (including −w) gives the same classifier; the maximum ratio equals (mA − mB)ᵀ Sw⁻¹ (mA − mB).'}</T>
            <T variant="small">{'PCA ignores the labels and keeps the most spread; Fisher uses the labels and keeps the most separation. The best separating direction is often not the line joining the two means, because Sw⁻¹ tilts it away from directions where the classes are spread out.'}</T>
            <T variant="caption" tone="faint">
              {'Two classes and two dimensions only. Sw here is the sum of scatter matrices (not divided by n), which changes J but not the direction. The threshold assumes equal priors and equal costs, halfway between the projected means; it is optimal only for Gaussian classes with equal covariance. Sw must be invertible.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fisherlda" />
      </Stack>
    </Screen>
  );
}
