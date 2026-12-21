import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseLzw, solveLzw, type LzwResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  text: string;
  alphabet: string;
}

const EXAMPLES: Example[] = [
  { label: 'ABABABA', text: 'ABABABA', alphabet: 'AB' },
  { label: 'TOBEORNOT…', text: 'TOBEORNOTTOBEORTOBEORNOT', alphabet: '' },
  { label: 'ABRACADABRA', text: 'ABRACADABRA', alphabet: '' },
];

/** The text as boxes, each coloured by the phrase (code) that covers it. */
function Phrases({ r, step, width }: { r: LzwResult; step: number; width: number }) {
  const { c } = useTheme();
  const chars = [...r.input.text];
  const owner = chars.map(() => 0);
  r.steps.forEach((s, k) => {
    for (let i = s.at; i < s.at + [...s.phrase].length; i++) owner[i] = k;
  });
  const bw = 22;
  const perRow = Math.max(4, Math.floor((width - 8) / bw));
  const rows = Math.ceil(chars.length / perRow);
  const rh = 50;
  const fill = (k: number) => (k === step ? c.warning : k < step ? (k % 2 ? c.secondary : c.accent) : c.textFaint);
  return (
    <Svg width={width} height={rows * rh + 6}>
      <G>
        {chars.map((ch, i) => {
          const k = owner[i]!;
          const x = 4 + (i % perRow) * bw;
          const y = 4 + Math.floor(i / perRow) * rh;
          const first = i === r.steps[k]!.at || i % perRow === 0;
          return (
            <G key={i}>
              <Rect x={x} y={y} width={bw - 2} height={24} rx={3} fill={fill(k)} fillOpacity={k <= step ? 0.3 : 0.08} stroke={fill(k)} strokeWidth={k === step ? 2 : 1} />
              <SvgText x={x + (bw - 2) / 2} y={y + 16} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
                {ch}
              </SvgText>
              {first && k <= step ? (
                <SvgText x={x + 2} y={y + 39} fontSize={11} fill={c.text}>
                  {String(r.steps[k]!.code)}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function LzwLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [text, setText] = useState(e0.text);
  const [alphabet, setAlphabet] = useState(e0.alphabet);
  const [width, setWidth] = useState(320);
  const parsed = parseLzw(text, alphabet);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LzwResult>(() => solveLzw(parseLzw(e0.text, e0.alphabet).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveLzw(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;

  return (
    <Screen title="LZW compression" subtitle="Lempel–Ziv–Welch: output the code of the longest phrase already in the dictionary, add that phrase plus the next symbol, and watch the decoder rebuild the same dictionary." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && alphabet === e.alphabet}
                  onPress={() => {
                    setText(e.text);
                    setAlphabet(e.alphabet);
                  }}
                  testID={`lz-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Text to compress (up to 40 symbols, no spaces)" value={text} onChangeText={setText} autoCapitalize="none" autoCorrect={false} testID="lz-text" />
            <Input label="Starting dictionary in code order, such as AB (empty: the text's symbols, sorted)" value={alphabet} onChangeText={setAlphabet} autoCapitalize="none" autoCorrect={false} testID="lz-alphabet" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="lz-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="lz-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="lz-start">
              {`Starting dictionary: ${r.input.alphabet.map((a, i) => `${a} = ${i + 1}`).join(', ')}.`}
            </T>
            <StepControls s={s} note={`${s.index + 1}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Phrases and their codes</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`The text split into phrases so far: ${r.steps
                .slice(0, s.index + 1)
                .map((x) => `${x.phrase} as ${x.code}`)
                .join(', ')}.`}
            >
              <Phrases r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.warning} mark="■" label="Phrase coded in this step" />
              <LegendItem color={c.accent} mark="■" label="Earlier phrases (two colours alternate)" />
              <LegendItem color={c.textFaint} mark="□" label="Not coded yet" />
            </Row>
            <MonoTable
              label="Encoder: phrase, code sent and the entry added"
              header={['Step', 'Phrase', 'Code', 'Adds']}
              rows={r.steps.map((x, k) => [String(k + 1), x.phrase, String(x.code), x.added ? `${x.added.phrase} = ${x.added.code}` : '—'])}
              testID="lz-encode"
            />
            <MonoTable
              label="Decoder: it learns each entry one step later"
              header={['Code', 'Gives', 'Adds', 'Note']}
              rows={r.decode.map((d) => [String(d.code), d.phrase, d.added ? `${d.added.phrase} = ${d.added.code}` : '—', d.special ? 'not known yet: previous + its first symbol' : ''])}
              testID="lz-decode"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Encoder: w = longest phrase in the dictionary from here; output code(w); add w + next symbol; continue after w. Each code except the last adds one entry.'}</T>
            <T variant="small">{'The dictionary is never sent. The decoder adds previous phrase + first symbol of the current one, so it is always one entry behind.'}</T>
            <T variant="small">{'If a code arrives that the decoder has not made yet, it must be the entry about to be made: previous phrase + its own first symbol (the cScSc case, as in ABABABA).'}</T>
            <T variant="caption" tone="faint">
              {'Codes here have a fixed width, enough bits for the final dictionary. Short texts often get longer, because phrases are only reused after the dictionary has grown; LZW pays off on long, repetitive files. Real coders (GIF, Unix compress) widen the codes as the dictionary grows and cap or reset it.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="lzw" />
      </Stack>
    </Screen>
  );
}
