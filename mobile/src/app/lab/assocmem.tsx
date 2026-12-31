import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { ASSOC_EXAMPLES, parseAssoc, solveAssoc, type AssocFields, type AssocResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Argument and key above the stored words. Selected columns are tinted; differing bits are boxed. */
function Memory({ r }: { r: AssocResult }) {
  const { c } = useTheme();
  const { words, argument, key } = r.input;
  const n = argument.length;
  const w = Math.min(24, 190 / n);
  const X = (j: number) => 66 + j * w;
  const line = (bits: string, y: number, label: string) => (
    <G>
      <SvgText x={2} y={y + 15} fontSize={12} fill={c.text}>
        {label}
      </SvgText>
      {[...bits].map((b, j) => (
        <SvgText key={j} x={X(j) + w / 2} y={y + 15} fontSize={13} fontWeight={key[j] === '1' ? '700' : '400'} textAnchor="middle" fill={key[j] === '1' ? c.text : c.textMuted}>
          {b}
        </SvgText>
      ))}
    </G>
  );
  return (
    <Svg width={300} height={72 + words.length * 26}>
      <G>
        {[...key].map((k, j) => (k === '1' ? <Rect key={j} x={X(j)} y={2} width={w} height={64 + words.length * 26} fill={c.accent} fillOpacity={0.14} /> : null))}
        {line(argument, 4, 'argument')}
        {line(key, 28, 'key')}
        {r.rows.map((row, i) => (
          <G key={i}>
            {line(row.word, 62 + i * 26, `word ${i + 1}`)}
            {row.wrong.map((j) => (
              <Rect key={j} x={X(j) + 1.5} y={63 + i * 26} width={w - 3} height={20} rx={3} fill="none" stroke={c.danger} strokeWidth={2} />
            ))}
            <Rect x={266} y={63 + i * 26} width={28} height={20} rx={4} fill={row.match ? c.accent : c.card} stroke={row.match ? c.accent : c.textMuted} strokeWidth={1.2} />
            <SvgText x={280} y={77 + i * 26} fontSize={13} fontWeight="700" textAnchor="middle" fill={row.match ? c.accentText : c.text}>
              {row.match ? '1' : '0'}
            </SvgText>
          </G>
        ))}
        <SvgText x={280} y={43} fontSize={12} textAnchor="middle" fill={c.text}>
          match
        </SvgText>
      </G>
    </Svg>
  );
}

/** The words as the search for the largest or smallest goes from bit to bit. */
function Race({ words, bit, before, left }: { words: string[]; bit: number; before: number[]; left: number[] }) {
  const { c } = useTheme();
  const w = Math.min(24, 210 / words[0]!.length);
  return (
    <Svg width={300} height={8 + words.length * 26}>
      <G>
        <Rect x={66 + bit * w} y={2} width={w} height={4 + words.length * 26} fill={c.warning} fillOpacity={0.25} stroke={c.warning} strokeWidth={1} />
        {words.map((word, i) => {
          const stays = left.includes(i);
          return (
            <G key={i}>
              <Rect x={2} y={6 + i * 26} width={56} height={21} rx={4} fill={stays ? c.accent : c.card} stroke={stays ? c.accent : c.textMuted} strokeWidth={1.2} strokeDasharray={stays ? undefined : '3 3'} />
              <SvgText x={30} y={21 + i * 26} fontSize={12} textAnchor="middle" fill={stays ? c.accentText : c.text}>
                {stays ? `word ${i + 1}` : before.includes(i) ? 'drop' : 'out'}
              </SvgText>
              {[...word].map((b, j) => (
                <SvgText key={j} x={66 + j * w + w / 2} y={21 + i * 26} fontSize={13} fontWeight={stays ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {b}
                </SvgText>
              ))}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const START = ASSOC_EXAMPLES[0]!.fields;

export default function AssociativeMemoryLab() {
  const { c } = useTheme();
  const [t, setT] = useState<AssocFields>(START);
  const [goal, setGoal] = useState<'largest' | 'smallest'>('largest');
  const parsed = parseAssoc(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AssocResult>(() => solveAssoc(parseAssoc(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAssoc(parsed.values));
  const r = last;
  const { words } = r.input;
  const probes = r[goal];
  const s = useStepper(probes.length, `${goal}${words.join()}`);
  const probe = probes[s.index]!;
  const before = s.index ? probes[s.index - 1]!.left : words.map((_, i) => i);
  const won = probes.at(-1)!.left;

  return (
    <Screen title="Associative memory" subtitle="Ask for a value instead of an address. Every word answers at once." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ASSOC_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`asm-example-${i}`} />
              ))}
            </Row>
            <Input label="Stored words (2 to 12)" value={t.words} onChangeText={(v) => setT({ ...t, words: v })} multiline autoCorrect={false} testID="asm-words" />
            <Input label="Argument: what to look for" value={t.argument} onChangeText={(v) => setT({ ...t, argument: v })} keyboardType="number-pad" testID="asm-argument" />
            <Input label="Key: 1 = compare this bit" value={t.key} onChangeText={(v) => setT({ ...t, key: v })} keyboardType="number-pad" testID="asm-key" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="asm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="asm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View accessible accessibilityRole="image" accessibilityLabel={r.rows.map((x, i) => `Word ${i + 1}, ${x.word}: ${x.match ? 'match' : 'no match'}.`).join(' ')} style={{ alignItems: 'center' }}>
              <Memory r={r} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="1" label="match, and bits the key selects" />
              <LegendItem color={c.danger} mark="□" label="differs from the argument" />
            </Row>
            <T variant="small" testID="asm-cost">
              {`${words.length} words × ${r.input.key.length} bits = ${r.comparators} one-bit comparators, all working at once. An ordinary memory would read the ${words.length} words one by one.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Find the largest or smallest word</T>
            <T variant="small">Select one bit at a time, from the left. Ask which words still in the running have a 1 there (a 0 for the smallest).</T>
            <Row wrap gap={space.xs}>
              <Chip label="Largest" selected={goal === 'largest'} onPress={() => setGoal('largest')} testID="asm-largest" />
              <Chip label="Smallest" selected={goal === 'smallest'} onPress={() => setGoal('smallest')} testID="asm-smallest" />
            </Row>
            <View accessible accessibilityRole="image" accessibilityLabel={`Bit ${probe.bit + 1}. Still in the running: words ${probe.left.map((i) => i + 1).join(', ')}.`} style={{ alignItems: 'center' }}>
              <Race words={words} bit={probe.bit} before={before} left={probe.left} />
            </View>
            <StepControls s={s} note={probe.note} />
            <T variant="small" testID="asm-extreme">
              {`The ${goal} is ${words[won[0]!]} = ${parseInt(words[won[0]!]!, 2)}, found in ${probes.length} questions, however many words are stored.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'match = AND over all bits j of\n        (Aj = Fij) OR (Kj = 0)'}
            </T>
            <T variant="small">{'It is fast because each cell has its own comparator, and it is dear for the same reason. So it is kept small: a TLB, a fully associative cache, the address table of a switch.'}</T>
            <T variant="small">{'Several words can match. They are then read out one after another, or a priority circuit picks the first.'}</T>
            <T variant="caption" tone="faint">
              {'Words are plain unsigned numbers here. A key bit applies to every word; a ternary memory (TCAM) lets each stored word have its own.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="assocmem" />
      </Stack>
    </Screen>
  );
}
