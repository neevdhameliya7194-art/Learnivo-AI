import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { SEGMEM_EXAMPLES, parseSegmentation, solveSegmentation, type SegmemResult, type SegmemRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Physical memory from 0 to its size: segments, holes, and where the current address lands. */
function MemoryMap({ r, row, width }: { r: SegmemResult; row: SegmemRow; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 560);
  const x0 = 12;
  const span = w - 24;
  const X = (a: number) => x0 + (a / r.input.memory) * span;
  const top = 44;
  const hgt = 40;
  const seg = r.input.table[row.s];
  const mark = row.ok ? X(row.physical!) : seg ? X(Math.min(seg.base + row.d, r.input.memory)) : null;
  return (
    <Svg width={w} height={130}>
      {r.holes.map((h) => (
        <Rect key={`h${h.start}`} x={X(h.start)} y={top} width={Math.max(X(h.start + h.size) - X(h.start), 1)} height={hgt} fill="none" stroke={c.textMuted} strokeWidth={1} strokeDasharray="3 3" />
      ))}
      {r.input.table.map((t, i) => {
        const on = i === row.s;
        const col = on ? (row.ok ? c.accent : c.danger) : c.secondary;
        const sw = X(t.base + t.limit) - X(t.base);
        return (
          <G key={i}>
            <Rect x={X(t.base)} y={top} width={Math.max(sw, 1)} height={hgt} fill={col} fillOpacity={on ? 0.35 : 0.15} stroke={col} strokeWidth={on ? 2 : 1} />
            {sw > 13 ? (
              <SvgText x={X(t.base) + sw / 2} y={top + hgt / 2 + 4} fontSize={sw > 22 ? 11 : 9} fontWeight={on ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
                {`S${i}`}
              </SvgText>
            ) : null}
          </G>
        );
      })}
      {mark !== null ? (
        <G>
          <Line x1={mark} y1={top - 6} x2={mark} y2={top + hgt + 6} stroke={row.ok ? c.accent : c.danger} strokeWidth={2} strokeDasharray={row.ok ? undefined : '4 3'} />
          <Polygon points={`${mark - 6},${top - 14} ${mark + 6},${top - 14} ${mark},${top - 5}`} fill={row.ok ? c.accent : c.danger} />
          <SvgText x={Math.min(Math.max(mark, 40), w - 40)} y={top - 18} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
            {row.ok ? String(row.physical) : 'trap'}
          </SvgText>
        </G>
      ) : (
        <SvgText x={w / 2} y={top - 18} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
          {`trap: no segment ${row.s}`}
        </SvgText>
      )}
      <SvgText x={x0} y={top + hgt + 20} fontSize={11} fill={c.text}>
        0
      </SvgText>
      <SvgText x={x0 + span} y={top + hgt + 20} fontSize={11} textAnchor="end" fill={c.text}>
        {String(r.input.memory)}
      </SvgText>
    </Svg>
  );
}

type Form = { table: string; memory: string; addresses: string };
const toForm = (e: (typeof SEGMEM_EXAMPLES)[number]): Form => ({ table: e.table, memory: e.memory, addresses: e.addresses });
const first = toForm(SEGMEM_EXAMPLES[0]);
const solve = (f: Form) => {
  const p = parseSegmentation(f.table, f.memory, f.addresses);
  return p.values ? { r: solveSegmentation(p.values) } : { error: p.error };
};

export default function SegmentationLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SegmemResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Segmentation" subtitle="Translate (segment, offset) addresses through a segment table, and see the holes segments leave in memory." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {SEGMEM_EXAMPLES.map((e, i) => {
                const f = toForm(e);
                return <Chip key={e.label} label={e.label} selected={form.table === f.table && form.memory === f.memory && form.addresses === f.addresses} onPress={() => setForm(f)} testID={`sg-example-${i}`} />;
              })}
            </Row>
            <Input label="Segment table: base and limit of segment 0, 1, 2… separated by commas" value={form.table} onChangeText={set('table')} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 64 }} testID="sg-table" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Memory size (bytes)" value={form.memory} onChangeText={set('memory')} keyboardType="number-pad" testID="sg-memory" />
              </View>
              <View style={{ flex: 2, minWidth: 180 }}>
                <Input label="Logical addresses: segment and offset" value={form.addresses} onChangeText={set('addresses')} multiline autoCapitalize="none" autoCorrect={false} testID="sg-addresses" />
              </View>
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="sg-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sg-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Memory map</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Memory of ${r.input.memory} bytes with ${r.input.table.length} segments and ${r.holes.length} holes. Address (${row.s}, ${row.d}) ${row.ok ? `maps to ${row.physical}` : 'traps'}.`}
            >
              <MemoryMap r={r} row={row} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="segment used (valid)" />
              <LegendItem color={c.danger} mark="■" label="segment used (trap)" />
              <LegendItem color={c.secondary} mark="■" label="other segments" />
              <LegendItem color={c.textMuted} mark="┄" label="hole (free)" />
            </Row>
            <StepControls s={s} note={row.note} />
            <Stack gap={space.xs}>
              {r.input.table.map((t, i) => (
                <T key={i} variant={i === row.s ? 'smallStrong' : 'small'} testID={`sg-seg-${i}`}>
                  {`${i === row.s ? '▶ ' : ''}Segment ${i}: base ${t.base}, limit ${t.limit} (bytes ${t.base}–${t.base + t.limit - 1})`}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((x, i) => (
              <T key={i} variant="small" testID={`sg-step-${i}`}>
                {`${i + 1}. ${x}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The hardware compares the offset with the limit first: an offset equal to the limit is already outside the segment. Only then does it add the base.'}</T>
            <T variant="small">{'Segments have different lengths, so freeing and reusing memory leaves holes between them (external fragmentation). Paging avoids this with equal-sized frames; compaction moves segments together to merge the holes.'}</T>
            <T variant="caption" tone="faint">
              {'Pure segmentation with one table and no protection bits or sharing. Real systems such as x86 also use segment registers, privilege levels, and usually paging underneath.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="segmem" />
      </Stack>
    </Screen>
  );
}
