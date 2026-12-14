import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Polygon, Rect, Text as SvgText } from 'react-native-svg';
import { parseTwoPc, siteName, solveTwoPc, type TpcFailure, type TpcResult, type TpcState } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; votes: string; failure: TpcFailure; crashed: string }[] = [
  { label: 'Everyone votes READY', votes: 'Y Y Y', failure: 'none', crashed: '2' },
  { label: 'One votes NO', votes: 'Y N Y', failure: 'none', crashed: '2' },
  { label: 'A participant crashes', votes: 'Y Y Y', failure: 'participant', crashed: '2' },
  { label: 'The coordinator crashes', votes: 'Y Y Y', failure: 'before', crashed: '2' },
];

const FAILURES: { id: TpcFailure; label: string }[] = [
  { id: 'none', label: 'Nothing fails' },
  { id: 'participant', label: 'A participant crashes before voting' },
  { id: 'before', label: 'C crashes before deciding' },
  { id: 'after', label: 'C crashes after logging the decision' },
];

const STATE_WORD: Record<TpcState, string> = {
  working: 'working',
  waiting: 'waiting',
  ready: 'ready',
  committed: 'committed',
  aborted: 'aborted',
  crashed: 'crashed',
  blocked: 'blocked',
  done: 'complete',
};

/** The coordinator above, the participants below, and the messages of one step as arrows. */
function CommitDiagram({ r, index, width }: { r: TpcResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.max(280, Math.min(width, 520));
  const n = r.input.votes.length;
  const h = 210;
  const bw = Math.min(78, (w - 16) / n - 8);
  const bh = 44;
  const step = r.steps[index]!;
  const tone = (s: TpcState) =>
    s === 'committed' ? c.success : s === 'aborted' || s === 'crashed' ? c.danger : s === 'blocked' ? c.warning : s === 'ready' ? c.secondary : s === 'done' ? (r.decision === 'commit' ? c.success : c.danger) : c.textFaint;
  const pos = (site: number): [number, number] => (site === 0 ? [w / 2, 12 + bh / 2] : [(w / n) * (site - 0.5), h - 12 - bh / 2]);
  return (
    <Svg width={w} height={h}>
      <G>
        {step.messages.map((m, k) => {
          const [fx, fy] = pos(m.from);
          const [tx, ty] = pos(m.to);
          const sy = fy + (fy < ty ? bh / 2 : -bh / 2);
          const ey = ty + (ty < fy ? bh / 2 : -bh / 2);
          const dx = tx - fx;
          const dy = ey - sy;
          const len = Math.hypot(dx, dy);
          const ux = dx / len;
          const uy = dy / len;
          const bx = tx - ux * 8;
          const by = ey - uy * 8;
          const color = m.label === 'COMMIT' ? c.success : m.label === 'ABORT' || m.label === 'NO' ? c.danger : m.label === 'READY' ? c.secondary : c.textMuted;
          // Labels sit near the participant's end so that several arrows from C do not overlap.
          const t = m.from === 0 ? 0.62 : 0.38;
          const lx = fx + dx * t;
          const ly = sy + dy * t;
          return (
            <G key={k}>
              <Line x1={fx} y1={sy} x2={bx} y2={by} stroke={color} strokeWidth={2} />
              <Polygon points={`${tx},${ey} ${bx - uy * 4},${by + ux * 4} ${bx + uy * 4},${by - ux * 4}`} fill={color} />
              <Rect x={lx - 27} y={ly - 9} width={54} height={16} rx={4} fill={c.card} fillOpacity={0.92} />
              <SvgText x={lx} y={ly + 3} fontSize={10} fontWeight="bold" fill={c.text} textAnchor="middle">
                {m.label}
              </SvgText>
            </G>
          );
        })}
        {step.states.map((s, site) => {
          const [x, y] = pos(site);
          const col = tone(s);
          return (
            <G key={site}>
              <Rect x={x - bw / 2} y={y - bh / 2} width={bw} height={bh} rx={8} fill={col} fillOpacity={0.18} stroke={col} strokeWidth={2} strokeDasharray={s === 'crashed' ? '4 3' : undefined} />
              <SvgText x={x} y={y - 3} fontSize={13} fontWeight="bold" fill={c.text} textAnchor="middle">
                {s === 'crashed' ? `${siteName(site)} ✕` : siteName(site)}
              </SvgText>
              <SvgText x={x} y={y + 13} fontSize={10} fill={c.text} textAnchor="middle">
                {STATE_WORD[s]}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function TwoPhaseCommitLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [votes, setVotes] = useState(e0.votes);
  const [failure, setFailure] = useState<TpcFailure>(e0.failure);
  const [crashed, setCrashed] = useState(e0.crashed);
  const [width, setWidth] = useState(320);
  const parsed = parseTwoPc(votes, failure, crashed);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TpcResult>(() => solveTwoPc(parseTwoPc(e0.votes, e0.failure, e0.crashed).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTwoPc(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const step = r.steps[s.index]!;
  const sites = Array.from({ length: r.input.votes.length + 1 }, (_, i) => i);
  const logSoFar = sites.map((site) => r.steps.slice(0, s.index + 1).flatMap((x) => x.logs.filter((l) => l.site === site).map((l) => l.record)));

  return (
    <Screen title="Distributed commit (2PC)" subtitle="Two-phase commit: how a coordinator makes every site commit or every site abort, and what happens when a site crashes." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={votes === e.votes && failure === e.failure && (e.failure !== 'participant' || crashed === e.crashed)}
                  onPress={() => {
                    setVotes(e.votes);
                    setFailure(e.failure);
                    setCrashed(e.crashed);
                  }}
                  testID={`tpc-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Votes of P1, P2, … (Y = READY, N = NO; 2 to 5 participants)" value={votes} onChangeText={setVotes} autoCapitalize="characters" autoCorrect={false} testID="tpc-votes" />
            <T variant="smallStrong">Failure</T>
            <Row wrap gap={space.xs}>
              {FAILURES.map((f) => (
                <Chip key={f.id} label={f.label} selected={failure === f.id} onPress={() => setFailure(f.id)} testID={`tpc-failure-${f.id}`} />
              ))}
            </Row>
            {failure === 'participant' ? <Input label="Participant that crashes (its number)" value={crashed} onChangeText={setCrashed} keyboardType="number-pad" testID="tpc-crashed" /> : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tpc-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tpc-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Step ${step.step}: ${step.states.map((x, i) => `${siteName(i)} ${STATE_WORD[x]}`).join(', ')}. Messages: ${step.messages.length ? step.messages.map((m) => `${m.label} from ${siteName(m.from)} to ${siteName(m.to)}`).join(', ') : 'none'}.`}
            >
              <CommitDiagram r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.textFaint} mark="■" label="Working or waiting" />
              <LegendItem color={c.secondary} mark="■" label="Ready" />
              <LegendItem color={c.success} mark="■" label="Committed" />
              <LegendItem color={c.danger} mark="■" label="Aborted or crashed" />
              <LegendItem color={c.warning} mark="■" label="Blocked, in doubt" />
            </Row>
            <StepControls s={s} note={`${step.step}. ${step.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Logs so far</T>
            <MonoTable label="Each site's log up to this step" header={['Site', 'Log records']} rows={sites.map((site) => [siteName(site), logSoFar[site]!.join(' ') || '—'])} testID="tpc-logs" />
            <T variant="h3">Every message</T>
            <MonoTable
              label="Every message in order"
              header={['Step', 'From', 'To', 'Message']}
              rows={r.steps.flatMap((x) => x.messages.map((m) => [String(x.step), siteName(m.from), siteName(m.to), m.label]))}
              testID="tpc-messages"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Phase 1 (voting): C sends PREPARE; a participant that can commit forces <ready T> to its log before answering READY. After that it has promised and may not change its mind.'}</T>
            <T variant="small">{'Phase 2 (decision): only if every vote is READY does C force <commit T>; that log write is the moment T commits. Any NO or a timeout means ABORT.'}</T>
            <T variant="small">{'The weakness: if C fails after the votes, READY participants are blocked, holding their locks, until C recovers. Three-phase commit and consensus protocols avoid this at a cost.'}</T>
            <T variant="caption" tone="faint">
              {'One transaction, basic 2PC (no presumed-abort or presumed-commit savings), messages never lost, and every crashed site recovers with its log intact. The termination protocol (participants asking each other) is only mentioned, not run.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="twopc" />
      </Stack>
    </Screen>
  );
}
