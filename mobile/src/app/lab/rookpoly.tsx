import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ROOKPOLY_EXAMPLES, parseRook, solveRook, type RookResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** The board. Tapping a square makes it forbidden or allowed. */
function Board({ r, onToggle }: { r: RookResult; onToggle: (row: number, col: number) => void }) {
  const { c } = useTheme();
  const { n, forbidden } = r.input;
  return (
    <View style={{ alignSelf: 'center', borderWidth: 1, borderColor: c.border }}>
      {forbidden.map((row, i) => (
        <View key={i} style={{ flexDirection: 'row' }}>
          {row.map((x, j) => {
            const rook = r.example?.[i] === j;
            return (
              <Pressable
                key={j}
                onPress={() => onToggle(i, j)}
                accessibilityRole="button"
                accessibilityLabel={`Row ${i + 1}, column ${j + 1}: ${x ? 'forbidden' : rook ? 'allowed, with a rook' : 'allowed'}. Tap to change.`}
                testID={`rk-cell-${i}-${j}`}
                style={{ width: n > 6 ? 44 : 48, height: n > 6 ? 44 : 48, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: x ? c.danger : c.border, backgroundColor: c.cardAlt }}>
                <T variant="bodyStrong" style={{ color: x ? c.danger : c.text }}>
                  {x ? '✕' : rook ? 'R' : ' '}
                </T>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const START: string = ROOKPOLY_EXAMPLES[0].board;
const solve = (t: string) => {
  const v = parseRook(t);
  return v.values ? { r: solveRook(v.values) } : { error: v.error };
};

export default function RookLab() {
  const { c } = useTheme();
  const [text, setText] = useState(START);
  const now = solve(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RookResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const { n, forbidden } = r.input;
  const toggle = (row: number, col: number) => setText(forbidden.map((line, i) => line.map((x, j) => ((i === row && j === col ? !x : x) ? 'X' : '.')).join('')).join('\n'));
  const used = r.terms.filter((t) => t.rooks > 0);
  const sum = used.map((t, i) => `${i === 0 ? '' : t.k % 2 ? ' − ' : ' + '}${t.rooks}·${n - t.k}!`).join('');
  const values = used.map((t, i) => `${i === 0 ? '' : t.k % 2 ? ' − ' : ' + '}${Math.abs(t.value)}`).join('');

  return (
    <Screen title="Rook polynomials" subtitle="Count arrangements when some positions are forbidden." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ROOKPOLY_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.board} onPress={() => setText(e.board)} testID={`rk-example-${i}`} />
              ))}
            </Row>
            <Input label="Board: X = forbidden, . = allowed, one row on each line" value={text} onChangeText={setText} multiline autoCapitalize="characters" autoCorrect={false} style={{ fontFamily: 'monospace', minHeight: 130 }} testID="rk-board" />
            {now.error ? (
              <T variant="small" tone="danger" testID="rk-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted">
              Tap a square to forbid it or allow it.
            </T>
            <Board r={r} onToggle={toggle} />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="✕" label="forbidden" />
              {r.example ? <LegendItem color={c.text} mark="R" label="one arrangement that works" /> : null}
            </Row>
            <T variant="small" testID="rk-meaning">{`An arrangement puts one rook in every row and every column, such as ${n} people (rows) each given a different job (column).`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Rook polynomial of the forbidden squares</T>
            <T variant="bodyStrong" testID="rk-poly">
              {`R(x) = ${r.polynomial}`}
            </T>
            <T variant="small" testID="rk-r2">{`The number in front of x² says there ${r.r[2] === 1 ? 'is 1 way' : `are ${r.r[2]} ways`} to put 2 rooks on forbidden squares with no two in one row or column.`}</T>
            <MonoTable label="Terms of the count" header={['k', 'rₖ', '(n − k)!', 'term']} rows={r.terms.map((t) => [String(t.k), String(t.rooks), String(t.factorial), t.value < 0 ? `−${-t.value}` : String(t.value)])} testID="rk-table" />
            <T variant="small" testID="rk-sum">{`${sum} = ${used.length > 1 ? `${values} = ` : ''}${r.allowed}`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'N = n! − r₁(n−1)! + r₂(n−2)! − …'}
            </T>
            <T variant="small">{'Put k rooks on forbidden squares in rₖ ways. The other n − k rows can then be filled in (n − k)! ways. Adding and subtracting in turn corrects for arrangements counted more than once.'}</T>
            <T variant="small">{'Forbidding only the main diagonal gives the derangements. If the forbidden squares split into parts that share no row and no column, multiply the polynomials of the parts.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: square boards up to 7 × 7. The polynomial is for the forbidden squares, not the allowed ones; some books use the other choice.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="rookpoly" />
      </Stack>
    </Screen>
  );
}
