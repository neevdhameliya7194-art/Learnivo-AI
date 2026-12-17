import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { PTLEVELS_LIMITS, parsePtLevels, ptBytes, ptBytesExp, solvePtLevels, type PtLevelsResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { vbits: string; page: string; pte: string; addr: string; mem: string; tlb: string; hit: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: '32-bit, 4 KB pages', f: { vbits: '32', page: '4 KB', pte: '4', addr: '0x12345678', mem: '100', tlb: '10', hit: '90' } },
  { label: '46-bit, 8 KB pages', f: { vbits: '46', page: '8 KB', pte: '4', addr: '0x2A5F3C81D0E7', mem: '100', tlb: '20', hit: '95' } },
  { label: 'x86-64 (48-bit)', f: { vbits: '48', page: '4 KB', pte: '8', addr: '0x7FFDE3A41B28', mem: '80', tlb: '1', hit: '99' } },
  { label: 'Small table', f: { vbits: '16', page: '1 KB', pte: '2', addr: '0xABCD', mem: '100', tlb: '10', hit: '90' } },
];

/** The address split into fields, then one table per level, each index picking the next table. */
function Walk({ r, width, at }: { r: PtLevelsResult; width: number; at: number }) {
  const { c } = useTheme();
  const v = r.input.vbits;
  const left = 6;
  const bw = width - 12;
  const unit = bw / v;
  const n = r.fields.length;
  const boxW = Math.min(96, (width - 12 - (n - 1) * 18) / n);
  const gap = n > 1 ? (width - 12 - n * boxW) / (n - 1) : 0;
  const bx = (i: number) => left + i * (boxW + gap);
  const top = 112;
  return (
    <Svg width={width} height={top + 96}>
      {r.fields.map((f, i) => {
        const w = f.bits * unit;
        const x = left + (v - 1 - f.hiBit) * unit;
        const isOff = f.name === 'Offset';
        const col = isOff ? c.secondary : c.accent;
        const on = i === at;
        return (
          <G key={f.name}>
            <Rect x={x + 1} y={18} width={Math.max(2, w - 2)} height={34} rx={3} fill={on ? c.warning : col} fillOpacity={on ? 0.3 : 0.15} stroke={on ? c.warning : col} strokeWidth={on ? 2 : 1} />
            <SvgText x={x + w / 2} y={12} fontSize={10} textAnchor="middle" fill={c.text}>
              {isOff ? 'offset' : `L${i + 1}`}
            </SvgText>
            <SvgText x={x + w / 2} y={33} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {`${f.bits}`}
            </SvgText>
            <SvgText x={x + w / 2} y={47} fontSize={9} textAnchor="middle" fill={c.text}>
              {w > 34 ? 'bits' : ''}
            </SvgText>
            <SvgText x={x + w / 2} y={68} fontSize={10} textAnchor="middle" fill={c.text}>
              {w > 30 || on ? f.value : ''}
            </SvgText>
            <Line x1={x + w / 2} y1={74} x2={bx(i) + boxW / 2} y2={top - 6} stroke={on ? c.warning : col} strokeOpacity={0.7} strokeWidth={on ? 2 : 1} strokeDasharray={on ? undefined : '3 3'} />
          </G>
        );
      })}
      {r.fields.map((f, i) => {
        const isOff = f.name === 'Offset';
        const col = isOff ? c.secondary : c.accent;
        const on = i === at;
        const x = bx(i);
        const rows = 5;
        const rh = 12;
        return (
          <G key={`t${f.name}`}>
            <Rect x={x} y={top} width={boxW} height={rows * rh} rx={3} fill={col} fillOpacity={0.08} stroke={on ? c.warning : col} strokeWidth={on ? 2 : 1} />
            {Array.from({ length: rows - 1 }, (_, k) => (
              <Line key={k} x1={x} y1={top + (k + 1) * rh} x2={x + boxW} y2={top + (k + 1) * rh} stroke={col} strokeOpacity={0.35} strokeWidth={1} />
            ))}
            <Rect x={x + 1} y={top + 2 * rh + 1} width={boxW - 2} height={rh - 2} fill={on ? c.warning : col} fillOpacity={0.35} />
            <SvgText x={x + boxW / 2} y={top + 3 * rh - 3} fontSize={9} textAnchor="middle" fill={c.text}>
              {`[${f.value}]`}
            </SvgText>
            <SvgText x={x + boxW / 2} y={top + rows * rh + 14} fontSize={10} textAnchor="middle" fill={c.text}>
              {isOff ? 'page (frame)' : `level ${i + 1} table`}
            </SvgText>
            <SvgText x={x + boxW / 2} y={top + rows * rh + 27} fontSize={9} textAnchor="middle" fill={c.text}>
              {isOff ? `${ptBytes(r.input.page)}` : `${i === 0 ? 2 ** r.outerBits : r.entriesPerPage} entries`}
            </SvgText>
            {i < n - 1 ? (
              <G>
                <Line x1={x + boxW} y1={top + 2.5 * rh} x2={bx(i + 1) - 5} y2={top + 2.5 * rh} stroke={c.text} strokeOpacity={0.6} strokeWidth={1.5} />
                <Polygon points={`${bx(i + 1)},${top + 2.5 * rh} ${bx(i + 1) - 6},${top + 2.5 * rh - 4} ${bx(i + 1) - 6},${top + 2.5 * rh + 4}`} fill={c.text} fillOpacity={0.6} />
              </G>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function PtLevelsLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parsePtLevels(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PtLevelsResult>(() => solvePtLevels(parsePtLevels(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePtLevels(parsed.values));
  const r = last;
  const s = useStepper(r.fields.length, JSON.stringify(r.input));
  const cur = r.fields[s.index]!;
  const set = (k: keyof Fields) => (t: string) => setF((o) => ({ ...o, [k]: t }));
  const isOff = cur.name === 'Offset';
  const note = isOff
    ? `The last table entry gives the frame; the offset ${cur.value} (${cur.hex}) picks the byte inside that ${ptBytes(r.input.page)} page.`
    : `${cur.name}: bits ${cur.hiBit} to ${cur.hiBit - cur.bits + 1} = ${cur.value} (${cur.hex}), so entry ${cur.value} of the level ${s.index + 1} table is read; it ${s.index + 1 < r.levels ? `points to a level ${s.index + 2} table` : 'holds the frame number'}.`;

  return (
    <Screen title="Page-table levels" subtitle="Split a virtual address across a multilevel page table and count what a TLB miss costs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`pt-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Virtual address bits" value={f.vbits} onChangeText={set('vbits')} keyboardType="number-pad" testID="pt-vbits" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Page size" value={f.page} onChangeText={set('page')} autoCapitalize="none" autoCorrect={false} testID="pt-page" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Entry size (bytes)" value={f.pte} onChangeText={set('pte')} keyboardType="number-pad" testID="pt-pte" />
              </View>
            </Row>
            <Input label="Virtual address (hex)" value={f.addr} onChangeText={set('addr')} autoCapitalize="none" autoCorrect={false} testID="pt-addr" />
            <Row wrap gap={space.sm}>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="Memory access (ns)" value={f.mem} onChangeText={set('mem')} keyboardType="decimal-pad" testID="pt-mem" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="TLB search (ns)" value={f.tlb} onChangeText={set('tlb')} keyboardType="decimal-pad" testID="pt-tlb" />
              </View>
              <View style={{ flexGrow: 1, flexBasis: 140 }}>
                <Input label="TLB hit ratio (%)" value={f.hit} onChangeText={set('hit')} keyboardType="decimal-pad" testID="pt-hit" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pt-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pt-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="pt-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Walking the tables</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Address 0x${r.input.addr.toUpperCase()} split into ${r.fields.map((x) => `${x.name.toLowerCase()} ${x.bits} bits = ${x.value}`).join(', ')}. Each level index picks an entry that points to the next table.`}
            >
              <Walk r={r} width={width} at={s.index} />
            </View>
            <T variant="smallStrong" testID="pt-step">{`${isOff ? 'Offset' : cur.name}: ${cur.bits} bits = ${cur.value}`}</T>
            <StepControls s={s} note={note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="▮" label="Table index field" />
              <LegendItem color={c.secondary} mark="▮" label="Offset in the page" />
              <LegendItem color={c.warning} mark="▮" label="Step being shown" />
            </Row>
            <T variant="caption" tone="faint">{`A single-level table: ${ptBytesExp(r.singleExp)} per process. Least for this layout: ${ptBytes(r.minMemory)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Offset bits = log₂(page size). One page holds page size ÷ entry size entries, so a table that fits in a page indexes log₂ of that many bits. Levels = ⌈page-number bits ÷ bits per level⌉; the outermost level gets the bits left over.'}</T>
            <T variant="small">{'Multilevel tables save memory because inner tables exist only for parts of the address space in use: a process touching one page needs one table per level, not the full single-level table.'}</T>
            <T variant="small">{'The price is time: a TLB miss reads one entry per level and then the data, (levels + 1) memory accesses. EAT = h(t + m) + (1 − h)(t + (L + 1)m), which is why a good TLB hit ratio matters.'}</T>
            <T variant="caption" tone="faint">
              {`Sizes in powers of two with KB = 1024 bytes; address width ${PTLEVELS_LIMITS.minBits} to ${PTLEVELS_LIMITS.maxBits} bits, pages up to 1 GB. Assumes every table fits in exactly one page and the TLB is searched before memory (not in parallel); no page-table caches, page faults, hashed or inverted tables.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ptlevels" />
      </Stack>
    </Screen>
  );
}
