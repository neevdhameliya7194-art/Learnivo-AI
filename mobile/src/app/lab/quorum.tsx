import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseQuorum, solveQuorum, type QuorumResult, type QuorumRow } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Majority (2, 2 of 3)', n: '3', w: '2', r: '2', p: '90', script: 'write 5, read, down 1, write 8, up 1, read' },
  { label: 'Fast but stale', n: '3', w: '1', r: '1', p: '90', script: 'write 5, read, write 8, read' },
  { label: 'Write all, read one', n: '3', w: '3', r: '1', p: '90', script: 'write 5, read, down 2, write 8, read' },
  { label: 'Five copies', n: '5', w: '3', r: '3', p: '95', script: 'write a, down 1, down 2, write b, read, up 1, up 2, down 5, read, down 4, down 3, read' },
];

const MARK = { ok: '✓', stale: 'old', failed: '✗', none: '' } as const;

/** The copies in a row: value, version, and which ones this event used. */
function Copies({ row, newest, width }: { row: QuorumRow; newest: number; width: number }) {
  const { c } = useTheme();
  const n = row.copies.length;
  const gap = 8;
  const w = Math.min(84, (width - gap * (n - 1)) / n);
  const x0 = (width - (w * n + gap * (n - 1))) / 2;
  const read = row.label === 'read';
  return (
    <Svg width={width} height={126}>
      {row.copies.map((copy, i) => {
        const x = x0 + i * (w + gap);
        const used = row.used.includes(i + 1);
        const colour = used ? (read ? c.secondary : c.accent) : c.textMuted;
        const old = copy.version < newest;
        return (
          <G key={i}>
            <SvgText x={x + w / 2} y={14} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
              {used ? (read ? 'read' : 'write') : ''}
            </SvgText>
            <Rect x={x + 1.5} y={22} width={w - 3} height={68} rx={8} fill={used ? colour : c.cardAlt} fillOpacity={used ? 0.18 : 1} stroke={colour} strokeWidth={used ? 3 : 1.5} strokeDasharray={copy.up ? undefined : '5 4'} />
            <SvgText x={x + w / 2} y={52} fontSize={17} fontWeight="700" textAnchor="middle" fill={c.text}>
              {copy.value}
            </SvgText>
            <SvgText x={x + w / 2} y={76} fontSize={12} textAnchor="middle" fill={old ? c.danger : c.text}>
              {old ? `v${copy.version} old` : `v${copy.version}`}
            </SvgText>
            {copy.up ? null : <Line x1={x + 8} y1={84} x2={x + w - 8} y2={28} stroke={c.danger} strokeWidth={2.5} />}
            <SvgText x={x + w / 2} y={108} fontSize={12} textAnchor="middle" fill={c.text}>
              {`#${i + 1}`}
            </SvgText>
            <SvgText x={x + w / 2} y={122} fontSize={11} textAnchor="middle" fill={copy.up ? c.text : c.danger}>
              {copy.up ? 'up' : 'down'}
            </SvgText>
          </G>
        );
      })}
    </Svg>
  );
}

export default function QuorumLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [repair, setRepair] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseQuorum({ ...f, repair });
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<QuorumResult>(() => solveQuorum(parseQuorum({ ...e0, repair: false }).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveQuorum(parsed.values));
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const newest = r.rows.slice(0, s.index + 1).filter((x) => x.label.startsWith('write') && x.outcome === 'ok').length;
  const field = (key: keyof typeof e0, label: string) => (
    <View style={{ flex: 1 }}>
      <Input label={label} value={f[key]} onChangeText={(v) => setF({ ...f, [key]: v })} keyboardType={key === 'script' ? 'default' : 'number-pad'} autoCapitalize="none" autoCorrect={false} testID={`qr-${key}`} />
    </View>
  );

  return (
    <Screen title="Quorum replication" subtitle="Several copies of one item: how many must answer before a read or a write counts?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`qr-example-${i}`} />
              ))}
            </Row>
            <Row gap={space.sm}>
              {field('n', 'Copies N')}
              {field('w', 'Write W')}
              {field('r', 'Read R')}
            </Row>
            {field('p', 'Chance that a copy is up (%)')}
            {field('script', 'Events: write 5, read, down 2, up 2')}
            <Row wrap gap={space.xs}>
              <Chip label={repair ? 'Read repair is on' : 'Read repair is off'} selected={repair} onPress={() => setRepair(!repair)} testID="qr-repair" />
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="qr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="qr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="smallStrong" testID="qr-event">
              {`Event: ${row.label}`}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={row.copies.map((x, i) => `Copy ${i + 1} is ${x.up ? 'up' : 'down'} with ${x.value}, version ${x.version}`).join('. ')}
            >
              <Copies row={row} newest={newest} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="W" label="written now" />
              <LegendItem color={c.secondary} mark="R" label="read now" />
              <LegendItem color={c.danger} mark="/" label="down, or an old version" />
            </Row>
            <StepControls s={s} note={`${s.index + 1}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">What the numbers promise</T>
            {r.lines.map((line, i) => (
              <T key={i} variant="small" testID="qr-line">
                {line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every event</T>
            <MonoTable label="Version held by each copy after each event" header={['Event', ...r.rows[0]!.copies.map((_, i) => `#${i + 1}`), 'Result']} rows={r.rows.map((x) => [x.label, ...x.copies.map((k) => `${k.up ? '' : '/'}v${k.version}`), MARK[x.outcome]])} testID="qr-table" />
            <T variant="caption" tone="faint">
              A slash marks a copy that is down.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'R + W > N   reads see the last write\n2W > N      no two writes at once'}
            </T>
            <T variant="small">A small W makes writes fast and hard to block, but then R must be large. Majority quorums, with W and R just over half of N, survive the most failures for both.</T>
            <T variant="small">Version numbers matter as much as the overlap: the reader gets old and new values together and must know which is newer.</T>
            <T variant="caption" tone="faint">
              Writes go to the lowest-numbered copies that are up and reads to the highest-numbered ones, the least helpful choice, so any gap shows. Events happen one at a time. Copies that miss a write stay behind until a later write or read repair reaches them. Real systems also send each write to all N copies in the background, and must deal with operations that overlap in time.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="quorum" />
      </Stack>
    </Screen>
  );
}
