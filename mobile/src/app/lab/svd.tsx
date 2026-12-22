import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseSvd, showSvd, solveSvd, type SvdResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '2 × 2', text: '3 0\n4 5' },
  { label: 'Rank 1', text: '1 2\n2 4' },
  { label: '2 × 3', text: '3 2 2\n2 3 -2' },
  { label: 'Nearly rank 1', text: '4 4\n3 3.2' },
];

/** An arrow from the centre of a panel, with its name past the tip. */
function Arrow({ cx, cy, x, y, color, label, max }: { cx: number; cy: number; x: number; y: number; color: string; label: string; max: number }) {
  const { c } = useTheme();
  const len = Math.hypot(x, y);
  if (len < 3) return null;
  const [dx, dy] = [x / len, y / len];
  const [tx, ty] = [cx + x, cy - y];
  const head = `${tx},${ty} ${tx - 8 * dx + 4 * dy},${ty + 8 * dy + 4 * dx} ${tx - 8 * dx - 4 * dy},${ty + 8 * dy - 4 * dx}`;
  const out = Math.min(len + 13, max);
  return (
    <G>
      <Line x1={cx} y1={cy} x2={tx} y2={ty} stroke={color} strokeWidth={2.6} />
      <Polygon points={head} fill={color} />
      <SvgText x={cx + out * dx} y={cy - out * dy + 4} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
        {label}
      </SvgText>
    </G>
  );
}

/** The unit circle and what the matrix turns it into. Each side has its own scale. */
function Picture({ r, width }: { r: SvdResult; width: number }) {
  const { c } = useTheme();
  const half = width / 2;
  const R = Math.min(half / 2 - 24, 90);
  const cy = R + 28;
  const [cx1, cx2] = [half / 2, half + half / 2];
  const k = R / r.sigma[0];
  const turn = Array.from({ length: 72 }, (_, i) => (i * Math.PI) / 36);
  const image = turn.map((t) => [r.a[0]![0]! * Math.cos(t) + r.a[0]![1]! * Math.sin(t), r.a[1]![0]! * Math.cos(t) + r.a[1]![1]! * Math.sin(t)] as const);
  return (
    <Svg width={width} height={cy + R + 40}>
      {[cx1, cx2].map((x) => (
        <G key={x}>
          <Line x1={x - R - 8} y1={cy} x2={x + R + 8} y2={cy} stroke={c.text} strokeOpacity={0.25} />
          <Line x1={x} y1={cy - R - 8} x2={x} y2={cy + R + 8} stroke={c.text} strokeOpacity={0.25} />
        </G>
      ))}
      <Circle cx={cx1} cy={cy} r={R} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2} />
      <Polygon points={image.map(([x, y]) => `${(cx2 + k * x).toFixed(1)},${(cy - k * y).toFixed(1)}`).join(' ')} fill={c.accent} fillOpacity={0.12} stroke={c.accent} strokeWidth={2} />
      <Arrow cx={cx1} cy={cy} x={R * r.v[0][0]!} y={R * r.v[0][1]!} color={c.secondary} label="v₁" max={R + 16} />
      <Arrow cx={cx1} cy={cy} x={R * r.v[1][0]!} y={R * r.v[1][1]!} color={c.warning} label="v₂" max={R + 16} />
      <Arrow cx={cx2} cy={cy} x={k * r.sigma[0] * r.u[0][0]!} y={k * r.sigma[0] * r.u[0][1]!} color={c.secondary} label="σ₁u₁" max={R + 16} />
      <Arrow cx={cx2} cy={cy} x={k * r.sigma[1] * r.u[1][0]!} y={k * r.sigma[1] * r.u[1][1]!} color={c.warning} label="σ₂u₂" max={R + 16} />
      <SvgText x={cx1} y={cy + R + 34} fontSize={11} textAnchor="middle" fill={c.text}>
        unit circle
      </SvgText>
      <SvgText x={cx2} y={cy + R + 34} fontSize={11} textAnchor="middle" fill={c.text}>
        after A
      </SvgText>
    </Svg>
  );
}

export default function SvdLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseSvd(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SvdResult>(() => solveSvd(parseSvd(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.a)) setLast(solveSvd(parsed.values));
  const r = last;
  const cols = (x: [number[], number[]]) => x[0].map((_, i) => [showSvd(x[0][i]!), showSvd(x[1][i]!)]);
  const square = r.m === 2 && r.n === 2;

  return (
    <Screen title="Singular value decomposition" subtitle="Any matrix is a turn, a stretch along two directions and another turn." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`svd-example-${i}`} />
              ))}
            </Row>
            <Input label="Matrix A, one row on each line (2 × 2, 2 × 3 or 3 × 2)" value={text} onChangeText={setText} multiline autoCorrect={false} testID="svd-matrix" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="svd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="svd-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="svd-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What A does to a circle</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              {square ? (
                <View
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`The unit circle becomes ${r.rank === 1 ? `a line segment reaching ${showSvd(r.sigma[0])} each way` : `an ellipse with half-axes ${showSvd(r.sigma[0])} and ${showSvd(r.sigma[1])}`}. The direction v₁ goes to σ₁u₁ and v₂ goes to σ₂u₂.`}
                >
                  <Picture r={r} width={width} />
                </View>
              ) : (
                <T variant="small" testID="svd-nopicture">
                  {r.n === 3 ? 'A 2 × 3 matrix flattens a ball in space to a filled ellipse. Type a 2 × 2 matrix to see the picture.' : 'A 3 × 2 matrix turns a flat circle into an ellipse tilted in space. Type a 2 × 2 matrix to see the picture.'}
                </T>
              )}
            </View>
            {square ? (
              <Row wrap gap={space.md}>
                <LegendItem color={c.secondary} mark="1" label="v₁ goes to σ₁u₁, the longest stretch" />
                <LegendItem color={c.warning} mark="2" label="v₂ goes to σ₂u₂, the shortest" />
              </Row>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">U, Σ and V</T>
            <MonoTable label="Columns of U" header={['u₁', 'u₂']} rows={cols(r.u)} testID="svd-u" />
            <MonoTable label="Singular values" header={['Σ', '']} rows={[[showSvd(r.sigma[0]), '0'], ['0', showSvd(r.sigma[1])]]} testID="svd-s" />
            <MonoTable label="Columns of V" header={['v₁', 'v₂']} rows={cols(r.v)} testID="svd-v" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Closest matrix of rank 1</T>
            <MonoTable label="Rank 1 approximation" rows={r.rank1.map((row) => row.map(showSvd))} testID="svd-rank1" />
            <T variant="small" testID="svd-energy">
              {`σ₁u₁v₁ᵀ keeps σ₁²/(σ₁² + σ₂²) = ${showSvd(r.energy * 100)}% of the sum of squares. It misses A by σ₂ = ${showSvd(r.sigma[1])} (root of the sum of squared errors).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'A = U Σ Vᵀ\nAᵀA v = σ² v    A v = σ u\n|det A| = σ₁σ₂  (square A)'}
            </T>
            <T variant="small">Every matrix has an SVD, even one that is not square or cannot be diagonalised. The number of non-zero singular values is the rank.</T>
            <T variant="small">Dropping the small singular values leaves the best low-rank copy. Image compression, recommendations and PCA all use this.</T>
            <T variant="caption" tone="faint">
              This is the reduced SVD, with two columns in U and V. The full form adds a third column to the larger one. A pair uᵢ, vᵢ may both change sign, so another book can show the opposite signs. Large matrices are not solved through AᵀA, which loses accuracy.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="svd" />
      </Stack>
    </Screen>
  );
}
