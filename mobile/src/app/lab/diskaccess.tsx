import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { fmtDiskAcc, fmtDiskBytes, parseDiskAccess, solveDiskAccess, type DiskAccResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { surfaces: string; tracks: string; sectors: string; bytes: string; rpm: string; seek: string; overhead: string; blockSectors: string; blocks: string };

const EXAMPLES: { label: string; f: Fields }[] = [
  { label: '7200 rpm, 4 KB blocks', f: { surfaces: '16', tracks: '1024', sectors: '256', bytes: '512', rpm: '7200', seek: '5', overhead: '0.5', blockSectors: '8', blocks: '100' } },
  { label: 'One sector at 6000 rpm', f: { surfaces: '8', tracks: '4096', sectors: '64', bytes: '512', rpm: '6000', seek: '10', overhead: '0', blockSectors: '1', blocks: '1' } },
  { label: 'Whole-track blocks, 15000 rpm', f: { surfaces: '2', tracks: '20000', sectors: '500', bytes: '4096', rpm: '15000', seek: '4', overhead: '0', blockSectors: '500', blocks: '20' } },
  { label: 'Slow 3600 rpm disk', f: { surfaces: '4', tracks: '512', sectors: '32', bytes: '512', rpm: '3600', seek: '30', overhead: '1', blockSectors: '2', blocks: '50' } },
];

const FIELDS: { key: keyof Fields; label: string; id: string }[] = [
  { key: 'surfaces', label: 'Surfaces (heads)', id: 'surfaces' },
  { key: 'tracks', label: 'Tracks per surface', id: 'tracks' },
  { key: 'sectors', label: 'Sectors per track', id: 'sectors' },
  { key: 'bytes', label: 'Bytes per sector', id: 'bytes' },
  { key: 'rpm', label: 'Speed (rpm)', id: 'rpm' },
  { key: 'seek', label: 'Average seek (ms)', id: 'seek' },
  { key: 'overhead', label: 'Controller overhead (ms)', id: 'overhead' },
  { key: 'blockSectors', label: 'Sectors per block', id: 'block' },
  { key: 'blocks', label: 'Blocks in the file', id: 'blocks' },
];

/** One random access as a stacked bar, then the whole file read at random and stored contiguously. */
function Bars({ r, width, colours }: { r: DiskAccResult; width: number; colours: string[] }) {
  const { c } = useTheme();
  const w = Math.min(width, 360);
  const left = 8;
  const span = w - 16;
  const parts = [r.input.seek, r.latency, r.transfer, r.input.overhead];
  const one = (x: number) => (x / r.access) * span;
  let x0 = left;
  const fileMax = Math.max(r.randomTotal, r.sequentialTotal);
  const fx = (v: number) => (v / fileMax) * span;
  return (
    <Svg width={w} height={170}>
      <SvgText x={left} y={14} fontSize={11} fontWeight="bold" fill={c.text}>
        {`One random access: ${fmtDiskAcc(r.access)} ms`}
      </SvgText>
      {parts.map((v, i) => {
        const x = x0;
        x0 += one(v);
        return v > 0 ? (
          <G key={i}>
            <Rect x={x} y={22} width={Math.max(1, one(v))} height={30} fill={colours[i]} fillOpacity={0.25} stroke={colours[i]} strokeWidth={1.5} />
            {one(v) > 34 ? (
              <SvgText x={x + one(v) / 2} y={41} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
                {fmtDiskAcc(v)}
              </SvgText>
            ) : null}
          </G>
        ) : null;
      })}
      <SvgText x={left} y={84} fontSize={11} fontWeight="bold" fill={c.text}>
        {`The file of ${r.input.blocks} block${r.input.blocks === 1 ? '' : 's'}`}
      </SvgText>
      {[
        { label: 'random', v: r.randomTotal, y: 92 },
        { label: 'contiguous', v: r.sequentialTotal, y: 130 },
      ].map((b) => (
        <G key={b.label}>
          <Rect x={left} y={b.y} width={Math.max(2, fx(b.v))} height={24} fill={b.label === 'random' ? c.danger : c.accent} fillOpacity={0.22} stroke={b.label === 'random' ? c.danger : c.accent} strokeWidth={1.5} />
          <SvgText x={left + 6} y={b.y + 16} fontSize={10} fontWeight="bold" fill={c.text}>
            {`${b.label}: ${fmtDiskAcc(b.v)} ms`}
          </SvgText>
        </G>
      ))}
    </Svg>
  );
}

export default function DiskAccessLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [f, setF] = useState<Fields>(e0.f);
  const [width, setWidth] = useState(320);
  const parsed = parseDiskAccess(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<DiskAccResult>(() => solveDiskAccess(parseDiskAccess(e0.f).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveDiskAccess(parsed.values));
  const r = last;
  const colours = [c.secondary, c.warning, c.accent, c.success];
  const i = r.input;

  return (
    <Screen title="Hard disk capacity and access time" subtitle="A hard disk's capacity from its geometry, rotation time and average rotational latency, transfer rate and time, the cost of one random access, and a file read at random or stored contiguously." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, k) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(f) === JSON.stringify(e.f)} onPress={() => setF(e.f)} testID={`da-example-${k}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {FIELDS.map((d) => (
                <View key={d.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={d.label} value={f[d.key]} onChangeText={(v) => setF({ ...f, [d.key]: v })} keyboardType="decimal-pad" testID={`da-${d.id}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="da-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="da-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Where the time goes</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`One access: seek ${fmtDiskAcc(i.seek)} ms, rotational latency ${fmtDiskAcc(r.latency)} ms, transfer ${fmtDiskAcc(r.transfer)} ms, overhead ${fmtDiskAcc(i.overhead)} ms. The file: random ${fmtDiskAcc(r.randomTotal)} ms, contiguous ${fmtDiskAcc(r.sequentialTotal)} ms.`}
            >
              <Bars r={r} width={width} colours={colours} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={colours[0]!} mark="■" label="seek" />
              <LegendItem color={colours[1]!} mark="■" label="rotational latency" />
              <LegendItem color={colours[2]!} mark="■" label="transfer" />
              <LegendItem color={colours[3]!} mark="■" label="controller" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            <MonoTable
              label="Disk working"
              header={['Quantity', 'Value']}
              rows={[
                ['Capacity', `${fmtDiskBytes(r.capacity)} (${r.capacity} B)`],
                ['Bytes per track', String(i.sectors * i.bytes)],
                ['Rotation time', `${fmtDiskAcc(r.rotation)} ms`],
                ['Avg rotational latency', `${fmtDiskAcc(r.latency)} ms`],
                ['Transfer rate', `${fmtDiskAcc(r.rate / 1e6)} MB/s`],
                ['Block transfer time', `${fmtDiskAcc(r.transfer)} ms`],
                ['One random access', `${fmtDiskAcc(r.access)} ms`],
                ['File, random', `${fmtDiskAcc(r.randomTotal)} ms`],
                ['File, contiguous', `${fmtDiskAcc(r.sequentialTotal)} ms`],
              ]}
              testID="da-working"
            />
            <T variant="small" testID="da-bits">
              {`A sector address needs ${r.bits.cylinder} cylinder + ${r.bits.head} head + ${r.bits.sector} sector bits = ${r.bits.total} bits.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Rotation time = 60 / rpm seconds. On average the wanted sector is half a rotation away, so the average rotational latency is half the rotation time.'}</T>
            <T variant="small">{'A whole track passes under the head every rotation, so the transfer rate is bytes per track × rotations per second, and a block of s sectors takes s / (sectors per track) of a rotation.'}</T>
            <T variant="small">{'Seek and latency dominate small random reads. A file stored contiguously pays them once, which is why defragmenting and sequential layouts are faster.'}</T>
            <T variant="caption" tone="faint">{'Assumes the same number of sectors on every track (no zoned recording), ignores head and track switching during a contiguous read, and uses 1 MB = 10⁶ bytes for rates and binary units (KiB, MiB, GiB) for capacity.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="diskacc" />
      </Stack>
    </Screen>
  );
}
