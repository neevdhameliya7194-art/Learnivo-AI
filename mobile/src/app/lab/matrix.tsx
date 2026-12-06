import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { determinant, matMulFrames, parseMatrix, transpose, type Matrix } from '@learnivo/shared';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Mode = 'multiply' | 'transpose' | 'determinant';
const fmt = (v: number | null) => (v === null ? '' : Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000));

export default function MatrixLab() {
  const [mode, setMode] = useState<Mode>('multiply');
  const [aText, setAText] = useState('1 2\n3 4');
  const [bText, setBText] = useState('5 6\n7 8');
  const A = useMemo(() => parseMatrix(aText), [aText]);
  const B = useMemo(() => parseMatrix(bText), [bText]);

  return (
    <Screen title="Matrices" subtitle="See where every number in the answer comes from" back>
      <Stack gap={space.md}>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'multiply', label: 'A × B' },
            { value: 'transpose', label: 'Transpose' },
            { value: 'determinant', label: 'Determinant' },
          ]}
        />
        <Card>
          <Stack gap={space.sm}>
            <Input label="Matrix A (one row per line, up to 4×4)" value={aText} onChangeText={setAText} multiline error={A.error} style={{ minHeight: 90 }} testID="matrix-a" />
            {mode === 'multiply' ? <Input label="Matrix B" value={bText} onChangeText={setBText} multiline error={B.error} style={{ minHeight: 90 }} testID="matrix-b" /> : null}
          </Stack>
        </Card>
        {A.error ? null : mode === 'multiply' ? B.error ? null : <Multiply A={A.m} B={B.m} /> : mode === 'transpose' ? <Transpose A={A.m} /> : <Determinant A={A.m} />}
      </Stack>
    </Screen>
  );
}

function Multiply({ A, B }: { A: Matrix; B: Matrix }) {
  const { frames, error } = useMemo(() => matMulFrames(A, B), [A, B]);
  const s = useStepper(Math.max(1, frames.length), `${JSON.stringify(A)}|${JSON.stringify(B)}`);
  if (error) {
    return (
      <Card>
        <T tone="danger" testID="matrix-error">
          {error}
        </T>
      </Card>
    );
  }
  const f = frames[s.index]!;
  const [i, j] = f.cell ?? [-1, -1];
  return (
    <Card>
      <Stack gap={space.md}>
        <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
          <Grid name="A" m={A} rowHl={i} />
          <Grid name="B" m={B} colHl={j} />
          <Grid name="A × B" m={f.result} cellHl={f.cell} testID="matrix-result" />
        </Row>
        <StepControls s={s} note={f.note} />
        <T variant="small" tone="muted">
          Each answer cell is row i of A “dotted” with column j of B, so A’s column count must equal B’s row count. In general A × B ≠ B × A.
        </T>
      </Stack>
    </Card>
  );
}

function Transpose({ A }: { A: Matrix }) {
  return (
    <Card>
      <Stack gap={space.md}>
        <Row wrap gap={space.lg} style={{ alignItems: 'flex-start' }}>
          <Grid name="A" m={A} />
          <Grid name="Aᵀ" m={transpose(A)} testID="matrix-result" />
        </Row>
        <T variant="small" tone="muted">
          Row i of A becomes column i of Aᵀ: an {A.length}×{A[0]!.length} matrix becomes {A[0]!.length}×{A.length}.
        </T>
      </Stack>
    </Card>
  );
}

function Determinant({ A }: { A: Matrix }) {
  const d = determinant(A);
  return (
    <Card>
      <Stack gap={space.sm}>
        <Grid name="A" m={A} />
        {d.error ? (
          <T tone="danger" testID="matrix-error">
            {d.error}
          </T>
        ) : (
          <>
            {d.steps.map((st, k) => (
              <T key={k} variant="mono">
                {st}
              </T>
            ))}
            <T variant="h3" testID="matrix-det">
              det(A) = {fmt(d.value)}
            </T>
            <T variant="small" tone="muted">
              {d.value === 0 ? 'The determinant is 0, so A is singular: it has no inverse and its rows are linearly dependent.' : 'The determinant is not 0, so A has an inverse.'}
            </T>
          </>
        )}
      </Stack>
    </Card>
  );
}

function Grid({ name, m, rowHl = -1, colHl = -1, cellHl, testID }: { name: string; m: (number | null)[][]; rowHl?: number; colHl?: number; cellHl?: [number, number]; testID?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ gap: 4 }} testID={testID}>
      <T variant="smallStrong">{name}</T>
      <View accessible accessibilityRole="image" accessibilityLabel={`${name}: ${m.map((r, ri) => `row ${ri + 1}: ${r.map((v) => (v === null ? 'blank' : fmt(v))).join(', ')}`).join('; ')}`} style={{ gap: 3 }}>
        {m.map((r, ri) => (
          <View key={ri} style={{ flexDirection: 'row', gap: 3 }}>
            {r.map((v, ci) => {
              const hl = ri === rowHl || ci === colHl;
              const cell = cellHl && cellHl[0] === ri && cellHl[1] === ci;
              return (
                <View
                  key={ci}
                  style={{
                    minWidth: 40,
                    height: 36,
                    paddingHorizontal: 4,
                    borderRadius: radius.sm / 2,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderWidth: cell || hl ? 2 : 1,
                    borderColor: cell ? c.warning : hl ? c.secondary : c.border,
                    backgroundColor: cell ? c.warningSoft : hl ? c.secondarySoft : c.bgElevated,
                  }}>
                  <T variant="smallStrong">{fmt(v)}</T>
                </View>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
