import { useMemo, useState } from 'react';
import { parseCoefficients, routh } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Stable', text: '1 6 11 6' },
  { label: 'Two unstable roots', text: '1 2 3 4 5' },
  { label: 'Zero in the first column', text: '1 2 3 6 5 3' },
  { label: 'Row of zeros', text: '1 2 1 2' },
  { label: 'Row of zeros, unstable', text: '1 1 4 24 3 63' },
] as const;
const START = EXAMPLES[0].text;
const SUP = ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '¹⁰'];

export default function RouthLab() {
  const [text, setText] = useState<string>(START);
  const parsed = useMemo(() => parseCoefficients(text), [text]);
  // The last valid polynomial stays on screen while a mistake is being corrected.
  const [coeffs, setCoeffs] = useState<number[]>(() => parseCoefficients(START).coeffs!);
  if (parsed.coeffs && parsed.coeffs.join(' ') !== coeffs.join(' ')) setCoeffs(parsed.coeffs);
  const r = useMemo(() => routh(coeffs), [coeffs]);
  const label = r.verdict === 'stable' ? 'Stable' : r.verdict === 'unstable' ? 'Unstable' : 'Marginal';

  return (
    <Screen title="Routh–Hurwitz stability" subtitle="The Routh array for a characteristic equation, with both special cases and the roots as a check." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`routh-example-${i}`} />
              ))}
            </Row>
            <Input label="Coefficients, from the highest power of s down" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} keyboardType="numbers-and-punctuation" error={parsed.error} testID="routh-coeffs" />
            <T variant="caption" tone="faint">
              Type 0 for a missing power. For s³ + 6s² + 11s + 6 type 1 6 11 6. Up to degree 10.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="mono" testID="routh-poly">
              {r.polynomial}
            </T>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="routh-verdict" accessibilityLiveRegion="polite">
                {label}: {r.signChanges} sign change{r.signChanges === 1 ? '' : 's'} in the first column
              </T>
              <Badge label={label} tone={r.verdict === 'stable' ? 'accent' : r.verdict === 'unstable' ? 'danger' : 'warning'} />
            </Row>
            <T variant="small" testID="routh-message">
              {r.message}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Routh array</T>
            <MonoTable rows={r.rows.map((row) => [`s${SUP[row.power] ?? row.power}`, ...row.cells])} label="The Routh array, one row for each power of s. The first number in each row is the first column" divider={1} testID="routh-table" />
            {r.rows
              .filter((row) => row.note)
              .map((row) => (
                <T key={row.power} variant="small" testID="routh-note">
                  Row s{SUP[row.power] ?? row.power}: {row.note}
                </T>
              ))}
            {r.auxiliary ? (
              <T variant="bodyStrong" testID="routh-aux">
                Auxiliary equation: {r.auxiliary}
              </T>
            ) : null}
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="routh-extra">
                {n}
              </T>
            ))}
            <T variant="caption" tone="faint">
              Each new element is (b₁ × a₂ − a₁ × b₂) ÷ b₁, where a is the row two above and b is the row above. The number of sign changes down the first column is the number of roots with a positive real part.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Roots, found numerically as a check</T>
            <T variant="mono" testID="routh-roots">
              {r.rootsText.join(',  ')}
            </T>
            <T variant="caption" tone="faint">
              Rounded to 3 decimals. In an exam the array is the method; the roots here only confirm it.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="routh" />
      </Stack>
    </Screen>
  );
}
