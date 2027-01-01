import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parsePrimality, solvePrimality, type PrimalityResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Carmichael 561', n: '561', bases: '2 5' },
  { label: 'Strong liar 2047', n: '2047', bases: '2 3' },
  { label: 'Prime 97', n: '97', bases: '2 3 5' },
  { label: 'Big prime', n: '999999999989', bases: '2 3 5 7' },
];

/** One row per base: the Miller–Rabin squarings x0 … x(s−1), with 1 and −1 marked, and the verdict. */
function Chains({ r }: { r: PrimalityResult }) {
  const { c } = useTheme();
  const n = r.input.n;
  const digits = String(n).length;
  const bw = Math.max(40, digits * 7 + 12);
  const gap = 14;
  const left = 58;
  const rowH = 46;
  const W = left + r.s * (bw + gap) + 110;
  const H = 18 + r.bases.length * rowH;
  return (
    <Svg width={W} height={H}>
      {Array.from({ length: r.s }, (_, i) => (
        <SvgText key={i} x={left + i * (bw + gap) + bw / 2} y={12} fontSize={10} textAnchor="middle" fill={c.textMuted}>
          {`x${i}`}
        </SvgText>
      ))}
      {r.bases.map((b, j) => {
        const y = 18 + j * rowH;
        return (
          <G key={b.a}>
            <SvgText x={4} y={y + 20} fontSize={11} fontWeight="700" fill={c.text}>
              {`a = ${b.a}`}
            </SvgText>
            {b.seq.map((v, i) => {
              const x = left + i * (bw + gap);
              const mark = (i === 0 && v === 1) || v === n - 1;
              const tone = i === 0 && v === 1 ? c.accent : v === n - 1 ? c.secondary : c.border;
              return (
                <G key={i}>
                  {i > 0 ? <Line x1={x - gap} y1={y + 15} x2={x} y2={y + 15} stroke={c.textMuted} strokeWidth={1} /> : null}
                  <Rect x={x} y={y + 2} width={bw} height={26} rx={5} fill={tone} fillOpacity={mark ? 0.25 : 0.08} stroke={tone} strokeWidth={1.2} />
                  <SvgText x={x + bw / 2} y={y + 19} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
                    {v === n - 1 ? '−1' : String(v)}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={left + r.s * (bw + gap) + 2} y={y + 19} fontSize={11} fontWeight="700" fill={b.mrPasses ? c.text : c.danger}>
              {b.mrPasses ? 'passes' : 'witness'}
            </SvgText>
            <SvgText x={left} y={y + 41} fontSize={9} fill={c.textMuted}>
              {`Fermat: ${b.a}^(n−1) mod n = ${b.fermat}`}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function PrimalityLab() {
  const { c } = useTheme();
  const [n, setN] = useState(EXAMPLES[0]!.n);
  const [bases, setBases] = useState(EXAMPLES[0]!.bases);
  const parsed = parsePrimality(n, bases);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PrimalityResult>(() => solvePrimality(parsePrimality(EXAMPLES[0]!.n, EXAMPLES[0]!.bases).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePrimality(parsed.values));
  const r = last;
  const a0 = r.input.bases[0]!;

  return (
    <Screen title="Fermat and Miller–Rabin tests" subtitle="Test whether an odd number is prime with a few bases, see Carmichael numbers fool Fermat, and watch Miller–Rabin's squaring chain find a witness." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && bases === e.bases}
                  onPress={() => {
                    setN(e.n);
                    setBases(e.bases);
                  }}
                  testID={`pt-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Odd number n to test (5 to 10¹²)" value={n} onChangeText={setN} keyboardType="number-pad" testID="pt-n" />
            <Input label="Bases a (up to 6, such as 2 3 5)" value={bases} onChangeText={setBases} autoCorrect={false} testID="pt-bases" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pt-split">
              {`n − 1 = ${r.input.n - 1} = 2^${r.s} × ${r.d}`}
            </T>
            <ScrollView horizontal focusable>
              <View accessible accessibilityRole="image" accessibilityLabel={`Miller–Rabin chains for n = ${r.input.n}. ${r.bases.map((b) => `Base ${b.a}: ${b.seq.join(', ')}, ${b.mrPasses ? 'passes' : 'witness'}; Fermat gives ${b.fermat}`).join('. ')}.`}>
                <Chains r={r} />
              </View>
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="x0 = 1: passes" />
              <LegendItem color={c.secondary} mark="−1" label="Reaches n − 1: passes" />
              <LegendItem color={c.danger} mark="✗" label="Neither: a witness, so composite" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Square-and-multiply: ${a0}^${r.d} mod ${r.input.n}`}</T>
            <MonoTable label={`Computing ${a0} to the power ${r.d}`} header={['Bit of d', 'Step', 'Value']} rows={r.ladder.map((x) => [String(x.bit), x.op, String(x.value)])} testID="pt-ladder" />
            <T variant="h3">Working</T>
            {r.lines.map((l, i) => (
              <T key={i} variant="small" testID={`pt-line-${i}`}>
                {l}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Fermat: a prime p gives a^(p−1) ≡ 1 (mod p). Getting anything else proves n composite; getting 1 proves nothing. Carmichael numbers such as 561, 1105 and 1729 give 1 for every base coprime to them.'}</T>
            <T variant="small">{'Miller–Rabin: n − 1 = 2^s·d. A prime gives x0 = 1, or −1 somewhere in x0, x0², … because the only square roots of 1 mod a prime are ±1. At most a quarter of the bases lie for a composite n.'}</T>
            <T variant="caption" tone="faint">
              {'Both tests can only prove a number composite; passing is "probably prime". The bases 2, 3, 5 and 7 together are exact below 3,215,031,751. The true answer here comes from trial division, which is only practical for small n like these.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="primality" />
      </Stack>
    </Screen>
  );
}
