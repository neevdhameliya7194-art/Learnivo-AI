import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { invertMatrix, parseSquare, parseSystem, solveSystem, type LinearSystem, type Q, type RowStep } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Mode = 'solve' | 'inverse';
const EXAMPLES = [
  { label: 'One solution', text: '2x + y - z = 8\n-3x - y + 2z = -11\n-2x + y + 2z = -3' },
  { label: 'No solution', text: 'x + y + z = 6\nx + 2y + 3z = 10\nx + 2y + 3z = 12' },
  { label: 'Infinitely many', text: 'x + 2y - z = 3\n2x + 4y + z = 9' },
];
const KIND = { unique: 'One solution', none: 'No solution', infinite: 'Infinitely many solutions' } as const;

function Steps({ steps, divider }: { steps: RowStep[]; divider: number }) {
  const { c } = useTheme();
  return (
    <Card>
      <Stack gap={space.md}>
        <T variant="h3">Row operations</T>
        {steps.length ? null : <T variant="small">The matrix is already in reduced form, so no row operation is needed.</T>}
        {steps.map((s, i) => (
          <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: c.border, paddingLeft: space.sm, gap: 4 }}>
            <T variant="smallStrong" testID="lin-step">
              {i + 1}. {s.op}
            </T>
            <MonoTable rows={s.matrix} divider={divider} label={`Matrix after step ${i + 1}`} />
          </View>
        ))}
        <T variant="caption" tone="faint">
          R1, R2, … are the rows. Everything is kept as exact fractions, so there is no rounding.
        </T>
      </Stack>
    </Card>
  );
}

function Solve() {
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const parsed = useMemo(() => parseSystem(text), [text]);
  // The last valid system stays on screen while a mistake is being corrected.
  const [sys, setSys] = useState<LinearSystem>(() => parseSystem(EXAMPLES[0]!.text).system!);
  const key = (s: LinearSystem) => `${s.vars.join(',')}|${s.rows.map((r) => r.map((q) => `${q.n}/${q.d}`).join(' ')).join(';')}`;
  if (parsed.system && key(parsed.system) !== key(sys)) setSys(parsed.system);
  const r = useMemo(() => solveSystem(sys), [sys]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {EXAMPLES.map((e, i) => (
              <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`lin-example-${i}`} />
            ))}
          </Row>
          <Input label="Equations, one per line (up to 6 unknowns)" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 110 }} error={parsed.error} testID="lin-input" />
          <T variant="caption" tone="faint">
            Write 2x + 3y - z = 5, or just the numbers of the augmented matrix (2 3 -1 5). Fractions such as 1/2 and decimals are fine.
          </T>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <Row wrap>
            <T variant="h3" style={{ flex: 1 }} testID="lin-kind" accessibilityLiveRegion="polite">
              {KIND[r.kind]}
            </T>
            <Badge label={`rank A = ${r.rankA}`} tone="secondary" />
            <Badge label={`rank [A | b] = ${r.rankAugmented}`} tone="secondary" />
          </Row>
          {r.solution.map((s) => (
            <T key={s} variant="h2" testID="lin-solution" selectable>
              {s}
            </T>
          ))}
          <T variant="small" tone="muted" testID="lin-reason">
            {r.reason}
          </T>
          {r.kind === 'infinite' ? (
            <T variant="caption" tone="faint">
              A free variable can take any value; each choice gives one solution.
            </T>
          ) : null}
        </Stack>
      </Card>
      <Steps steps={r.steps} divider={sys.vars.length} />
    </>
  );
}

function Inverse() {
  const [text, setText] = useState('4 7\n2 6');
  const parsed = useMemo(() => parseSquare(text), [text]);
  const [m, setM] = useState<Q[][]>(() => parseSquare('4 7\n2 6').m!);
  const key = (x: Q[][]) => x.map((r) => r.map((q) => `${q.n}/${q.d}`).join(' ')).join(';');
  if (parsed.m && key(parsed.m) !== key(m)) setM(parsed.m);
  const r = useMemo(() => invertMatrix(m), [m]);
  return (
    <>
      <Card>
        <Input label="Square matrix, one row per line (up to 5×5)" value={text} onChangeText={setText} multiline autoCapitalize="none" style={{ minHeight: 100 }} error={parsed.error} testID="inv-input" />
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <Row wrap>
            <T variant="h3" style={{ flex: 1 }} testID="inv-det" accessibilityLiveRegion="polite">
              Determinant = {r.determinant}
            </T>
            <Badge label={`rank ${r.rank}`} tone="secondary" />
          </Row>
          {r.inverse ? (
            <>
              <T variant="caption" tone="muted">
                Inverse
              </T>
              <MonoTable rows={r.inverse} label="Inverse matrix" testID="inv-matrix" />
            </>
          ) : (
            <Badge label="No inverse (singular matrix)" tone="warning" />
          )}
          <T variant="small" tone="muted" testID="inv-reason">
            {r.reason}
          </T>
        </Stack>
      </Card>
      <Steps steps={r.steps} divider={m.length} />
    </>
  );
}

export default function LinearLab() {
  const [mode, setMode] = useState<Mode>('solve');
  return (
    <Screen title="Linear equations" subtitle="Gauss–Jordan elimination in exact fractions: the solution, the ranks, the inverse, and every row operation." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Solve equations" selected={mode === 'solve'} onPress={() => setMode('solve')} testID="lin-mode-solve" />
          <Chip label="Inverse and determinant" selected={mode === 'inverse'} onPress={() => setMode('inverse')} testID="lin-mode-inverse" />
        </Row>
        {mode === 'solve' ? <Solve /> : <Inverse />}
      </Stack>
    </Screen>
  );
}
