import { useState } from 'react';
import { eigen, parseEigenMatrix, showNum, type EigenResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Symmetric 2×2', text: '2 1\n1 2' },
  { label: '3×3 with 1, 2, 3', text: '1 0 -1\n1 2 1\n2 2 3' },
  { label: 'Repeated eigenvalue', text: '2 1 1\n1 2 1\n1 1 2' },
  { label: 'Not diagonalisable', text: '2 1\n0 2' },
  { label: 'Rotation (complex)', text: '0 -1\n1 0' },
] as const;

export default function EigenLab() {
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const parsed = parseEigenMatrix(text);
  // The last valid matrix stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ m: number[][]; r: EigenResult; text: string }>(() => {
    const m = parseEigenMatrix(EXAMPLES[0].text).m!;
    return { m, r: eigen(m), text: EXAMPLES[0].text };
  });
  if (parsed.m && last.text !== text) setLast({ m: parsed.m, r: eigen(parsed.m), text });
  const { m, r } = last;

  return (
    <Screen title="Eigenvalues and eigenvectors" subtitle="The characteristic equation of a 2×2 or 3×3 matrix, its eigenvalues, and an eigenvector for each." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`eigen-example-${i}`} />
              ))}
            </Row>
            <Input label="Matrix, one row per line" value={text} onChangeText={setText} multiline numberOfLines={3} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="eigen-matrix" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="eigen-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last matrix that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Separate numbers with spaces or commas. Rows can also be separated by semicolons, like 2 1; 1 2.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="eigen-answer" accessibilityLiveRegion="polite">
              λ = {r.values.map((v) => `${v.text}${v.multiplicity > 1 ? ` (${v.multiplicity} times)` : ''}`).join(', ')}
            </T>
            <MonoTable rows={m.map((row) => row.map(showNum))} label={`The ${r.n} by ${r.n} matrix A`} testID="eigen-shown" />
            <T variant="small" testID="eigen-equation">
              {r.equation}
            </T>
            {r.values.map((v) => (
              <T key={v.text} variant="small" testID="eigen-vector">
                λ = {v.text}: {v.im !== 0 ? 'complex eigenvector, not shown' : `v = ${v.vectors.map((x) => `(${x.map(showNum).join(', ')})`).join(' and ')}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="eigen-step">
                {i + 1}. {s}
              </T>
            ))}
            {r.notes.map((s) => (
              <T key={s} variant="small" tone="muted" testID="eigen-note">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Eigenvalues solve |A − λI| = 0. Their sum is the trace and their product is the determinant. For each λ, an eigenvector is any non-zero solution of (A − λI)v = 0.</T>
            <T variant="small">An eigenvector is fixed only up to a multiple: (1, 1) and (2, 2) are the same answer. This lab shows the smallest whole-number form when there is one.</T>
            <T variant="caption" tone="faint">Values are rounded to 4 decimal places. When an eigenvalue is repeated with two eigenvectors, any two independent vectors of that plane are correct; your book may list a different pair.</T>
          </Stack>
        </Card>
        <PractiseLink topics="eigen" />
      </Stack>
    </Screen>
  );
}
