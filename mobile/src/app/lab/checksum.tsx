import { useState } from 'react';
import { CHECKSUM_WIDTHS, parseChecksumWords, solveChecksum, type ChecksumResult, type ChecksumWidth } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; bits: ChecksumWidth; mode: 'send' | 'receive'; text: string }[] = [
  { label: 'IPv4 header', bits: 16, mode: 'send', text: '4500 0073 0000 4000 4011 0000 C0A8 0001 C0A8 00C7' },
  { label: 'Received intact', bits: 16, mode: 'receive', text: '4500 0073 0000 4000 4011 B861 C0A8 0001 C0A8 00C7' },
  { label: 'Received damaged', bits: 16, mode: 'receive', text: '4500 0073 0000 4000 4011 B861 C0A8 0001 C0A8 00C6' },
  { label: 'Four bytes', bits: 8, mode: 'send', text: '4A 6F 21 9C' },
];

export default function ChecksumLab() {
  const [bits, setBits] = useState<ChecksumWidth>(16);
  const [mode, setMode] = useState<'send' | 'receive'>('send');
  const [text, setText] = useState<string>(EXAMPLES[0]!.text);
  const parsed = parseChecksumWords(text, bits);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChecksumResult>(() => solveChecksum(16, 'send', parseChecksumWords(EXAMPLES[0]!.text, 16).words!));
  if (parsed.words && (bits !== last.bits || mode !== last.mode || parsed.words.length !== last.words.length || parsed.words.some((w, i) => w !== last.words[i]))) setLast(solveChecksum(bits, mode, parsed.words));
  const r = last;

  return (
    <Screen title="Internet checksum" subtitle="The one’s complement checksum of IPv4, TCP and UDP: add the words, wrap the carry round and flip the bits." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={bits === e.bits && mode === e.mode && text === e.text}
                  onPress={() => {
                    setBits(e.bits);
                    setMode(e.mode);
                    setText(e.text);
                  }}
                  testID={`sum-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="Sender: make the checksum" selected={mode === 'send'} onPress={() => setMode('send')} testID="sum-send" />
              <Chip label="Receiver: check the message" selected={mode === 'receive'} onPress={() => setMode('receive')} testID="sum-receive" />
            </Row>
            <Row wrap gap={space.xs}>
              {CHECKSUM_WIDTHS.map((w) => (
                <Chip key={w} label={`${w}-bit words`} selected={bits === w} onPress={() => setBits(w)} testID={`sum-bits-${w}`} />
              ))}
            </Row>
            <Input
              label={mode === 'send' ? 'Words in hexadecimal (checksum field as 0)' : 'Received words in hexadecimal, checksum included'}
              value={text}
              onChangeText={setText}
              autoCorrect={false}
              autoCapitalize="characters"
              multiline
              numberOfLines={2}
              testID="sum-words"
            />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sum-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sum-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`sum-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Word by word</T>
            <MonoTable
              header={['Word', 'Running sum', '']}
              rows={r.rows.map((x) => [x.word, x.running, x.wrapped ? 'carry wrapped' : ''])}
              label="Each word and the one’s complement sum after it is added, with a note where a carry was wrapped round"
              testID="sum-table"
            />
            <T variant="caption" tone="muted">
              {'Adding one word at a time and wrapping each carry at once gives the same sum as adding everything first and wrapping at the end.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The sender sets the checksum field to 0, adds all the words with end-around carry and sends the complement. The receiver adds everything, checksum included: the complement of that sum is 0 when nothing changed.'}</T>
            <T variant="small">{'It is cheap but weak. It catches every single-bit error, yet misses changes that cancel out, such as two words swapped or one word going up by the amount another goes down. That is why links also use a CRC.'}</T>
            <T variant="caption" tone="faint">
              {'Real protocols use 16-bit words; the 8-bit choice is for textbook questions. TCP and UDP also add a pseudo-header of addresses before summing, and a message with an odd number of bytes is padded with a zero byte. Neither is done for you here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="checksum" />
      </Stack>
    </Screen>
  );
}
