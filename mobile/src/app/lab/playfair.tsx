import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parsePlayfair, solvePlayfair, type PlayfairResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Mode = 'encrypt' | 'decrypt';

const EXAMPLES: { label: string; key: string; text: string; mode: Mode }[] = [
  { label: 'MONARCHY: instruments', key: 'MONARCHY', text: 'instruments', mode: 'encrypt' },
  { label: 'Hide the gold', key: 'playfair example', text: 'Hide the gold in the tree stump', mode: 'encrypt' },
  { label: 'Doubled letters', key: 'KEYWORD', text: 'balloon express', mode: 'encrypt' },
  { label: 'Decrypt', key: 'playfair example', text: 'BMODZBXDNABEKUDMUIXMMOUVIF', mode: 'decrypt' },
];

/** The 5 × 5 key square with the current pair (in) and its replacement (out) marked. */
function Square({ r, at }: { r: PlayfairResult; at: number }) {
  const { c } = useTheme();
  const cell = 44;
  const step = r.steps[at];
  const isFrom = (i: number, j: number) => !!step && step.from.some(([a, b]) => a === i && b === j);
  const isTo = (i: number, j: number) => !!step && step.to.some(([a, b]) => a === i && b === j);
  const keySet = new Set(r.keyLetters.split(''));
  return (
    <Svg width={cell * 5 + 2} height={cell * 5 + 2}>
      <G>
        {r.square.map((row, i) =>
          row.map((ch, j) => {
            const x = 1 + j * cell;
            const y = 1 + i * cell;
            const from = isFrom(i, j);
            const to = isTo(i, j);
            return (
              <G key={`${i}-${j}`}>
                {from || to ? <Rect x={x} y={y} width={cell} height={cell} fill={from ? c.secondary : c.accent} fillOpacity={from && to ? 0.45 : 0.3} /> : null}
                <Rect x={x} y={y} width={cell} height={cell} fill="none" stroke={from ? c.secondary : to ? c.accent : c.text} strokeOpacity={from || to ? 1 : 0.3} strokeWidth={from || to ? 2.5 : 1} />
                <SvgText x={x + cell / 2} y={y + cell / 2 + 6} fontSize={17} fontWeight={keySet.has(ch) ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {ch === 'I' ? 'I/J' : ch}
                </SvgText>
              </G>
            );
          }),
        )}
      </G>
    </Svg>
  );
}

export default function PlayfairLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [key, setKey] = useState(e0.key);
  const [text, setText] = useState(e0.text);
  const [mode, setMode] = useState<Mode>(e0.mode);
  const parsed = parsePlayfair(key, text, mode);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PlayfairResult>(() => solvePlayfair(parsePlayfair(e0.key, e0.text, e0.mode).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePlayfair(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const enc = r.input.mode === 'encrypt';

  return (
    <Screen title="Playfair cipher" subtitle="A classical digraph cipher: letters are encrypted two at a time using a 5 × 5 square built from a key word." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, n) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={key === e.key && text === e.text && mode === e.mode}
                  onPress={() => {
                    setKey(e.key);
                    setText(e.text);
                    setMode(e.mode);
                  }}
                  testID={`pf-example-${n}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Encrypt" selected={mode === 'encrypt'} onPress={() => setMode('encrypt')} testID="pf-mode-encrypt" />
              <Chip label="Decrypt" selected={mode === 'decrypt'} onPress={() => setMode('decrypt')} testID="pf-mode-decrypt" />
            </Row>
            <Input label="Key word" value={key} onChangeText={setKey} autoCorrect={false} autoCapitalize="characters" testID="pf-key" />
            <Input label={mode === 'encrypt' ? 'Plaintext' : 'Ciphertext'} value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="characters" testID="pf-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pf-output" style={{ fontFamily: 'monospace' }}>
              {`${enc ? 'Ciphertext' : 'Plaintext'}: ${r.steps.map((x) => x.outText).join(' ')}`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The key square</T>
            <T variant="small" testID="pf-keyletters">
              {`Key letters ${r.keyLetters.replace(/J/g, 'I')} first (in bold), then the rest of the alphabet; I and J share a cell.`}
            </T>
            <View
              style={{ alignItems: 'center' }}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Key square, row by row: ${r.square.map((row) => row.join(' ')).join(', ')}. Pair ${s.index + 1}: ${step.inText} becomes ${step.outText} by the ${step.rule} rule.`}
            >
              <Square r={r} at={s.index} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.secondary} mark="▢" label={`Pair in: ${step.inText}`} />
              <LegendItem color={c.accent} mark="▢" label={`Pair out: ${step.outText}`} />
            </Row>
            <StepControls s={s} note={`Pair ${s.index + 1} of ${r.steps.length}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Same row: take the letter to the right (left to decrypt). Same column: the letter below (above to decrypt). Otherwise: swap columns, so each letter goes to the other corner of the rectangle in its own row.'}</T>
            <T variant="small">{'A pair can never be the same letter, so doubled letters are split with a filler, and an odd last letter is padded. Decrypting gives the fillers back; the reader removes them.'}</T>
            <T variant="small">{'Working on pairs hides single-letter frequencies, but digraph frequencies survive, and a few hundred letters of ciphertext are enough to break it. It is a teaching cipher, not a secure one.'}</T>
            <T variant="caption" tone="faint">
              {'Conventions differ between books: here J is read as I, the filler is X (Q when the doubled letter is X), and the rectangle rule keeps each letter in its own row. Some notes pad with Z instead, which changes the last pair. Only letters A to Z are used.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="playfair" />
      </Stack>
    </Screen>
  );
}
