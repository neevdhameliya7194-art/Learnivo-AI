import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { evalFix, fixTokens, infixTokens, infixToPostfix, postfixToTree, prefixToTree, treeLines, treeToInfix, treeToPostfix, treeToPrefix, type ExprToken, type ExprTree } from '@learnivo/shared';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

type Mode = 'convert' | 'postfix' | 'prefix';
const MODES: { value: Mode; label: string }[] = [
  { value: 'convert', label: 'Infix → postfix, prefix' },
  { value: 'postfix', label: 'Evaluate postfix' },
  { value: 'prefix', label: 'Evaluate prefix' },
];
const INFIX = ['A + B * (C - D) / E', '(A + B) * (C - D)', 'A ^ B ^ C - D', '5 * (6 + 2) - 12 / 4'];
const POSTFIX = ['2 3 1 * + 9 -', '5 6 2 + * 12 4 / -', 'A B C * +'];
const PREFIX = ['- + 7 * 4 5 + 2 0', '+ 9 * 2 6', '* + A B - C D'];
// Non-breaking space: ordinary leading spaces are collapsed in a browser.
const NB = String.fromCharCode(160);

function StepList({ rows, withOutput }: { rows: { symbol: string; action: string; stack: string; output?: string }[]; withOutput?: boolean }) {
  const { c } = useTheme();
  return (
    <Card>
      <Stack gap={space.sm}>
        <T variant="h3">Step by step</T>
        {rows.map((r, i) => (
          <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: c.border, paddingLeft: space.sm, gap: 2 }}>
            <T variant="smallStrong" testID="ex-step">
              {i + 1}. {r.symbol === 'end' ? 'End of the expression' : `Read ${r.symbol}`}: {r.action}
            </T>
            <T variant="mono" tone="muted" testID="ex-stack">
              Stack: {r.stack || '(empty)'}
            </T>
            {withOutput ? (
              <T variant="mono" tone="muted" testID="ex-output">
                Output: {r.output || '(nothing yet)'}
              </T>
            ) : null}
          </View>
        ))}
        <T variant="caption" tone="faint">
          The top of the stack is on the right.
        </T>
      </Stack>
    </Card>
  );
}

function Tree({ tree }: { tree: ExprTree }) {
  const lines = treeLines(tree);
  return (
    <Card>
      <Stack gap={space.xs}>
        <T variant="h3">Expression tree</T>
        <View accessibilityLabel={`Expression tree. In full brackets: ${treeToInfix(tree)}`} testID="ex-tree">
          {lines.map((l, i) => (
            <T key={i} variant="mono" numberOfLines={1}>
              {NB.repeat(l.depth * 3)}
              {l.depth ? `└ ` : ''}
              {l.text}
            </T>
          ))}
        </View>
        <T variant="caption" tone="faint">
          Each operator has its left part first, then its right part, one level in. Reading root-left-right gives prefix; left-right-root gives postfix.
        </T>
      </Stack>
    </Card>
  );
}

function Answer({ label, value, testID }: { label: string; value: string; testID: string }) {
  return (
    <View>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="h3" selectable testID={testID}>
        {value}
      </T>
    </View>
  );
}

