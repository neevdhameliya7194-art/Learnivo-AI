import { useState } from 'react';
import { LINE_SCHEMES, encodeLine, parseLineBits, showLevel, stuffBits, unstuffBits, type LineResult, type LineScheme, type StuffResult, type UnstuffResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const DATA = ['01001110', '10110001', '00000000', '11111111'] as const;
const STREAMS = ['011111101111101111110', '0001111111001111101000', '1111111111', '0110100101'] as const;
const RECEIVED = ['011111010111110011111010', '000111110110011111001000', '0111110', '0011111101'] as const;

export default function LineCodeLab() {
  const [tool, setTool] = useState<'line' | 'stuff'>('line');
  const [scheme, setScheme] = useState<LineScheme>('manchester');
  const [data, setData] = useState<string>(DATA[0]);
  const [dir, setDir] = useState<'send' | 'receive'>('send');
  const [stream, setStream] = useState<string>(STREAMS[0]);
  const [received, setReceived] = useState<string>(RECEIVED[0]);

  const pl = parseLineBits(data);
  // The last valid answers stay on screen while a mistake is being corrected.
  const [lastLine, setLastLine] = useState<LineResult>(() => encodeLine('manchester', DATA[0]));
  if (pl.bits !== undefined && (pl.bits !== lastLine.bits || scheme !== lastLine.scheme)) setLastLine(encodeLine(scheme, pl.bits));
  const ps = parseLineBits(stream, 64);
  const [lastStuff, setLastStuff] = useState<StuffResult>(() => stuffBits(STREAMS[0]));
  if (ps.bits !== undefined && ps.bits !== lastStuff.data) setLastStuff(stuffBits(ps.bits));
  const pr = parseLineBits(received, 64);
  const tried = pr.bits !== undefined ? unstuffBits(pr.bits) : undefined;
  const [lastUnstuff, setLastUnstuff] = useState<UnstuffResult>(() => unstuffBits(RECEIVED[0]));
  if (tried && tried.data !== undefined && tried.stuffed !== lastUnstuff.stuffed) setLastUnstuff(tried);
  const receiveError = pr.error ?? tried?.error;
  const l = lastLine;
  const s = lastStuff;
  const u = lastUnstuff;
  const info = LINE_SCHEMES.find((x) => x.id === l.scheme)!;

  return (
    <Screen title="Line coding and bit stuffing" subtitle="How bits become signal levels in five line codes, and how HDLC stuffs a 0 so that data never looks like a flag." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="Line coding" selected={tool === 'line'} onPress={() => setTool('line')} testID="line-tool-line" />
          <Chip label="Bit stuffing" selected={tool === 'stuff'} onPress={() => setTool('stuff')} testID="line-tool-stuff" />
        </Row>

        {tool === 'line' ? (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  {LINE_SCHEMES.map((x) => (
                    <Chip key={x.id} label={x.name} selected={scheme === x.id} onPress={() => setScheme(x.id)} testID={`line-scheme-${x.id}`} />
                  ))}
                </Row>
                <Row wrap gap={space.xs}>
                  {DATA.map((d, i) => (
                    <Chip key={d} label={d} selected={data === d} onPress={() => setData(d)} testID={`line-example-${i}`} />
                  ))}
                </Row>
                <Input label="Data bits" value={data} onChangeText={setData} autoCorrect={false} autoCapitalize="none" keyboardType="numbers-and-punctuation" testID="line-data" />
                {pl.error ? (
                  <T variant="small" tone="danger" testID="line-error" accessibilityLiveRegion="polite">
                    {pl.error} Showing the last answer that worked.
                  </T>
                ) : null}
              </Stack>
            </Card>

            <Card accent>
              <Stack gap={space.sm}>
                <T variant="h3" testID="line-answer" accessibilityLiveRegion="polite">
                  {l.name}: {l.signal}
                </T>
                <T variant="small" testID="line-rule">
                  {info.rule}
                  {info.start ? ` ${info.start}` : ''}
                </T>
                <T variant="caption" tone="muted">
                  {'Two letters per bit, for the first and second half of the bit time: H is the high level (+V), L is the low level (−V) and 0 is zero volts.'}
                </T>
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.sm}>
                <T variant="h3">Bit by bit</T>
                <MonoTable
                  header={['Bit', '1st half', '2nd half', 'Why']}
                  rows={l.cells.map((c) => [c.bit, showLevel(c.first), showLevel(c.second), c.why])}
                  label={`The level in each half of every bit time for ${l.bits} in ${l.name}`}
                  testID="line-table"
                />
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.xs}>
                <T variant="h3">What this signal is like</T>
                {l.lines.map((x) => (
                  <T key={x.id} variant="small" testID={`line-${x.id}`}>
                    {x.text}
                  </T>
                ))}
              </Stack>
            </Card>

            <Card>
              <Stack gap={space.xs}>
                <T variant="smallStrong">What to remember</T>
                <T variant="small">{'NRZ codes are simple and need the least bandwidth, but long runs of the same level lose the clock. Manchester codes fix that with a change in every bit, at the price of twice the signal rate.'}</T>
                <T variant="small">{'Differential codes (NRZ-I and differential Manchester) carry the bit in whether the level changes, not in the level itself, so they still work if the two wires are swapped.'}</T>
                <T variant="caption" tone="faint">
                  {'Books do not agree on polarity. Some draw NRZ-L with 0 as the high level, and the older G. E. Thomas form of Manchester is the reverse of the IEEE 802.3 one used here. Check which convention your course uses; the reasoning is the same.'}
                </T>
              </Stack>
            </Card>
            <PractiseLink topics="linecode" />
          </>
        ) : (
          <>
            <Card>
              <Stack gap={space.sm}>
                <Row wrap gap={space.xs}>
                  <Chip label="Sender: stuff" selected={dir === 'send'} onPress={() => setDir('send')} testID="stuff-send" />
                  <Chip label="Receiver: unstuff" selected={dir === 'receive'} onPress={() => setDir('receive')} testID="stuff-receive" />
                </Row>
                <Row wrap gap={space.xs}>
                  {(dir === 'send' ? STREAMS : RECEIVED).map((d, i) => (
                    <Chip
                      key={d}
                      label={d}
                      selected={(dir === 'send' ? stream : received) === d}
                      onPress={() => (dir === 'send' ? setStream(d) : setReceived(d))}
                      testID={`stuff-example-${i}`}
                    />
                  ))}
                </Row>
                {dir === 'send' ? (
                  <Input label="Data bits to send" value={stream} onChangeText={setStream} autoCorrect={false} autoCapitalize="none" keyboardType="numbers-and-punctuation" testID="stuff-data" />
                ) : (
                  <Input label="Received bits, between the flags" value={received} onChangeText={setReceived} autoCorrect={false} autoCapitalize="none" keyboardType="numbers-and-punctuation" testID="stuff-received" />
                )}
                {(dir === 'send' ? ps.error : receiveError) ? (
                  <T variant="small" tone="danger" testID="stuff-error" accessibilityLiveRegion="polite">
                    {dir === 'send' ? ps.error : receiveError} Showing the last answer that worked.
                  </T>
                ) : null}
              </Stack>
            </Card>

            {dir === 'send' ? (
              <Card accent>
                <Stack gap={space.sm}>
                  <T variant="h3" testID="stuff-answer" accessibilityLiveRegion="polite">
                    Stuffed: {s.stuffed}
                  </T>
                  <MonoTable
                    rows={[
                      ['Data', s.data],
                      ['Stuffed', s.marked],
                      ['Frame', s.frame],
                    ]}
                    label="The data, the stuffed stream with each inserted 0 in square brackets, and the whole frame with a flag at each end"
                    testID="stuff-table"
                  />
                  {s.lines.map((x, i) => (
                    <T key={i} variant="small" testID={`stuff-line-${i}`}>
                      {x}
                    </T>
                  ))}
                </Stack>
              </Card>
            ) : (
              <Card accent>
                <Stack gap={space.sm}>
                  <T variant="h3" testID="stuff-answer" accessibilityLiveRegion="polite">
                    Data: {u.data}
                  </T>
                  <MonoTable
                    rows={[
                      ['Received', u.marked],
                      ['Data', u.data ?? ''],
                    ]}
                    label="The received stream with each removed 0 in square brackets, and the data that is left"
                    testID="stuff-table"
                  />
                  {u.lines.map((x, i) => (
                    <T key={i} variant="small" testID={`stuff-line-${i}`}>
                      {x}
                    </T>
                  ))}
                </Stack>
              </Card>
            )}

            <Card>
              <Stack gap={space.xs}>
                <T variant="smallStrong">What to remember</T>
                <T variant="small">{'HDLC marks the start and end of a frame with the flag 01111110. If the same pattern appeared in the data the receiver would end the frame too early.'}</T>
                <T variant="small">{'So the sender adds a 0 after every five 1s in a row, whatever the next bit is, and the receiver removes the bit after every five 1s. The data can then be any bit pattern at all.'}</T>
                <T variant="caption" tone="faint">
                  {'Stuffing is done on the frame contents only, after the checksum is worked out, never on the flags. Byte stuffing, which protocols with whole-byte frames use instead, is not shown here.'}
                </T>
              </Stack>
            </Card>
            <PractiseLink topics="bitstuff" />
          </>
        )}
      </Stack>
    </Screen>
  );
}
