import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseHalstead, showHalstead, solveHalstead, type HalsteadResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; n1: string; n2: string; N1: string; N2: string };
const EXAMPLES: Ex[] = [
  { label: 'Sorting routine', n1: '14', n2: '10', N1: '53', N2: '38' },
  { label: 'Small function', n1: '6', n2: '5', N1: '15', N2: '12' },
  { label: 'Large module', n1: '30', n2: '60', N1: '800', N2: '650' },
];

/** Real length N1 + N2 against Halstead's estimate n1 log₂ n1 + n2 log₂ n2, split into operators and operands. */
function Lengths({ r, width }: { r: HalsteadResult; width: number }) {
  const { c } = useTheme();
  const { n1, n2, bigN1, bigN2 } = r.input;
  const e1 = n1 * Math.log2(n1);
  const e2 = n2 * Math.log2(n2);
  const top = Math.max(r.length, r.estLength, 1);
  const x0 = 8;
  const w = width - 16;
  const scale = w / top;
  const bars = [
    { y: 22, label: `Real length N = ${showHalstead(r.length)}`, a: bigN1, b: bigN2 },
    { y: 86, label: `Estimated length N̂ = ${showHalstead(r.estLength)}`, a: e1, b: e2 },
  ];
  return (
    <Svg width={width} height={140}>
      {bars.map((bar) => (
        <G key={bar.y}>
          <SvgText x={x0} y={bar.y - 6} fontSize={12} fontWeight="700" fill={c.text}>
            {bar.label}
          </SvgText>
          <Rect x={x0} y={bar.y} width={Math.max(bar.a * scale, 1)} height={22} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1.5} />
          <Rect x={x0 + bar.a * scale} y={bar.y} width={Math.max(bar.b * scale, 1)} height={22} fill={c.secondary} fillOpacity={0.35} stroke={c.secondary} strokeWidth={1.5} />
          <SvgText x={x0} y={bar.y + 38} fontSize={10} fill={c.text}>
            {`operators ${showHalstead(bar.a)} + operands ${showHalstead(bar.b)}`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function HalsteadLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: keyof Ex) => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parseHalstead(v.n1, v.n2, v.N1, v.N2);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HalsteadResult>(() => solveHalstead(parseHalstead(e0.n1, e0.n2, e0.N1, e0.N2).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHalstead(parsed.values));
  const r = last;
  const field = (label: string, key: keyof Ex, id: string) => (
    <View style={{ flex: 1, minWidth: 130 }}>
      <Input label={label} value={v[key]} onChangeText={set(key)} keyboardType="number-pad" testID={id} />
    </View>
  );

  return (
    <Screen title="Halstead metrics" subtitle="Software science from four counts: distinct and total operators and operands give vocabulary, length, volume, difficulty, effort, time and expected bugs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`hs-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Distinct operators n1', 'n1', 'hs-n1')}
              {field('Distinct operands n2', 'n2', 'hs-n2')}
            </Row>
            <Row wrap gap={space.sm}>
              {field('Total operators N1', 'N1', 'hs-bign1')}
              {field('Total operands N2', 'N2', 'hs-bign2')}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hs-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hs-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`hs-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Real against estimated length</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Real length ${showHalstead(r.length)} tokens: ${r.input.bigN1} operators and ${r.input.bigN2} operands. Estimated length ${showHalstead(r.estLength)}.`}
            >
              <Lengths r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Operators" />
              <LegendItem color={c.secondary} mark="■" label="Operands" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Operators are the actions (+, =, if, function calls, brackets, ;) and operands are what they act on (variables and constants). n counts distinct ones, N counts every use.'}</T>
            <T variant="small">{'V = N log₂ n is the size in bits; D = (n1/2)(N2/n2) grows when operands are reused a lot; E = D × V, T = E/18 seconds and B = V/3000.'}</T>
            <T variant="caption" tone="faint">
              {'Counting rules differ between textbooks and tools (for example whether brackets, keywords or declarations count), so check your course’s rules. The constants 18 and 3000 are empirical, and the estimates are rough for modern code.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="halstead" />
      </Stack>
    </Screen>
  );
}
