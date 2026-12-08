import { useState } from 'react';
import { View } from 'react-native';
import { TCP_INFO, TCP_LIMITS, lossName, parseLosses, tcpTrace, type TcpResult, type TcpVariant } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook: 3 duplicate ACKs', v: ['8', '13', '8 dup'] },
  { label: 'Timeout in round 5', v: ['8', '10', '5 timeout'] },
  { label: 'Two losses', v: ['16', '20', '7 dup, 14 timeout'] },
  { label: 'No loss', v: ['8', '10', ''] },
] as const;
const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text.trim()) : NaN);

function trace(threshold: string, rounds: string, losses: string, variant: TcpVariant): TcpResult | { error: string } {
  const parsed = parseLosses(losses);
  if (parsed.error) return { error: parsed.error };
  return tcpTrace(whole(threshold), whole(rounds), parsed.losses!, variant);
}

export default function TcpLab() {
  const { c } = useTheme();
  const [variant, setVariant] = useState<TcpVariant>('reno');
  const [threshold, setThreshold] = useState<string>(EXAMPLES[0].v[0]);
  const [rounds, setRounds] = useState<string>(EXAMPLES[0].v[1]);
  const [losses, setLosses] = useState<string>(EXAMPLES[0].v[2]);
  const key = [variant, threshold, rounds, losses].join('|');
  const out = trace(threshold, rounds, losses, variant);
  // The last valid trace stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ r: TcpResult; key: string; variant: TcpVariant }>(() => ({ r: trace('8', '13', '8 dup', 'reno') as TcpResult, key, variant: 'reno' }));
  if (!('error' in out) && last.key !== key) setLast({ r: out, key, variant });
  const { r } = last;
  const end = r.rounds[r.rounds.length - 1]!;

  return (
    <Screen title="TCP congestion control" subtitle="Slow start, congestion avoidance and what a loss does to the window, round by round." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              <Chip label="TCP Reno" selected={variant === 'reno'} onPress={() => setVariant('reno')} testID="tcp-variant-reno" />
              <Chip label="TCP Tahoe" selected={variant === 'tahoe'} onPress={() => setVariant('tahoe')} testID="tcp-variant-tahoe" />
            </Row>
            <T variant="small" tone="muted" testID="tcp-rule">
              {TCP_INFO[variant].rule}
            </T>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={[threshold, rounds, losses].join('|') === e.v.join('|')}
                  onPress={() => {
                    setThreshold(e.v[0]);
                    setRounds(e.v[1]);
                    setLosses(e.v[2]);
                  }}
                  testID={`tcp-example-${i}`}
                />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label="Starting threshold (segments)" value={threshold} onChangeText={setThreshold} keyboardType="number-pad" testID="tcp-threshold" />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Input label={`Rounds to show (up to ${TCP_LIMITS.maxRounds})`} value={rounds} onChangeText={setRounds} keyboardType="number-pad" testID="tcp-rounds" />
              </View>
            </Row>
            <Input label="Losses: round, then timeout or dup" value={losses} onChangeText={setLosses} placeholder="e.g. 8 dup, 14 timeout" autoCorrect={false} autoCapitalize="none" testID="tcp-losses" />
            {'error' in out ? (
              <T variant="small" tone="danger" testID="tcp-error" accessibilityLiveRegion="polite">
                {out.error} Showing the last trace that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              “dup” means three duplicate ACKs. Leave the losses empty for none. The window is counted in segments (MSS) and starts at 1.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tcp-answer" accessibilityLiveRegion="polite">
              Window in round {end.round}: {end.cwnd} segment{end.cwnd === 1 ? '' : 's'}
            </T>
            <T variant="small" testID="tcp-summary">
              {TCP_INFO[last.variant].name}. Segments sent in {r.rounds.length} round{r.rounds.length === 1 ? '' : 's'}: {r.total}. Largest window: {r.maxCwnd}. Threshold at the end: {r.finalThreshold}.
            </T>
            <MonoTable
              header={['Round', ...r.rounds.map((x) => String(x.round))]}
              rows={[
                ['Window', ...r.rounds.map((x) => String(x.cwnd))],
                ['Threshold', ...r.rounds.map((x) => String(x.ssthresh))],
                ['Loss', ...r.rounds.map((x) => (x.event === 'timeout' ? 'T' : x.event === 'dup' ? 'D' : '·'))],
              ]}
              label="The congestion window and threshold in every round. In the loss row, T is a timeout and D is three duplicate ACKs"
              testID="tcp-table"
            />
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="tcp-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            {r.rounds.map((x) => (
              <View key={x.round} testID="tcp-round">
                <Row gap={space.sm} style={{ alignItems: 'center' }}>
                  <T variant="smallStrong" style={{ width: 76 }}>
                    Round {x.round}
                  </T>
                  <View style={{ flex: 1, height: 12, borderRadius: 6, backgroundColor: c.cardAlt, overflow: 'hidden' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden>
                    <View style={{ width: `${(x.cwnd / r.maxCwnd) * 100}%`, height: 12, borderRadius: 6, backgroundColor: x.phase === 'Slow start' ? c.secondary : c.accent }} />
                  </View>
                  <T variant="smallStrong" style={{ width: 28, textAlign: 'right' }}>
                    {x.cwnd}
                  </T>
                </Row>
                <T variant="small">
                  {x.phase}. {x.why}
                </T>
                {x.event ? (
                  <T variant="small" tone="danger">
                    {lossName(x.event)} detected in this round.
                  </T>
                ) : null}
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Slow start: the window doubles every round until it reaches the threshold. Congestion avoidance: from the threshold on it grows by 1 per round (additive increase).</T>
            <T variant="small">On any loss the threshold becomes half the current window (multiplicative decrease). A timeout always sends the window back to 1. After three duplicate ACKs, Tahoe also goes back to 1, but Reno continues from the new threshold.</T>
            <T variant="caption" tone="faint">
              A round is one round-trip time: the whole window is sent and acknowledged. Books differ on small points, such as whether the first window is 1 or 2 segments; check which your course uses.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tcp" />
      </Stack>
    </Screen>
  );
}
