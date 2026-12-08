import { useState } from 'react';
import { interpolate, parseInterpPoints, parseQ, showQ, showQDecimal, type InterpResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Cubes: 4 points', points: '1, 1\n2, 8\n3, 27\n4, 64', x: '2.5' },
  { label: 'Unequal spacing', points: '0, 1\n1, 3\n3, 55', x: '2' },
  { label: 'Two points (linear)', points: '2, 5\n4, 9', x: '3' },
  { label: 'Points on a line', points: '1, 2\n2, 4\n3, 6', x: '10' },
] as const;

interface Shown {
  key: string;
  r: InterpResult;
}
const solve = (points: string, xText: string): { shown?: Shown; error?: string } => {
  const p = parseInterpPoints(points);
  if (!p.points) return { error: p.error };
  const x = parseQ(xText.trim());
  if (!x) return { error: 'Type the x to find, as a number like 2.5 or 5/2.' };
  return { shown: { key: `${points}|${xText.trim()}`, r: interpolate(p.points, x) } };
};

export default function InterpolationLab() {
  const [points, setPoints] = useState<string>(EXAMPLES[0].points);
  const [x, setX] = useState<string>(EXAMPLES[0].x);
  const now = solve(points, x);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].points, EXAMPLES[0].x).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const n = r.points.length;
  const order = ['f', '1st', '2nd', '3rd', '4th', '5th', '6th'];
  const tableRows = r.points.map((p, i) => [showQ(p.x), ...r.columns.map((col) => (i < col.length ? showQ(col[i]!) : ''))]);

  return (
    <Screen title="Interpolation" subtitle="The polynomial through your points by Lagrange and by Newton divided differences, in exact fractions." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && x === e.x}
                  onPress={() => {
                    setPoints(e.points);
                    setX(e.x);
                  }}
                  testID={`interp-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Points: x, y on each line" value={points} onChangeText={setPoints} multiline numberOfLines={5} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="interp-points" />
            <Input label="Find the value at x =" value={x} onChangeText={setX} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="interp-x" />
            {now.error ? (
              <T variant="small" tone="danger" testID="interp-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              2 to 7 points with different x values. Whole numbers, decimals and fractions such as 3/4 are all kept exact.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="interp-answer" accessibilityLiveRegion="polite">
              P({showQ(r.x)}) = {showQDecimal(r.value)}
            </T>
            <T variant="small" testID="interp-poly">
              {r.polynomial} (degree {r.degree})
            </T>
            {r.notes.map((note) => (
              <T key={note} variant="small" testID="interp-note">
                {note}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Newton divided differences</T>
            <MonoTable header={['x', ...order.slice(0, n)]} rows={tableRows} divider={1} label="Divided-difference table: each column is built from the one before it" testID="interp-table" />
            <T variant="small" testID="interp-newton">
              {r.newtonForm}
            </T>
            <T variant="caption" tone="faint">
              Each entry is (the entry below-left − the entry left) divided by the difference of the x values it spans. The top entry of each column is a coefficient of the Newton form.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Lagrange formula at x = {showQ(r.x)}</T>
            {r.lagrange.map((t) => (
              <T key={t.working} variant="small" testID="interp-lagrange">
                {t.working}
              </T>
            ))}
            <T variant="smallStrong" testID="interp-value">
              {r.valueText}
            </T>
            <T variant="caption" tone="faint">
              L0, L1, … are the Lagrange basis values at this x; they always add up to 1. P(x) is the sum of each y times its basis value.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">There is exactly one polynomial of degree at most n − 1 through n points, so Lagrange and Newton always give the same polynomial; only the working differs.</T>
            <T variant="small">Newton is easier when a point is added later (one more column). Lagrange needs no table but must be redone from the start.</T>
            <T variant="caption" tone="faint">A polynomial through many points can swing widely between them, and far more outside them. This lab does not do splines or the forward and backward difference formulas.</T>
          </Stack>
        </Card>
        <PractiseLink topics="interp" />
      </Stack>
    </Screen>
  );
}
