import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseStuckAt, solveStuckAt, stuckBits, stuckName, stuckValues, type StuckAtResult, type StuckFault } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'AND then OR', gates: 'D = AND(A, B); F = OR(D, C)' },
  { label: 'One AND gate', gates: 'Y = AND(A, B, C)' },
  { label: 'Hidden fault', gates: 'N = NOT(A); P = AND(A, B); Q = AND(N, C); R = AND(B, C); F = OR(P, Q, R)' },
  { label: 'Half adder', gates: 'S = XOR(A, B); C = AND(A, B)' },
];

const GAP = 58;

/** The circuit in columns, with the good value and, where it differs, the faulty one on each line. */
function Circuit({ r, fault, pattern, width }: { r: StuckAtResult; fault: StuckFault; pattern: number | null; width: number }) {
  const { c } = useTheme();
  const level: Record<string, number> = {};
  r.input.inputs.forEach((x) => (level[x] = 0));
  r.input.gates.forEach((g) => (level[g.name] = 1 + Math.max(...g.inputs.map((x) => level[x]!))));
  const columns = Math.max(...Object.values(level)) + 1;
  const inColumn = Array.from({ length: columns }, (_, l) => r.names.filter((x) => level[x] === l));
  const tall = Math.max(...inColumn.map((x) => x.length));
  const height = tall * GAP + 4;
  const colW = width / columns;
  const box = Math.min(62, colW - 18);
  // A gate stands level with the middle of its inputs, so that wires mostly pass between the boxes.
  const ys: Record<string, number> = {};
  inColumn.forEach((column, l) => {
    const want = (x: string, i: number) => {
      const from = r.input.gates.find((g) => g.name === x)?.inputs ?? [];
      return l ? from.reduce((sum, q) => sum + ys[q]!, 0) / from.length : ((i + 0.5) * height) / column.length;
    };
    const order = column.map((x, i) => ({ x, y: want(x, i) })).sort((p, q) => p.y - q.y);
    order.forEach((o, i) => (o.y = Math.max(o.y, i ? order[i - 1]!.y + GAP : GAP / 2)));
    for (let i = order.length - 1; i >= 0; i--) order[i]!.y = Math.min(order[i]!.y, i === order.length - 1 ? height - GAP / 2 : order[i + 1]!.y - GAP);
    order.forEach((o) => (ys[o.x] = o.y));
  });
  const at = (name: string) => ({ x: level[name]! * colW + colW / 2, y: ys[name]! });
  const good = pattern === null ? null : stuckValues(r.input, pattern);
  const bad = pattern === null ? null : stuckValues(r.input, pattern, fault);
  const differs = (name: string) => good !== null && good[name] !== bad![name];
  return (
    <Svg width={width} height={height}>
      {r.input.gates.flatMap((g) =>
        g.inputs.map((x, i) => {
          const [a, b] = [at(x), at(g.name)];
          return <Line key={`${g.name}${x}${i}`} x1={a.x + box / 2} y1={a.y} x2={b.x - box / 2} y2={b.y + (i - (g.inputs.length - 1) / 2) * 12} stroke={differs(x) ? c.danger : c.textMuted} strokeWidth={differs(x) ? 3 : 1.5} />;
        }),
      )}
      {r.names.map((name) => {
        const { x, y } = at(name);
        const g = r.input.gates.find((q) => q.name === name);
        const colour = differs(name) ? c.danger : g ? c.accent : c.secondary;
        return (
          <G key={name}>
            <Rect x={x - box / 2} y={y - 25} width={box} height={50} rx={6} fill={c.card} stroke="none" />
            <Rect x={x - box / 2} y={y - 25} width={box} height={50} rx={6} fill={colour} fillOpacity={0.16} stroke={colour} strokeWidth={fault.line === name ? 3 : 1.5} strokeDasharray={fault.line === name ? '5 3' : undefined} />
            <SvgText x={x} y={y - 10} fontSize={12} fontWeight="700" fill={c.text} textAnchor="middle">
              {name}
            </SvgText>
            {g ? (
              <SvgText x={x} y={y + 2} fontSize={10} fill={c.text} textAnchor="middle">
                {g.op}
              </SvgText>
            ) : null}
            {good ? (
              <SvgText x={x} y={y + 17} fontSize={13} fontWeight="700" fill={c.text} textAnchor="middle">
                {differs(name) ? `${good[name]} → ${bad![name]}` : String(good[name])}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function StuckAtLab() {
  const { c } = useTheme();
  const [gates, setGates] = useState(EXAMPLES[0]!.gates);
  const [width, setWidth] = useState(320);
  const parsed = parseStuckAt(gates);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StuckAtResult>(() => solveStuckAt(parseStuckAt(EXAMPLES[0]!.gates).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStuckAt(parsed.values));
  const r = last;
  const s = useStepper(r.faults.length, JSON.stringify(r.input));
  const f = r.faults[s.index]!;
  const n = r.input.inputs.length;
  const pattern = r.testSet.find((t) => f.tests.includes(t)) ?? null;
  const bits = (t: number) => stuckBits(t, n);

  return (
    <Screen title="Stuck-at faults" subtitle="Which input patterns prove that no line of a circuit is stuck?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={gates === e.gates} onPress={() => setGates(e.gates)} testID={`sa-example-${i}`} />
              ))}
            </Row>
            <Input label="Gates, separated by ;" value={gates} onChangeText={setGates} multiline autoCorrect={false} autoCapitalize="characters" testID="sa-gates" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              AND, OR, NAND, NOR, XOR and XNOR take 2 or 3 inputs, NOT takes one. Names that no gate makes are the inputs.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sa-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Circuit: ${r.input.gates.map((g) => `${g.name} is ${g.op} of ${g.inputs.join(', ')}`).join('; ')}. Line ${f.line} is stuck at ${f.value}.${pattern === null ? ' No pattern shows it.' : ` Pattern ${bits(pattern)} shows it.`}`}
            >
              <Circuit r={r} fault={f} pattern={pattern} width={width} />
            </View>
            <StepControls
              s={s}
              note={
                pattern === null
                  ? `${f.line} stuck at ${f.value}: no pattern gives a wrong output, so this fault cannot be found from outside.`
                  : `${f.line} stuck at ${f.value}: ${r.input.inputs.join(' ')} = ${bits(pattern)} puts ${1 - f.value} on ${f.line}, and the wrong value reaches an output. Patterns that find it: ${f.tests.map(bits).join(', ')}.`
              }
            />
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="A" label="input" />
              <LegendItem color={c.accent} mark="D" label="gate output" />
              <LegendItem color={c.danger} mark="→" label="good value → faulty value" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Fault table</T>
            <MonoTable
              label="Patterns against faults; x means the pattern finds the fault"
              header={['Fault', ...Array.from({ length: 1 << n }, (_, t) => bits(t))]}
              rows={r.faults.map((q) => [stuckName(q), ...Array.from({ length: 1 << n }, (_, t) => (q.tests.includes(t) ? 'x' : '·'))])}
              testID="sa-table"
            />
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="sa-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A test must do two things. It excites the fault by driving the line to the opposite value, and it propagates the wrong value along a path to an output.</T>
            <T variant="small">To let a value through, the other inputs of an AND or NAND must be 1, and those of an OR or NOR must be 0. XOR lets it through either way.</T>
            <T variant="small">A gate with n inputs of type AND, OR, NAND or NOR needs n + 1 tests, not all 2ⁿ.</T>
            <T variant="caption" tone="faint">
              A wire that passes behind a box is not connected to it. One fault at a time, in circuits without memory. When a line feeds several gates, the whole line is stuck; faults on a single branch of it are not listed. The page tries every pattern, while real tools search with methods such as the D-algorithm or PODEM.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stuckat" />
      </Stack>
    </Screen>
  );
}
