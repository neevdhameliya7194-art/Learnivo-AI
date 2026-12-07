import { useMemo, useState } from 'react';
import { countSymbols, huffEncode, huffman, HUFF_LIMITS, parseFrequencies, type HuffSymbol } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Mode = 'table' | 'message';
const EXAMPLES = ['a 45, b 13, c 12, d 16, e 9, f 5', 'A 5, B 9, C 12, D 13, E 16, F 45', 'A 0.4, B 0.2, C 0.2, D 0.1, E 0.1', 'A 1, B 1, C 1, D 1'];
const MESSAGES = ['abracadabra', 'mississippi', 'engineering'];
const n4 = (v: number) => String(Number(v.toPrecision(4)));

export default function HuffmanLab() {
  const [mode, setMode] = useState<Mode>('table');
  const [text, setText] = useState(EXAMPLES[0]!);
  const [message, setMessage] = useState(MESSAGES[0]!);
  const parsed = useMemo(() => (mode === 'table' ? parseFrequencies(text) : countSymbols(message)), [mode, text, message]);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [shown, setShown] = useState<{ symbols: HuffSymbol[]; message: string | null }>(() => ({ symbols: parseFrequencies(EXAMPLES[0]!).symbols!, message: null }));
  const key = (s: HuffSymbol[]) => s.map((x) => `${x.symbol}:${x.weight}`).join(',');
  const msg = mode === 'message' ? message : null;
  if (parsed.symbols && (key(parsed.symbols) !== key(shown.symbols) || msg !== shown.message)) setShown({ symbols: parsed.symbols, message: msg });
  const r = useMemo(() => huffman(shown.symbols), [shown]);

  return (
    <Screen title="Huffman coding" subtitle="The greedy merges, the code of every symbol, and how many bits it saves." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Segmented<Mode>
              options={[
                { value: 'table', label: 'Frequencies' },
                { value: 'message', label: 'A message' },
              ]}
              value={mode}
              onChange={setMode}
            />
            {mode === 'table' ? (
              <>
                <Row wrap gap={space.xs}>
                  {EXAMPLES.map((e, i) => (
                    <Chip key={e} label={['Textbook', 'Six symbols', 'Probabilities', 'All equal'][i]!} selected={text === e} onPress={() => setText(e)} testID={`huff-example-${i}`} />
                  ))}
                </Row>
                <Input label={`Symbols and frequencies (up to ${HUFF_LIMITS.maxSymbols})`} value={text} onChangeText={setText} multiline autoCorrect={false} autoCapitalize="none" style={{ minHeight: 64 }} error={parsed.error} testID="huff-table" />
              </>
            ) : (
              <>
                <Row wrap gap={space.xs}>
                  {MESSAGES.map((m, i) => (
                    <Chip key={m} label={m} selected={message === m} onPress={() => setMessage(m)} testID={`huff-message-${i}`} />
                  ))}
                </Row>
                <Input label={`Message (up to ${HUFF_LIMITS.maxText} characters)`} value={message} onChangeText={setMessage} autoCorrect={false} autoCapitalize="none" error={parsed.error} testID="huff-message" />
              </>
            )}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="huff-average" accessibilityLiveRegion="polite">
                Average = {n4(r.average)} bits per symbol
              </T>
              <Badge label={`${n4(r.saving * 100)}% saved`} />
            </Row>
            <MonoTable header={['Symbol', 'Freq', 'Code', 'Bits', 'Freq × bits']} rows={r.codes.map((c) => [c.symbol, n4(c.weight), c.code, String(c.bits), n4(c.weight * c.bits)])} label="Every symbol with its frequency, its Huffman code and the bits it costs" testID="huff-codes" />
            <T variant="bodyStrong" testID="huff-cost">
              Total = {n4(r.cost)} bits for {n4(r.total)} {r.total === 1 ? 'unit' : 'units'} of frequency. A fixed-length code needs {r.fixedBits} bit{r.fixedBits === 1 ? '' : 's'} each: {n4(r.fixedCost)}.
            </T>
            <T variant="small" tone="muted" testID="huff-entropy">
              Entropy = {n4(r.entropy)} bits per symbol: no code that gives each symbol a whole number of bits can average less than this, and Huffman is always within 1 bit of it.
            </T>
            {shown.message ? (
              <T variant="mono" testID="huff-encoded">
                {huffEncode(shown.message, r.codes)}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The merges</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID="huff-step">
                {i + 1}. {s}
              </T>
            ))}
            <T variant="caption" tone="faint">
              Here the lighter node takes the 0 branch, and with equal weights the one made earlier is taken first. Another tie rule, or 0 and 1 swapped, gives different codes with exactly the same total, so check lengths and the total against your answer, not the bit patterns.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="huffman" />
      </Stack>
    </Screen>
  );
}
