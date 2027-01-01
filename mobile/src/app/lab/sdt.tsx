import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseSdt, SDT_LIMITS, solveSdt, type SdtResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '3 * 5 + 4', text: '3 * 5 + 4' },
  { label: 'Brackets: (2 + 3) * 4', text: '(2 + 3) * 4' },
  { label: 'Left to right: 9 − 4 − 3', text: '9 - 4 - 3' },
  { label: '2 * (7 − 3) + 6 * 5', text: '2 * (7 - 3) + 6 * 5' },
];

const RULES = [
  "E → E + T   { E.val = E₁.val + T.val; print('+') }",
  "E → E − T   { E.val = E₁.val − T.val; print('−') }",
  'E → T   { E.val = T.val }',
  "T → T * F   { T.val = T₁.val × F.val; print('*') }",
  'T → F   { T.val = F.val }',
  'F → ( E )   { F.val = E.val }',
  'F → num   { F.val = num.lexval; print(num.lexval) }',
];

const showVal = (v: number) => (v < 0 ? `−${-v}` : String(v));

/** The annotated parse tree; nodes already evaluated show their val, the current one is outlined. */
function Tree({ r, step, width }: { r: SdtResult; step: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 380);
  const pad = 14;
  const levelH = 44;
  const h = (r.height + 1) * levelH + 8;
  const dx = (w - 2 * pad) / Math.max(1, r.leaves);
  const px = (x: number) => pad + (x + 0.5) * dx;
  const py = (d: number) => 6 + d * levelH;
  const done = new Map(r.steps.slice(0, step + 1).map((s, i) => [s.node, i]));
  const current = r.steps[step]?.node;
  const bw = Math.min(34, dx - 2);
  return (
    <Svg width={w} height={h}>
      <G>
        {r.nodes.flatMap((n) =>
          n.children.map((ch) => {
            const k = r.nodes[ch]!;
            return <Line key={`${n.id}-${ch}`} x1={px(n.x)} y1={py(n.depth) + 30} x2={px(k.x)} y2={py(k.depth)} stroke={c.textMuted} strokeWidth={1} />;
          }),
        )}
        {r.nodes.map((n) => {
          const interior = n.children.length > 0;
          const evaluated = done.has(n.id);
          const isCur = n.id === current;
          const color = isCur ? c.accent : evaluated ? c.secondary : c.textMuted;
          const label = n.sym === 'num' ? String(n.val) : n.sym;
          return (
            <G key={n.id}>
              <Rect x={px(n.x) - bw / 2} y={py(n.depth)} width={bw} height={30} rx={6} fill={interior && evaluated ? color : c.card} fillOpacity={interior && evaluated ? 0.3 : 1} stroke={color} strokeWidth={isCur ? 2.5 : 1} />
              <SvgText x={px(n.x)} y={py(n.depth) + (interior ? 13 : 19)} fontSize={11} fontWeight="bold" fill={c.text} textAnchor="middle">
                {label}
              </SvgText>
              {interior && evaluated ? (
                <SvgText x={px(n.x)} y={py(n.depth) + 25} fontSize={9} fill={c.text} textAnchor="middle">
                  {showVal(n.val!)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function SdtLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [width, setWidth] = useState(320);
  const parsed = parseSdt(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SdtResult>(() => solveSdt(parseSdt(e0.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSdt(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, r.input.text);
  const step = r.steps[s.index]!;

  return (
    <Screen title="Syntax-directed translation" subtitle="Parse an expression, then evaluate the attribute val bottom-up with one semantic rule per production, and print it in postfix with a translation scheme." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`sdt-example-${i}`} />
              ))}
            </Row>
            <Input label="Expression (numbers, + − * and brackets)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="sdt-text" />
            <T variant="caption" tone="faint">{`Whole numbers 0 to ${SDT_LIMITS.maxNumber}, at most ${SDT_LIMITS.maxTokens} symbols.`}</T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sdt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sdt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {RULES.map((line) => (
              <T key={line} variant="small">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Annotated parse tree</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Parse tree of ${r.input.tokens.join(' ')} with ${r.nodes.length} nodes and ${r.height + 1} levels. Step ${s.index + 1}: ${step.production}, ${step.rule}.`}
            >
              <Tree r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▢" label="Rule applied now" />
              <LegendItem color={c.secondary} mark="▢" label="val already known" />
              <LegendItem color={c.textMuted} mark="▢" label="Not reached yet, or a leaf" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${step.production}: ${step.rule}; ${step.note}.`} />
            <T variant="small" testID="sdt-printed">
              {`Printed so far: ${step.printed || 'nothing yet'}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A synthesized attribute (such as val) is computed from the children, so one post-order walk of the tree evaluates them all: an S-attributed definition, which a bottom-up (LR) parser can do while it reduces.'}</T>
            <T variant="small">{'Precedence and associativity live in the grammar: * is lower in the tree than + and −, so it is applied first, and the left recursion E → E − T makes 9 − 4 − 3 group as (9 − 4) − 3.'}</T>
            <T variant="small">{'A translation scheme puts actions inside the production; printing each operator after both operands turns infix into postfix, and brackets disappear because the tree already holds the grouping.'}</T>
            <T variant="caption" tone="faint">
              {'Inherited attributes (passed down or across, as in L-attributed definitions for top-down parsing) are not shown. The grammar here has no division or unary minus.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sdt" />
      </Stack>
    </Screen>
  );
}
