import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseWritePolicy, solveWritePolicy, type WpResult, type WpRow, type WriteHitPolicy, type WriteMissPolicy } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  lines: string;
  words: string;
  accesses: string;
  hit: WriteHitPolicy;
  miss: WriteMissPolicy;
}

const EXAMPLES: Example[] = [
  { label: 'Reads and writes', lines: '4', words: '4', accesses: 'R1 W1 W5 R1 W1 R9 W2 R2', hit: 'wb', miss: 'wa' },
  { label: 'One block written often', lines: '2', words: '4', accesses: 'W0 W0 W0 W0 W0 R0 R2 R0', hit: 'wb', miss: 'wa' },
  { label: 'Write-through, no allocate', lines: '4', words: '4', accesses: 'W3 W3 R3 W3 R7 W7 W7', hit: 'wt', miss: 'nwa' },
];

const HIT_CHOICES: { id: WriteHitPolicy; label: string }[] = [
  { id: 'wt', label: 'Write-through' },
  { id: 'wb', label: 'Write-back' },
];
const MISS_CHOICES: { id: WriteMissPolicy; label: string }[] = [
  { id: 'wa', label: 'Write-allocate' },
  { id: 'nwa', label: 'No-write-allocate' },
];

function Arrow({ x1, x2, y, color, label, toLeft }: { x1: number; x2: number; y: number; color: string; label: string; toLeft: boolean }) {
  const { c } = useTheme();
  const tip = toLeft ? x1 : x2;
  const d = toLeft ? 7 : -7;
  return (
    <G>
      <Line x1={x1} y1={y} x2={x2} y2={y} stroke={color} strokeWidth={2} />
      <Polygon points={`${tip},${y} ${tip + d},${y - 4} ${tip + d},${y + 4}`} fill={color} />
      <SvgText x={(x1 + x2) / 2} y={y - 4} fontSize={10} fill={c.text} textAnchor="middle">
        {label}
      </SvgText>
    </G>
  );
}

