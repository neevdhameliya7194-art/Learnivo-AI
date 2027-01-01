import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { TOKENRING_EXAMPLES, TOKEN_RULES, fmtTokenRing, parseTokenRing, solveTokenRing, type TokenRingFields, type TokenRingResult, type TokenRound, type TokenRule } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const NAMES: Record<TokenRule, string> = { early: 'Early release', header: 'Header back', delayed: 'Delayed release' };
const RULE_TEXT: Record<TokenRule, string> = {
  early: 'The token goes on as soon as the last bit is sent.',
  header: 'The token goes on when the front of the frame has come back, and all of it is sent (IEEE 802.5).',
  delayed: 'The token goes on when the last bit of the frame has come back.',
};

/** The stations on a circle. The one with the token is filled; those with a frame have a ring in the frame colour. */
function Ring({ r, holder }: { r: TokenRingResult; holder: number }) {
  const { c } = useTheme();
  const n = r.input.stations;
  return (
    <Svg width={260} height={236}>
      <G>
        <Circle cx={130} cy={118} r={88} fill="none" stroke={c.textMuted} strokeWidth={2} />
        {Array.from({ length: n }, (_, i) => {
          const a = (2 * Math.PI * i) / n - Math.PI / 2;
          const [x, y] = [130 + 88 * Math.cos(a), 118 + 88 * Math.sin(a)];
          const on = i + 1 === holder;
          return (
            <G key={i}>
              <Circle cx={x} cy={y} r={17} fill={on ? c.accent : c.card} stroke={r.input.busy.includes(i + 1) ? c.warning : c.textMuted} strokeWidth={r.input.busy.includes(i + 1) ? 4 : 1.5} />
              <SvgText x={x} y={y + 5} fontSize={14} fontWeight="700" textAnchor="middle" fill={on ? c.accentText : c.text}>
                {i + 1}
              </SvgText>
            </G>
          );
        })}
        <SvgText x={130} y={114} fontSize={13} textAnchor="middle" fill={c.text}>
          {`token at ${holder}`}
        </SvgText>
        <SvgText x={130} y={132} fontSize={12} textAnchor="middle" fill={c.textMuted}>
          {`${fmtTokenRing(r.ringBits)} bits long`}
        </SvgText>
      </G>
    </Svg>
  );
}

/** One round as a time line: a lane for each station that sends. */
function Timeline({ round, focus }: { round: TokenRound; focus: number }) {
  const { c } = useTheme();
  const X = (t: number) => 32 + (t / round.cycle) * 260;
  const base = 8 + round.turns.length * 22;
  return (
    <Svg width={300} height={base + 26}>
      <G>
        {round.turns.map((t, i) => (
          <G key={t.station}>
            <SvgText x={4} y={22 + i * 22} fontSize={12} fontWeight={i === focus ? '700' : '400'} fill={c.text}>
              {`S${t.station}`}
            </SvgText>
            <Rect x={X(t.gets)} y={10 + i * 22} width={Math.max(1.5, X(t.sent) - X(t.gets))} height={15} fill={c.accent} />
            {t.frees > t.sent ? <Rect x={X(t.sent)} y={10 + i * 22} width={Math.max(1, X(t.frees) - X(t.sent))} height={15} fill={c.warning} fillOpacity={0.35} stroke={c.warning} strokeWidth={1} /> : null}
          </G>
        ))}
        <Line x1={32} x2={292} y1={base + 4} y2={base + 4} stroke={c.textMuted} strokeWidth={1} />
        <SvgText x={32} y={base + 19} fontSize={11} fill={c.text}>
          0
        </SvgText>
        <SvgText x={292} y={base + 19} fontSize={11} textAnchor="end" fill={c.text}>
          {`${fmtTokenRing(round.cycle)} µs`}
        </SvgText>
      </G>
    </Svg>
  );
}

const START = TOKENRING_EXAMPLES[0]!.fields;
const FIELDS: { key: keyof TokenRingFields; label: string }[] = [
  { key: 'stations', label: 'Stations (2 to 12)' },
  { key: 'km', label: 'Cable (km)' },
  { key: 'rate', label: 'Bit rate (Mbps)' },
  { key: 'frame', label: 'Frame (bits)' },
  { key: 'hold', label: 'Bits held by a station' },
];