function Convert() {
  const [text, setText] = useState(INFIX[0]!);
  const parsed = useMemo(() => infixTokens(text), [text]);
  // The last valid expression stays on screen while a mistake is being corrected.
  const [tokens, setTokens] = useState<ExprToken[]>(() => infixTokens(INFIX[0]!).tokens!);
  const key = (t: ExprToken[]) => t.map((x) => x.text).join(' ');
  if (parsed.tokens && key(parsed.tokens) !== key(tokens)) setTokens(parsed.tokens);
  const r = useMemo(() => infixToPostfix(tokens), [tokens]);
  const tree = useMemo(() => postfixToTree(r.postfix), [r]);
  const value = useMemo(() => evalFix(r.postfix, 'postfix'), [r]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {INFIX.map((e, i) => (
              <Chip key={e} label={e} selected={text === e} onPress={() => setText(e)} testID={`ex-example-${i}`} />
            ))}
          </Row>
          <Input label="Infix expression" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} error={parsed.error} testID="ex-input" />
          <T variant="caption" tone="faint">
            Names or numbers with + - * / % ^ and brackets. ^ is a power and groups from the right; * / % come before + -.
          </T>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <Answer label="Postfix (reverse Polish)" value={r.postfix.join(' ')} testID="ex-postfix" />
          {tree ? <Answer label="Prefix (Polish)" value={treeToPrefix(tree).join(' ')} testID="ex-prefix" /> : null}
          {tree ? <Answer label="Order of evaluation, in full brackets" value={treeToInfix(tree)} testID="ex-bracketed" /> : null}
          {value.value !== undefined ? <Answer label="Value" value={String(Math.round(value.value * 1e6) / 1e6)} testID="ex-value" /> : null}
          {value.error && !value.symbolic ? (
            <T variant="small" tone="danger" testID="ex-value-error">
              {value.error}
            </T>
          ) : null}
        </Stack>
      </Card>
      <StepList rows={r.rows} withOutput />
      {tree ? <Tree tree={tree} /> : null}
    </>
  );
}

function Evaluate({ form }: { form: 'postfix' | 'prefix' }) {
  const examples = form === 'postfix' ? POSTFIX : PREFIX;
  const [text, setText] = useState(examples[0]!);
  const parsed = useMemo(() => fixTokens(text), [text]);
  const [tokens, setTokens] = useState<string[]>(() => fixTokens(examples[0]!).tokens!);
  if (parsed.tokens && parsed.tokens.join(' ') !== tokens.join(' ')) setTokens(parsed.tokens);
  const r = useMemo(() => evalFix(tokens, form), [tokens, form]);
  const tree = useMemo(() => (form === 'postfix' ? postfixToTree(tokens) : prefixToTree(tokens)), [tokens, form]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            {examples.map((e, i) => (
              <Chip key={e} label={e} selected={text === e} onPress={() => setText(e)} testID={`ev-example-${i}`} />
            ))}
          </Row>
          <Input label={form === 'postfix' ? 'Postfix expression' : 'Prefix expression'} value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} error={parsed.error} testID="ev-input" />
          <T variant="caption" tone="faint">
            Put spaces between the symbols. Without any spaces, every character is read as one symbol (so 231*+ means 2 3 1 * +).
          </T>
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          {r.value !== undefined ? <Answer label="Value" value={String(Math.round(r.value * 1e6) / 1e6)} testID="ev-value" /> : null}
          {r.error ? (
            <T variant={r.symbolic ? 'small' : 'bodyStrong'} tone={r.symbolic ? 'muted' : 'danger'} accessibilityLiveRegion="polite" testID="ev-error">
              {r.error}
            </T>
          ) : null}
          {tree ? <Answer label="As infix" value={treeToInfix(tree)} testID="ev-infix" /> : null}
          {tree ? <Answer label={form === 'postfix' ? 'As prefix' : 'As postfix'} value={(form === 'postfix' ? treeToPrefix(tree) : treeToPostfix(tree)).join(' ')} testID="ev-other" /> : null}
          {!tree && !r.error ? (
            <T variant="small" tone="danger">
              This is not a valid {form} expression.
            </T>
          ) : null}
        </Stack>
      </Card>
      {r.rows.length ? <StepList rows={r.rows} /> : null}
      {r.rows.length ? (
        <T variant="caption" tone="faint">
          {form === 'postfix' ? 'Postfix is read from left to right: the first value popped is the right-hand operand.' : 'Prefix is read from right to left: the first value popped is the left-hand operand.'}
        </T>
      ) : null}
      {tree ? <Tree tree={tree} /> : null}
    </>
  );
}

export default function ExpressionLab() {
  const [mode, setMode] = useState<Mode>('convert');
  return (
    <Screen title="Expressions and stacks" subtitle="Infix to postfix and prefix, and evaluation, with the stack at every step." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          {MODES.map((m) => (
            <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => setMode(m.value)} testID={`ex-mode-${m.value}`} />
          ))}
        </Row>
        {mode === 'convert' ? <Convert /> : <Evaluate key={mode} form={mode} />}
        <PractiseLink topics="postfix" />
      </Stack>
    </Screen>
  );
}