/** The cache lines after one access, the line it used, and what crossed the bus. */
function CacheDiagram({ row, width, blockWords }: { row: WpRow; width: number; blockWords: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const n = row.cache.length;
  const rh = n > 8 ? 24 : 32;
  const top = 22;
  const h = top + n * rh + 10;
  const boxL = 46;
  const boxW = Math.min(130, w * 0.32);
  const memL = w - 84;
  const gapL = boxL + boxW + 4;
  const gapR = memL - 4;
  const y0 = top + row.line * rh + rh / 2;
  const arrows: { label: string; color: string; toLeft: boolean }[] = [];
  if (row.wroteBack !== null) arrows.push({ label: `write back ${row.wroteBack} (${blockWords}w)`, color: c.warning, toLeft: false });
  if (row.fetched) arrows.push({ label: `fetch ${row.block} (${blockWords}w)`, color: c.accent, toLeft: true });
  if (row.wordWrite) arrows.push({ label: 'write 1 word', color: c.secondary, toLeft: false });
  const spread = Math.min(16, rh * 0.55);
  return (
    <Svg width={w} height={h}>
      <G>
        <SvgText x={boxL} y={14} fontSize={11} fill={c.text}>
          Cache
        </SvgText>
        <SvgText x={memL + 37} y={14} fontSize={11} fill={c.text} textAnchor="middle">
          Memory
        </SvgText>
        <Rect x={memL} y={top} width={74} height={n * rh} rx={6} fill={c.secondary} fillOpacity={0.12} stroke={c.secondary} strokeWidth={1} />
        {row.cache.map((l, i) => {
          const y = top + i * rh;
          const used = i === row.line;
          const tone = row.hit ? c.success : c.warning;
          return (
            <G key={i}>
              <SvgText x={boxL - 6} y={y + rh / 2 + 4} fontSize={11} fill={c.text} textAnchor="end">
                {`line ${i}`}
              </SvgText>
              <Rect x={boxL} y={y + 2} width={boxW} height={rh - 4} rx={4} fill={used ? tone : c.accent} fillOpacity={used ? 0.28 : l.block === null ? 0.03 : 0.1} stroke={used ? tone : c.border} strokeWidth={used ? 2 : 1} />
              <SvgText x={boxL + 8} y={y + rh / 2 + 4} fontSize={12} fill={c.text} fontWeight={used ? 'bold' : 'normal'}>
                {l.block === null ? 'empty' : `block ${l.block}`}
              </SvgText>
              {l.dirty ? (
                <G>
                  <Rect x={boxL + boxW - 24} y={y + rh / 2 - 8} width={18} height={16} rx={3} fill={c.danger} fillOpacity={0.18} stroke={c.danger} strokeWidth={1} />
                  <SvgText x={boxL + boxW - 15} y={y + rh / 2 + 4} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
                    D
                  </SvgText>
                </G>
              ) : null}
            </G>
          );
        })}
        {arrows.map((a, k) => (
          <Arrow key={a.label} x1={gapL} x2={gapR} y={Math.min(h - 4, Math.max(top + 12, y0 + (k - (arrows.length - 1) / 2) * spread * 1.6))} color={a.color} label={a.label} toLeft={a.toLeft} />
        ))}
      </G>
    </Svg>
  );
}

export default function WritePolicyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [lines, setLines] = useState(e0.lines);
  const [words, setWords] = useState(e0.words);
  const [accesses, setAccesses] = useState(e0.accesses);
  const [hit, setHit] = useState<WriteHitPolicy>(e0.hit);
  const [miss, setMiss] = useState<WriteMissPolicy>(e0.miss);
  const [width, setWidth] = useState(320);
  const parsed = parseWritePolicy(lines, words, accesses, hit, miss);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<WpResult>(() => solveWritePolicy(parseWritePolicy(e0.lines, e0.words, e0.accesses, e0.hit, e0.miss).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveWritePolicy(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;

  return (
    <Screen title="Cache write policies" subtitle="What happens to memory when the CPU writes: write-through or write-back on a hit, write-allocate or not on a miss, access by access." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={lines === e.lines && words === e.words && accesses === e.accesses && hit === e.hit && miss === e.miss}
                  onPress={() => {
                    setLines(e.lines);
                    setWords(e.words);
                    setAccesses(e.accesses);
                    setHit(e.hit);
                    setMiss(e.miss);
                  }}
                  testID={`wp-example-${i}`}
                />
              ))}
            </Row>
            <T variant="smallStrong">On a write hit</T>
            <Row wrap gap={space.xs}>
              {HIT_CHOICES.map((o) => (
                <Chip key={o.id} label={o.label} selected={hit === o.id} onPress={() => setHit(o.id)} testID={`wp-hit-${o.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">On a write miss</T>
            <Row wrap gap={space.xs}>
              {MISS_CHOICES.map((o) => (
                <Chip key={o.id} label={o.label} selected={miss === o.id} onPress={() => setMiss(o.id)} testID={`wp-miss-${o.id}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Cache lines (1 to 16)" value={lines} onChangeText={setLines} keyboardType="number-pad" testID="wp-lines" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Words per block (1 to 16)" value={words} onChangeText={setWords} keyboardType="number-pad" testID="wp-words" />
              </View>
            </Row>
            <Input label="Accesses: R or W and a block number, such as R3 W3 R7" value={accesses} onChangeText={setAccesses} autoCapitalize="characters" autoCorrect={false} testID="wp-accesses" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="wp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="wp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After access ${row.step}, ${row.op}${row.block}: ${row.cache.map((l, i) => `line ${i} ${l.block === null ? 'empty' : `block ${l.block}${l.dirty ? ' dirty' : ''}`}`).join(', ')}.`}
            >
              <CacheDiagram row={row} width={width} blockWords={r.input.blockWords} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.success} mark="■" label="Hit" />
              <LegendItem color={c.warning} mark="■" label="Miss" />
              <LegendItem color={c.danger} mark="D" label="Dirty" />
              <LegendItem color={c.accent} mark="←" label="Block fetched" />
              <LegendItem color={c.warning} mark="→" label="Block written back" />
              <LegendItem color={c.secondary} mark="→" label="Word written" />
            </Row>
            <T variant="small" tone="muted" testID="wp-traffic">
              {`So far: block fetches ${row.reads}, memory writes ${row.writes}, words over the bus ${row.words}.`}
            </T>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every access</T>
            <MonoTable
              label="Each access with the running totals"
              header={['#', 'Access', 'Line', 'Result', 'Fetches', 'Writes', 'Words']}
              rows={r.rows.map((x) => [String(x.step), `${x.op}${x.block}`, String(x.line), x.hit ? 'hit' : 'miss', String(x.reads), String(x.writes), String(x.words)])}
              testID="wp-table"
            />
            <T variant="h3">All four policies on these accesses</T>
            <MonoTable
              label="Hits and memory traffic for each pair of policies"
              header={['Policy', 'Hits', 'Fetches', 'Writes', 'Words', 'Dirty left']}
              rows={r.compare.map((x) => [x.name, String(x.hits), String(x.reads), String(x.writes), String(x.words), x.hit === 'wb' ? String(x.dirtyLeft) : '—'])}
              testID="wp-compare"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Write-through: every write goes to the cache and to memory, so memory is always up to date but every store costs bus time (a write buffer usually hides it).'}</T>
            <T variant="small">{'Write-back: a write only changes the cache and sets the dirty bit; the whole block goes to memory once, when it is replaced. Many writes to one block cost one write-back.'}</T>
            <T variant="small">{'On a write miss, write-allocate fetches the block first (usual with write-back); no-write-allocate writes the word straight to memory (usual with write-through).'}</T>
            <T variant="caption" tone="faint">
              {'A direct-mapped cache that starts empty, with each access naming a block, not a byte address. Dirty blocks still in the cache at the end are not counted until they are replaced. Write buffers, multi-level caches and coherence between cores are not modelled.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="writepol" />
      </Stack>
    </Screen>
  );
}
