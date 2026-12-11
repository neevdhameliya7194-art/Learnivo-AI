import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { memChipHex, parseMemChip, showWords, solveMemChip, type MemChipResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: '16K × 16 from 1K × 8', memory: '16K × 16', chip: '1K × 8' },
  { label: '64K × 8 from 16K × 8', memory: '64K × 8', chip: '16K × 8' },
  { label: '2M × 32 from 256K × 8', memory: '2M × 32', chip: '256K × 8' },
  { label: '4K × 8 from 4K × 4', memory: '4K × 8', chip: '4K × 4' },
];

/** Decoder on the left, one row of chips per bank, chip select lines between them. */
function Layout({ r, width }: { r: MemChipResult; width: number }) {
  const { c } = useTheme();
  const shownBanks = Math.min(r.banks, 8);
  const shownChips = Math.min(r.perBank, 4);
  const rowH = 34;
  const top = 30;
  const decW = r.decoderIn ? 64 : 0;
  const left = 8 + decW + (r.decoderIn ? 26 : 0);
  const chipW = Math.min(78, (width - left - 8) / shownChips - 6);
  const h = top + shownBanks * rowH + (r.banks > shownBanks ? 18 : 0) + 30;
  const rowY = (i: number) => top + i * rowH;
  const bankOf = (i: number) => (r.banks > shownBanks && i === shownBanks - 1 ? r.banks - 1 : i);
  return (
    <Svg width={width} height={h}>
      <SvgText x={8} y={14} fontSize={10} fontWeight="700" fill={c.text}>
        {`Address A${r.addrLines - 1}–A0: ${r.decoderIn ? `A${r.addrLines - 1}–A${r.chipLines} to the decoder, ` : ''}A${r.chipLines - 1}–A0 to every chip`}
      </SvgText>
      {r.decoderIn ? (
        <G>
          <Rect x={8} y={top} width={decW} height={shownBanks * rowH - 8} rx={6} fill={c.warning} fillOpacity={0.18} stroke={c.warning} strokeWidth={1.5} />
          <SvgText x={8 + decW / 2} y={top + (shownBanks * rowH - 8) / 2 + 4} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
            {`${r.decoderIn}-to-${r.banks}`}
          </SvgText>
        </G>
      ) : null}
      {Array.from({ length: shownBanks }, (_, i) => {
        const k = bankOf(i);
        const y = rowY(i);
        return (
          <G key={i}>
            {r.decoderIn ? <Line x1={8 + decW} y1={y + 13} x2={left} y2={y + 13} stroke={c.warning} strokeWidth={1.5} /> : null}
            {Array.from({ length: shownChips }, (_, j) => {
              const jj = r.perBank > shownChips && j === shownChips - 1 ? r.perBank - 1 : j;
              const lo = jj * r.input.chipBits;
              return (
                <G key={j}>
                  <Rect x={left + j * (chipW + 6)} y={y} width={chipW} height={rowH - 8} rx={5} fill={c.accent} fillOpacity={0.14} stroke={c.accent} strokeWidth={1.5} />
                  <SvgText x={left + j * (chipW + 6) + chipW / 2} y={y + 17} fontSize={9.5} textAnchor="middle" fill={c.text}>
                    {`B${k} D${lo + r.input.chipBits - 1}–${lo}`}
                  </SvgText>
                </G>
              );
            })}
          </G>
        );
      })}
      {r.banks > shownBanks ? (
        <SvgText x={left} y={rowY(shownBanks) + 4} fontSize={10} fill={c.text}>
          {`… ${r.banks - shownBanks} more banks between these`}
        </SvgText>
      ) : null}
      <SvgText x={8} y={h - 8} fontSize={10} fill={c.text}>
        {`${r.chips} chips of ${showWords(r.input.chipWords)} × ${r.input.chipBits}; data bus D${r.input.bits - 1}–D0${r.perBank > shownChips ? ' (middle chips not drawn)' : ''}`}
      </SvgText>
    </Svg>
  );
}

export default function MemChipLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [memory, setMemory] = useState(e0.memory);
  const [chip, setChip] = useState(e0.chip);
  const [width, setWidth] = useState(320);
  const parsed = parseMemChip(memory, chip);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MemChipResult>(() => solveMemChip(parseMemChip(e0.memory, e0.chip).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveMemChip(parsed.values));
  const r = last;
  const rows = r.banksList.slice(0, 64);

  return (
    <Screen title="Memory chips and decoders" subtitle="Build a memory from smaller chips: how many chips, address and data lines, the bank decoder and the address range of every bank." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={memory === e.memory && chip === e.chip}
                  onPress={() => {
                    setMemory(e.memory);
                    setChip(e.chip);
                  }}
                  testID={`mc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Memory needed (words × bits)" value={memory} onChangeText={setMemory} autoCapitalize="characters" autoCorrect={false} testID="mc-memory" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="One chip (words × bits)" value={chip} onChangeText={setChip} autoCapitalize="characters" autoCorrect={false} testID="mc-chip" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="mc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="mc-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The layout</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${r.banks} banks of ${r.perBank} chips.${r.decoderIn ? ` A ${r.decoderIn}-to-${r.banks} decoder selects one bank.` : ''} Each chip gets ${r.chipLines} address lines and ${r.input.chipBits} data lines.`}
            >
              <Layout r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▭" label="Chip (bank, data bits)" />
              <LegendItem color={c.warning} mark="▭" label="Decoder and chip select" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Address map</T>
            <MonoTable
              label="Address range and decoder output of every bank"
              header={['Bank', 'From', 'To', 'Select']}
              rows={rows.map((k) => [String(k.index), memChipHex(k.start, r), memChipHex(k.end, r), k.select || '—'])}
              testID="mc-map"
            />
            {r.banks > rows.length ? (
              <T variant="caption" tone="faint">
                {`First ${rows.length} of ${r.banks} banks shown.`}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Chips = (memory words ÷ chip words) × (memory bits ÷ chip bits). Chips in one row share the address and chip select; each gives part of the word.'}</T>
            <T variant="small">{'Address lines = log₂ words. The low lines go to every chip, the high lines to a decoder: n inputs select one of 2ⁿ banks.'}</T>
            <T variant="caption" tone="faint">
              {'Word-addressable memory with power-of-2 sizes (1K = 1024). Byte addressing, interleaved (low-order) bank selection and partial decoding are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="memchip" />
      </Stack>
    </Screen>
  );
}