export default function TokenRingLab() {
  const { c } = useTheme();
  const [t, setT] = useState<TokenRingFields>(START);
  const [rule, setRule] = useState<TokenRule>('early');
  const parsed = parseTokenRing(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<TokenRingResult>(() => solveTokenRing(parseTokenRing(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveTokenRing(parsed.values));
  const r = last;
  const f = fmtTokenRing;
  const round = r.rounds[rule];
  const s = useStepper(round.turns.length, `${rule}${JSON.stringify(r.input)}`);
  const turn = round.turns[s.index]!;
  const idle = turn.frees - turn.sent;
  const note = `Station ${turn.station} gets the token at ${f(turn.gets)} µs and sends until ${f(turn.sent)} µs. ${idle > 1e-9 ? `It keeps the token ${f(idle)} µs longer, until ${f(turn.frees)} µs.` : 'It lets the token go at once.'}`;

  return (
    <Screen title="Token ring" subtitle="One token goes round. Only the station that holds it may send." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {TOKENRING_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`tkr-example-${i}`} />
              ))}
            </Row>
            <Input label="Stations with a frame to send (or all)" value={t.busy} onChangeText={(v) => setT({ ...t, busy: v })} autoCapitalize="none" autoCorrect={false} testID="tkr-busy" />
            <Row wrap gap={space.sm}>
              {FIELDS.map(({ key, label }) => (
                <View key={key} style={{ flexBasis: 130, flexGrow: 1 }}>
                  <Input label={label} value={t[key]} onChangeText={(v) => setT({ ...t, [key]: v })} keyboardType="decimal-pad" testID={`tkr-${key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="tkr-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tkr-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="tkr-latency">
              {`Ring latency Tp = ${f(r.cable)} µs in the cable + ${f(r.stationDelay)} µs in the stations = ${f(r.latency)} µs, or ${f(r.ringBits)} bits. Sending one frame takes Tt = ${f(r.send)} µs, so a = Tp ÷ Tt = ${f(r.a)}.`}
            </T>
            <T variant="small" testID="tkr-fits">
              {r.ringBits < r.input.frame ? 'A frame is longer than the ring: its front is back before its end has left.' : 'A whole frame fits on the ring, so a sender finishes before the front comes back.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">One round of the token</T>
            <Row wrap gap={space.xs}>
              {TOKEN_RULES.map((k) => (
                <Chip key={k} label={NAMES[k]} selected={rule === k} onPress={() => setRule(k)} testID={`tkr-rule-${k}`} />
              ))}
            </Row>
            <T variant="small">{RULE_TEXT[rule]}</T>
            <View accessible accessibilityRole="image" accessibilityLabel={`Ring of ${r.input.stations} stations. Station ${turn.station} holds the token.`} style={{ alignItems: 'center' }}>
              <Ring r={r} holder={turn.station} />
            </View>
            <StepControls s={s} note={note} />
            <View accessible accessibilityRole="image" accessibilityLabel={`Time line of one round, ${f(round.cycle)} microseconds, with ${round.turns.length} turns.`} style={{ alignItems: 'center' }}>
              <Timeline round={round} focus={s.index} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="■" label="sending, or holding the token" />
              <LegendItem color={c.warning} mark="□" label="waiting with the token, or a frame to send" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The three rules</T>
            <MonoTable label="One round under each rule" header={['Release', 'Round µs', 'Busy %', 'Mbps']} rows={TOKEN_RULES.map((k) => [NAMES[k].split(' ')[0]!, f(r.rounds[k].cycle), f(r.rounds[k].efficiency * 100), f(r.rounds[k].throughput)])} testID="tkr-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'all N stations send, a = Tp / Tt\nearly:   1 / (1 + a/N)\ndelayed: 1 / (1 + (N+1)a/N)'}
            </T>
            <T variant="small">{'No collisions, and a longest possible wait for each station: at most one turn from every other station and one trip round the ring. Ethernet with collisions cannot promise that.'}</T>
            <T variant="small">{'The price: with one sender, the token still has to go all the way round before every frame.'}</T>
            <T variant="caption" tone="faint">
              {'One frame a turn, stations spaced evenly, signals at 200 m per µs. The token’s own length, lost tokens, priorities and the monitor station are left out.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="tokenring" />
      </Stack>
    </Screen>
  );
}
