import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect } from 'react-native-svg';
import { SVM_EXAMPLES, parseSvm, showSvm, solveSvm, type SvmResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Both classes on equal axes, the boundary w·x + b = 0, the gutters w·x + b = ±1 and the support vectors ringed. */
function Plot({ r, width }: { r: SvmResult; width: number }) {
  const { c } = useTheme();
  const size = Math.min(width, 340);
  const all = [...r.rows.map((p) => [p.x, p.y] as [number, number]), ...(r.input.test ? [r.input.test] : [])];
  const xs = all.map((p) => p[0]);
  const ys = all.map((p) => p[1]);
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const half = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1) * 0.62;
  const k = size / 2 / half;
  const X = (x: number) => size / 2 + (x - cx) * k;
  const Y = (y: number) => size / 2 - (y - cy) * k;
  const [w1, w2] = r.w;
  const n2 = w1 * w1 + w2 * w2;
  // Points on w·x + b = level nearest the plot centre, and the direction along the line.
  const along = [-w2 / Math.sqrt(n2), w1 / Math.sqrt(n2)];
  const L = half * 3;
  const lineAt = (level: number) => {
    const t = (level - r.b - w1 * cx - w2 * cy) / n2;
    const px = cx + t * w1;
    const py = cy + t * w2;
    return { x1: X(px - L * along[0]!), y1: Y(py - L * along[1]!), x2: X(px + L * along[0]!), y2: Y(py + L * along[1]!) };
  };
  return (
    <Svg width={size} height={size}>
      <G>
        <Rect x={0} y={0} width={size} height={size} fill="none" stroke={c.text} strokeOpacity={0.15} />
        <Line {...lineAt(1)} stroke={c.accent} strokeWidth={1.5} strokeDasharray="6 4" />
        <Line {...lineAt(-1)} stroke={c.secondary} strokeWidth={1.5} strokeDasharray="6 4" />
        <Line {...lineAt(0)} stroke={c.text} strokeWidth={2.5} />
        {r.rows.map((p, i) =>
          p.cls === 1 ? (
            <Circle key={`p${i}`} cx={X(p.x)} cy={Y(p.y)} r={6} fill={c.accent} fillOpacity={0.45} stroke={c.text} strokeWidth={1.2} />
          ) : (
            <Rect key={`p${i}`} x={X(p.x) - 5.5} y={Y(p.y) - 5.5} width={11} height={11} fill={c.secondary} fillOpacity={0.45} stroke={c.text} strokeWidth={1.2} />
          ),
        )}
        {r.supports.map((p, i) => (
          <Circle key={`s${i}`} cx={X(p.x)} cy={Y(p.y)} r={11} fill="none" stroke={c.warning} strokeWidth={2.5} />
        ))}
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

export default function SvmLab() {
  const { c } = useTheme();
  const e0 = SVM_EXAMPLES[0]!;
  const [pos, setPos] = useState(e0.pos);
  const [neg, setNeg] = useState(e0.neg);
  const [test, setTest] = useState(e0.test);
  const [width, setWidth] = useState(320);
  const parsed = parseSvm(pos, neg, test);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SvmResult>(() => solveSvm(parseSvm(e0.pos, e0.neg, e0.test).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSvm(parsed.values));
  const r = last;

  return (
    <Screen title="Support vector machine" subtitle="The hard-margin linear SVM in 2D: the separating line with the widest gap, its support vectors, w and b, and the class of a new point." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SVM_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={pos === e.pos && neg === e.neg && test === e.test}
                  onPress={() => {
                    setPos(e.pos);
                    setNeg(e.neg);
                    setTest(e.test);
                  }}
                  testID={`sv-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Class +1 points (x, y; x, y)" value={pos} onChangeText={setPos} testID="sv-pos" />
            <Input label="Class −1 points (x, y; x, y)" value={neg} onChangeText={setNeg} testID="sv-neg" />
            <Input label="New point to classify (optional)" value={test} onChangeText={setTest} testID="sv-test" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sv-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="sv-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The widest street</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Class +1 as circles and class −1 as squares. The boundary ${r.equation} with the two gutters ${showSvm(r.width / 2)} away on each side. Support vectors ringed: ${r.supports.map((s) => `(${showSvm(s.x)}, ${showSvm(s.y)})`).join(', ')}.`}
            >
              <Plot r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Class +1" />
              <LegendItem color={c.secondary} mark="■" label="Class −1" />
              <LegendItem color={c.text} mark="—" label="Boundary w·x + b = 0" />
              <LegendItem color={c.accent} mark="- -" label="Gutters w·x + b = ±1" />
              <LegendItem color={c.warning} mark="○" label="Support vector" />
            </Row>
            <MonoTable
              label="Every point: y·(w·x + b) is 1 on a gutter and above 1 beyond it"
              header={['Class', 'x', 'y', 'w·x + b', 'y·(w·x + b)', 'SV']}
              rows={r.rows.map((p) => [p.cls === 1 ? '+1' : '−1', showSvm(p.x), showSvm(p.y), showSvm(p.f), showSvm(p.margin), p.support ? 'yes' : ''])}
              testID="sv-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The SVM maximises the margin 2/‖w‖ subject to y·(w·x + b) ≥ 1 for every point. Only the support vectors (on the gutters) fix the line: move any other point without crossing a gutter and nothing changes.'}</T>
            <T variant="small">{'In 2D the best line either is the perpendicular bisector of one +1 and one −1 point, or runs parallel to two points of one class; that is why trying those directions is exact.'}</T>
            <T variant="caption" tone="faint">
              {'Hard margin and a linear kernel only, in two dimensions, up to 12 points per class. Overlapping classes need a soft margin (C) or a kernel, which this lab does not do; it does not solve the dual for the α values.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="svm" />
      </Stack>
    </Screen>
  );
}
