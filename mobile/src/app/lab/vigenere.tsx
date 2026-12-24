import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { fmtVigenere, parseVigenere, solveVigenere, type VigenereMode, type VigenereResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const MODES: { id: VigenereMode; label: string }[] = [
  { id: 'encrypt', label: 'Encrypt' },
  { id: 'decrypt', label: 'Decrypt' },
];

const EXAMPLES: { label: string; mode: VigenereMode; key: string; text: string }[] = [
  { label: 'Attack at dawn', mode: 'encrypt', key: 'LEMON', text: 'ATTACK AT DAWN' },
  { label: 'Decrypt it', mode: 'decrypt', key: 'LEMON', text: 'LXFOPVEFRNHR' },
  { label: 'Caesar (key D)', mode: 'encrypt', key: 'D', text: 'HELLO WORLD' },
  { label: 'Same letter, many results', mode: 'encrypt', key: 'KEY', text: 'AAAAAAAAA' },
];

const ROW_H = 70;

function Cells({ r, width }: { r: VigenereResult; width: number }) {
  const { c } = useTheme();
  const w = Math.max(260, Math.min(width, 560));
  const n = r.cells.length;
  const perRow = Math.min(n, Math.max(8, Math.floor(w / 30)));
  const cell = Math.min(36, Math.floor(w / perRow));
  const rows = Math.ceil(n / perRow);
  const left = (w - cell * perRow) / 2;
  return (
    <Svg width={w} height={rows * ROW_H}>
      {r.cells.map((x, i) => {
        const cx = left + (i % perRow) * cell;
        const cy = Math.floor(i / perRow) * ROW_H + 2;
        return (
          <G key={x.pos}>
            <Rect x={cx + 1.5} y={cy} width={cell - 3} height={62} rx={5} fill={c.accent} fillOpacity={x.keyStart ? 0.18 : 0} stroke={c.border} strokeWidth={1} />
            <SvgText x={cx + cell / 2} y={cy + 17} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x.inLetter}
            </SvgText>
            <SvgText x={cx + cell / 2} y={cy + 35} fontSize={11} textAnchor="middle" fill={c.textMuted}>
              {`${x.keyLetter}${x.shift}`}
            </SvgText>
            <Rect x={cx + 4} y={cy + 41} width={cell - 8} height={18} rx={4} fill={c.secondary} fillOpacity={0.18} />
            <SvgText x={cx + cell / 2} y={cy + 55} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {x.outLetter}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function VigenereLab() {
  const { c } = useTheme();
  const [mode, setMode] = useState<VigenereMode>(EXAMPLES[0]!.mode);
  const [key, setKey] = useState(EXAMPLES[0]!.key);
  const [text, setText] = useState(EXAMPLES[0]!.text);
  const [width, setWidth] = useState(320);
  const parsed = parseVigenere(mode, key, text);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VigenereResult>(() => solveVigenere(parseVigenere(EXAMPLES[0]!.mode, EXAMPLES[0]!.key, EXAMPLES[0]!.text).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVigenere(parsed.values));
  const r = last;
  const enc = r.input.mode === 'encrypt';

  return (
    <Screen title="Vigenère cipher" subtitle="A key word repeated under the message: every letter is shifted by its own key letter." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && key === e.key && text === e.text}
                  onPress={() => {
                    setMode(e.mode);
                    setKey(e.key);
                    setText(e.text);
                  }}
                  testID={`vg-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.id} label={m.label} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`vg-mode-${m.id}`} />
              ))}
            </Row>
            <Input label="Key word (letters only)" value={key} onChangeText={setKey} autoCapitalize="characters" autoCorrect={false} testID="vg-key" />
            <Input label={mode === 'encrypt' ? 'Message to encrypt (spaces are dropped)' : 'Ciphertext to decrypt (spaces are dropped)'} value={text} onChangeText={setText} autoCapitalize="characters" autoCorrect={false} testID="vg-text" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vg-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="vg-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <MonoTable
              label="Results"
              header={['Quantity', 'Value']}
              rows={[
                ['Direction', enc ? 'Encrypt (add)' : 'Decrypt (subtract)'],
                ['Letters', String(r.cells.length)],
                ['Key length', String(r.input.key.length)],
                ['Shifts', r.shifts.join(', ')],
                [enc ? 'IC of message' : 'IC of ciphertext', fmtVigenere(r.icIn)],
                [enc ? 'IC of ciphertext' : 'IC of plaintext', fmtVigenere(r.icOut)],
              ]}
              testID="vg-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Letter by letter</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.input.text} over the repeated key ${r.keystream} gives ${r.output}.`}
              style={{ alignItems: 'center' }}
            >
              <Cells r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="▮" label="Key starts again" />
              <LegendItem color={c.secondary} mark="▬" label={enc ? 'Ciphertext letter' : 'Plaintext letter'} />
            </Row>
            <T variant="caption" tone="faint">
              {`Top: the letter typed. Middle: the key letter and its shift. Bottom: the letter after shifting ${enc ? 'forwards' : 'back'}.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Worked out</T>
            {r.steps.map((line, i) => (
              <T key={i} variant="small" testID={`vg-step-${i}`}>
                {`${i + 1}. ${line}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Encrypt: C = (P + K) mod 26. Decrypt: P = (C − K) mod 26, with A = 0 and Z = 25. The key is repeated to the length of the message. A one-letter key is the Caesar cipher.'}</T>
            <T variant="small">{'Because the shift changes from letter to letter, one plaintext letter can become several ciphertext letters, so simple letter counting fails. The index of coincidence (the chance that two letters picked from the text match) is about 0.067 for English and about 0.038 for random letters; a longer key pushes the ciphertext towards 0.038.'}</T>
            <T variant="caption" tone="faint">
              {'This is a classical cipher for learning and protects nothing today: the repeating key shows up as repeated pieces of ciphertext (Kasiski’s test), and each key position is then an easy Caesar cipher. On short messages the index of coincidence is only a rough guide. Breaking the cipher, the autokey variant and the one-time pad are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="vigenere" />
      </Stack>
    </Screen>
  );
}
