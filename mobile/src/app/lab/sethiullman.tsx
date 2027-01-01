import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseSethi, solveSethi, type SuResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Two registers', expr: '(a - b) - (e - (c + d))', regs: '2' },
  { label: 'Only one register', expr: '(a - b) - (e - (c + d))', regs: '1' },
  { label: 'Balanced: 3 needed', expr: '(a + b) * (c + d) - (e + f) * (g + h)', regs: '3' },
  { label: 'Balanced with 2', expr: '(a + b) * (c + d) - (e + f) * (g + h)', regs: '2' },
];

/** The expression tree with each node's Sethi–Ullman label beside it. */
function Tree({ r, width }: { r: SuResult; width: number }) {
  const { c } = useTheme();
  const leaves = r.nodes.filter((n) => r.nodes.every((m) => m.parent !== n.id)).length;
  const depth = Math.max(...r.nodes.map((n) => n.depth));
  const pad = 18;
  const rowH = 52;
  const height = 30 + depth * rowH + 30;
  const xOf = (x: number) => pad + ((x + 0.5) * (width - 2 * pad)) / leaves;
  const yOf = (d: number) => 24 + d * rowH;
  const rad = 14;
  return (
    <Svg width={width} height={height}>
      <G>
        {r.nodes.map((n) =>
          n.parent === null ? null : <Line key={`e${n.id}`} x1={xOf(r.nodes[n.parent]!.x)} y1={yOf(r.nodes[n.parent]!.depth)} x2={xOf(n.x)} y2={yOf(n.depth)} stroke={c.border} strokeWidth={1.5} />,
        )}
        {r.nodes.map((n) => {
          const cx = xOf(n.x);
          const cy = yOf(n.depth);
          const fromMemory = n.label === 0;
          return (
            <G key={n.id}>
              <Circle cx={cx} cy={cy} r={rad} fill={fromMemory ? c.card : c.accent} fillOpacity={fromMemory ? 1 : 0.18} stroke={fromMemory ? c.textMuted : c.accent} strokeWidth={2} strokeDasharray={fromMemory ? '3 3' : undefined} />
              <SvgText x={cx} y={cy + 5} fontSize={13} fill={c.text} textAnchor="middle" fontWeight="bold" fontFamily="monospace">
                {n.text}
              </SvgText>
              <SvgText x={cx + rad + 2} y={cy - rad + 6} fontSize={12} fill={c.secondary} fontWeight="bold">
                {String(n.label)}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function SethiUllmanLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [expr, setExpr] = useState(e0.expr);
  const [regs, setRegs] = useState(e0.regs);
  const [width, setWidth] = useState(320);
  const parsed = parseSethi(expr, regs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuResult>(() => solveSethi(parseSethi(e0.expr, e0.regs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSethi(parsed.values));
  const r = last;

  return (
    <Screen title="Sethi–Ullman register labelling" subtitle="Label an expression tree with the fewest registers each subtree needs, then generate code that uses them, spilling to temporaries when they run out." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={expr === e.expr && regs === e.regs}
                  onPress={() => {
                    setExpr(e.expr);
                    setRegs(e.regs);
                  }}
                  testID={`su-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Expression: names, whole numbers, + − * / and brackets" value={expr} onChangeText={setExpr} autoCapitalize="none" autoCorrect={false} style={{ fontFamily: 'monospace' }} testID="su-expr" />
            <Input label="Registers available (1 to 8)" value={regs} onChangeText={setRegs} keyboardType="number-pad" testID="su-regs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="su-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="su-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="su-expr-shown">
              {r.input.expr}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Labelled tree</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Expression tree. Labels in preorder: ${r.nodes.map((n) => `${n.text} ${n.label}`).join(', ')}.`}
            >
              <Tree r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Loaded or computed in a register" />
              <LegendItem color={c.textMuted} mark="◌" label="Right leaf, label 0: used from memory" />
              <LegendItem color={c.secondary} mark="2" label="Label: registers the subtree needs" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Generated code</T>
            <T variant="small" tone="muted">
              {'Two-address code: OP x, R means R := R OP x, and MOV x, R copies x into R. The result ends in R0.'}
            </T>
            <MonoTable label="Generated code" header={['#', 'Instruction', 'Why']} rows={r.code.map((x, i) => [String(i + 1), x.text, x.note])} testID="su-code" />
            <T variant="small" testID="su-summary">{`${r.code.length} instructions, ${r.stores} ${r.stores === 1 ? 'store' : 'stores'} to temporaries, ${r.used} of ${r.input.regs} ${r.input.regs === 1 ? 'register' : 'registers'} used.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A leftmost leaf is labelled 1 (it must be loaded); a right leaf 0 (the instruction can read it from memory). A node with children labelled l1 and l2 gets max(l1, l2) if they differ and l1 + 1 if they are equal.'}</T>
            <T variant="small">{'Evaluate the child with the larger label first: its registers are free again by the time the other child runs. The root’s label is the fewest registers for the whole tree with no stores.'}</T>
            <T variant="small">{'If both children need r or more registers, evaluate the right one, store it in a temporary, evaluate the left one, then combine. Every store is an extra instruction and a memory write.'}</T>
            <T variant="caption" tone="faint">
              {'Binary operators only, on a machine where every operation has a register-or-memory form and costs the same. Common subexpressions are not shared (that needs a DAG, where the labelling is no longer optimal).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sethi" />
      </Stack>
    </Screen>
  );
}
