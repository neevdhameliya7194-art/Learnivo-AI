import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { OPC_TYPES, parseOpcodes, showOpc, solveOpcodes, type OpcResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; w: string; a: string; counts: [string, string, string, string] };
const EXAMPLES: Ex[] = [
  { label: '16-bit, 6-bit addresses', w: '16', a: '6', counts: ['0', '14', '', ''] },
  { label: '12-bit, three levels', w: '12', a: '4', counts: ['0', '15', '14', ''] },
  { label: 'All four types fit', w: '8', a: '2', counts: ['3', '3', '3', '1'] },
  { label: 'Too many', w: '16', a: '6', counts: ['0', '14', '200', '0'] },
];

/** One bar per instruction type: the opcode bits, then each address field, to scale. */
function Formats({ r, width }: { r: OpcResult; width: number }) {
  const { c } = useTheme();
  const { w, a } = r.input;
  const rowH = 46;
  const bitW = (width - 4) / w;
  const rows = r.levels.filter((l) => l.used > 0n || l.asked === null);
  return (
    <Svg width={width} height={rows.length * rowH + 4}>
      {rows.map((l, i) => {
        const y = i * rowH + 2;
        return (
          <G key={l.addresses}>
            <SvgText x={2} y={y + 11} fontSize={11} fontWeight="700" fill={c.text}>
              {`${l.addresses}-address × ${showOpc(l.used)}`}
            </SvgText>
            <Rect x={2} y={y + 16} width={Math.max(2, l.opcodeBits * bitW - 2)} height={24} rx={4} fill={c.accent} fillOpacity={0.35} stroke={c.accent} strokeWidth={1} />
            {l.opcodeBits * bitW > 44 ? (
              <SvgText x={2 + (l.opcodeBits * bitW) / 2} y={y + 32} fontSize={10} textAnchor="middle" fill={c.text}>
                {`opcode ${l.opcodeBits}`}
              </SvgText>
            ) : null}
            {Array.from({ length: l.addresses }, (_, k) => {
              const x = 2 + (l.opcodeBits + k * a) * bitW;
              return (
                <G key={k}>
                  <Rect x={x} y={y + 16} width={a * bitW - 2} height={24} rx={4} fill={c.secondary} fillOpacity={0.15} stroke={c.secondary} strokeWidth={1} />
                  <SvgText x={x + (a * bitW) / 2} y={y + 32} fontSize={10} textAnchor="middle" fill={c.text}>
                    {a * bitW > 40 ? `addr ${a}` : String(a)}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
    </Svg>
  );
}

export default function OpcodesLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseOpcodes(v.w, v.a, v.counts);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<OpcResult>(() => solveOpcodes(parseOpcodes(e0.w, e0.a, e0.counts).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveOpcodes(parsed.values));
  const r = last;
  const setCount = (i: number) => (text: string) => setV((o) => ({ ...o, counts: o.counts.map((x, j) => (j === i ? text : x)) as Ex['counts'] }));

  return (
    <Screen title="Expanding opcodes" subtitle="Share the codes of a fixed-length instruction between three-, two-, one- and zero-address instructions." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`op-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Instruction length (bits)" value={v.w} onChangeText={(t) => setV((o) => ({ ...o, w: t }))} keyboardType="number-pad" testID="op-w" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Address field (bits)" value={v.a} onChangeText={(t) => setV((o) => ({ ...o, a: t }))} keyboardType="number-pad" testID="op-a" />
              </View>
            </Row>
            <T variant="small">{'How many instructions of each type? Leave the last ones empty to get the most possible.'}</T>
            <Row wrap gap={space.sm}>
              {OPC_TYPES.map((k, i) => (
                <View key={k} style={{ flex: 1, minWidth: 120 }}>
                  <Input label={`${k}-address`} value={v.counts[i]!} onChangeText={setCount(i)} keyboardType="number-pad" testID={`op-n${k}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="op-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="op-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="op-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Instruction formats</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Formats of a ${r.input.w}-bit instruction: ${r.levels.map((l) => `${l.addresses}-address with a ${l.opcodeBits}-bit opcode`).join(', ')}.`}
            >
              <Formats r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Opcode bits" />
              <LegendItem color={c.secondary} mark="■" label={`Address field (${r.input.a} bits)`} />
            </Row>
            <MonoTable
              label="Opcode ranges"
              testID="op-table"
              header={['Type', 'Opcode bits', 'Available', 'Used', 'First code', 'Last code']}
              rows={r.levels.map((l) => [`${l.addresses}-addr`, String(l.opcodeBits), showOpc(l.available), showOpc(l.used), l.first || '—', l.last || '—'])}
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Fewer address fields leave more bits for the opcode. Expanding opcodes give the types with many addresses the first codes; every code they leave unused becomes a prefix that is extended by the next address field, giving 2^a codes at the next level.'}</T>
            <T variant="small">{'Check: Σ (number of k-address instructions) × 2^(k·a) can never exceed 2^w, the number of different instructions.'}</T>
            <T variant="caption" tone="faint">
              {'Assumes every address field has the same size, instructions all have the same length, and codes are assigned in order from the type with the most addresses down, as in the usual textbook scheme. Real instruction sets also use mode bits and register fields of other sizes.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="opcodes" />
      </Stack>
    </Screen>
  );
}
