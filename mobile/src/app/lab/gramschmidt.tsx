import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Text as SvgText } from 'react-native-svg';
import { parseGramSchmidt, showGs, showGsVector, solveGramSchmidt, type GsResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two vectors in the plane', text: '3 1; 2 2' },
  { label: 'Three vectors in space', text: '1 1 0; 1 0 1; 0 1 1' },
  { label: 'A dependent vector', text: '1 2 0; 2 4 0; 0 1 1' },
];

/** Plane vectors are drawn as they are; space vectors with the z axis slanting down to the left. */
function project(v: readonly number[]): [number, number] {
  const z = v[2] ?? 0;
  return [v[0]! - 0.5 * z * Math.SQRT1_2, v[1]! - 0.5 * z * Math.SQRT1_2];
}

function Arrow({ from, to, color, label, dashed, width }: { from: [number, number]; to: [number, number]; color: string; label: string; dashed?: boolean; width: number }) {
  const { c } = useTheme();
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const len = Math.hypot(dx, dy);
  if (len < 1) return null;
  const ux = dx / len;
  const uy = dy / len;
  const head = Math.min(9, len * 0.4);
  const bx = to[0] - ux * head;
  const by = to[1] - uy * head;
  const lx = to[0] + ux * 10;
  const ly = to[1] + uy * 10 + 4;
  return (
    <G>
      <Line x1={from[0]} y1={from[1]} x2={bx} y2={by} stroke={color} strokeWidth={width} strokeDasharray={dashed ? '5 4' : undefined} />
      <Polygon points={`${to[0]},${to[1]} ${bx - uy * head * 0.45},${by + ux * head * 0.45} ${bx + uy * head * 0.45},${by - ux * head * 0.45}`} fill={color} />
      <SvgText x={lx} y={ly} fontSize={12} fontWeight="bold" fill={c.text} textAnchor="middle">
        {label}
      </SvgText>
    </G>
  );
}

/** The original vectors, the orthogonal u's found so far, and the projection taken off the current vector. */
function VectorDiagram({ r, index, width }: { r: GsResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 440));
  const axes = r.dim === 3 ? [[1, 0, 0], [0, 1, 0], [0, 0, 1]] : [[1, 0], [0, 1]];
  const raw = [...r.input.vectors, ...r.steps.map((s) => s.u), ...r.steps.map((s) => s.proj)];
  const pts = raw.map(project);
  const reach = Math.max(1e-9, ...raw.map((v) => Math.max(...v.map(Math.abs))));
  // Each axis runs from the smallest to the largest value of its component (at least a stub on the positive side).
  const ends = axes.map((_, i) => ({ lo: Math.min(0, ...raw.map((v) => v[i]!)) * 1.08, hi: Math.max(reach * 0.3, ...raw.map((v) => v[i]!)) * 1.08 }));
  const along = (i: number, t: number) => axes[i]!.map((x) => x * t);
  // Fit the box around the vectors, the origin and the axes, not around the whole plane.
  const all = [...pts, [0, 0] as [number, number], ...ends.flatMap((e, i) => [project(along(i, e.lo)), project(along(i, e.hi))])];
  const minX = Math.min(...all.map((p) => p[0]));
  const maxX = Math.max(...all.map((p) => p[0]));
  const minY = Math.min(...all.map((p) => p[1]));
  const maxY = Math.max(...all.map((p) => p[1]));
  const pad = 28;
  const scale = Math.min((w - 2 * pad) / Math.max(maxX - minX, 1e-9), (w * 0.8 - 2 * pad) / Math.max(maxY - minY, 1e-9));
  const h = Math.round((maxY - minY) * scale + 2 * pad);
  const ox = pad + (w - 2 * pad - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = pad + maxY * scale;
  const at = (v: readonly number[]): [number, number] => {
    const [x, y] = project(v);
    return [ox + x * scale, oy - y * scale];
  };
  const origin: [number, number] = [ox, oy];
  const step = r.steps[index]!;
  const names = ['x', 'y', 'z'];
  return (
    <Svg width={w} height={h}>
      <G>
        {axes.map((_, i) => {
          const end = at(along(i, ends[i]!.hi));
          const neg = at(along(i, ends[i]!.lo));
          return (
            <G key={names[i]}>
              <Line x1={neg[0]} y1={neg[1]} x2={end[0]} y2={end[1]} stroke={c.border} strokeWidth={1} />
              <SvgText x={end[0] + 4} y={end[1] - 4} fontSize={11} fill={c.text}>
                {names[i]}
              </SvgText>
            </G>
          );
        })}
        {r.input.vectors.map((v, i) => (i === index ? null : <Arrow key={`v${i}`} from={origin} to={at(v)} color={c.secondary} label={`v${i + 1}`} width={1.5} />))}
        {r.steps.slice(0, index).map((s) => (s.e ? <Arrow key={`u${s.k}`} from={origin} to={at(s.u)} color={c.accent} label={`u${s.k}`} width={2.5} /> : null))}
        {step.coeffs.length ? <Arrow from={origin} to={at(step.proj)} color={c.warning} label="p" dashed width={2} /> : null}
        <Arrow from={origin} to={at(step.v)} color={c.secondary} label={`v${step.k}`} width={2} />
        {step.e && step.coeffs.length ? <Arrow from={at(step.proj)} to={at(step.v)} color={c.accent} label="" dashed width={2} /> : null}
        {step.e ? <Arrow from={origin} to={at(step.u)} color={c.accent} label={`u${step.k}`} width={3} /> : null}
      </G>
    </Svg>
  );
}

