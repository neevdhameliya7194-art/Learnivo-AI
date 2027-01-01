import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { invPtSize, parseInvPt, solveInvPt, type InvPtResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { virtualBits: string; physicalBits: string; pageKb: string; processes: string; pidBits: string; controlBits: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: '32-bit, 100 processes', f: { virtualBits: '32', physicalBits: '30', pageKb: '4', processes: '100', pidBits: '8', controlBits: '4' } },
  { label: '64-bit addresses', f: { virtualBits: '64', physicalBits: '36', pageKb: '8', processes: '200', pidBits: '16', controlBits: '5' } },
  { label: 'One small process', f: { virtualBits: '16', physicalBits: '24', pageKb: '1', processes: '1', pidBits: '1', controlBits: '2' } },
  { label: 'Huge memory, few processes', f: { virtualBits: '32', physicalBits: '40', pageKb: '4', processes: '4', pidBits: '8', controlBits: '4' } },
];

type Part = { name: string; bits: number; colour: string };

/** Three bit layouts drawn as divided bars: the virtual address, the physical address and one inverted entry. */
function Layouts({ r, width }: { r: InvPtResult; width: number }) {
  const { c } = useTheme();
  const rows: { title: string; parts: Part[] }[] = [
    { title: `Virtual address (${r.input.virtualBits} bits)`, parts: [{ name: 'page', bits: r.vpnBits, colour: c.accent }, { name: 'offset', bits: r.offsetBits, colour: c.textMuted }] },
    { title: `Physical address (${r.input.physicalBits} bits)`, parts: [{ name: 'frame', bits: r.frameBits, colour: c.secondary }, { name: 'offset', bits: r.offsetBits, colour: c.textMuted }] },
    {
      title: `Inverted table entry (${r.invEntryBits} bits)`,
      parts: [{ name: 'pid', bits: r.input.pidBits, colour: c.warning }, { name: 'page', bits: r.vpnBits, colour: c.accent }, ...(r.input.controlBits ? [{ name: 'ctl', bits: r.input.controlBits, colour: c.textMuted }] : [])],
    },
  ];
  const rowH = 62;
  const min = 54;
  return (
    <Svg width={width} height={rows.length * rowH}>
      {rows.map((row, ri) => {
        const y = ri * rowH;
        const total = row.parts.reduce((s, p) => s + p.bits, 0);
        const spare = width - 2 - min * row.parts.length;
        let x = 1;
        return (
          <G key={ri}>
            <SvgText x={0} y={y + 14} fontSize={12} fontWeight="600" fill={c.text}>
              {row.title}
            </SvgText>
            {row.parts.map((p, pi) => {
              const w = min + (spare * p.bits) / total;
              const x0 = x;
              x += w;
              return (
                <G key={pi}>
                  <Rect x={x0} y={y + 22} width={w - 2} height={30} rx={4} fill={p.colour} fillOpacity={0.2} stroke={p.colour} strokeWidth={1.5} />
                  <SvgText x={x0 + w / 2 - 1} y={y + 42} fontSize={12} textAnchor="middle" fill={c.text}>
                    {`${p.name} ${p.bits}`}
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

/** Table sizes as bars on a logarithmic scale (each step to the right is ×1024). */
function Sizes({ r, width }: { r: InvPtResult; width: number }) {
  const { c } = useTheme();
  const rows = [
    { name: 'One process', bytes: r.convPerProcess, colour: c.secondary },
    { name: `All ${r.input.processes} processes`, bytes: r.convTotal, colour: c.secondary },
    { name: 'Inverted table', bytes: r.invTotal, colour: c.accent },
  ];
  const top = Math.max(...rows.map((x) => Math.log2(x.bytes)), 10);
  const rowH = 46;
  return (
    <Svg width={width} height={rows.length * rowH}>
      {rows.map((row, i) => {
        const y = i * rowH;
        const w = Math.max(4, ((width - 2) * Math.log2(row.bytes)) / top);
        return (
          <G key={i}>
            <SvgText x={0} y={y + 13} fontSize={12} fill={c.text}>
              {`${row.name}: ${invPtSize(row.bytes)}`}
            </SvgText>
            <Rect x={1} y={y + 19} width={w} height={16} rx={4} fill={row.colour} fillOpacity={0.3} stroke={row.colour} strokeWidth={1.5} />
          </G>
        );
      })}
    </Svg>
  );
}

export default function InvPtLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.f);
  const [width, setWidth] = useState(320);
  const parsed = parseInvPt(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<InvPtResult>(() => solveInvPt(parseInvPt(EXAMPLES[0]!.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInvPt(parsed.values));
  const r = last;
  const set = (k: keyof Fields) => (v: string) => setF((old) => ({ ...old, [k]: v }));
  const w = Math.max(width, 240);

  return (
    <Screen title="Inverted page table" subtitle="One entry per frame of memory instead of one per page of every process: how much smaller is it?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.f) === JSON.stringify(f)} onPress={() => setF(e.f)} testID={`ip-example-${i}`} />
              ))}
            </Row>
            <Input label="Virtual address (bits)" value={f.virtualBits} onChangeText={set('virtualBits')} keyboardType="number-pad" testID="ip-virtual" />
            <Input label="Physical address (bits)" value={f.physicalBits} onChangeText={set('physicalBits')} keyboardType="number-pad" testID="ip-physical" />
            <Input label="Page size (KB, a power of two)" value={f.pageKb} onChangeText={set('pageKb')} keyboardType="number-pad" testID="ip-page" />
            <Input label="Processes running" value={f.processes} onChangeText={set('processes')} keyboardType="number-pad" testID="ip-processes" />
            <Input label="Process-id bits in an inverted entry" value={f.pidBits} onChangeText={set('pidBits')} keyboardType="number-pad" testID="ip-pid" />
            <Input label="Control bits in every entry (valid, dirty, protection…)" value={f.controlBits} onChangeText={set('controlBits')} keyboardType="number-pad" testID="ip-control" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ip-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="ip-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">How the bits are split</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Virtual address: ${r.vpnBits} page-number bits and ${r.offsetBits} offset bits. Physical address: ${r.frameBits} frame-number bits and ${r.offsetBits} offset bits. Inverted table entry: ${r.input.pidBits} process-id bits, ${r.vpnBits} page-number bits and ${r.input.controlBits} control bits.`}
            >
              <Layouts r={r} width={w} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Virtual page number" />
              <LegendItem color={c.secondary} mark="■" label="Frame number" />
              <LegendItem color={c.warning} mark="■" label="Process id" />
              <LegendItem color={c.textMuted} mark="■" label="Offset or control bits" />
            </Row>
            <T variant="caption" tone="muted">
              Boxes are not to scale: a narrow field is widened so its label fits.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Memory the tables take</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Table sizes. One process: ${invPtSize(r.convPerProcess)}. All ${r.input.processes} processes: ${invPtSize(r.convTotal)}. Inverted table: ${invPtSize(r.invTotal)}.`}>
              <Sizes r={r} width={w} />
            </View>
            <T variant="caption" tone="muted">
              The bars use a logarithmic scale, so each equal step to the right is another factor, not another amount.
            </T>
            {r.steps.map((line, i) => (
              <T key={i} variant="small" testID={`ip-step-${i}`}>
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'per process:  2^(virtual − offset) entries × (frame + control bits)\ninverted:     2^(physical − offset) entries × (pid + page + control bits)\nentry i of the inverted table describes frame i'}
            </T>
            <T variant="small">{'A conventional page table is indexed by page number, so it needs an entry for every page a process could have, and every process needs its own. An inverted page table is indexed by frame number: one table for the whole machine, as big as physical memory needs and no bigger, whatever the number of processes or the width of the virtual address.'}</T>
            <T variant="small">{'The price is the lookup. The page number is no longer an index, so the system must search for the entry holding (process id, page number); a hash table on that pair cuts the search to about one probe, and a TLB hides most lookups. Sharing a frame between processes is also harder, because each entry names only one owner.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: entries are rounded up to whole bytes, the conventional table is a single flat level with every entry present (real systems use several levels and allocate only what is used; see the page-table levels lab), and the hash anchor table and chain pointers that a hashed inverted table adds are not counted.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="invpt" />
      </Stack>
    </Screen>
  );
}
