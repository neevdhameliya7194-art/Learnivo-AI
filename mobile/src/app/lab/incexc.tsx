import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { parseIncExc, solveIncExc, type IncExcResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Screen, Stack, T, Row } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; n: string; d: string }[] = [
  { label: '1–100 and 2, 3, 5', n: '100', d: '2, 3, 5' },
  { label: 'Not divisible by 3, 5, 7', n: '1000', d: '3, 5, 7' },
  { label: 'lcm, not product: 4 and 6', n: '100', d: '4, 6' },
  { label: 'Four divisors', n: '10000', d: '2, 3, 5, 7' },
];

/** Venn diagram of two or three sets with the count in every region, and outside them the multiples of none. */
function Venn({ r, width }: { r: IncExcResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 340);
  const k = r.input.divisors.length;
  const h = k === 2 ? 190 : 250;
  const rad = k === 2 ? 66 : 64;
  const mid = w / 2;
  const centres = k === 2 ? [{ x: mid - 40, y: 100 }, { x: mid + 40, y: 100 }] : [{ x: mid - 40, y: 100 }, { x: mid + 40, y: 100 }, { x: mid, y: 166 }];
  const colours = [c.accent, c.secondary, c.danger];
  const region = (mask: number) => r.regions.find((g) => g.mask === mask)?.count ?? 0;
  // Label spots for each region (bit i = divisor i).
  const spots: { mask: number; x: number; y: number }[] =
    k === 2
      ? [
          { mask: 1, x: mid - 72, y: 104 },
          { mask: 2, x: mid + 72, y: 104 },
          { mask: 3, x: mid, y: 104 },
        ]
      : [
          { mask: 1, x: mid - 72, y: 86 },
          { mask: 2, x: mid + 72, y: 86 },
          { mask: 4, x: mid, y: 206 },
          { mask: 3, x: mid, y: 74 },
          { mask: 5, x: mid - 44, y: 154 },
          { mask: 6, x: mid + 44, y: 154 },
          { mask: 7, x: mid, y: 126 },
        ];
  return (
    <Svg width={w} height={h}>
      <Rect x={4} y={4} width={w - 8} height={h - 8} rx={8} fill="none" stroke={c.text} strokeOpacity={0.3} />
      <SvgText x={12} y={22} fontSize={10} fill={c.text}>
        {`1 to ${r.input.n}`}
      </SvgText>
      <SvgText x={w - 12} y={h - 14} fontSize={11} textAnchor="end" fill={c.text}>
        {`none: ${r.none}`}
      </SvgText>
      {centres.map((p, i) => (
        <G key={i}>
          <Circle cx={p.x} cy={p.y} r={rad} fill={colours[i]} fillOpacity={0.12} stroke={colours[i]} strokeWidth={2} />
        </G>
      ))}
      <SvgText x={centres[0]!.x - 46} y={centres[0]!.y - rad + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`÷${r.input.divisors[0]}`}
      </SvgText>
      <SvgText x={centres[1]!.x + 46} y={centres[1]!.y - rad + 4} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`÷${r.input.divisors[1]}`}
      </SvgText>
      {k === 3 ? (
        <SvgText x={centres[2]!.x + rad + 2} y={centres[2]!.y + 44} fontSize={11} fontWeight="bold" textAnchor="start" fill={c.text}>
          {`÷${r.input.divisors[2]}`}
        </SvgText>
      ) : null}
      {spots.map((s) => (
        <SvgText key={s.mask} x={s.x} y={s.y} fontSize={12} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {String(region(s.mask))}
        </SvgText>
      ))}
    </Svg>
  );
}

export default function IncExcLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [n, setN] = useState(e0.n);
  const [d, setD] = useState(e0.d);
  const [width, setWidth] = useState(320);
  const parsed = parseIncExc(n, d);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IncExcResult>(() => solveIncExc(parseIncExc(e0.n, e0.d).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveIncExc(parsed.values));
  const r = last;
  const ds = r.input.divisors;
  const k = ds.length;

  return (
    <Screen title="Inclusion–exclusion: counting multiples" subtitle="How many of 1 to N are divisible by at least one, none or exactly one of two to four numbers: every ⌊N / lcm⌋ term with its sign, and a Venn diagram." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={n === e.n && d === e.d}
                  onPress={() => {
                    setN(e.n);
                    setD(e.d);
                  }}
                  testID={`ie-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Count the numbers 1 to N, N =" value={n} onChangeText={setN} keyboardType="number-pad" testID="ie-n" />
            <Input label="Divisors (2 to 4, separated by commas)" value={d} onChangeText={setD} testID="ie-divisors" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ie-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ie-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every term with its sign</T>
            <MonoTable
              label="Inclusion–exclusion terms"
              header={['Divisible by', 'lcm', '⌊N / lcm⌋', 'Sign']}
              rows={r.terms.map((t) => [t.set.map((i) => ds[i]).join(' and '), t.lcm === Infinity ? `> ${r.input.n}` : String(t.lcm), String(t.count), t.sign > 0 ? '+' : '−'])}
              testID="ie-terms"
            />
            <MonoTable
              label="How many numbers are multiples of exactly m divisors"
              header={['Multiples of', 'Count']}
              rows={r.exactly.map((v, m) => [m === 0 ? 'none' : m === 1 ? 'exactly 1' : `exactly ${m}`, String(v)])}
              testID="ie-exactly"
            />
          </Stack>
        </Card>

        {k <= 3 ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Venn diagram</T>
              <View
                onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`Venn diagram of multiples of ${ds.join(', ')} among 1 to ${r.input.n}. Region counts: ${r.regions.map((g) => `${ds.filter((_, i) => g.mask & (1 << i)).join(' and ')} only ${g.count}`).join('; ')}; none ${r.none}.`}
              >
                <Venn r={r} width={width} />
              </View>
              <Row wrap gap={space.md}>
                {ds.map((dv, i) => (
                  <LegendItem key={dv} color={[c.accent, c.secondary, c.danger][i]!} mark="●" label={`multiples of ${dv}`} />
                ))}
              </Row>
            </Stack>
          </Card>
        ) : (
          <Card>
            <T variant="small" testID="ie-novenn">
              Four sets cannot be drawn as overlapping circles with every region shown, so use the tables above.
            </T>
          </Card>
        )}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The numbers divisible by both a and b are the multiples of lcm(a, b), so the count is ⌊N / lcm(a, b)⌋. Use the lcm, not the product: multiples of 4 and 6 are the multiples of 12, not 24.'}</T>
            <T variant="small">{'At least one = S1 − S2 + S3 − …: add the singles, subtract the pairs, add back the triples. None = N minus that. Exactly one = S1 − 2·S2 + 3·S3 − 4·S4.'}</T>
            <T variant="small">{'With divisors the distinct primes of n, "none" is the Euler totient φ(n) counted over 1 to n.'}</T>
            <T variant="caption" tone="faint">{'Only whole-number divisors from 2 upwards; N up to one trillion.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="incexc" />
      </Stack>
    </Screen>
  );
}
