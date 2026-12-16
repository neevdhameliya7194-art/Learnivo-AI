import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { QUADFORM_EXAMPLES, evalQuadForm, parseQuadForm, showQf, solveQuadForm, type QfResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Points of the level curve Q(x, y) = level along rays from the origin: r = √(level / Q(u)). */
function levelPath(a: number[][], level: number, scale: number, cx: number, cy: number) {
  const segs: string[] = [];
  let open = false;
  for (let k = 0; k <= 360; k++) {
    const th = (k * Math.PI) / 180;
    const q = evalQuadForm(a, [Math.cos(th), Math.sin(th)]);
    const r = q * level > 1e-9 ? Math.sqrt(level / q) : Infinity;
    if (!Number.isFinite(r) || r > 3.2) {
      open = false;
      continue;
    }
    const x = cx + r * Math.cos(th) * scale;
    const y = cy - r * Math.sin(th) * scale;
    segs.push(`${open ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`);
    open = true;
  }
  return segs.join(' ');
}

/** Two variables: the curves Q = 1 and Q = −1 with the principal axes (the eigenvectors). */
function LevelCurves({ r, pick, width }: { r: QfResult; pick: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 420);
  const h = 260;
  const cx = w / 2;
  const cy = h / 2;
  const scale = (h / 2 - 10) / 3;
  const a = r.input.a;
  const plus = levelPath(a, 1, scale, cx, cy);
  const minus = levelPath(a, -1, scale, cx, cy);
  return (
    <Svg width={w} height={h}>
      <Rect x={cx - 3 * scale} y={cy - 3 * scale} width={6 * scale} height={6 * scale} fill="none" stroke={c.border} />
      <Line x1={cx - 3 * scale} y1={cy} x2={cx + 3 * scale} y2={cy} stroke={c.border} />
      <Line x1={cx} y1={cy - 3 * scale} x2={cx} y2={cy + 3 * scale} stroke={c.border} />
      <SvgText x={cx + 3 * scale - 4} y={cy - 4} fontSize={11} textAnchor="end" fill={c.text}>
        x
      </SvgText>
      <SvgText x={cx + 4} y={cy - 3 * scale + 12} fontSize={11} fill={c.text}>
        y
      </SvgText>
      {plus ? <Path d={plus} stroke={c.accent} strokeWidth={2.5} fill="none" /> : null}
      {minus ? <Path d={minus} stroke={c.secondary} strokeWidth={2.5} strokeDasharray="6 4" fill="none" /> : null}
      {r.vectors.map((v, k) => {
        const on = k === pick;
        const len = 2.9 * scale;
        return (
          <G key={k}>
            <Line x1={cx - v[0]! * len} y1={cy + v[1]! * len} x2={cx + v[0]! * len} y2={cy - v[1]! * len} stroke={c.text} strokeWidth={on ? 2 : 1} strokeOpacity={on ? 1 : 0.45} strokeDasharray={on ? undefined : '3 3'} />
            <SvgText x={cx + v[0]! * len + (v[0]! >= 0 ? -4 : 4)} y={cy - v[1]! * len + (v[1]! >= 0 ? 14 : -6)} fontSize={11} fontWeight={on ? 'bold' : 'normal'} textAnchor={v[0]! >= 0 ? 'end' : 'start'} fill={c.text}>
              {`y${k === 0 ? '₁' : '₂'} (λ = ${showQf(r.eigen[k]!)})`}
            </SvgText>
          </G>
        );
      })}
      <Circle cx={cx} cy={cy} r={3} fill={c.text} />
    </Svg>
  );
}

/** Every eigenvalue as a bar from zero: the signs decide the nature. */
function EigenBars({ r, pick, width }: { r: QfResult; pick: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 520);
  const rowH = 34;
  const h = r.eigen.length * rowH + 16;
  const big = Math.max(...r.eigen.map(Math.abs), 1e-9);
  const mid = w / 2;
  const half = w / 2 - 70;
  return (
    <Svg width={w} height={h}>
      <Line x1={mid} y1={4} x2={mid} y2={h - 4} stroke={c.text} strokeWidth={1} />
      {r.eigen.map((l, k) => {
        const len = (Math.abs(l) / big) * half;
        const y = 8 + k * rowH;
        const on = k === pick;
        const col = l > 0 ? c.accent : l < 0 ? c.secondary : c.text;
        return (
          <G key={k}>
            <Rect x={l >= 0 ? mid : mid - len} y={y} width={Math.max(len, 2)} height={rowH - 12} fill={col} fillOpacity={on ? 0.55 : 0.25} stroke={col} strokeWidth={on ? 2 : 1} />
            <SvgText x={l >= 0 ? mid + len + 6 : mid - len - 6} y={y + 16} fontSize={12} fontWeight={on ? 'bold' : 'normal'} textAnchor={l >= 0 ? 'start' : 'end'} fill={c.text}>
              {`λ${['₁', '₂', '₃'][k]} = ${showQf(l)}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

const vec = (v: number[]) => `(${v.map(showQf).join(', ')})`;
const first = QUADFORM_EXAMPLES[0]!.text;
const solve = (text: string) => {
  const p = parseQuadForm(text);
  return p.values ? { r: solveQuadForm(p.values) } : { error: p.error };
};

export default function QuadFormLab() {
  const { c } = useTheme();
  const [text, setText] = useState(first);
  const [width, setWidth] = useState(320);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QfResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.eigen.length, JSON.stringify(r.input));
  const k = s.index;
  const l = r.eigen[k]!;
  const note = `λ${['₁', '₂', '₃'][k]} = ${showQf(l)} with unit eigenvector ${vec(r.vectors[k]!)}: along it Q = ${showQf(l)} × (distance)², so it ${l > 0 ? 'adds a positive' : l < 0 ? 'adds a negative' : 'adds nothing, a zero'} term to the canonical form.`;

  return (
    <Screen title="Quadratic forms" subtitle="The nature of a quadratic form from its eigenvalues: the symmetric matrix, the canonical form by an orthogonal change of variables, rank, index, signature and Sylvester's leading minors." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {QUADFORM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`qf-example-${i}`} />
              ))}
            </Row>
            <Input label="Quadratic form in x, y (and z), such as 3x² + 2xy − 4yz (x^2 also works)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="qf-form" />
            {now.error ? (
              <T variant="small" tone="danger" testID="qf-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="qf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Eigenvalues ${r.eigen.map(showQf).join(', ')}. ${note}`}>
              {r.input.n === 2 ? <LevelCurves r={r} pick={k} width={width} /> : null}
              <EigenBars r={r} pick={k} width={width} />
            </View>
            <Row wrap gap={space.md}>
              {r.input.n === 2 ? <LegendItem color={c.accent} mark="—" label="curve Q = 1" /> : null}
              {r.input.n === 2 ? <LegendItem color={c.secondary} mark="- -" label="curve Q = −1" /> : null}
              {r.input.n === 2 ? <LegendItem color={c.text} mark="│" label="principal axis (eigenvector)" /> : null}
              <LegendItem color={c.accent} mark="▮" label="positive eigenvalue" />
              <LegendItem color={c.secondary} mark="▮" label="negative eigenvalue" />
            </Row>
            <StepControls s={s} note={note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`qf-step-${i}`}>
                {x}
              </T>
            ))}
            <T variant="smallStrong">Matrix A of the form</T>
            <MonoTable label="Matrix A" header={['', ...r.vars]} rows={r.input.a.map((row, i) => [r.vars[i]!, ...row.map(showQf)])} testID="qf-matrix" />
            <T variant="smallStrong">Eigenvalues and unit eigenvectors (columns of P)</T>
            <MonoTable label="Eigenvalues and eigenvectors" header={['', 'λ', 'eigenvector']} rows={r.eigen.map((x, i) => [`y${['₁', '₂', '₃'][i]}`, showQf(x), vec(r.vectors[i]!)])} testID="qf-eigen" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A = the symmetric matrix of Q: squares on the diagonal, half of each xᵢxⱼ coefficient in positions (i, j) and (j, i). Q = XᵀAX.'}</T>
            <T variant="small">{'X = PY with P orthogonal (unit eigenvectors as columns) turns Q into λ₁y₁² + λ₂y₂² + λ₃y₃². Rank = nonzero eigenvalues, index p = positive ones, signature = p − (negative ones).'}</T>
            <T variant="small">{'All eigenvalues > 0: positive definite; all < 0: negative definite; ≥ 0 with a zero: positive semidefinite; ≤ 0 with a zero: negative semidefinite; mixed signs: indefinite. Sylvester: all leading minors > 0 means positive definite; −, +, − means negative definite.'}</T>
            <T variant="caption" tone="faint">
              {'Two or three variables (x, y, z), real coefficients up to 1000. Eigenvalues are computed numerically (Jacobi rotations) and shown to 4 significant figures; an eigenvalue within 10⁻⁹ of 0 is treated as 0. With repeated eigenvalues any orthonormal set of eigenvectors is correct, so a book may show a different P.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="quadform" />
      </Stack>
    </Screen>
  );
}
