import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { parseBpe, solveBpe, type BpeResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook', text: 'low*5 lower*2 newest*6 widest*3', merges: '10', word: 'lowest' },
  { label: 'Word endings', text: 'play*4 playing*3 played*3 walk*3 walking*4 walked*2', merges: '12', word: 'laying' },
  { label: 'Unknown letter', text: 'low*5 lower*2 newest*6 widest*3', merges: '10', word: 'fewest' },
  { label: 'Repeats', text: 'banana*3 bandana*2 ananas', merges: '6', word: 'bananas' },
];

/** The training words and the new word, each as a row of boxes, one box for each token. */
function Pieces({ r, step, width }: { r: BpeResult; step: number; width: number }) {
  const { c } = useTheme();
  const frame = r.frames[step]!;
  const fresh = step ? r.merges[step - 1]!.left + r.merges[step - 1]!.right : null;
  const row = 32;
  const longest = Math.max(r.input.word.length, ...r.input.words.map((w) => w.word.length)) + 1;
  const unit = Math.min(26, (width - 50) / longest);
  const boxes = (tokens: string[], y: number, own: boolean) => {
    const starts = tokens.map((_, i) => tokens.slice(0, i).join('').length);
    return tokens.map((t, i) => {
      const strange = own && t.length === 1 && !r.letters.includes(t);
      const colour = strange ? c.danger : t === fresh ? c.accent : t.length > 1 ? c.secondary : c.textMuted;
      return (
        <G key={i}>
          <Rect x={2 + starts[i]! * unit + 1} y={y} width={t.length * unit - 2} height={row - 8} rx={5} fill={colour} fillOpacity={t.length > 1 || strange ? 0.18 : 0.05} stroke={colour} strokeWidth={t === fresh || strange ? 2.5 : 1.2} />
          <SvgText x={2 + (starts[i]! + t.length / 2) * unit} y={y + 17} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
            {t}
          </SvgText>
        </G>
      );
    });
  };
  const own = 26 + frame.splits.length * row + 26;
  return (
    <Svg width={width} height={own + row}>
      <SvgText x={2} y={14} fontSize={12} fontWeight="700" fill={c.text}>
        Words to learn from
      </SvgText>
      {frame.splits.map((tokens, w) => (
        <G key={w}>
          {boxes(tokens, 24 + w * row, false)}
          <SvgText x={width - 4} y={24 + w * row + 17} fontSize={13} textAnchor="end" fill={c.text}>
            {`× ${r.input.words[w]!.count}`}
          </SvgText>
        </G>
      ))}
      <SvgText x={2} y={own - 10} fontSize={12} fontWeight="700" fill={c.text}>
        The new word
      </SvgText>
      {boxes(frame.tokens, own, true)}
    </Svg>
  );
}

export default function BpeLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseBpe(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BpeResult>(() => solveBpe(parseBpe(e0).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveBpe(parsed.values));
  const r = last;
  const s = useStepper(r.frames.length, JSON.stringify(r.input));
  const now = r.frames[s.index]!;

  return (
    <Screen title="Byte-pair encoding" subtitle="How a language model cuts text into tokens." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`bp-example-${i}`} />
              ))}
            </Row>
            <Input label="Words to learn from" value={f.text} onChangeText={(text) => setF({ ...f, text })} multiline autoCorrect={false} autoCapitalize="none" testID="bp-text" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Merges" value={f.merges} onChangeText={(merges) => setF({ ...f, merges })} keyboardType="number-pad" testID="bp-merges" />
              </View>
              <View style={{ flex: 2 }}>
                <Input label="New word to split" value={f.word} onChangeText={(word) => setF({ ...f, word })} autoCorrect={false} autoCapitalize="none" testID="bp-word" />
              </View>
            </Row>
            <T variant="caption" tone="faint">
              low*5 means that “low” comes up 5 times in the text.
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="bp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="bp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After ${s.index} merges. Training words: ${now.splits.map((x) => x.join(' ')).join('; ')}. New word: ${now.tokens.join(' ')}.`}
            >
              <Pieces r={r} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="token made in this step" />
              <LegendItem color={c.secondary} mark="■" label="token made earlier" />
              <LegendItem color={c.textMuted} mark="□" label="single letter" />
              {r.tokens.some((t) => !t.known) ? <LegendItem color={c.danger} mark="?" label="never seen in training" /> : null}
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="bp-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'repeat: join the pair seen most often\nvocabulary = letters + merges'}
            </T>
            <T variant="small">Common words end up as one token. Rare words fall apart into pieces that other words share, so a word that was never seen can still be written.</T>
            <T variant="small">A new word is split with the same merges, in the order in which they were learned.</T>
            <T variant="small">Models read and count tokens, not letters. That is one reason why counting the letters in a word is hard for them.</T>
            <T variant="caption" tone="faint">
              Of pairs seen equally often, the one that comes first in the text is joined; other programs may choose differently. Real tokenisers start from the 256 byte values, so no letter is ever unknown, and learn tens of thousands of merges. Pairs are never joined across two words.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="bpe" />
      </Stack>
    </Screen>
  );
}
