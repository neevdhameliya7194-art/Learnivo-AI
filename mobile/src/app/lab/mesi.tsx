import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { MESI_EXAMPLES, mesiStateName, parseMesi, solveMesi, type MesiResult, type MesiRow, type MesiState } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Palette = ReturnType<typeof useTheme>['c'];
const stateColor = (c: Palette, s: MesiState) => (s === 'M' ? c.danger : s === 'E' ? c.secondary : s === 'S' ? c.accent : c.border);

/** The caches side by side above the bus and memory, with the current access and bus transaction. */
function Bus({ r, row, width }: { r: MesiResult; row: MesiRow; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 520);
  const n = r.input.cores;
  const gap = 8;
  const bw = (w - gap * (n + 1)) / n;
  const top = 26;
  const bh = 64;
  const busY = top + bh + 34;
  const memY = busY + 30;
  const h = memY + 52;
  const x0 = (i: number) => gap + i * (bw + gap);
  const actor = row.op.p - 1;
  const busColor = row.bus === 'BusRd' ? c.accent : row.bus ? c.danger : c.border;
  const memStale = row.after.includes('M');
  return (
    <Svg width={w} height={h}>
      {row.after.map((s, i) => {
        const x = x0(i);
        const cx = x + bw / 2;
        const col = stateColor(c, s);
        const active = i === actor;
        const flushed = row.flushedBy === i + 1;
        const lost = row.invalidated.includes(i + 1);
        return (
          <G key={i}>
            <SvgText x={cx} y={14} fontSize={10} fontWeight={active ? 'bold' : 'normal'} textAnchor="middle" fill={c.text}>
              {active ? `P${i + 1} ${row.op.kind === 'R' ? 'reads' : 'writes'}` : `P${i + 1}`}
            </SvgText>
            <Rect x={x} y={top} width={bw} height={bh} rx={6} fill={s === 'I' ? c.cardAlt : col} fillOpacity={s === 'I' ? 1 : 0.2} stroke={active ? c.text : col} strokeWidth={active ? 2.5 : 1.5} />
            <SvgText x={cx} y={top + 30} fontSize={22} fontWeight="bold" textAnchor="middle" fill={c.text}>
              {s}
            </SvgText>
            <SvgText x={cx} y={top + 47} fontSize={9} textAnchor="middle" fill={c.text}>
              {mesiStateName(s)}
            </SvgText>
            <SvgText x={cx} y={top + 59} fontSize={9} textAnchor="middle" fill={c.text}>
              {row.versions[i] === null ? (row.before[i] === 'I' ? 'no copy' : 'copy dropped') : `data v${row.versions[i]}`}
            </SvgText>
            <Line x1={cx} y1={top + bh} x2={cx} y2={busY} stroke={flushed || lost || active ? busColor : c.border} strokeWidth={flushed || active ? 2.5 : 1.5} strokeDasharray={lost ? '4 3' : undefined} />
            {flushed ? (
              <SvgText x={cx + 4} y={busY - 6} fontSize={9} fill={c.text}>
                flush
              </SvgText>
            ) : null}
            {lost ? (
              <SvgText x={cx + 4} y={busY - 6} fontSize={9} fill={c.text}>
                invalidate
              </SvgText>
            ) : null}
          </G>
        );
      })}
      <Rect x={gap} y={busY - 3} width={w - 2 * gap} height={6} rx={3} fill={busColor} fillOpacity={row.bus ? 0.8 : 0.5} />
      <Rect x={w / 2 - 60} y={busY + 7} width={120} height={16} rx={4} fill={c.card} />
      <SvgText x={w / 2} y={busY + 19} fontSize={10} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {row.bus ? `Bus: ${row.bus}` : 'Bus: idle (hit)'}
      </SvgText>
      <Line x1={w / 2} y1={busY + 3} x2={w / 2} y2={busY + 7} stroke={busColor} strokeWidth={2} />
      <Rect x={w / 2 - 80} y={memY} width={160} height={40} rx={6} fill={memStale ? c.danger : c.secondary} fillOpacity={0.12} stroke={memStale ? c.danger : c.secondary} strokeWidth={1.5} />
      <SvgText x={w / 2} y={memY + 17} fontSize={11} fontWeight="bold" textAnchor="middle" fill={c.text}>
        {`Memory: v${row.memVersion}`}
      </SvgText>
      <SvgText x={w / 2} y={memY + 32} fontSize={9} textAnchor="middle" fill={c.text}>
        {memStale ? 'stale (a cache holds M)' : 'up to date'}
      </SvgText>
      {row.flushedBy !== null ? <Polygon points={`${w / 2 - 6},${memY - 6} ${w / 2 + 6},${memY - 6} ${w / 2},${memY}`} fill={c.danger} /> : null}
    </Svg>
  );
}

