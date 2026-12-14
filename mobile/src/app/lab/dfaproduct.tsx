import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Polyline, Rect, Text as SvgText } from 'react-native-svg';
import { parseProduct, PRODUCT_OPS, showProductWord, solveProduct, type ProductOp, type ProductResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EVEN_A = 'start: E\naccept: E\nE a -> O\nE b -> E\nO a -> E\nO b -> O';
const ENDS_B = 'start: X\naccept: Y\nX a -> X\nX b -> Y\nY a -> X\nY b -> Y';
const AB3 = 'start: p0\naccept: p2\np0 a -> p1\np0 b -> p0\np1 a -> p1\np1 b -> p2\np2 a -> p2\np2 b -> p2';
const AB4 = 'start: s0\naccept: s2 s3\ns0 a -> s1\ns0 b -> s0\ns1 a -> s1\ns1 b -> s2\ns2 a -> s3\ns2 b -> s2\ns3 a -> s3\ns3 b -> s2';
const ONLY_A = 'start: u\naccept: v\nu a -> v\nv a -> v';

interface Example {
  label: string;
  a: string;
  b: string;
  op: ProductOp;
  test: string;
}

const EXAMPLES: Example[] = [
  { label: 'Even a’s ∩ ends in b', a: EVEN_A, b: ENDS_B, op: 'and', test: 'abab' },
  { label: 'Are two DFAs equal?', a: AB3, b: AB4, op: 'xor', test: '' },
  { label: 'Even a’s − ends in b', a: EVEN_A, b: ENDS_B, op: 'minus', test: 'aab' },
  { label: 'Missing moves', a: ONLY_A, b: ENDS_B, op: 'and', test: 'ab' },
];

/** Every pair (p, q) as a grid cell: reachable, accepting or never reached, with the test run drawn through it. */
function Grid({ r, width }: { r: ProductResult; width: number }) {
  const { c } = useTheme();
  const rows = r.statesA;
  const cols = r.statesB;
  const L = 44;
  const top = 26;
  const w = Math.max(240, Math.min(width, 520));
  const cell = Math.min(64, Math.max(30, (w - L - 6) / cols.length));
  const h = top + rows.length * cell + 6;
  const byName = new Map(r.states.map((s) => [s.name, s]));
  const center = (name: string) => {
    const s = byName.get(name)!;
    return [L + cols.indexOf(s.q) * cell + cell / 2, top + rows.indexOf(s.p) * cell + cell / 2] as const;
  };
  const start = r.states[0]!;
  return (
    <Svg width={L + cols.length * cell + 6} height={h}>
      <G>
        {cols.map((q, j) => (
          <SvgText key={`c${q}`} x={L + j * cell + cell / 2} y={16} fontSize={12} fill={c.text} textAnchor="middle">
            {q}
          </SvgText>
        ))}
        {rows.map((p, i) => (
          <SvgText key={`r${p}`} x={L - 8} y={top + i * cell + cell / 2 + 4} fontSize={12} fill={c.text} textAnchor="end">
            {p}
          </SvgText>
        ))}
        {rows.map((p, i) =>
          cols.map((q, j) => {
            const s = byName.get(`(${p}, ${q})`);
            const x = L + j * cell + 2;
            const y = top + i * cell + 2;
            const isStart = s === start;
            if (!s) return <Rect key={`${p}|${q}`} x={x} y={y} width={cell - 4} height={cell - 4} rx={6} fill="none" stroke={c.border} strokeWidth={1} strokeDasharray="3 3" />;
            const color = s.accept ? c.accent : c.secondary;
            return <Rect key={`${p}|${q}`} x={x} y={y} width={cell - 4} height={cell - 4} rx={6} fill={color} fillOpacity={s.accept ? 0.4 : 0.15} stroke={isStart ? c.text : color} strokeWidth={isStart ? 2.5 : 1.5} />;
          }),
        )}
        {r.run && r.run.states.length > 1 ? <Polyline points={r.run.states.map((n) => center(n).join(',')).join(' ')} fill="none" stroke={c.warning} strokeWidth={2.5} strokeOpacity={0.9} /> : null}
        {r.run ? <Circle cx={center(r.run.states[r.run.states.length - 1]!)[0]} cy={center(r.run.states[r.run.states.length - 1]!)[1]} r={6} fill={c.warning} /> : null}
      </G>
    </Svg>
  );
}

export default function DfaProductLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [a, setA] = useState(e0.a);
  const [b, setB] = useState(e0.b);
  const [op, setOp] = useState<ProductOp>(e0.op);
  const [test, setTest] = useState(e0.test);
  const [width, setWidth] = useState(320);
  const parsed = parseProduct(a, b, op, test);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ProductResult>(() => solveProduct(parseProduct(e0.a, e0.b, e0.op, e0.test).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveProduct(parsed.values));
  const r = last;
  const info = PRODUCT_OPS.find((o) => o.id === r.input.op)!;

  return (
    <Screen title="Product of two DFAs" subtitle="Pair the states of two DFAs to build union, intersection, difference or symmetric difference, and test whether two DFAs accept the same language." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={a === e.a && b === e.b && op === e.op && test === e.test}
                  onPress={() => {
                    setA(e.a);
                    setB(e.b);
                    setOp(e.op);
                    setTest(e.test);
                  }}
                  testID={`dp-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="DFA A (start:, accept:, then q0 a -> q1)" value={a} onChangeText={setA} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140 }} testID="dp-a" />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="DFA B" value={b} onChangeText={setB} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140 }} testID="dp-b" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {PRODUCT_OPS.map((o) => (
                <Chip key={o.id} label={o.label} selected={op === o.id} onPress={() => setOp(o.id)} testID={`dp-op-${o.id}`} />
              ))}
            </Row>
            <Input label="Test a string (optional)" value={test} onChangeText={setTest} autoCapitalize="none" autoCorrect={false} testID="dp-test" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="dp-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Pairs of states for ${info.label}`}</T>
            <T variant="small">{'Rows are states of A, columns states of B.'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.statesA.length} by ${r.statesB.length} grid of state pairs. Reachable: ${r.states.map((s) => `${s.name}${s.accept ? ' accepting' : ''}`).join(', ')}.`}
            >
              <Grid r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Reachable, accepting" />
              <LegendItem color={c.secondary} mark="■" label="Reachable" />
              <LegendItem color={c.border} mark="┅" label="Never reached" />
              <LegendItem color={c.text} mark="□" label="Start pair" />
              {r.run ? <LegendItem color={c.warning} mark="━" label={`Run of ${showProductWord(r.input.test ?? [])}`} /> : null}
            </Row>
            <MonoTable
              label="Product transition table (reachable pairs)"
              header={['Pair', ...r.alphabet, 'Accept']}
              rows={r.states.map((s) => [s.name, ...s.next, s.accept ? 'yes' : ''])}
              testID="dp-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Regular languages are closed under union, intersection, difference and complement: the product DFA runs A and B side by side, one pair of states at a time.'}</T>
            <T variant="small">{'Only the accepting pairs change between ∩, ∪, − and ⊕. Make both DFAs complete first: a missing move goes to a dead state.'}</T>
            <T variant="small">{'L(A) = L(B) exactly when the symmetric difference A ⊕ B accepts nothing, which a search of the reachable pairs settles.'}</T>
            <T variant="caption" tone="faint">
              {'DFAs only (convert an NFA first), up to 12 states each and 6 symbols together. The product is not minimised; minimise it in the Finite automata lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="dfaprod" />
      </Stack>
    </Screen>
  );
}
