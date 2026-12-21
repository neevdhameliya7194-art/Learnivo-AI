import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import Svg, { Circle, G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseAries, solveAries, type AriesResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Checkpoint, two losers', log: '10 T1 update P1\n20 T2 update P2\n30 T1 update P3\n40 T1 commit\n50 checkpoint\n60 T2 update P1\n70 T3 update P2\n80 T2 update P4', disk: 'P1 10, P2 0' },
  { label: 'Abort before crash', log: '10 T1 update P1\n20 T1 commit\n30 T1 end\n40 T2 update P2\n50 T2 abort', disk: 'P1 10' },
  { label: 'Pages already flushed', log: '10 T1 update A\n20 T2 update B\n30 T1 update B\n40 checkpoint\n50 T2 commit\n60 T1 update C\n70 T3 update A', disk: 'A 70, B 30' },
];

/** The log top to bottom with the three passes as arrows: analysis and redo run forward, undo runs back. */
function Passes({ r }: { r: AriesResult }) {
  const { c } = useTheme();
  const log = r.input.log;
  const rowH = 24;
  const top = 30;
  const H = top + log.length * rowH + 14;
  const W = 330;
  const colA = 190;
  const colR = 240;
  const colU = 290;
  const y = (i: number) => top + i * rowH + rowH / 2;
  const idx = (lsn: number) => log.findIndex((x) => x.lsn === lsn);
  const startA = r.checkpoint === null ? 0 : idx(r.checkpoint);
  const startR = r.redoLsn === null ? -1 : log.findIndex((x) => x.lsn >= r.redoLsn!);
  const undone = new Set(r.undo.filter((x) => x.kind === 'CLR').map((x) => x.undoes!));
  const firstUndo = undone.size ? Math.min(...undone) : null;
  const arrow = (x: number, y1: number, y2: number, tone: string) => {
    const down = y2 > y1;
    return (
      <G>
        <Line x1={x} y1={y1} x2={x} y2={y2} stroke={tone} strokeWidth={2.5} />
        <Polygon points={`${x - 5},${y2 + (down ? -8 : 8)} ${x + 5},${y2 + (down ? -8 : 8)} ${x},${y2}`} fill={tone} />
      </G>
    );
  };
  return (
    <Svg width={W} height={H}>
      {[
        { x: colA, t: 'Analysis' },
        { x: colR, t: 'Redo' },
        { x: colU, t: 'Undo' },
      ].map((h) => (
        <SvgText key={h.t} x={h.x} y={16} fontSize={10} fontWeight="700" textAnchor="middle" fill={c.text}>
          {h.t}
        </SvgText>
      ))}
      {log.map((rec, i) => {
        const loser = rec.txn !== undefined && r.losers.includes(rec.txn);
        const text = rec.kind === 'checkpoint' ? `${rec.lsn} checkpoint` : `${rec.lsn} ${rec.txn} ${rec.kind}${rec.page ? ` ${rec.page}` : ''}`;
        return (
          <G key={rec.lsn}>
            {rec.kind === 'checkpoint' ? <Rect x={2} y={y(i) - 10} width={150} height={20} rx={4} fill={c.warning} fillOpacity={0.18} /> : null}
            <SvgText x={8} y={y(i) + 4} fontSize={11} fontWeight={loser ? '700' : '400'} fill={c.text}>
              {text}
            </SvgText>
          </G>
        );
      })}
      {arrow(colA, y(startA) - 8, y(log.length - 1) + 8, c.secondary)}
      {startR >= 0 ? arrow(colR, y(startR) - 8, y(log.length - 1) + 8, c.accent) : null}
      {firstUndo !== null ? arrow(colU, y(log.length - 1) + 8, y(idx(firstUndo)) - 8, c.danger) : null}
      {r.redo.map((x) => (
        <Circle key={`r${x.lsn}`} cx={colR} cy={y(idx(x.lsn))} r={5} fill={x.redone ? c.accent : c.card} stroke={c.accent} strokeWidth={2} />
      ))}
      {[...undone].map((l) => (
        <Circle key={`u${l}`} cx={colU} cy={y(idx(l))} r={5} fill={c.danger} stroke={c.danger} strokeWidth={2} />
      ))}
    </Svg>
  );
}