type Form = { protocol: string; cores: string; ops: string };
const fromExample = (i: number): Form => {
  const e = MESI_EXAMPLES[i]!;
  return { protocol: e.protocol, cores: e.cores, ops: e.ops };
};
const first = fromExample(0);
const solve = (f: Form) => {
  const p = parseMesi(f.protocol, f.cores, f.ops);
  return p.values ? { r: solveMesi(p.values) } : { error: p.error };
};

export default function MesiLab() {
  const { c } = useTheme();
  const [form, setForm] = useState<Form>(first);
  const [width, setWidth] = useState(320);
  const now = solve(form);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<MesiResult>(() => solve(first).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const set = (k: keyof Form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));
  const other = r.input.protocol === 'mesi' ? 'MSI' : 'MESI';
  const procs = Array.from({ length: r.input.cores }, (_, i) => `P${i + 1}`);

  return (
    <Screen title="MESI cache coherence" subtitle="Several processors cache the same memory block: follow each read and write, the bus transaction it causes, and the M, E, S or I state of every copy." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {MESI_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(form) === JSON.stringify(fromExample(i))} onPress={() => setForm(fromExample(i))} testID={`mesi-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              <Chip label="MESI" selected={form.protocol === 'mesi'} onPress={() => setForm((f) => ({ ...f, protocol: 'mesi' }))} testID="mesi-mesi" />
              <Chip label="MSI" selected={form.protocol === 'msi'} onPress={() => setForm((f) => ({ ...f, protocol: 'msi' }))} testID="mesi-msi" />
            </Row>
            <Input label="Processors (2 to 4)" value={form.cores} onChangeText={set('cores')} keyboardType="number-pad" testID="mesi-cores" />
            <Input label="Accesses in order: R or W and the processor, such as R1 W2" value={form.ops} onChangeText={set('ops')} autoCapitalize="characters" autoCorrect={false} testID="mesi-ops" />
            {now.error ? (
              <T variant="small" tone="danger" testID="mesi-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="mesi-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="mesi-compare">
              {`${other} would need ${r.otherBusTotal} bus ${r.otherBusTotal === 1 ? 'transaction' : 'transactions'} for the same accesses.`}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`After access ${row.step}, ${row.op.kind}${row.op.p}: ${row.after.map((x, i) => `P${i + 1} ${mesiStateName(x)}`).join(', ')}. Bus: ${row.bus ?? 'idle'}. Memory holds version ${row.memVersion}.`}
            >
              <Bus r={r} row={row} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="■" label="M: dirty, only copy" />
              <LegendItem color={c.secondary} mark="■" label="E: clean, only copy" />
              <LegendItem color={c.accent} mark="■" label="S: clean, may be shared" />
              <LegendItem color={c.textFaint} mark="□" label="I: invalid" />
            </Row>
            <T variant="smallStrong" testID="mesi-states">
              {`States: ${row.after.map((x, i) => `P${i + 1} ${x}`).join(', ')}`}
            </T>
            <StepControls s={s} note={`${row.step}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every access</T>
            <MonoTable
              label="States after each access"
              header={['#', 'Access', ...procs, 'Bus', 'Memory']}
              rows={r.rows.map((x) => [String(x.step), `${x.op.kind}${x.op.p}`, ...x.after, x.bus ?? '—', `v${x.memVersion}${x.after.includes('M') ? ' (stale)' : ''}`])}
              testID="mesi-table"
            />
            <T variant="small" testID="mesi-counts">
              {`BusRd ${r.busRd}, BusRdX ${r.busRdX}, BusUpgr ${r.busUpgr}: ${r.busTotal} in all.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'read  in I → BusRd  → E (no other copy) or S\nwrite in I → BusRdX → M, others → I\nwrite in S → BusUpgr → M, others → I\nwrite in E → M silently (no bus)\nsnoop BusRd in M → flush, → S;  in E → S\nsnoop BusRdX/BusUpgr → I (flush first if M)'}
            </T>
            <T variant="small">{'Coherence means every processor sees the latest write. Snooping caches watch the shared bus and invalidate their own copy when another processor writes (write-invalidate).'}</T>
            <T variant="small">{'The E state is what MESI adds to MSI: a block read by only one processor can later be written without any bus transaction. MOESI (AMD) adds O, Owned, so a dirty block can be shared without writing it back.'}</T>
            <T variant="caption" tone="faint">
              {'One memory block, no evictions and no cache-to-cache transfer of clean blocks (data comes from memory unless a cache holds it in M). Each access finishes before the next. Real processors also use directories, write buffers and more states.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="mesi" />
      </Stack>
    </Screen>
  );
}
