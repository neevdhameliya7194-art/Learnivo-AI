import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { LEX_KIND_NAMES, LEX_KINDS, parseLexer, solveLexer, type LexKind, type LexResult, type LexToken } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'printf', code: 'printf("i = %d, &i = %x", i, &i);' },
  { label: 'Small program', code: 'int main() {\n  int a = 10, b = 20; // two numbers\n  printf("%d", a+b);\n  return 0;\n}' },
  { label: 'Longest match', code: 'x = a+++b;\ny = x<<=2;' },
  { label: 'Constants', code: "#include <stdio.h>\n/* scale */\nfloat r = 1.5e3f * .5;\nchar c = '\\n';" },
];

const W = 320;
const CH = 7;
const BOX_H = 24;
const GAP = 4;

function useKindColours(): Record<LexKind, string> {
  const { c } = useTheme();
  return { keyword: c.secondary, identifier: c.accent, constant: c.warning, string: c.danger, operator: c.success, punctuator: c.textFaint };
}

const label = (t: LexToken) => (t.text.length > 16 ? `${t.text.slice(0, 15)}…` : t.text);

function layout(tokens: LexToken[]) {
  const boxes: { t: LexToken; i: number; x: number; y: number; w: number }[] = [];
  let x = 0;
  let y = 0;
  tokens.forEach((t, i) => {
    const w = label(t).length * CH + 12;
    if (x + w > W && x > 0) {
      x = 0;
      y += BOX_H + GAP;
    }
    boxes.push({ t, i, x, y, w });
    x += w + GAP;
  });
  return { boxes, height: y + BOX_H + 2 };
}

function TokenStrip({ tokens, current }: { tokens: LexToken[]; current: number }) {
  const { c } = useTheme();
  const colours = useKindColours();
  const { boxes, height } = layout(tokens);
  return (
    <Svg width={W} height={height}>
      {boxes.map((b) => (
        <G key={b.i} opacity={b.i <= current ? 1 : 0.35}>
          <Rect x={b.x + 1} y={b.y + 1} width={b.w - 2} height={BOX_H - 2} rx={5} fill={colours[b.t.kind]} fillOpacity={0.22} stroke={b.i === current ? c.text : colours[b.t.kind]} strokeWidth={b.i === current ? 2 : 1} />
          <SvgText x={b.x + b.w / 2} y={b.y + 16} fontSize={11.5} fontFamily="monospace" fontWeight="700" textAnchor="middle" fill={c.text}>
            {label(b.t)}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

function noteFor(t: LexToken, i: number, total: number) {
  const where = `line ${t.line}, column ${t.col}`;
  const base = `Token ${i + 1} of ${total}: ${t.text} is ${t.kind === 'identifier' || t.kind === 'operator' ? 'an' : 'a'} ${LEX_KIND_NAMES[t.kind]} (${where}).`;
  if (t.munch) return `${base} ${t.munch} alone would also match here, but the scanner takes the longest match.`;
  if (t.kind === 'keyword') return `${base} It is spelled like a name, but it is a reserved word of C.`;
  if (t.kind === 'string') return `${base} The whole literal, quotes included, is one token.`;
  return base;
}

export default function LexerLab() {
  const colours = useKindColours();
  const [code, setCode] = useState(EXAMPLES[0]!.code);
  const parsed = parseLexer(code);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LexResult>(() => solveLexer(parseLexer(EXAMPLES[0]!.code).values!));
  if (parsed.values && parsed.values.code !== last.input.code) setLast(solveLexer(parsed.values));
  const r = last;
  const s = useStepper(r.tokens.length, r.input.code);
  const tok = r.tokens[s.index]!;

  return (
    <Screen title="Lexical analysis: counting tokens" subtitle="How a C compiler’s scanner splits code into tokens, one lexeme at a time, always taking the longest match." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={code === e.code} onPress={() => setCode(e.code)} testID={`lx-example-${i}`} />
              ))}
            </Row>
            <Input label="C code (up to 600 characters)" value={code} onChangeText={setCode} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 110, fontFamily: 'monospace' }} testID="lx-code" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lx-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lx-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={`The token stream: ${r.tokens.map((t) => t.text).join(' ')}. Token ${s.index + 1} is highlighted.`} style={{ alignItems: 'center' }}>
              <TokenStrip tokens={r.tokens} current={s.index} />
            </View>
            <Row wrap gap={space.md}>
              {LEX_KINDS.map((k) => (
                <LegendItem key={k} color={colours[k]} mark={String(r.counts[k])} label={LEX_KIND_NAMES[k]} />
              ))}
            </Row>
            <StepControls s={s} note={noteFor(tok, s.index, r.tokens.length)} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Symbol table</T>
            <T variant="small" tone="muted">
              The scanner enters each identifier once; later uses point back to the same entry.
            </T>
            <MonoTable label="Identifiers found" header={['#', 'Name', 'Uses', 'Lines']} rows={r.symbols.map((x, i) => [String(i + 1), x.name, String(x.uses), x.lines.join(', ')])} testID="lx-symbols" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every token</T>
            <MonoTable label="Tokens in order" header={['#', 'Lexeme', 'Token', 'Line:col']} rows={r.tokens.map((t, i) => [String(i + 1), t.text, LEX_KIND_NAMES[t.kind], `${t.line}:${t.col}`])} testID="lx-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A lexeme is the actual text (sum, 42, >=); the token is its class (identifier, constant, operator). Whitespace and comments separate tokens but are not tokens themselves.'}</T>
            <T variant="small">{'Longest match (maximal munch): the scanner keeps reading while the text still forms a token, so a+++b is a ++ + b, never a + ++b. A whole string literal is one token.'}</T>
            <T variant="small">{'Keywords look like names, so the scanner reads a name first and then checks it against the keyword list. A character that starts no token, such as @, is a lexical error.'}</T>
            <T variant="caption" tone="faint">
              {'The 32 C89 keywords; lines starting with # are left to the preprocessor and not counted. Exam papers sometimes group operators and punctuators together as “special symbols”: the total number of tokens is the same either way. Trigraphs, digraphs and wide strings are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lexer" />
      </Stack>
    </Screen>
  );
}
