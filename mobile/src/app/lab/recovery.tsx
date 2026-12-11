import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRecovery, recoveryRecordText, RECOVERY_MODES, solveRecovery, type RecoveryAction, type RecoveryMode, type LogRecoveryResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; mode: RecoveryMode; log: string };
const EXAMPLES: Ex[] = [
  { label: 'Checkpoint, four transactions', mode: 'immediate', log: 'T0 start\nT0 A 1000 950\nT0 B 2000 2050\nT0 commit\nT1 start\nT1 C 700 600\ncheckpoint T1\nT1 B 2050 2100\nT1 commit\nT2 start\nT2 A 950 900\nT3 start\nT3 D 50 80\nT3 commit' },
  { label: 'Same log, deferred', mode: 'deferred', log: 'T0 start\nT0 A 1000 950\nT0 B 2000 2050\nT0 commit\nT1 start\nT1 C 700 600\ncheckpoint T1\nT1 B 2050 2100\nT1 commit\nT2 start\nT2 A 950 900\nT3 start\nT3 D 50 80\nT3 commit' },
  { label: 'Bank transfer, no checkpoint', mode: 'immediate', log: 'T1 start\nT1 A 500 400\nT1 B 300 400\nT1 commit\nT2 start\nT2 C 200 150\nT2 A 400 450' },
  { label: 'Abort and two running', mode: 'immediate', log: 'T1 start\nT1 X 10 20\nT2 start\nT2 Y 5 7\nT1 abort\ncheckpoint T2\nT3 start\nT3 X 10 30\nT2 Y 7 9\nT3 commit\nT4 start\nT4 Z 1 2' },
];

const ACTION_LABEL: Record<RecoveryAction, string> = { redo: 'Redo', undo: 'Undo', none: 'Nothing to do', ignore: 'Ignore' };

