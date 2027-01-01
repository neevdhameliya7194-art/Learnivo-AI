import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseParity, solveParity, type ParityKind, type ParityGenResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; data: string; kind: ParityKind; received: string }[] = [
  { label: 'Even parity, no error', data: '1011001', kind: 'even', received: '' },
  { label: 'One bit flipped', data: '1011001', kind: 'even', received: '10100010' },
  { label: 'Two bits flipped', data: '1011001', kind: 'even', received: '10100011' },
  { label: 'Odd parity, 4 bits', data: '1100', kind: 'odd', received: '' },
];

/** The generator as a tree of XOR gates: data bits on top, the XOR of everything at the bottom. */
function XorTree({ r, width }: { r: ParityGenResult; width: number }) {
  const { c } = useTheme();
  const rowGap = 54;
  const top = 26;
  const height = top + rowGap * (r.levels.length - 1) + 62;
  const n = r.levels[0]!.length;
  const cell = Math.min(40, (width - 8) / n);
  const start = (width - cell * n) / 2;
  // x of every node, level by level: a gate sits midway between its two inputs.
  const xs: number[][] = [r.levels[0]!.map((_, i) => start + cell * (i + 0.5))];
  for (let l = 1; l < r.levels.length; l++) {
    const prev = xs[l - 1]!;
    xs.push(r.levels[l]!.map((_, i) => (2 * i + 1 < prev.length ? (prev[2 * i]! + prev[2 * i + 1]!) / 2 : prev[2 * i]!)));
  }
  const y = (l: number) => top + rowGap * l;
  const lastY = y(r.levels.length - 1);
  const lastX = xs[xs.length - 1]![0]!;
  const tint = (bit: number) => (bit === 1 ? c.accent : c.textMuted);
  return (
    <Svg width={width} height={height}>
      {r.levels.slice(1).map((level, li) => {
        const l = li + 1;
        return (
          <G key={`w${l}`}>
            {level.map((_, i) => {
              const prev = xs[l - 1]!;
              const pair = 2 * i + 1 < prev.length;
              const from = pair ? [prev[2 * i]!, prev[2 * i + 1]!] : [prev[2 * i]!];
              return (
                <G key={i}>
                  {from.map((fx, k) => (
                    <Line key={k} x1={fx} y1={y(l - 1) + 14} x2={xs[l]![i]!} y2={y(l) - 15} stroke={c.border} strokeWidth={1.5} strokeDasharray={pair ? undefined : '3 3'} />
                  ))}
                </G>
              );
            })}
          </G>
        );
      })}
      {r.levels[0]!.map((bit, i) => (
        <G key={`d${i}`}>
          <Rect x={xs[0]![i]! - 13} y={y(0) - 14} width={26} height={28} rx={5} fill={tint(bit)} fillOpacity={0.22} stroke={tint(bit)} strokeWidth={1.5} />
          <SvgText x={xs[0]![i]!} y={y(0) + 5} fontSize={14} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {String(bit)}
          </SvgText>
          <SvgText x={xs[0]![i]!} y={y(0) - 18} fontSize={10} textAnchor="middle" fill={c.textMuted}>
            {`d${i + 1}`}
          </SvgText>
        </G>
      ))}
      {r.levels.slice(1).map((level, li) => {
        const l = li + 1;
        return (
          <G key={`g${l}`}>
            {level.map((bit, i) => {
              const gate = 2 * i + 1 < xs[l - 1]!.length;
              return (
                <G key={i}>
                  <Circle cx={xs[l]![i]!} cy={y(l)} r={15} fill={tint(bit)} fillOpacity={gate ? 0.22 : 0} stroke={tint(bit)} strokeWidth={1.5} strokeDasharray={gate ? undefined : '3 3'} />
                  <SvgText x={xs[l]![i]!} y={y(l) + 5} fontSize={13} fontWeight="bold" textAnchor="middle" fill={c.text}>
                    {gate ? `⊕ ${bit}` : String(bit)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
      <Line x1={lastX} y1={lastY + 15} x2={lastX} y2={lastY + 30} stroke={c.border} strokeWidth={1.5} />
      <SvgText x={lastX} y={lastY + 46} fontSize={13} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {r.input.kind === 'even' ? `P = ${r.parityBit}` : `NOT → P = ${r.parityBit}`}
      </SvgText>
    </Svg>
  );
}

export default function ParityLab() {
  const { c } = useTheme();
  const [data, setData] = useState(EXAMPLES[0]!.data);
  const [kind, setKind] = useState<ParityKind>(EXAMPLES[0]!.kind);
  const [received, setReceived] = useState(EXAMPLES[0]!.received);
  const [width, setWidth] = useState(320);
  const parsed = parseParity(data, kind, received);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ParityGenResult>(() => solveParity(parseParity('1011001', 'even', '').values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveParity(parsed.values));
  const r = last;
  const load = (e: (typeof EXAMPLES)[number]) => {
    setData(e.data);
    setKind(e.kind);
    setReceived(e.received);
  };
  const chosen = (e: (typeof EXAMPLES)[number]) => data === e.data && kind === e.kind && received === e.received;
  const n = r.input.data.length;
  const name = (i: number) => (i < n ? `d${i + 1}` : 'P');

  return (
    <Screen title="Parity generator and checker" subtitle="One extra bit that lets a receiver notice a flipped bit" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={chosen(e)} onPress={() => load(e)} testID={`par-example-${i}`} />
              ))}
            </Row>
            <Input label="Data bits (2 to 8)" value={data} onChangeText={setData} testID="par-data" />
            <Row wrap gap={space.xs}>
              <Chip label="Even parity" selected={kind === 'even'} onPress={() => setKind('even')} testID="par-kind-even" />
              <Chip label="Odd parity" selected={kind === 'odd'} onPress={() => setKind('odd')} testID="par-kind-odd" />
            </Row>
            <Input label="Word received: data bits then the parity bit (leave empty for no errors)" value={received} onChangeText={setReceived} testID="par-received" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="par-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="par-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Generator: a tree of XOR gates</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Tree of exclusive-OR gates. The data bits ${r.input.data.join(', ')} are combined in pairs, level by level: ${r.levels.slice(1).map((l) => l.join(', ')).join('; then ')}. The parity bit is ${r.parityBit}.`}
            >
              <XorTree r={r} width={Math.max(width, 240)} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="1" label="A line carrying 1" />
              <LegendItem color={c.textMuted} mark="0" label="A line carrying 0" />
              <LegendItem color={c.border} mark="┄" label="A spare bit passed down without a gate" />
            </Row>
            <T variant="caption" tone="muted">
              {'⊕ gives 1 when its two inputs differ. Chained together, the gates give 1 exactly when the number of ones is odd.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`par-step-${i}`}>
                {s}
              </T>
            ))}
            <MonoTable
              label="Each bit of the word as it was sent and as it was received"
              header={['Bit', 'Sent', 'Received', '']}
              rows={r.sent.map((b, i) => [name(i), String(b), String(r.input.received[i]), r.input.received[i] === b ? '' : 'flipped'])}
              testID="par-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'even parity: P = d1 ⊕ d2 ⊕ … ⊕ dn\nodd parity:  P = NOT (d1 ⊕ d2 ⊕ … ⊕ dn)\nchecker:     E = XOR of all n + 1 received bits\n             (inverted for odd parity); E = 1 is an error'}
            </T>
            <T variant="small">{'An n-bit generator needs n − 1 two-input XOR gates and the checker needs n. The same chip (such as the 9-bit 74180 or 74280) can do either job.'}</T>
            <T variant="small">{'One parity bit detects any odd number of flipped bits and misses any even number. It can never say which bit is wrong, so it cannot correct anything: the receiver has to ask for the word again.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: 2 to 8 data bits with the parity bit sent last. Gate delays are ignored. To locate and correct an error several parity bits are needed, as in a Hamming code.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="parity" />
      </Stack>
    </Screen>
  );
}
