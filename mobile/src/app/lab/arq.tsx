import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { parseArqSim, solveArqSim, type ArqSimResult, type ArqSimRun } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Every 5th lost', frames: '10', window: '3', lost: 'every 5' },
  { label: 'Two losses in a row', frames: '6', window: '4', lost: '2, 3' },
  { label: 'Stop-and-wait', frames: '5', window: '1', lost: 'every 3' },
  { label: 'Go-Back-N never ends', frames: '8', window: '3', lost: 'every 3' },
];

/** Frames 1…N after the current transmission: acknowledged, sent and waiting, or not sent yet, with the window bracketed. */
function FrameStrip({ r, run, step, width }: { r: ArqSimResult; run: ArqSimRun; step: number; width: number }) {
  const { c } = useTheme();
  const N = r.input.frames;
  const W = r.input.window;
  const tx = run.txs[step]!;
  const base = tx.base;
  const sent = new Set(run.txs.slice(0, step + 1).map((t) => t.frame));
  const box = Math.min(30, (width - 8) / N - 3);
  const gap = 3;
  const x0 = (width - N * (box + gap) + gap) / 2;
  const y = 22;
  const X = (f: number) => x0 + (f - 1) * (box + gap);
  const winEnd = Math.min(N, base + W - 1);
  return (
    <Svg width={width} height={y + box + 26}>
      {Array.from({ length: N }, (_, i) => {
        const f = i + 1;
        const acked = f < base || (run.protocol === 'sr' && run.txs.slice(0, step + 1).some((t) => t.frame === f && !t.lost && !t.discarded));
        const inWin = f >= base && f <= winEnd;
        const hot = f === tx.frame;
        const fill = acked ? c.accent : inWin && sent.has(f) ? c.secondary : c.card;
        return (
          <G key={f}>
            <Rect x={X(f)} y={y} width={box} height={box} rx={5} fill={fill} fillOpacity={acked || (inWin && sent.has(f)) ? 0.3 : 1} stroke={hot ? (tx.lost ? c.danger : c.accent) : c.textMuted} strokeWidth={hot ? 2.5 : 1} />
            <SvgText x={X(f) + box / 2} y={y + box / 2 + 4} fontSize={box < 20 ? 9 : 11} fontWeight="700" textAnchor="middle" fill={c.text}>
              {String(f)}
            </SvgText>
          </G>
        );
      })}
      {base <= N ? (
        <G>
          <Line x1={X(base) - 2} y1={y - 6} x2={X(winEnd) + box + 2} y2={y - 6} stroke={c.accent} strokeWidth={2} />
          <Line x1={X(base) - 2} y1={y - 6} x2={X(base) - 2} y2={y + box + 4} stroke={c.accent} strokeWidth={2} />
          <Line x1={X(winEnd) + box + 2} y1={y - 6} x2={X(winEnd) + box + 2} y2={y + box + 4} stroke={c.accent} strokeWidth={2} />
          <SvgText x={Math.min(width - 40, Math.max(40, (X(base) + X(winEnd) + box) / 2))} y={y - 10} fontSize={10} textAnchor="middle" fill={c.text}>
            {`window ${base}–${winEnd}`}
          </SvgText>
        </G>
      ) : null}
      <SvgText x={width / 2} y={y + box + 20} fontSize={10} textAnchor="middle" fill={c.text}>
        {base > N ? 'All frames acknowledged' : `Next to acknowledge: frame ${base}`}
      </SvgText>
    </Svg>
  );
}

/** Every transmission as a tile: lost ones crossed out, thrown-away ones marked, the current one outlined. */
function Tiles({ run, step }: { run: ArqSimRun; step: number }) {
  const { c } = useTheme();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
      {run.txs.map((t, i) => {
        const tone = t.lost ? c.danger : t.discarded ? c.warning : t.resend ? c.secondary : c.accent;
        const label = t.lost ? 'lost' : t.discarded ? 'thrown away' : t.resend ? 'resent' : 'delivered';
        return (
          <View
            key={t.n}
            accessible
            accessibilityLabel={`Transmission ${t.n}: frame ${t.frame}, ${label}.`}
            style={{ width: 38, paddingVertical: 3, alignItems: 'center', borderRadius: radius.sm, borderWidth: i === step ? 2.5 : 1, borderStyle: i <= step ? 'solid' : 'dashed', borderColor: i === step ? c.text : i <= step ? tone : c.textMuted, backgroundColor: i <= step ? `${tone}33` : 'transparent' }}
          >
            <T variant="caption" tone="muted">
              {String(t.n)}
            </T>
            <T variant="smallStrong" style={{ textDecorationLine: t.lost ? 'line-through' : 'none' }}>
              {`${t.frame}${t.lost ? '✕' : t.discarded ? '↓' : ''}`}
            </T>
          </View>
        );
      })}
    </View>
  );
}

