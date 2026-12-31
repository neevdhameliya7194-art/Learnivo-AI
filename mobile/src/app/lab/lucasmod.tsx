import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { LUCAS_EXAMPLES, lucasMod, parseLucas, solveLucas, type LucasFields, type LucasResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** n and k in base p, one column for each digit, with the small binomial and the carry below. */
function Digits({ r }: { r: LucasResult }) {
  const { c } = useTheme();
  const count = r.digits.length;
  const w = Math.min(64, 236 / count);
  const small = w < 34;
  const lines = [
    { y: 40, label: 'n' },
    { y: 66, label: 'k' },
    { y: 100, label: small ? 'C' : 'C(n, k)' },
    { y: 128, label: 'carry' },
  ];
  return (
    <Svg width={300} height={140}>
      <G>
        {lines.map((l) => (
          <SvgText key={l.label} x={2} y={l.y} fontSize={12} fill={c.text}>
            {l.label}
          </SvgText>
        ))}
        {r.digits.map((d, i) => {
          const x = 54 + i * w;
          const mid = x + w / 2;
          const zero = d.k > d.n;
          return (
            <G key={d.place}>
              <Rect x={x + 1} y={22} width={w - 2} height={52} rx={5} fill={zero ? c.warning : c.accent} fillOpacity={0.16} stroke={zero ? c.warning : c.accent} strokeWidth={zero ? 2.5 : 1} />
              {small ? null : (
                <SvgText x={mid} y={14} fontSize={11} textAnchor="middle" fill={c.textMuted}>
                  {`${d.place}s`}
                </SvgText>
              )}
              {[d.n, d.k].map((v, row) => (
                <SvgText key={row} x={mid} y={row ? 66 : 41} fontSize={small ? 12 : 16} fontWeight="700" textAnchor="middle" fill={c.text}>
                  {v}
                </SvgText>
              ))}
              <SvgText x={mid} y={100} fontSize={small ? 11 : 13} fontWeight="700" textAnchor="middle" fill={c.text}>
                {small ? d.mod : d.choose >= 1e6 ? `≡ ${d.mod}` : d.choose}
              </SvgText>
              <SvgText x={mid} y={128} fontSize={small ? 11 : 13} textAnchor="middle" fill={c.text}>
                {d.carry}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const ROWS = 32;

/** The first 32 rows of the triangle: filled where p does not divide the number. */
function Triangle({ p, n, k }: { p: number; n: number; k: number }) {
  const { c } = useTheme();
  const w = 9.2;
  return (
    <Svg width={300} height={ROWS * w + 6}>
      <G>
        {Array.from({ length: ROWS }, (_, i) =>
          Array.from({ length: i + 1 }, (_, j) => {
            const v = lucasMod(i, j, p);
            const mine = i === n && j === k;
            return v || mine ? <Rect key={`${i}-${j}`} x={150 + (j - i / 2 - 0.5) * w} y={3 + i * w} width={w - 1} height={w - 1} fill={v ? c.accent : c.card} fillOpacity={mine || p === 2 ? 1 : 0.3 + (0.7 * v) / (p - 1)} stroke={mine ? c.warning : undefined} strokeWidth={mine ? 3 : 0} /> : null;
          }),
        )}
      </G>
    </Svg>
  );
}

const START = LUCAS_EXAMPLES[0]!.fields;

export default function LucasLab() {
  const { c } = useTheme();
  const [t, setT] = useState<LucasFields>(START);
  const parsed = parseLucas(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LucasResult>(() => solveLucas(parseLucas(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLucas(parsed.values));
  const r = last;
  const { n, k, p } = r.input;
  const many = r.digits.length > 8;

  return (
    <Screen title="Binomials modulo a prime" subtitle="The remainder of a huge number of choices, from the digits alone." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {LUCAS_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`luc-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {(['n', 'k', 'p'] as const).map((key) => (
                <View key={key} style={{ flexBasis: 90, flexGrow: 1 }}>
                  <Input label={key === 'p' ? 'p (prime)' : key} value={t[key]} onChangeText={(v) => setT({ ...t, [key]: v })} keyboardType="number-pad" testID={`luc-${key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="luc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="luc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small">{`n and k written in base ${p}:`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`In base ${p}, n is ${r.digits.map((d) => d.n).join(' ')} and k is ${r.digits.map((d) => d.k).join(' ')}.`} style={{ alignItems: 'center' }}>
              <Digits r={r} />
            </View>
            {many ? null : (
              <T variant="small" testID="luc-product">
                {`${r.digits.map((d) => `C(${d.n}, ${d.k})`).join(' × ')} ≡ ${r.digits.map((d) => d.mod).join(' × ')} ≡ ${r.value} (mod ${p})`}
              </T>
            )}
            <T variant="small" testID="luc-power">
              {r.power ? `Adding k and n − k in base ${p} gives ${r.power} ${r.power === 1 ? 'carry' : 'carries'}, so ${p} divides C(${n}, ${k}) exactly ${r.power} ${r.power === 1 ? 'time' : 'times'} (Kummer’s theorem).` : `Adding k and n − k in base ${p} gives no carry, so ${p} does not divide C(${n}, ${k}) (Kummer’s theorem).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`The first ${ROWS} rows modulo ${p}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Pascal's triangle modulo ${p}, ${ROWS} rows. Numbers that ${p} divides are left empty.`} style={{ alignItems: 'center' }}>
              <Triangle p={p} n={n} k={k} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label={p === 2 ? 'odd number' : `${p} does not divide it (darker: larger remainder)`} />
              {n < ROWS ? <LegendItem color={c.warning} mark="□" label="your number" /> : null}
            </Row>
            <T variant="small" testID="luc-row">
              {`Row ${n} has ${n + 1} numbers, and ${r.rowNonzero} of them ${r.rowNonzero === 1 ? 'is' : 'are'} not divisible by ${p}: add 1 to every digit of n and multiply.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'C(n, k) = C(n2, k2) C(n1, k1) C(n0, k0)\n          (mod p)'}
            </T>
            <T variant="small">{'n0, n1, n2… are the digits of n in base p. If any digit of k is larger than the digit of n above it, the answer is 0.'}</T>
            <T variant="small">{'For p = 2: C(n, k) is odd exactly when every 1 in the binary form of k sits under a 1 of n.'}</T>
            <T variant="caption" tone="faint">
              {'p must be a prime. For other numbers, split them into prime powers; those need a stronger version of the theorem.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lucasmod" />
      </Stack>
    </Screen>
  );
}