export default function GramSchmidtLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseGramSchmidt(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<GsResult>(() => solveGramSchmidt(parseGramSchmidt(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveGramSchmidt(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="Gram–Schmidt orthogonalisation" subtitle="Turn a set of vectors into an orthonormal basis: subtract the projection on every earlier direction, then divide by the length, vector by vector." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`gs-example-${i}`} />
              ))}
            </Row>
            <Input label="Vectors, separated by semicolons, such as 1 1 0; 1 0 1 (2 or 3 components, up to 4 vectors)" value={text} onChangeText={setText} autoCorrect={false} testID="gs-vectors" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="gs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${step.k}: v${step.k} = ${showGsVector(step.v)}, projection on earlier directions ${showGsVector(step.proj)}, u${step.k} = ${showGsVector(step.u)}.`}
            >
              <VectorDiagram r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="→" label="Given vector v" />
              <LegendItem color={c.warning} mark="⇢" label="Projection p on earlier u's" />
              <LegendItem color={c.accent} mark="→" label="Orthogonal vector u = v − p" />
            </Row>
            {r.dim === 3 ? (
              <T variant="caption" tone="muted">
                {'The z axis is drawn slanting down to the left, so right angles in space may not look square on the flat picture.'}
              </T>
            ) : null}
            <StepControls s={s} note={`${step.k}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every vector</T>
            <MonoTable
              label="Each vector with its orthogonal part and unit vector"
              header={['k', 'v', 'u', '‖u‖', 'e']}
              rows={r.steps.map((x) => [String(x.k), showGsVector(x.v), showGsVector(x.u), showGs(x.norm), x.e ? showGsVector(x.e) : 'dropped'])}
              testID="gs-table"
            />
            {r.q && r.r ? (
              <Stack gap={space.xs}>
                <T variant="h3">A = QR</T>
                <T variant="small">{'Q has the e vectors as its columns; R = Qᵀ A is upper triangular, with the lengths ‖u‖ on its diagonal.'}</T>
                <T variant="smallStrong">Q</T>
                <MonoTable label="The matrix Q" rows={r.q.map((row) => row.map(showGs))} testID="gs-q" />
                <T variant="smallStrong">R</T>
                <MonoTable label="The matrix R" rows={r.r.map((row) => row.map(showGs))} testID="gs-r" />
              </Stack>
            ) : (
              <T variant="small" tone="muted" testID="gs-noqr">
                {'A = QR needs every vector to be independent, so it is not shown for these vectors.'}
              </T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'uk = vk − Σ (vk·uj ÷ uj·uj) uj over every earlier u: take away the shadow of vk on each direction already found; what is left is at right angles to all of them.'}</T>
            <T variant="small">{'Normalise at the end: ek = uk ÷ ‖uk‖. The e vectors span the same space as the v vectors, in the same order.'}</T>
            <T variant="small">{'If some uk comes out as the zero vector, vk is a combination of the earlier vectors; drop it. The number of e vectors is the rank.'}</T>
            <T variant="caption" tone="faint">
              {'Classical Gram–Schmidt on up to four vectors with 2 or 3 real components, in ordinary floating point shown to 4 significant figures. Software uses modified Gram–Schmidt or Householder reflections, which lose less accuracy when vectors are nearly parallel.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="gram" />
      </Stack>
    </Screen>
  );
}
