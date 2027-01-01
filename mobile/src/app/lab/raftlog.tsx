import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseRaft, solveRaft, type RaftResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Normal work', logs: 'S1: 1 1 2 3 3\nS2: 1 1 2 3\nS3: 1 1 2 3 3\nS4: 1 1\nS5: 1 1 2', leader: 'S1', term: '3' },
  { label: 'The trap', logs: 'S1: 1 2 4\nS2: 1 2\nS3: 1 2\nS4: 1\nS5: 1 3', leader: 'S1', term: '4' },
  { label: 'Long but old', logs: 'A: 1 1 1 1 1\nB: 1 2\nC: 1 2', leader: 'B', term: '2' },
  { label: 'New leader, no new entry', logs: 'S1: 1 1 2 2\nS2: 1 1 2 2\nS3: 1 1 2 2\nS4: 1 1 2\nS5: 1', leader: 'S2', term: '5' },
];

/** One row per server; each square is an entry with its term. */
function Logs({ r, index, width }: { r: RaftResult; index: number; width: number }) {
  const { c } = useTheme();
  const { servers, leader } = r.input;
  const own = servers[leader]!.log;
  const longest = Math.max(1, ...servers.map((s) => s.log.length));
  const left = 48;
  const cell = Math.min(34, (width - left - 48) / longest);
  const rowH = 38;
  const votes = r.elections[index]!.votes;
  const h = 22 + servers.length * rowH;
  return (
    <Svg width={width} height={h + 6}>
      {Array.from({ length: longest }, (_, k) => (
        <SvgText key={k} x={left + (k + 0.5) * cell} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
          {String(k + 1)}
        </SvgText>
      ))}
      <SvgText x={width - 22} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
        vote
      </SvgText>
      {servers.map((s, i) => {
        const y = 22 + i * rowH;
        let same = 0;
        while (same < s.log.length && s.log[same] === own[same]) same++;
        return (
          <G key={s.name}>
            {i === index ? <Rect x={1} y={y} width={width - 2} height={rowH - 4} rx={6} fill={c.cardAlt} stroke={c.text} strokeWidth={1.5} /> : null}
            <SvgText x={6} y={y + 22} fontSize={13} fontWeight={i === leader ? '700' : '400'} fill={c.text}>
              {`${s.name}${i === leader ? '★' : ''}`}
            </SvgText>
            {s.log.map((t, k) => {
              const safe = k < same && k < r.commit;
              const old = !safe && k < same && k < r.onMajority;
              const tone = safe ? c.accent : old ? c.warning : c.textMuted;
              return (
                <G key={k}>
                  <Rect x={left + k * cell + 1} y={y + 4} width={cell - 2} height={26} rx={3} fill={tone} fillOpacity={safe || old ? 0.25 : 0} stroke={tone} strokeWidth={safe || old ? 2 : 1} />
                  <SvgText x={left + (k + 0.5) * cell} y={y + 22} fontSize={13} textAnchor="middle" fill={c.text}>
                    {String(t)}
                  </SvgText>
                </G>
              );
            })}
            <SvgText x={width - 22} y={y + 22} fontSize={14} fontWeight="700" textAnchor="middle" fill={c.text}>
              {votes[i]!.yes ? '✓' : '✗'}
            </SvgText>
          </G>
        );
      })}
      {r.commit ? <Line x1={left + r.commit * cell} y1={18} x2={left + r.commit * cell} y2={h} stroke={c.accent} strokeWidth={3} strokeDasharray="6,4" /> : null}
    </Svg>
  );
}

export default function RaftLab() {
  const { c } = useTheme();
  const { label: _first, ...e0 } = EXAMPLES[0]!;
  const [f, setF] = useState(e0);
  const [width, setWidth] = useState(320);
  const parsed = parseRaft(f.logs, f.leader, f.term);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [r, setR] = useState(() => solveRaft(parseRaft(e0.logs, e0.leader, e0.term).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(r.input)) setR(solveRaft(parsed.values));
  const s = useStepper(r.elections.length, JSON.stringify(r.input));
  const { servers } = r.input;
  const e = r.elections[s.index]!;

  return (
    <Screen title="Raft" subtitle="Several servers keep the same log. What is safe for ever, and who may lead next?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map(({ label, ...x }, i) => (
                <Chip key={label} label={label} selected={JSON.stringify(x) === JSON.stringify(f)} onPress={() => setF(x)} testID={`rf-example-${i}`} />
              ))}
            </Row>
            <Input label="Logs: the term of every entry, oldest first" value={f.logs} onChangeText={(logs) => setF({ ...f, logs })} multiline autoCapitalize="characters" autoCorrect={false} testID="rf-logs" />
            <Row gap={space.sm}>
              <View style={{ flex: 1 }}>
                <Input label="Leader now" value={f.leader} onChangeText={(leader) => setF({ ...f, leader })} autoCapitalize="characters" autoCorrect={false} testID="rf-leader" />
              </View>
              <View style={{ flex: 1 }}>
                <Input label="Current term" value={f.term} onChangeText={(term) => setF({ ...f, term })} keyboardType="number-pad" testID="rf-term" />
              </View>
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rf-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rf-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="rf-commit">
              {r.commitNote}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${servers.map((x) => `${x.name}: ${x.log.join(' ') || 'empty'}`).join('. ')}. ${r.commit} entries are committed.`}
            >
              <Logs r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="3" label="committed" />
              {r.onMajority > r.commit ? <LegendItem color={c.warning} mark="2" label="on a majority, not safe yet" /> : null}
              <LegendItem color={c.textMuted} mark="★" label="leader now" />
            </Row>
            <T variant="smallStrong">If an election starts now</T>
            <StepControls s={s} note={e.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{`Why vote for ${servers[s.index]!.name}, or not?`}</T>
            {e.votes.map((v) => (
              <T key={v.voter} variant="small" testID="rf-why">
                {`${v.yes ? '✓' : '✗'} ${servers[v.voter]!.name}: ${v.why}.`}
              </T>
            ))}
            <MonoTable label="Votes for every candidate" header={['Candidate', 'Votes', 'Can win']} rows={r.elections.map((x, i) => [servers[i]!.name, `${x.count} of ${servers.length}`, x.wins ? 'yes' : 'no'])} testID="rf-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">A term is a time with at most one leader. An entry carries the term in which it was made, and with its index this names it exactly.</T>
            <T variant="small">Vote rule: a newer last term wins; with the same last term, the longer log wins. Length alone does not count.</T>
            <T variant="small">Commit rule: on a majority, and made in the leader’s own term. Any two majorities share a server, so no later winner can miss a committed entry.</T>
            <T variant="small">The trap: an old entry on a majority can still be overwritten. That is why a new leader usually writes an empty entry at once.</T>
            <T variant="caption" tone="faint">
              The page shows what the leader can conclude at this moment. An earlier leader may already have committed more. 3 to 7 servers, all of them reachable and free to vote in a new term. Timeouts, split votes, messages, snapshots and changes of membership are not shown.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="raftlog" />
      </Stack>
    </Screen>
  );
}
