import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseQres, QRES_LIMITS, solveQres, type QresResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '3 mod 11', a: '3', n: '11' },
  { label: '5 mod 23', a: '5', n: '23' },
  { label: '−1 mod 13', a: '-1', n: '13' },
  { label: 'Large prime', a: '1001', n: '9907' },
  { label: 'Not a prime', a: '2', n: '15' },
  { label: 'Four roots', a: '4', n: '15' },
];

/** All x from 0 to n − 1 with x² mod n below; the columns that give a are marked. */
function Squares({ r, width }: { r: QresResult; width: number }) {
  const { c } = useTheme();
  const { n } = r.input;
  const cols = Math.min(n, Math.max(6, Math.floor(width / 34)));
  const cell = width / cols;
  const rows = Math.ceil(n / cols);
  return (
    <Svg width={width} height={rows * 44}>
      {Array.from({ length: n }, (_, x) => {
        const q = (x * x) % n;
        const hit = q === r.reduced;
        const [cx, cy] = [(x % cols) * cell, Math.floor(x / cols) * 44];
        return (
          <G key={x}>
            <Rect x={cx + 1} y={cy + 1} width={cell - 2} height={40} rx={4} fill={hit ? c.accent : c.cardAlt} fillOpacity={hit ? 0.28 : 1} stroke={hit ? c.accent : c.border} strokeWidth={hit ? 2.5 : 1} />
            <SvgText x={cx + cell / 2} y={cy + 15} fontSize={11} textAnchor="middle" fill={c.text}>
              {String(x)}
            </SvgText>
            <SvgText x={cx + cell / 2} y={cy + 33} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(q)}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function QuadraticResidueLab() {
  const { c } = useTheme();
  const [a, setA] = useState(EXAMPLES[0]!.a);
  const [n, setN] = useState(EXAMPLES[0]!.n);
  const [width, setWidth] = useState(320);
  const parsed = parseQres(a, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveQres(parseQres(EXAMPLES[0]!.a, EXAMPLES[0]!.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveQres(parsed.values));
  const s = useStepper(r.steps.length, JSON.stringify(r.input));

  return (
    <Screen title="Quadratic residues" subtitle="Which numbers are squares when you count round a circle of n?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && n === e.n}
                  onPress={() => {
                    setA(e.a);
                    setN(e.n);
                  }}
                  testID={`qr-example-${i}`}
                />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Number a" value={a} onChangeText={setA} keyboardType="numbers-and-punctuation" testID="qr-a" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Odd modulus n" value={n} onChangeText={setN} keyboardType="number-pad" testID="qr-n" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="qr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="qr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
              {r.input.n <= QRES_LIMITS.grid ? (
                <View accessible accessibilityRole="image" accessibilityLabel={`Every x from 0 to ${r.input.n - 1} with its square mod ${r.input.n}. ${r.roots.length} of them give ${r.reduced}.`}>
                  <Squares r={r} width={width} />
                </View>
              ) : (
                <T variant="small" tone="muted" testID="qr-large">
                  {`The table of squares is drawn up to n = ${QRES_LIMITS.grid}.`}
                </T>
              )}
            </View>
            {r.input.n <= QRES_LIMITS.grid ? (
              <Row wrap gap={space.sm}>
                <LegendItem color={c.accent} mark="✓" label={`x² mod n is ${r.reduced}`} />
                <T variant="small" tone="muted">
                  Small: x. Bold: x² mod n.
                </T>
              </Row>
            ) : null}
            <T variant="smallStrong">The symbol without any table</T>
            <StepControls s={s} note={r.steps[s.index]!.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Checks</T>
            <T variant="small" testID="qr-euler">
              {r.euler === null
                ? `${r.input.n} is not prime, so Euler’s test does not apply.`
                : `Euler: ${r.reduced}^${(r.input.n - 1) / 2} mod ${r.input.n} = ${r.euler}${r.euler === r.input.n - 1 ? ', which is −1' : ''}. It agrees with the symbol.`}
            </T>
            {r.residues.length <= 50 ? (
              <T variant="small" testID="qr-residues">
                {`Residues mod ${r.input.n}: ${r.residues.join(', ')}. That is ${r.residues.length} of ${r.input.n - 1} numbers.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'(a/p) ≡ a^((p−1)/2) (mod p)\n(−1/p) = +1 only if p mod 4 = 1\n(2/p)  = +1 only if p mod 8 = 1 or 7\n(p/q)  = (q/p), but the sign changes\n         if p and q are both 3 mod 4'}
            </T>
            <T variant="small">For an odd prime p, exactly half of the numbers 1 to p − 1 are residues. Each of them has two roots, x and p − x.</T>
            <T variant="small">For a composite n the symbol is called the Jacobi symbol. −1 still proves that there is no root. +1 proves nothing.</T>
            <T variant="small">This gap is useful: some prime tests and an early public-key method (Goldwasser–Micali) are built on it.</T>
            <T variant="caption" tone="faint">
              {`Odd n up to ${QRES_LIMITS.n}. The roots are found by trying every x. For large primes the Tonelli–Shanks method finds them quickly; it is not shown here. In the list of residues, numbers with a common factor with n are left out.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="quadres" />
      </Stack>
    </Screen>
  );
}
