import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseBsgs, solveBsgs, type BsgsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; p: string; g: string; h: string }[] = [
  { label: '5^x = 8 mod 23', p: '23', g: '5', h: '8' },
  { label: '2^x = 55 mod 101', p: '101', g: '2', h: '55' },
  { label: 'No answer', p: '23', g: '2', h: '5' },
  { label: '5^x = 1234 mod 2003', p: '2003', g: '5', h: '1234' },
];

/** All exponents 0 … n − 1 in rows of m. A giant step rules out one whole row. */
function Grid({ r, step, width }: { r: BsgsResult; step: number; width: number }) {
  const { c } = useTheme();
  const { m, order } = r;
  const left = m > 15 ? 6 : 30;
  const cell = Math.min(44, (width - left - 4) / m);
  const h = Math.min(cell, 34);
  const rows = Math.ceil(order / m);
  const top = m > 15 ? 4 : 22;
  const tried = step - 1;
  const x0 = left + Math.max(0, (width - left - 4 - cell * m) / 2);
  return (
    <Svg width={width} height={top + rows * h + 6}>
      {m <= 15
        ? Array.from({ length: m }, (_, j) => (
            <SvgText key={j} x={x0 + j * cell + cell / 2} y={15} fontSize={11} textAnchor="middle" fill={c.text}>
              {j}
            </SvgText>
          ))
        : null}
      {Array.from({ length: rows }, (_, i) => (
        <G key={i}>
          {m <= 15 ? (
            <SvgText x={x0 - 6} y={top + i * h + h / 2 + 4} fontSize={11} textAnchor="end" fill={c.text}>
              {i}
            </SvgText>
          ) : null}
          {Array.from({ length: Math.min(m, order - i * m) }, (_, j) => {
            const e = i * m + j;
            const hit = r.x === e && tried >= i;
            const out = i <= tried && !hit;
            const color = hit ? c.warning : i === 0 && tried < 0 ? c.accent : out ? c.danger : c.textMuted;
            return (
              <G key={j}>
                <Rect x={x0 + j * cell + 0.7} y={top + i * h + 0.7} width={cell - 1.4} height={h - 1.4} rx={cell > 14 ? 4 : 1} fill={color} fillOpacity={hit ? 0.5 : i === 0 && tried < 0 ? 0.3 : out ? 0.16 : 0.06} stroke={color} strokeWidth={hit ? 2.5 : 0.7} />
                {cell >= 22 ? (
                  <SvgText x={x0 + j * cell + cell / 2} y={top + i * h + h / 2 + 4} fontSize={cell >= 30 ? 12 : 10} fontWeight={hit ? '700' : '400'} textAnchor="middle" fill={c.text}>
                    {e}
                  </SvgText>
                ) : null}
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

export default function DiscreteLogLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseBsgs(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveBsgs(parseBsgs(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveBsgs(parsed.values));
  const s = useStepper(r.frames.length, r);
  const field = (key: 'p' | 'g' | 'h', label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType="number-pad" testID={`bg-${key}`} />
    </View>
  );
  const met = s.index > 0 ? r.giants[s.index - 1]!.match : null;

  return (
    <Screen title="Discrete logarithm" subtitle="Find the exponent x in g^x ≡ h (mod p) with baby steps and giant steps." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`bg-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('p', 'Prime p')}
              {field('g', 'Base g')}
              {field('h', 'Result h')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small">{`Every possible exponent, in rows of m = ${r.m}. The row is i, the column is j, and x = ${r.m} · i + j.`}</T>
            <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`${r.order} exponents in rows of ${r.m}. ${s.index === 0 ? 'The first row is in the table.' : met === null ? `Rows 0 to ${s.index - 1} are ruled out.` : `The exponent ${r.x} is found in row ${s.index - 1}.`}`}>
              <Grid r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="j" label="baby steps" />
              <LegendItem color={c.danger} mark="–" label="row ruled out" />
              <LegendItem color={c.warning} mark="x" label="found" />
            </Row>
            <StepControls s={s} note={r.frames[s.index]!} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="bg-line">
                {line}
              </T>
            ))}
            <T variant="smallStrong">Baby steps: the table</T>
            <MonoTable label="Baby steps, j and g to the power j" testID="bg-baby" header={['j', `${r.input.g}^j mod ${r.input.p}`]} rows={r.baby.slice(0, 12).map((v, j) => [String(j), met === j ? `→ ${v}` : String(v)])} />
            {r.baby.length > 12 ? <T variant="caption" tone="faint">{`Only the first 12 of ${r.baby.length} are listed.`}</T> : null}
            <T variant="smallStrong">Giant steps</T>
            <MonoTable label="Giant steps, i and the value" testID="bg-giant" header={['i', 'value', 'in the table?']} rows={(r.giants.length > 12 ? r.giants.slice(-12) : r.giants).map((g) => [String(g.i), String(g.value), g.match === null ? 'no' : `j = ${g.match}`])} />
            {r.giants.length > 12 ? <T variant="caption" tone="faint">{`Only the last 12 of ${r.giants.length} are listed.`}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'x = i·m + j,  m = ⌈√n⌉\ng^x = h   ⇔   h · (g^(−m))^i = g^j'}
            </T>
            <T variant="small">One table of about √n entries lets every giant step rule out √n exponents at once. So about 2√n multiplications replace n.</T>
            <T variant="small">The price is memory for the table. This exchange of memory for time is called meet in the middle.</T>
            <T variant="small">Diffie–Hellman key exchange is safe only while this problem is hard. For a number n of 256 bits even √n is about 10³⁸ steps.</T>
            <T variant="caption" tone="faint">
              The lab finds n by going through the powers, which is fine for small primes only. For large primes there are faster methods, such as index calculus, so real keys use primes of 2048 bits or more, or elliptic curves. Work for the factor g^(−m) is not counted.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bsgs" />
      </Stack>
    </Screen>
  );
}
