import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseTac, solveTac, type TacResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'a = b * −c + b * −c', text: 'a = b * -c + b * -c', reuse: false },
  { label: 'Same, reusing', text: 'a = b * -c + b * -c', reuse: true },
  { label: 'Brackets and division', text: 'x = (a + b) * (c - d) / 2', reuse: false },
  { label: 'Repeated a + b', text: 'y = (a + b) * c + (a + b) / d', reuse: true },
];

/** The syntax tree, each operator labelled with the temporary that holds its value. */
function Tree({ r, width }: { r: TacResult; width: number }) {
  const { c } = useTheme();
  const cols = Math.max(...r.tree.map((n) => n.col)) + 1;
  const depth = Math.max(...r.tree.map((n) => n.depth));
  const slot = (width - 16) / Math.max(cols, 1);
  const rad = Math.min(14, slot / 2 - 1);
  const x = (col: number) => 8 + slot * (col + 0.5);
  const y = (d: number) => 22 + d * 50;
  return (
    <Svg width={width} height={y(depth) + 36}>
      {r.tree.flatMap((n) =>
        n.children.map((k) => {
          const ch = r.tree[k]!;
          return <Line key={`${n.id}-${k}`} x1={x(n.col)} y1={y(n.depth)} x2={x(ch.col)} y2={y(ch.depth)} stroke={c.text} strokeOpacity={ch.inReused || ch.reused ? 0.4 : 0.8} strokeWidth={1.2} />;
        }),
      )}
      {r.tree.map((n) => {
        const leaf = n.children.length === 0;
        const colour = n.reused ? c.warning : leaf ? c.secondary : c.accent;
        return (
          <G key={n.id} opacity={n.inReused ? 0.45 : 1}>
            <Circle cx={x(n.col)} cy={y(n.depth)} r={rad} fill={colour} fillOpacity={0.18} stroke={colour} strokeWidth={1.5} strokeDasharray={n.reused ? '4 2' : undefined} />
            <SvgText x={x(n.col)} y={y(n.depth) + 4} fontSize={leaf ? 11 : 13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {n.label}
            </SvgText>
            {!leaf && n.label !== '=' ? (
              <SvgText x={x(n.col)} y={y(n.depth) + rad + 12} fontSize={10} textAnchor="middle" fill={c.text}>
                {n.place}
              </SvgText>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function TacLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [reuse, setReuse] = useState(e0.reuse);
  const [width, setWidth] = useState(320);
  const parsed = parseTac(text, reuse);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TacResult>(() => solveTac(parseTac(e0.text, e0.reuse).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTac(parsed.values));
  const r = last;

  return (
    <Screen title="Three-address code" subtitle="Intermediate code for an expression or assignment: the syntax tree, the instructions, quadruples and triples, with optional reuse of common subexpressions." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && reuse === e.reuse}
                  onPress={() => {
                    setText(e.text);
                    setReuse(e.reuse);
                  }}
                  testID={`tac-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Statement: names, numbers, + − * / and brackets, with an optional x =" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="tac-text" />
            <Row wrap gap={space.xs}>
              <Chip label="New temporary for every operator" selected={!reuse} onPress={() => setReuse(false)} testID="tac-plain" />
              <Chip label="Reuse common subexpressions" selected={reuse} onPress={() => setReuse(true)} testID="tac-reuse" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tac-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tac-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" style={{ fontFamily: 'monospace' }} testID="tac-code">
              {r.instrs.map((i) => i.text).join('\n')}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Syntax tree</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Syntax tree of ${r.input.text}. ${r.reusedCount ? `${r.reusedCount} repeated subexpression${r.reusedCount === 1 ? ' is' : 's are'} taken from an earlier temporary.` : ''}`}
            >
              <Tree r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Operator, with its temporary" />
              <LegendItem color={c.secondary} mark="●" label="Name or number" />
              {r.input.reuse ? <LegendItem color={c.warning} mark="◌" label="Already computed: reused" /> : null}
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Quadruples</T>
            <MonoTable label="Quadruples: operator, two arguments and the result" header={['#', 'op', 'arg1', 'arg2', 'result']} rows={r.instrs.map((i, k) => [String(k), i.op, i.arg1, i.arg2, i.result])} testID="tac-quads" />
            <T variant="h3">Triples</T>
            <MonoTable label="Triples: operator and two arguments; (k) is the result of triple k" header={['#', 'op', 'arg1', 'arg2']} rows={r.instrs.map((i, k) => [`(${k})`, i.triple.op, i.triple.arg1, i.triple.arg2])} testID="tac-triples" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Three-address code has at most one operator on the right of each instruction, so a tree is flattened bottom-up into temporaries t1, t2, …'}</T>
            <T variant="small">{'Quadruples name every result, so instructions can be moved freely. Triples save space by pointing at earlier results by position, so moving one changes every reference to it; indirect triples add a list of pointers to fix that.'}</T>
            <T variant="caption" tone="faint">
              {'Arithmetic on names and numbers only (+ − * / and unary minus), at most 10 operators. Reuse matches identical text only, so a + b and b + a count as different. No control flow, arrays or type conversions.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tac" />
      </Stack>
    </Screen>
  );
}