/** One row per transaction across the log: from start to commit, abort or the crash, with the checkpoint and crash marked. */
function Timeline({ r, width }: { r: LogRecoveryResult; width: number }) {
  const { c } = useTheme();
  const n = r.input.records.length;
  const rowH = 30;
  const top = 26;
  const left = 40;
  const right = 50;
  const height = top + r.txs.length * rowH + 22;
  const x = (i: number) => left + ((i + 0.5) / (n + 0.5)) * (width - left - right);
  const crashX = x(n - 0.5) + 14;
  const colour = (a: RecoveryAction) => (a === 'redo' ? c.accent : a === 'undo' ? c.danger : a === 'ignore' ? c.secondary : c.text);
  return (
    <Svg width={width} height={height}>
      <G>
        {r.checkpoint >= 0 ? (
          <G>
            <Line x1={x(r.checkpoint)} y1={14} x2={x(r.checkpoint)} y2={height - 18} stroke={c.warning} strokeWidth={2} strokeDasharray="5 4" />
            <SvgText x={x(r.checkpoint)} y={11} fontSize={10} fill={c.text} textAnchor="middle">
              checkpoint
            </SvgText>
          </G>
        ) : null}
        <Line x1={crashX} y1={14} x2={crashX} y2={height - 18} stroke={c.danger} strokeWidth={3} />
        <SvgText x={crashX + 4} y={11} fontSize={10} fill={c.text} fontWeight="bold">
          crash
        </SvgText>
        {r.txs.map((t, k) => {
          const y = top + k * rowH + rowH / 2;
          const x0 = x(t.start);
          const x1 = t.end === null ? crashX : x(t.end);
          const col = colour(t.action);
          return (
            <G key={t.tx}>
              <SvgText x={4} y={y + 4} fontSize={11} fill={c.text} fontWeight="bold">
                {t.tx}
              </SvgText>
              <Rect x={x0} y={y - 7} width={Math.max(3, x1 - x0)} height={14} rx={4} fill={col} fillOpacity={t.action === 'none' ? 0.15 : 0.28} stroke={col} strokeWidth={1.5} />
              {r.input.records.map((rec, i) =>
                rec.kind === 'update' && rec.tx === t.tx ? <Circle key={i} cx={x(i)} cy={y} r={3.5} fill={c.text} /> : null,
              )}
              {t.end !== null ? (
                <SvgText x={x1 + 4} y={y + 4} fontSize={9} fill={c.text}>
                  {t.outcome === 'committed' ? 'C' : 'A'}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <SvgText x={left} y={height - 4} fontSize={9} fill={c.text}>
          {`log records 1 to ${n} →`}
        </SvgText>
      </G>
    </Svg>
  );
}

export default function RecoveryLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [mode, setMode] = useState<RecoveryMode>(e0.mode);
  const [log, setLog] = useState(e0.log);
  const [width, setWidth] = useState(320);
  const parsed = parseRecovery(mode, log);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<LogRecoveryResult>(() => solveRecovery(parseRecovery(e0.mode, e0.log).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRecovery(parsed.values));
  const r = last;
  const fate = (i: number) => {
    const op = r.ops.find((o) => o.index === i);
    return op ? (op.kind === 'undo' ? ' ← undo' : ' ← redo') : '';
  };

  return (
    <Screen title="Log-based recovery" subtitle="After a crash, read the write-ahead log back from the last checkpoint: which transactions to redo, which to undo, and the value of every item afterwards." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mode === e.mode && log === e.log}
                  onPress={() => {
                    setMode(e.mode);
                    setLog(e.log);
                  }}
                  testID={`rc-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.xs}>
              {RECOVERY_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={mode === m.id} onPress={() => setMode(m.id)} testID={`rc-mode-${m.id}`} />
              ))}
            </Row>
            <Input
              label="Log, oldest first; the crash comes after the last line"
              value={log}
              onChangeText={setLog}
              multiline
              autoCapitalize="none"
              autoCorrect={false}
              style={{ minHeight: 160, fontFamily: 'monospace' }}
              testID="rc-log"
            />
            <T variant="caption" tone="faint">
              {'One record per line: "T1 start", "T1 A 100 50" (item A changed from 100 to 50), "T1 commit", "T1 abort", or "checkpoint T2 T3" listing the transactions running at the checkpoint.'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.txs.map((t) => (
                <T key={t.tx} variant="small" testID="rc-tx">
                  {`${t.tx}: ${ACTION_LABEL[t.action]} — ${t.reason}.`}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Transactions against the log</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Timeline of ${r.txs.length} transactions over ${r.input.records.length} log records${r.checkpoint >= 0 ? `, with a checkpoint at record ${r.checkpoint + 1}` : ''}, ending in a crash. ${r.txs.map((t) => `${t.tx} ${ACTION_LABEL[t.action].toLowerCase()}`).join(', ')}.`}
            >
              <Timeline r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Redo" />
              <LegendItem color={c.danger} mark="■" label={r.input.mode === 'immediate' ? 'Undo' : 'Undo (not used)'} />
              <LegendItem color={c.secondary} mark="■" label="Ignore" />
              <LegendItem color={c.text} mark="●" label="Update record" />
              <LegendItem color={c.warning} mark="┊" label="Checkpoint" />
              <LegendItem color={c.danger} mark="┃" label="Crash" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Recovery actions in order</T>
            {r.ops.length === 0 ? (
              <T variant="small" testID="rc-op">
                No update needs to be redone or undone.
              </T>
            ) : (
              r.ops.map((o, i) => (
                <T key={i} variant="small" testID="rc-op">
                  {`${i + 1}. ${o.text}`}
                </T>
              ))
            )}
            <T variant="smallStrong">Values after recovery</T>
            {r.finals.map((f) => (
              <T key={f.item} variant="small" testID="rc-final">
                {`${f.item} = ${f.value < 0 ? `−${-f.value}` : f.value} (${f.how})`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">The log</T>
            {r.input.records.map((rec, i) => (
              <T key={i} variant="caption" testID="rc-record" style={{ fontFamily: 'monospace' }}>
                {`${String(i + 1).padStart(2, ' ')}  ${recoveryRecordText(rec)}${fate(i)}`}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Write-ahead logging: a log record reaches stable storage before the data it describes. A checkpoint forces the log and changed pages to disk and records the running transactions, so recovery can start there.'}</T>
            <T variant="small">{'Immediate update: a transaction with a commit record after the checkpoint is redone (new values, forwards); one with no commit is undone (old values, backwards from the crash, back to its start even if that is before the checkpoint). Redo and undo are idempotent, so a crash during recovery is safe.'}</T>
            <T variant="small">{'Deferred update: nothing is written to the database until commit, so there is never anything to undo. Committed transactions are redone; the others are ignored.'}</T>
            <T variant="caption" tone="faint">
              {'The textbook model with a strict schedule (no transaction overwrites another’s uncommitted data). Undo runs before redo, as in most Indian syllabi; ARIES (LSNs, compensation log records, fuzzy checkpoints) and shadow paging are not covered. An aborted transaction is undone again, which is harmless because restoring old values is idempotent.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="recovery" />
      </Stack>
    </Screen>
  );
}
