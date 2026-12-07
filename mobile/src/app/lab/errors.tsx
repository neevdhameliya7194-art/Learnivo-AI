import { useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { CRC_LIMITS, HAMMING_MAX_DATA, crcCheck, crcEncode, hammingCheck, hammingEncode, parseBits, parseGenerator, type BitOrder, type CrcResult, type Parity } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

type Mode = 'crc-send' | 'crc-check' | 'ham-send' | 'ham-check';
const MODES: { value: Mode; label: string }[] = [
  { value: 'crc-send', label: 'CRC: sender' },
  { value: 'crc-check', label: 'CRC: receiver' },
  { value: 'ham-send', label: 'Hamming: encode' },
  { value: 'ham-check', label: 'Hamming: find the error' },
];

// Non-breaking spaces: ordinary leading spaces are collapsed in a browser.
const sp = (n: number) => String.fromCharCode(160).repeat(n);

/** The long division as lines of text, in the layout used on paper. */
function divisionLines(d: CrcResult, gen: string): string[] {
  const g = gen.length;
  const lines = [`${sp(g + 3)}${sp(g - 1)}${d.quotient}   quotient`, `${gen} ) ${d.dividend}`];
  const pad = g + 3;
  d.steps.forEach((s, i) => {
    lines.push(`${sp(pad + s.offset)}${s.divisor}${s.divisor.includes('1') ? '' : '   leading bit is 0'}`);
    const last = i === d.steps.length - 1;
    const next = last ? d.remainder : s.result.slice(1) + (d.dividend[s.offset + g] ?? '');
    lines.push(`${sp(pad + s.offset + 1)}${next}${last ? '   remainder' : ''}`);
  });
  return lines;
}

function Division({ d, gen }: { d: CrcResult; gen: string }) {
  const lines = divisionLines(d, gen);
  if (!d.steps.length) return null;
  return (
    <ScrollView horizontal tabIndex={0} accessibilityLabel={`Long division of ${d.dividend} by ${gen}. Quotient ${d.quotient}, remainder ${d.remainder}. Scroll sideways if it is wider than the screen.`}>
      <View testID="crc-division">
        {lines.map((l, i) => (
          <T key={i} variant="mono" numberOfLines={1}>
            {l}
          </T>
        ))}
      </View>
    </ScrollView>
  );
}

function Bits({ bits, positions, labels, mark }: { bits: string; positions: number[]; labels?: string[]; mark?: number }) {
  const { c } = useTheme();
  return (
    <ScrollView horizontal tabIndex={0} accessibilityLabel={`Codeword ${bits}, positions ${positions[0]} to ${positions.at(-1)}${mark ? `, position ${mark} corrected` : ''}. Scroll sideways if it is wider than the screen.`}>
      <Row gap={4}>
        {[...bits].map((b, i) => {
          const p = positions[i]!;
          const parity = (p & (p - 1)) === 0;
          const hit = mark === p;
          return (
            <View key={i} style={{ width: 40, alignItems: 'center', paddingVertical: 4, borderRadius: 8, borderWidth: hit ? 2 : 1, borderColor: hit ? c.warning : c.border, backgroundColor: parity ? c.accentSoft : 'transparent' }}>
              <T variant="caption" tone="muted">
                {p}
              </T>
              <T variant="bodyStrong">{b}</T>
              <T variant="caption" tone={hit ? 'default' : 'faint'}>
                {hit ? 'fixed' : (labels?.[i] ?? (parity ? `P${p}` : `D${p}`))}
              </T>
            </View>
          );
        })}
      </Row>
    </ScrollView>
  );
}

export default function ErrorsLab() {
  const [mode, setMode] = useState<Mode>('crc-send');
  const [data, setData] = useState('1101011011');
  const [genText, setGenText] = useState('x^4 + x + 1');
  const [received, setReceived] = useState('11010110111110');
  const [hData, setHData] = useState('1011');
  const [hReceived, setHReceived] = useState('0110111');
  const [parity, setParity] = useState<Parity>('even');
  const [order, setOrder] = useState<BitOrder>('left');
  const crc = mode.startsWith('crc');

  const gen = useMemo(() => parseGenerator(genText), [genText]);
  const dataBits = useMemo(() => parseBits(data, CRC_LIMITS.maxData, 'data'), [data]);
  const recvBits = useMemo(() => parseBits(received, CRC_LIMITS.maxData + CRC_LIMITS.maxGen, 'received frame'), [received]);
  const hBits = useMemo(() => parseBits(hData, HAMMING_MAX_DATA, 'data'), [hData]);
  const hRecv = useMemo(() => {
    const p = parseBits(hReceived, 21, 'received codeword');
    return p.bits && p.bits.length < 3 ? { error: 'A Hamming codeword has at least 3 bits.' } : p;
  }, [hReceived]);

  const sent = useMemo(() => (gen.bits && dataBits.bits ? crcEncode(dataBits.bits, gen.bits) : null), [gen, dataBits]);
  const checked = useMemo(() => {
    if (!gen.bits || !recvBits.bits) return null;
    return recvBits.bits.length < gen.bits.length ? null : crcCheck(recvBits.bits, gen.bits);
  }, [gen, recvBits]);
  const recvShort = !!(gen.bits && recvBits.bits && recvBits.bits.length < gen.bits.length);
  const enc = useMemo(() => (hBits.bits ? hammingEncode(hBits.bits, parity, order) : null), [hBits, parity, order]);
  const chk = useMemo(() => ('bits' in hRecv && hRecv.bits ? hammingCheck(hRecv.bits, parity, order) : null), [hRecv, parity, order]);

  return (
    <Screen title="Error detection and correction" subtitle="CRC by long division and Hamming codes, with every step shown." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MODES.map((m) => (
                <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => setMode(m.value)} testID={`err-mode-${m.value}`} />
              ))}
            </Row>
            {crc ? (
              <>
                {mode === 'crc-send' ? (
                  <Input label={`Data bits (up to ${CRC_LIMITS.maxData})`} value={data} onChangeText={setData} keyboardType="number-pad" error={dataBits.error} testID="crc-data" />
                ) : (
                  <Input label="Received frame (data followed by the CRC)" value={received} onChangeText={setReceived} keyboardType="number-pad" error={recvBits.error ?? (recvShort ? 'The frame must be at least as long as the generator.' : null)} testID="crc-received" />
                )}
                <Input label="Generator: bits (10011) or polynomial (x^4 + x + 1)" value={genText} onChangeText={setGenText} autoCapitalize="none" autoCorrect={false} error={gen.error} testID="crc-gen" />
                {gen.bits ? (
                  <T variant="caption" tone="muted" testID="crc-gen-bits">
                    Generator bits: {gen.bits} (degree {gen.bits.length - 1}, so the CRC has {gen.bits.length - 1} bits)
                  </T>
                ) : null}
              </>
            ) : (
              <>
                {mode === 'ham-send' ? (
                  <Input label={`Data bits (up to ${HAMMING_MAX_DATA})`} value={hData} onChangeText={setHData} keyboardType="number-pad" error={hBits.error} testID="ham-data" />
                ) : (
                  <Input label="Received codeword" value={hReceived} onChangeText={setHReceived} keyboardType="number-pad" error={hRecv.error} testID="ham-received" />
                )}
                <Segmented<Parity>
                  options={[
                    { value: 'even', label: 'Even parity' },
                    { value: 'odd', label: 'Odd parity' },
                  ]}
                  value={parity}
                  onChange={setParity}
                />
                <Segmented<BitOrder>
                  options={[
                    { value: 'left', label: 'Position 1 on the left' },
                    { value: 'right', label: 'Position 1 on the right' },
                  ]}
                  value={order}
                  onChange={setOrder}
                />
                <T variant="caption" tone="faint">
                  Textbooks differ on which end is position 1. Pick the one your course uses; the method is the same.
                </T>
              </>
            )}
          </Stack>
        </Card>

        {mode === 'crc-send' && sent && gen.bits ? (
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="h3" testID="crc-codeword" selectable>
                Transmitted frame: {sent.codeword}
              </T>
              <T variant="bodyStrong" testID="crc-remainder">
                CRC (remainder): {sent.remainder}
              </T>
              {sent.summary.map((s, i) => (
                <T key={i} variant="small" testID="crc-step">
                  {s}
                </T>
              ))}
              <Division d={sent} gen={gen.bits} />
              <T variant="caption" tone="faint">
                At each step: if the leading bit is 1, XOR with the generator; if it is 0, XOR with zeros. Then bring down the next bit.
              </T>
            </Stack>
          </Card>
        ) : null}

        {mode === 'crc-check' && checked && gen.bits ? (
          <Card accent>
            <Stack gap={space.sm}>
              <Row wrap>
                <T variant="h3" style={{ flex: 1 }} testID="crc-verdict-title">
                  {checked.ok ? 'No error detected' : 'Error detected'}
                </T>
                <Badge label={checked.ok ? 'Accepted' : 'Rejected'} tone={checked.ok ? 'accent' : 'danger'} />
              </Row>
              <T variant="small" testID="crc-verdict" accessibilityLiveRegion="polite">
                {checked.verdict}
              </T>
              <Division d={checked} gen={gen.bits} />
              <T variant="caption" tone="faint">
                CRC only detects errors; it cannot say which bit is wrong. A zero remainder means no error was detected, not a proof that there is none.
              </T>
            </Stack>
          </Card>
        ) : null}

        {mode === 'ham-send' && enc ? (
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="h3" testID="ham-codeword" selectable>
                Codeword: {enc.codeword}
              </T>
              <Bits bits={enc.codeword} positions={enc.positions} labels={enc.labels} />
              <T variant="caption" tone="muted">
                Shaded cells are parity bits (P); the others are data (D). The number above each bit is its position.
              </T>
              {enc.steps.map((s, i) => (
                <T key={i} variant="small" testID="ham-step">
                  {s}
                </T>
              ))}
            </Stack>
          </Card>
        ) : null}

        {mode === 'ham-check' && chk && 'bits' in hRecv && hRecv.bits ? (
          <Card accent>
            <Stack gap={space.sm}>
              <Row wrap>
                <T variant="h3" style={{ flex: 1 }} testID="ham-result" accessibilityLiveRegion="polite">
                  {!chk.errorPosition ? 'No error detected' : chk.correctable ? `Error in position ${chk.errorPosition}` : 'More than one bit is wrong'}
                </T>
                <Badge label={!chk.errorPosition ? 'Clean' : chk.correctable ? 'Corrected' : 'Cannot correct'} tone={!chk.errorPosition ? 'accent' : chk.correctable ? 'warning' : 'danger'} />
              </Row>
              {chk.correctable ? (
                <>
                  <T variant="bodyStrong" testID="ham-corrected" selectable>
                    {chk.errorPosition ? 'Corrected codeword' : 'Codeword'}: {chk.corrected} · data: {chk.data}
                  </T>
                  <Bits bits={chk.corrected} positions={chk.positions} mark={chk.errorPosition || undefined} />
                </>
              ) : null}
              {chk.steps.map((s, i) => (
                <T key={i} variant="small" testID="ham-step">
                  {s}
                </T>
              ))}
              <T variant="caption" tone="faint">
                A Hamming code corrects one wrong bit. If two bits are wrong it points at a third, innocent bit, so a clean-looking correction is only right when at most one bit changed.
              </T>
            </Stack>
          </Card>
        ) : null}
        <PractiseLink topics="crc" />
      </Stack>
    </Screen>
  );
}
