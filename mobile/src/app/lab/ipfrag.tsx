import { useState } from 'react';
import { View } from 'react-native';
import { fragmentDatagram, parseFragInput, type FragResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '4000 bytes, MTU 1500', length: '4000', header: '20', mtu: '1500' },
  { label: '1400 bytes, MTU 620', length: '1400', header: '20', mtu: '620' },
  { label: 'Two links: 1500 then 620', length: '4000', header: '20', mtu: '1500, 620' },
  { label: 'Fits: no fragmentation', length: '1200', header: '20', mtu: '1500' },
] as const;

interface Shown {
  key: string;
  r: FragResult;
}
const solve = (length: string, header: string, mtu: string, df: boolean): { shown?: Shown; error?: string } => {
  const p = parseFragInput(length, header, mtu);
  if (p.totalLength === undefined || p.header === undefined || !p.mtus) return { error: p.error };
  const out = fragmentDatagram(p.totalLength, p.header, p.mtus, df);
  if (!out.result) return { error: out.error };
  return { shown: { key: `${p.totalLength}|${p.header}|${p.mtus.join(',')}|${df}`, r: out.result } };
};

export default function IpFragmentationLab() {
  const [length, setLength] = useState<string>(EXAMPLES[0].length);
  const [header, setHeader] = useState<string>(EXAMPLES[0].header);
  const [mtu, setMtu] = useState<string>(EXAMPLES[0].mtu);
  const [df, setDf] = useState(false);
  const now = solve(length, header, mtu, df);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].length, EXAMPLES[0].header, EXAMPLES[0].mtu, false).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="IP fragmentation" subtitle="How an IPv4 datagram is cut to fit a smaller MTU: sizes, offsets and the more-fragments flag." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={length === e.length && header === e.header && mtu === e.mtu}
                  onPress={() => {
                    setLength(e.length);
                    setHeader(e.header);
                    setMtu(e.mtu);
                  }}
                  testID={`frag-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Total length (bytes)" value={length} onChangeText={setLength} keyboardType="number-pad" testID="frag-length" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Header (bytes)" value={header} onChangeText={setHeader} keyboardType="number-pad" testID="frag-header" />
              </View>
            </Row>
            <Input label="MTU of each link, in order (bytes)" value={mtu} onChangeText={setMtu} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="frag-mtu" />
            <Row wrap gap={space.xs}>
              <Chip label="May fragment (DF = 0)" selected={!df} onPress={() => setDf(false)} testID="frag-df-0" />
              <Chip label="Do not fragment (DF = 1)" selected={df} onPress={() => setDf(true)} testID="frag-df-1" />
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="frag-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              The total length includes the header. Up to 3 links, separated by commas. The MTU is the largest IP datagram a link can carry.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="frag-answer" accessibilityLiveRegion="polite">
              {r.final.length === 1 ? 'No fragmentation needed' : `${r.final.length} fragments reach the destination`}
            </T>
            <T variant="small" testID="frag-data">
              Data = total length − header = {r.totalLength} − {r.header} = {r.dataBytes} bytes.
            </T>
            <T variant="small" testID="frag-overhead">
              {r.overheadLine}
            </T>
            {r.final.length > 1 ? (
              <T variant="small" tone="muted" testID="frag-check">
                {r.checkLine}
              </T>
            ) : null}
          </Stack>
        </Card>

        {r.hops.map((h, i) => (
          <Card key={`${i}-${h.mtu}`}>
            <Stack gap={space.sm}>
              <T variant="h3">
                Link {i + 1}: MTU {h.mtu}
              </T>
              <T variant="small" testID="frag-max">
                {h.maxDataLine}
              </T>
              {h.unchanged ? (
                <T variant="small" testID="frag-unchanged">
                  Everything already fits this link, so nothing is cut. Routers never join fragments back together; only the destination does.
                </T>
              ) : null}
              <MonoTable
                header={['#', 'Data', 'Total', 'Offset', 'MF', 'Bytes', ...(i > 0 ? ['From'] : [])]}
                rows={h.fragments.map((f) => [
                  String(f.index),
                  String(f.dataBytes),
                  String(f.totalLength),
                  String(f.offset),
                  f.moreFragments ? '1' : '0',
                  `${f.firstByte}-${f.firstByte + f.dataBytes - 1}`,
                  ...(i > 0 ? [`#${f.parent}`] : []),
                ])}
                label={`Fragments after link ${i + 1}: data bytes, total length, offset field, more-fragments flag and the data bytes carried`}
                testID={`frag-table-${i}`}
              />
            </Stack>
          </Card>
        ))}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">The offset field counts in units of 8 bytes, so every fragment except the last must carry a multiple of 8 data bytes. Offset = first data byte / 8.</T>
            <T variant="small">MF = 1 on every fragment except the last. All fragments share the identification number of the original datagram, and each has its own header.</T>
            <T variant="caption" tone="faint">This assumes every fragment has a header of the same size. With IP options, only some options are copied into later fragments, so their headers can be shorter. IPv6 routers never fragment.</T>
          </Stack>
        </Card>
        <PractiseLink topics="ipfrag" />
      </Stack>
    </Screen>
  );
}
