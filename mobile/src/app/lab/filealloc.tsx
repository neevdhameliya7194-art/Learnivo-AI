import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Rect, Text as SvgText } from 'react-native-svg';
import { parseFileAlloc, solveFileAlloc, type FileAllocMethod, type FileAllocResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const METHODS: { id: FileAllocMethod; label: string }[] = [
  { id: 'contiguous', label: 'Contiguous' },
  { id: 'linked', label: 'Linked' },
  { id: 'indexed', label: 'Indexed' },
];

const EXAMPLES: { label: string; method: FileAllocMethod; blocks: string; used: string; files: string; query: string }[] = [
  { label: 'Fragmented disk, contiguous', method: 'contiguous', blocks: '20', used: '2 3 7 10-12 16', files: 'A:3 B:5 C:2 D:3', query: 'D 2' },
  { label: 'Same disk, linked', method: 'linked', blocks: '20', used: '2 3 7 10-12 16', files: 'A:3 B:5 C:2 D:3', query: 'B 4' },
  { label: 'Same disk, indexed', method: 'indexed', blocks: '20', used: '2 3 7 10-12 16', files: 'A:3 B:5 C:2 D:3', query: 'B 4' },
  { label: 'Empty disk, big files', method: 'contiguous', blocks: '32', used: '', files: 'A:10 B:12 C:8', query: 'C 8' },
];

/** The disk as a grid of numbered blocks, coloured by owner, with the blocks a read touches numbered. */
function DiskView({ r, step, width }: { r: FileAllocResult; step: number; width: number }) {
  const { c } = useTheme();
  const palette = [c.accent, c.secondary, c.success, c.warning, c.danger];
  const map = r.maps[step]!;
  const names = r.input.files.map((f) => f.name);
  const w = Math.min(Math.max(width, 260), 460);
  const cols = w < 340 ? 8 : 10;
  const cell = (w - 8) / cols;
  const rows = Math.ceil(map.length / cols);
  const h = rows * cell + 8;
  const final = step === r.maps.length - 1;
  const readAt = new Map(final ? r.queryPath.map((b, i) => [b, i + 1]) : []);
  const just = step > 0 ? r.placed[step - 1]! : null;
  return (
    <Svg width={w} height={h}>
      {map.map((o, b) => {
        const x = 4 + (b % cols) * cell;
        const y = 4 + Math.floor(b / cols) * cell;
        const owner = o.replace('*', '');
        const fi = names.indexOf(owner);
        const col = o === '#' ? c.border : fi >= 0 ? palette[fi % palette.length]! : c.cardAlt;
        const isIndex = o.endsWith('*');
        const isNew = just?.ok && just.name === owner;
        const read = readAt.get(b);
        return (
          <G key={`b-${b}`}>
            <Rect x={x + 1.5} y={y + 1.5} width={cell - 3} height={cell - 3} rx={5} fill={col} fillOpacity={o === '' ? 1 : o === '#' ? 0.5 : 0.3} stroke={isNew ? col : c.border} strokeWidth={isNew ? 2.5 : 1} strokeDasharray={isIndex ? '4 2' : undefined} />
            <SvgText x={x + 6} y={y + 13} fontSize={9} fill={c.text}>
              {String(b)}
            </SvgText>
            <SvgText x={x + cell / 2} y={y + cell / 2 + 9} fontSize={Math.min(14, cell * 0.36)} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {o === '#' ? '■' : o}
            </SvgText>
            {read ? (
              <G>
                <Circle cx={x + cell - 8} cy={y + 9} r={6.5} fill={c.danger} />
                <SvgText x={x + cell - 8} y={y + 12.2} fontSize={8.5} fontWeight="bold" textAnchor="middle" fill={c.bg}>
                  {String(read)}
                </SvgText>
              </G>
            ) : null}
          </G>
        );
      })}
    </Svg>
  );
}

export default function FileAllocLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [method, setMethod] = useState<FileAllocMethod>(e0.method);
  const [blocks, setBlocks] = useState(e0.blocks);
  const [used, setUsed] = useState(e0.used);
  const [files, setFiles] = useState(e0.files);
  const [query, setQuery] = useState(e0.query);
  const [width, setWidth] = useState(320);
  const parsed = parseFileAlloc(method, blocks, used, files, query);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FileAllocResult>(() => solveFileAlloc(parseFileAlloc(e0.method, e0.blocks, e0.used, e0.files, e0.query).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveFileAlloc(parsed.values));
  const r = last;
  const st = useStepper(r.maps.length, JSON.stringify(r.input));
  const note = st.index === 0 ? `The disk before any file arrives: ${r.input.used.length ? `blocks ${r.input.used.join(', ')} are already in use (■).` : 'every block is free.'}` : r.placed[st.index - 1]!.note;

  return (
    <Screen title="File allocation methods" subtitle="Store files on a small disk with contiguous, linked or indexed allocation, one file at a time, and count the disk reads to reach any block." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((x, i) => (
                <Chip
                  key={x.label}
                  label={x.label}
                  selected={method === x.method && blocks === x.blocks && used === x.used && files === x.files && query === x.query}
                  onPress={() => {
                    setMethod(x.method);
                    setBlocks(x.blocks);
                    setUsed(x.used);
                    setFiles(x.files);
                    setQuery(x.query);
                  }}
                  testID={`fa-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {METHODS.map((m) => (
                <Chip key={m.id} label={m.label} selected={method === m.id} onPress={() => setMethod(m.id)} testID={`fa-method-${m.id}`} />
              ))}
            </Row>
            <Input label="Blocks on the disk (8 to 64), numbered from 0" value={blocks} onChangeText={setBlocks} keyboardType="number-pad" testID="fa-blocks" />
            <Input label="Blocks already in use (numbers or ranges such as 10-12)" value={used} onChangeText={setUsed} autoCapitalize="none" testID="fa-used" />
            <Input label="Files in arrival order, name:size in blocks" value={files} onChangeText={setFiles} autoCapitalize="characters" autoCorrect={false} testID="fa-files" />
            <Input label="Block to read: file and block number (optional), such as B 4" value={query} onChangeText={setQuery} autoCapitalize="characters" autoCorrect={false} testID="fa-query" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fa-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="fa-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The disk, file by file</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Disk of ${r.input.blocks} blocks after ${st.index} file${st.index === 1 ? '' : 's'}: ${r.maps[st.index]!.map((o, b) => (o ? `${b} ${o === '#' ? 'in use' : o}` : null)).filter(Boolean).join(', ') || 'all free'}.`}
              style={{ alignItems: 'center' }}
            >
              <DiskView r={r} step={st.index} width={width} />
            </View>
            <StepControls s={st} note={note} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.border} mark="■" label="in use before" />
              <LegendItem color={c.accent} mark="A" label="a file's block (one colour per file)" />
              <LegendItem color={c.secondary} mark="A*" label="index block (dashed)" />
              <LegendItem color={c.danger} mark="1" label="disk reads for the block asked for (last step)" />
            </Row>
            <MonoTable
              label="Directory"
              header={['File', 'Size', 'Entry', 'Blocks']}
              rows={r.placed.map((p) => [p.name, String(p.size), p.entry, p.ok ? (r.input.method === 'linked' ? `${p.data.join('→')}→nil` : p.data.join(' ')) : 'not stored'])}
              testID="fa-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Contiguous: the directory keeps only the start and length, and block k is at start + k − 1, so sequential and direct access are fast. But files need a hole long enough (external fragmentation) and are hard to grow.'}</T>
            <T variant="small">{'Linked: any free block will do and there is no external fragmentation, but reaching block k means following k pointers, a pointer takes space in every block, and one broken pointer loses the rest of the file. FAT keeps the pointers in one table instead.'}</T>
            <T variant="small">{'Indexed: the index block gives direct access in two reads (one if the index is cached), at the cost of one whole block per file; large files need linked or multilevel index blocks, as inodes do.'}</T>
            <T variant="caption" tone="faint">{'Files arrive in the order given and are never deleted here. Linked and indexed allocation take the lowest free blocks first; contiguous uses first fit. Read counts assume nothing is cached in memory.'}</T>
          </Stack>
        </Card>
        <PractiseLink topics="filealloc" />
      </Stack>
    </Screen>
  );
}
