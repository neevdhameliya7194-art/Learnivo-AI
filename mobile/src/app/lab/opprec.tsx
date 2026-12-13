import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { opPrecRelation, parseOpPrec, solveOpPrec, type OpPrecResult, type OpPrecRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'id + id * id', text: 'id + id * id' },
  { label: 'Brackets', text: '(a + b) * c' },
  { label: 'Power, right to left', text: 'a ^ b ^ c - d' },
  { label: 'Not well formed', text: 'a + * b' },
];

const show = (t: string) => t.replace('-', '−');

/** The stack (bottom on the left) and the unread input, with the handle and the relation marked. */
function StackStrip({ row, width }: { row: OpPrecRow; width: number }) {
  const { c } = useTheme();
  const box = Math.max(18, Math.min(40, (width - 8) / Math.max(row.stack.length, row.input.length)));
  const h = 150;
  let top = row.stack.length - 1;
  while (top > 0 && row.stack[top]!.kind === 'E') top--;
  const cell = (x: number, y: number, label: string, col: string, key: string, bold: boolean) => (
    <G key={key}>
      <Rect x={x} y={y} width={box - 4} height={34} rx={6} fill={c.card} />
      <Rect x={x} y={y} width={box - 4} height={34} rx={6} fill={col} fillOpacity={0.22} stroke={col} strokeWidth={bold ? 3 : 1.5} />
      <SvgText x={x + (box - 4) / 2} y={y + 22} fontSize={label.length > 2 || box < 26 ? 10 : 13} fontWeight="bold" fill={c.text} textAnchor="middle">
        {label}
      </SvgText>
    </G>
  );
  const handle = (i: number) => row.handleFrom !== undefined && i >= row.handleFrom;
  return (
    <Svg width={width} height={h}>
      <G>
        <SvgText x={4} y={20} fontSize={12} fill={c.text}>
          Stack (top on the right)
        </SvgText>
        {row.stack.map((s, i) => cell(4 + i * box, 28, show(s.text), handle(i) ? c.warning : s.kind === 'E' ? c.accent : c.secondary, `s${i}`, i === top))}
        <SvgText x={4} y={92} fontSize={12} fill={c.text}>
          {`Input   ${show(row.stack[top]!.kind)} ${row.rel || '(none)'} ${show(row.input[0]!.kind)}`}
        </SvgText>
        {row.input.map((s, i) => cell(4 + i * box, 100, show(s.text), c.secondary, `i${i}`, i === 0))}
      </G>
    </Svg>
  );
}

export default function OpPrecLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseOpPrec(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OpPrecResult>(() => solveOpPrec(parseOpPrec(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOpPrec(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Operator-precedence parsing" subtitle="Shift while the top terminal ⋖ the next input, reduce the handle when it ⋗, and watch precedence and associativity decide the order." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`op-example-${i}`} />
              ))}
            </Row>
            <Input label="Expression: names or numbers, + − * / ^ and brackets (up to 15 tokens)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="op-input" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="op-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="op-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" tone="muted" testID="op-reductions">
              {`Reductions in order: ${r.reductions.map(show).join('; ') || 'none'}`}
            </T>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Stack and input</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${row.step}. Stack: ${row.stack.map((x) => show(x.text)).join(' ')}. Input: ${row.input.map((x) => show(x.text)).join(' ')}. ${row.note}`}
            >
              <StackStrip row={row} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="+" label="Terminal (top one and next input outlined)" />
              <LegendItem color={c.accent} mark="E" label="Reduced to E" />
              <LegendItem color={c.warning} mark="H" label="Handle being reduced" />
            </Row>
            <MonoTable
              label="Every step"
              header={['#', 'Stack', 'Input', 'Rel', 'Action']}
              rows={r.rows.map((x) => [String(x.step), x.stack.map((y) => show(y.text)).join(' '), x.input.map((y) => show(y.text)).join(' '), x.rel || '—', x.production ? `reduce ${show(x.production)}` : x.action])}
              testID="op-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Precedence relations</T>
            <T variant="small" tone="muted">
              Row: top terminal on the stack. Column: next input. A blank means an error.
            </T>
            <MonoTable label="Operator-precedence relation table" header={['', ...r.used.map(show)]} rows={r.used.map((a) => [show(a), ...r.used.map((b) => opPrecRelation(a, b) || '·')])} testID="op-relations" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'a ⋖ b: shift (b binds tighter, or b starts a new operand). a ⋗ b: reduce (a binds tighter). a ≐ b: only ( and ), shifted together into one handle.'}</T>
            <T variant="small">{'Equal precedence follows associativity: + − * / are left-associative, so + ⋗ +; ^ is right-associative, so ^ ⋖ ^. id and ) are ⋗ everything after them; ( and $ are ⋖ everything before them.'}</T>
            <T variant="small">{'The handle runs from just above the last ⋖ to the top of the stack. Operator grammars have no ε and no two non-terminals side by side, which is what makes this work.'}</T>
            <T variant="caption" tone="faint">
              {'Only binary + − * / ^ are supported (no unary minus). Every reduced phrase is the single non-terminal E, as in the classic textbook parser; a real compiler would also build the syntax tree.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="opprec" />
      </Stack>
    </Screen>
  );
}
