import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseRecDesc, solveRecDesc, type RdResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'a + b * c', text: 'a + b * c' },
  { label: 'Brackets', text: '(a + b) * (c − 2)' },
  { label: 'Left to right', text: 'x − y − z' },
  { label: 'A mistake', text: 'a * (b + ) c' },
];

function Picture({ r, index, width }: { r: RdResult; index: number; width: number }) {
  const { c } = useTheme();
  const row = r.rows[index]!;
  const toks = r.input.tokens;
  const w = Math.max(260, Math.min(width, 460));
  const cell = Math.min(34, (w - 8) / (toks.length + 1));
  const stackTop = 64;
  const boxH = 24;
  const h = stackTop + Math.max(1, row.stack.length) * (boxH + 4) + 8;
  return (
    <Svg width={w} height={h}>
      <G>
        {toks.map((t, i) => {
          const done = i < row.pos;
          const next = i === row.pos;
          return (
            <G key={i}>
              <Rect x={4 + i * cell} y={8} width={cell - 3} height={28} rx={5} fill={next ? c.accent : c.secondary} fillOpacity={next ? 0.35 : done ? 0.12 : 0} stroke={next ? c.accent : c.border} strokeWidth={next ? 2.5 : 1} />
              <SvgText x={4 + i * cell + (cell - 3) / 2} y={27} fontSize={13} fontWeight="700" fill={done ? c.textMuted : c.text} textAnchor="middle">
                {t.text.length > 3 ? `${t.text.slice(0, 2)}…` : t.text}
              </SvgText>
            </G>
          );
        })}
        <Rect x={4 + toks.length * cell} y={8} width={cell - 3} height={28} rx={5} fill={c.accent} fillOpacity={row.pos >= toks.length ? 0.35 : 0} stroke={row.pos >= toks.length ? c.accent : c.border} strokeWidth={row.pos >= toks.length ? 2.5 : 1} />
        <SvgText x={4 + toks.length * cell + (cell - 3) / 2} y={27} fontSize={13} fontWeight="700" fill={c.text} textAnchor="middle">
          $
        </SvgText>
        <SvgText x={4} y={56} fontSize={12} fill={c.textMuted}>
          Call stack (outermost at the top)
        </SvgText>
        {row.stack.map((name, i) => (
          <G key={i}>
            <Rect x={4 + i * 14} y={stackTop + i * (boxH + 4)} width={Math.max(60, w - 8 - i * 28)} height={boxH} rx={5} fill={i === row.stack.length - 1 ? c.accent : c.secondary} fillOpacity={i === row.stack.length - 1 ? 0.3 : 0.12} stroke={i === row.stack.length - 1 ? c.accent : c.secondary} strokeWidth={1.5} />
            <SvgText x={14 + i * 14} y={stackTop + i * (boxH + 4) + 16} fontSize={13} fontWeight="700" fill={c.text}>
              {name}
            </SvgText>
          </G>
        ))}
        {row.stack.length === 0 ? (
          <SvgText x={4} y={stackTop + 16} fontSize={13} fill={c.textMuted}>
            (empty: every procedure has returned)
          </SvgText>
        ) : null}
      </G>
    </Svg>
  );
}

export default function RecDescLab() {
  const { c } = useTheme();
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseRecDesc(text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RdResult>(() => solveRecDesc(parseRecDesc(EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRecDesc(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Recursive-descent parsing" subtitle="One procedure for each nonterminal: watch the calls go down and come back while the parser reads an expression and prints its postfix form." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`rd-example-${i}`} />
              ))}
            </Row>
            <Input label="Expression: names, numbers, + − * / and brackets" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="rd-input" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rd-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'E  → T E′     E′ → + T E′ | − T E′ | ε\nT  → F T′     T′ → * F T′ | / F T′ | ε\nF  → ( E ) | name | number'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rd-answer" accessibilityLiveRegion="polite" style={{ color: r.ok ? undefined : c.danger }}>
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${row.step}. Next token: ${row.pos < r.input.tokens.length ? r.input.tokens[row.pos]!.text : 'end of input'}. Call stack: ${row.stack.join(', ') || 'empty'}.`}
            >
              <Picture r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▢" label="Next token and the running procedure" />
              <LegendItem color={c.secondary} mark="▢" label="Tokens already matched; callers waiting" />
            </Row>
            <T variant="small" tone="muted" testID="rd-stack">
              {`Call stack: ${row.stack.join(' → ') || 'empty'}`}
            </T>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every step</T>
            <MonoTable label="Parser steps" header={['#', 'Depth', 'What happens']} rows={r.rows.map((x) => [String(x.step), String(x.depth), `${'  '.repeat(Math.max(0, x.depth - 1))}${x.note}`])} testID="rd-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Each procedure looks at one token ahead to pick its rule, so the grammar must be LL(1): the rules of a nonterminal start with different tokens, and an ε rule is taken only when the next token can follow it.'}</T>
            <T variant="small">{'E → E + T would make E call itself before reading anything, so the parser would loop for ever. Removing the left recursion gives E → T E′ and E′ → + T E′ | ε, and E′ also makes a − b − c group from the left.'}</T>
            <T variant="small">{'Precedence comes from the layers: E handles + and −, T handles * and /, F handles brackets and operands, so * is finished before + sees its right operand.'}</T>
            <T variant="caption" tone="faint">
              {'No unary minus, powers or functions. The parser stops at the first error; real compilers try to recover and report more than one.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="recdesc" />
      </Stack>
    </Screen>
  );
}
