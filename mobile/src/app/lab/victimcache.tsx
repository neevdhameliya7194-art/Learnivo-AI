import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { VICTIM_EXAMPLES, fmtVictim, parseVictim, solveVictim, type VictimFields, type VictimKind, type VictimResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const KIND: Record<VictimKind, string> = { hit: 'hit', victim: 'victim hit', miss: 'memory' };

/** The main cache on the left and the victim cache on the right after one access. */
function Caches({ r, at }: { r: VictimResult; at: number }) {
  const { c } = useTheme();
  const row = r.rows[at]!;
  const color = { hit: c.success, victim: c.secondary, miss: c.warning }[row.kind];
  const Y = (i: number) => 30 + i * 28;
  const tall = Math.max(r.input.lines, r.input.entries, 1);
  return (
    <Svg width={300} height={Y(tall) + 4}>
      <G>
        <SvgText x={86} y={18} fontSize={12} textAnchor="middle" fill={c.text}>
          main cache
        </SvgText>
        <SvgText x={236} y={18} fontSize={12} textAnchor="middle" fill={c.text}>
          {r.input.entries ? 'victim cache' : 'no victim cache'}
        </SvgText>
        {row.main.map((b, i) => (
          <G key={i}>
            <SvgText x={34} y={Y(i) + 17} fontSize={12} textAnchor="end" fill={c.text}>
              {`${i}`}
            </SvgText>
            <Rect x={42} y={Y(i)} width={88} height={24} rx={4} fill={i === row.line ? color : c.cardAlt} fillOpacity={i === row.line ? 0.25 : 1} stroke={i === row.line ? color : c.border} strokeWidth={i === row.line ? 2.4 : 1.2} />
            <SvgText x={86} y={Y(i) + 17} fontSize={13} textAnchor="middle" fill={c.text}>
              {b === null ? '–' : String(b)}
            </SvgText>
          </G>
        ))}
        {row.kind === 'victim' ? <Line x1={134} x2={188} y1={Y(row.line) + 12} y2={Y(row.buffer.length - 1) + 12} stroke={c.secondary} strokeWidth={2.4} strokeDasharray="5 3" /> : null}
        {Array.from({ length: r.input.entries }, (_, i) => (
          <G key={i}>
            <Rect x={192} y={Y(i)} width={88} height={24} rx={4} fill={c.cardAlt} stroke={row.kind === 'victim' && i === row.buffer.length - 1 ? c.secondary : c.border} strokeWidth={row.kind === 'victim' && i === row.buffer.length - 1 ? 2.4 : 1.2} />
            <SvgText x={236} y={Y(i) + 17} fontSize={13} textAnchor="middle" fill={c.text}>
              {row.buffer[i] === undefined ? '–' : String(row.buffer[i])}
            </SvgText>
          </G>
        ))}
      </G>
    </Svg>
  );
}

const START = VICTIM_EXAMPLES[0]!.fields;

export default function VictimCacheLab() {
  const { c } = useTheme();
  const [t, setT] = useState<VictimFields>(START);
  const parsed = parseVictim(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<VictimResult>(() => solveVictim(parseVictim(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveVictim(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const f = fmtVictim;
  const n = r.input.refs.length;

  return (
    <Screen title="Victim cache" subtitle="A few blocks that were just thrown out get one more chance." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {VICTIM_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(e.fields) === JSON.stringify(t)} onPress={() => setT(e.fields)} testID={`vic-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Main cache lines (2, 4, 8)" value={t.lines} onChangeText={(v) => setT({ ...t, lines: v })} keyboardType="number-pad" testID="vic-lines" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Victim blocks (0 to 4)" value={t.entries} onChangeText={(v) => setT({ ...t, entries: v })} keyboardType="number-pad" testID="vic-entries" />
              </View>
              <View style={{ flexBasis: 130, flexGrow: 1 }}>
                <Input label="Miss penalty (cycles)" value={t.penalty} onChangeText={(v) => setT({ ...t, penalty: v })} keyboardType="number-pad" testID="vic-penalty" />
              </View>
            </Row>
            <Input label="Block numbers the program uses, in order" value={t.refs} onChangeText={(v) => setT({ ...t, refs: v })} autoCorrect={false} testID="vic-refs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="vic-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.xs}>
            <T variant="h3" testID="vic-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="vic-time">{`Mean time for one access: ${f(r.time)} cycles. Without the victim cache: ${f(r.plainTime)}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`After access ${row.step}: block ${row.block}`}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Main cache: ${row.main.map((b, i) => `line ${i} ${b === null ? 'empty' : b}`).join(', ')}. Victim cache: ${row.buffer.join(', ') || 'empty'}.`} style={{ alignItems: 'center' }}>
              <Caches r={r} at={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.success} mark="▮" label="hit" />
              <LegendItem color={c.secondary} mark="▮" label="swapped with the victim cache" />
              <LegendItem color={c.warning} mark="▮" label="from memory" />
            </Row>
            <StepControls s={s} note={row.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every access</T>
            <MonoTable label="Result of each access" header={['#', 'Block', 'Line', 'Found in', 'Victim cache']} rows={r.rows.map((x) => [String(x.step), String(x.block), String(x.line), KIND[x.kind], x.buffer.join(' ') || '–'])} testID="vic-table" />
            <T variant="small" testID="vic-work">{`Time: 1 + (${r.victimHits} × 1 + ${r.misses} × ${r.input.penalty}) ÷ ${n} = ${f(r.time)} cycles.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'In a direct-mapped cache each block has only one possible line. Two busy blocks with the same line keep throwing each other out. These are conflict misses.'}</T>
            <T variant="small">{'A victim cache is fully associative, so any block fits anywhere in it. It is small enough to search all at once. The main cache stays simple and fast.'}</T>
            <T variant="small">{'It cannot help when too many blocks share one line, or when each block is used only once.'}</T>
            <T variant="caption" tone="faint">
              {'Here a hit takes 1 cycle, a swap 1 more, and the oldest block leaves the victim cache first. Reads only. Both caches start empty. Real designs differ in these times.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="victimcache" />
      </Stack>
    </Screen>
  );
}