export default function ArqLab() {
  const { c } = useTheme();
  const [frames, setFrames] = useState(EXAMPLES[0]!.frames);
  const [win, setWin] = useState(EXAMPLES[0]!.window);
  const [lost, setLost] = useState(EXAMPLES[0]!.lost);
  const [sr, setSr] = useState(false);
  const [width, setWidth] = useState(320);
  const parsed = parseArqSim(frames, win, lost);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ArqSimResult>(() => solveArqSim(parseArqSim(EXAMPLES[0]!.frames, EXAMPLES[0]!.window, EXAMPLES[0]!.lost).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveArqSim(parsed.values));
  const r = last;
  const run = sr ? r.sr : r.gbn;
  const s = useStepper(run.txs.length, JSON.stringify([r.input, sr]));
  const tx = run.txs[s.index]!;
  const name = sr ? 'Selective Repeat' : 'Go-Back-N';

  return (
    <Screen title="Go-Back-N and Selective Repeat" subtitle="Lose some frames and watch each protocol recover, transmission by transmission." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={frames === e.frames && win === e.window && lost === e.lost}
                  onPress={() => {
                    setFrames(e.frames);
                    setWin(e.window);
                    setLost(e.lost);
                  }}
                  testID={`aq-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Frames to send (1 to 30)" value={frames} onChangeText={setFrames} keyboardType="number-pad" testID="aq-frames" />
            <Input label="Window size (1 to 15)" value={win} onChangeText={setWin} keyboardType="number-pad" testID="aq-window" />
            <Input label='Lost transmissions: a list such as 5, 9, or "every 5"' value={lost} onChangeText={setLost} autoCorrect={false} autoCapitalize="none" testID="aq-lost" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="aq-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="aq-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="aq-bits">
              {`Sequence numbers for window ${r.input.window}: Go-Back-N needs ${r.gbnBits} bit${r.gbnBits === 1 ? '' : 's'} (W ≤ 2^m − 1), Selective Repeat needs ${r.srBits} (W ≤ 2^(m−1)).`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              <Chip label="Go-Back-N" selected={!sr} onPress={() => setSr(false)} testID="aq-gbn" />
              <Chip label="Selective Repeat" selected={sr} onPress={() => setSr(true)} testID="aq-sr" />
            </Row>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`${name} after transmission ${tx.n}: ${tx.base > r.input.frames ? 'all frames acknowledged' : `the window starts at frame ${tx.base}`}.`}
            >
              <FrameStrip r={r} run={run} step={s.index} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="✓" label="Acknowledged" />
              <LegendItem color={c.secondary} mark="…" label="Sent, waiting" />
            </Row>
            <StepControls s={s} note={`Transmission ${tx.n}: ${tx.note}`} />
            <T variant="smallStrong">{`${name}: every transmission`}</T>
            <Tiles run={run} step={s.index} />
            <Row wrap gap={space.md}>
              <LegendItem color={c.danger} mark="✕" label="Lost" />
              <LegendItem color={c.warning} mark="↓" label="Thrown away" />
              <LegendItem color={c.secondary} mark="↺" label="Resent" />
            </Row>
            <T variant="small" testID="aq-total">
              {run.finished ? `${name}: ${run.total} transmissions for ${r.input.frames} frames, ${run.resent} of them resends.` : `${name} never finishes: the same state came back after ${run.total} transmissions.`}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Transmission log</T>
            <MonoTable
              label={`${name} transmissions`}
              header={['#', 'Frame', 'Result', 'Window']}
              rows={run.txs.map((t) => [String(t.n), String(t.frame), t.lost ? 'lost' : t.discarded ? 'thrown away' : t.resend ? 'resent, ok' : 'ok', t.base > r.input.frames ? 'done' : `${t.base}–${Math.min(r.input.frames, t.base + r.input.window - 1)}`])}
              testID="aq-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Go-Back-N: the receiver takes frames only in order, so a lost frame makes it throw away everything after it, and the sender resends the whole window from the lost frame. Selective Repeat: the receiver buffers out-of-order frames, so only the lost frame is resent.'}</T>
            <T variant="small">{'With Selective Repeat the total is always the number of frames plus the number of lost transmissions. With m-bit sequence numbers the window can be at most 2^m − 1 for Go-Back-N and 2^(m−1) for Selective Repeat.'}</T>
            <T variant="caption" tone="faint">
              {'A teaching model as in exam questions: ACKs are never lost and arrive at once, the sender sends while its window allows, and the oldest unacknowledged frame times out only when it cannot send. Frames are numbered 1, 2, 3… rather than modulo 2^m. Real timers run in parallel with sending.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="arqsim" />
      </Stack>
    </Screen>
  );
}