export default function AriesLab() {
  const { c } = useTheme();
  const [log, setLog] = useState(EXAMPLES[0]!.log);
  const [disk, setDisk] = useState(EXAMPLES[0]!.disk);
  const parsed = parseAries(log, disk);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<AriesResult>(() => solveAries(parseAries(EXAMPLES[0]!.log, EXAMPLES[0]!.disk).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveAries(parsed.values));
  const r = last;
  const txnRows = (xs: AriesResult['txns']) => (xs.length ? xs.map((x) => [x.txn, String(x.lastLsn), x.status]) : [['—', '—', 'empty']]);
  const dptRows = (xs: AriesResult['dirty']) => (xs.length ? xs.map((x) => [x.page, String(x.recLsn)]) : [['—', 'empty']]);

  return (
    <Screen title="ARIES recovery" subtitle="Recover a database after a crash in three passes: analysis rebuilds the tables, redo repeats history, undo rolls back the losers with compensation records." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={log === e.log && disk === e.disk}
                  onPress={() => {
                    setLog(e.log);
                    setDisk(e.disk);
                  }}
                  testID={`ar-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Log, one record per line: LSN T1 update P1, LSN T1 commit / abort / end, or LSN checkpoint" value={log} onChangeText={setLog} multiline autoCapitalize="characters" autoCorrect={false} style={{ minHeight: 150 }} testID="ar-log" />
            <Input label="pageLSN on disk at the crash (pages not listed: 0)" value={disk} onChangeText={setDisk} autoCapitalize="characters" autoCorrect={false} testID="ar-disk" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ar-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ar-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <ScrollView horizontal focusable>
              <View
                accessible
                accessibilityRole="image"
                accessibilityLabel={`The log with the three passes. Analysis from ${r.checkpoint === null ? 'the start' : `LSN ${r.checkpoint}`}; redo from ${r.redoLsn ?? 'nowhere'}; undo back to ${r.undo.find((x) => x.kind === 'CLR') ? Math.min(...r.undo.filter((x) => x.kind === 'CLR').map((x) => x.undoes!)) : 'nowhere'}.`}
              >
                <Passes r={r} />
              </View>
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.secondary} mark="↓" label="Analysis, from the checkpoint" />
              <LegendItem color={c.accent} mark="●" label="Redone (hollow: skipped)" />
              <LegendItem color={c.danger} mark="↑" label="Undone by a CLR" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">1. Analysis</T>
            {r.analysis.map((a, i) => (
              <T key={i} variant="small" testID={`ar-analysis-${i}`}>
                {`${a.lsn}: ${a.note}`}
              </T>
            ))}
            <Row wrap gap={space.md}>
              <View>
                <T variant="smallStrong">Transaction table</T>
                <MonoTable label="Transaction table after analysis" header={['Txn', 'lastLSN', 'Status']} rows={txnRows(r.txns)} testID="ar-tt" />
              </View>
              <View>
                <T variant="smallStrong">Dirty page table</T>
                <MonoTable label="Dirty page table after analysis" header={['Page', 'recLSN']} rows={dptRows(r.dirty)} testID="ar-dpt" />
              </View>
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.redoLsn === null ? '2. Redo: nothing is dirty' : `2. Redo from LSN ${r.redoLsn}`}</T>
            {r.redo.map((x, i) => (
              <T key={x.lsn} variant="small" tone={x.redone ? undefined : 'muted'} testID={`ar-redo-${i}`}>
                {`${x.lsn} ${x.txn} ${x.page}: ${x.redone ? 'redo' : 'skip'}. ${x.reason}`}
              </T>
            ))}
            <T variant="h3">3. Undo</T>
            <MonoTable
              label="Records written by the undo pass"
              header={['LSN', 'Record', 'Txn', 'Undoes', 'Page', 'undoNextLSN']}
              rows={r.undo.length ? r.undo.map((x) => [String(x.lsn), x.kind, x.txn, x.undoes ? String(x.undoes) : '', x.page ?? '', x.kind === 'CLR' ? (x.undoNext ? String(x.undoNext) : 'none') : '']) : [['—', 'none', '', '', '', '']]}
              testID="ar-undo"
            />
            <MonoTable label="pageLSN of every page" header={['Page', 'On disk', 'After recovery']} rows={r.pages.map((p) => [p.page, String(p.before), String(p.after)])} testID="ar-pages" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Analysis finds the losers (no commit) and the dirty pages; redo starts at the smallest recLSN, not at the checkpoint. Redo repeats history for every transaction, losers included, so undo can work on a database that looks exactly as it did at the crash.'}</T>
            <T variant="small">{'An update is skipped in redo when its page is not dirty, its LSN is below the recLSN, or the page on disk already has pageLSN ≥ LSN. Undo goes in descending LSN order across all losers; each CLR records undoNextLSN, so a crash during undo never undoes anything twice.'}</T>
            <T variant="caption" tone="faint">
              {'Simplified: the checkpoint is a single record holding both tables, an abort record means rollback had not started yet, logs here hold no CLRs from before the crash, and new records continue in steps of 10. Real ARIES also reads pages to compare pageLSN and logs before-images for undo.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="aries" />
      </Stack>
    </Screen>
  );
}
