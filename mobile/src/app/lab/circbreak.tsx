import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { BREAKER_EXAMPLES, parseBreaker, solveBreaker, type BreakerResult, type BreakerRow } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { pattern: string; limit: string; rest: string; trials: string; timeout: string };

const MARK: Record<BreakerRow['result'], string> = { ok: '✓', failed: '✗', refused: '–' };
const LETTER: Record<BreakerRow['state'], string> = { closed: 'C', open: 'O', 'half-open': 'H' };
const PER_LINE = 10;

/** Ten seconds to a line: the service, the breaker and the call. */
function Timeline({ r, index, width }: { r: BreakerResult; index: number; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const L = 50;
  const cell = (w - L - 4) / PER_LINE;
  const [row, block] = [22, 92];
  const lines = Math.ceil(r.rows.length / PER_LINE);
  const tint = { closed: c.accent, open: c.danger, 'half-open': c.warning } as const;
  return (
    <Svg width={w} height={lines * block}>
      {Array.from({ length: lines }, (_, l) => (
        <G key={l}>
          {['service', 'breaker', 'call'].map((name, i) => (
            <SvgText key={name} x={2} y={l * block + 16 + i * row + 15} fontSize={11} fill={c.text}>
              {name}
            </SvgText>
          ))}
          {r.rows.slice(l * PER_LINE, (l + 1) * PER_LINE).map((x, i) => {
            const [px, py] = [L + i * cell, l * block + 16];
            const seen = x.t <= index;
            const boxes = [
              { text: x.up ? 'U' : 'D', color: x.up ? c.accent : c.danger },
              { text: seen ? LETTER[x.state] : '', color: tint[x.state] },
              { text: seen ? MARK[x.result] : '', color: x.result === 'ok' ? c.accent : x.result === 'failed' ? c.danger : c.textMuted },
            ];
            return (
              <G key={x.t}>
                <SvgText x={px + cell / 2} y={py - 4} fontSize={11} fontWeight={x.t === index ? '700' : '400'} textAnchor="middle" fill={x.t === index ? c.text : c.textMuted}>
                  {String(x.t)}
                </SvgText>
                {boxes.map((b, k) => (
                  <G key={k}>
                    <Rect x={px + 1} y={py + k * row} width={cell - 2} height={row - 2} rx={3} fill={b.text ? b.color : c.card} fillOpacity={0.18} stroke={b.text ? b.color : c.border} strokeWidth={1} />
                    <SvgText x={px + cell / 2} y={py + k * row + 15} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                      {b.text}
                    </SvgText>
                  </G>
                ))}
                {x.t === index ? <Rect x={px} y={py - 1} width={cell} height={3 * row} rx={4} fill="none" stroke={c.text} strokeWidth={2} /> : null}
              </G>
            );
          })}
        </G>
      ))}
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ pattern: e.pattern, limit: e.limit, rest: e.rest, trials: e.trials, timeout: e.timeout });
const START = pickFields(BREAKER_EXAMPLES[0]!);
const solve = (f: Fields) => {
  const v = parseBreaker(f.pattern, f.limit, f.rest, f.trials, f.timeout);
  return v.values ? { r: solveBreaker(v.values) } : { error: v.error };
};
const INPUTS: { key: Exclude<keyof Fields, 'pattern'>; label: string }[] = [
  { key: 'limit', label: 'Failures that open it' },
  { key: 'rest', label: 'Rest before a trial, s' },
  { key: 'trials', label: 'Good trials to close it' },
  { key: 'timeout', label: 'Timeout of a call, s' },
];

export default function BreakerLab() {
  const { c } = useTheme();
  const [f, setF] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const now = solve(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<BreakerResult>(() => solve(START).r!);
  if (now.r && JSON.stringify(now.r.input) !== JSON.stringify(last.input)) setLast(now.r);
  const r = last;
  const s = useStepper(r.rows.length, JSON.stringify(r.input));
  const row = r.rows[s.index]!;
  const times = (n: number) => `${n} time${n === 1 ? '' : 's'}`;

  return (
    <Screen title="Circuit breaker pattern" subtitle="Stop calling a service that is down, answer at once instead, and test now and then whether it is back." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {BREAKER_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(f)} onPress={() => setF(pickFields(e))} testID={`cb-example-${i}`} />
              ))}
            </Row>
            <Input label="The service each second: U = up, D = down" value={f.pattern} onChangeText={(t) => setF({ ...f, pattern: t })} autoCapitalize="characters" autoCorrect={false} testID="cb-pattern" />
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={f[x.key]} onChangeText={(t) => setF({ ...f, [x.key]: t })} keyboardType="number-pad" testID={`cb-${x.key}`} />
                </View>
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="cb-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="cb-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Second ${row.t}: the service is ${row.up ? 'up' : 'down'}, the breaker is ${row.state}, and the call ${row.result === 'ok' ? 'works' : row.result === 'failed' ? 'fails' : 'is refused'}.`}
              style={{ alignItems: 'center' }}
            >
              <Timeline r={r} index={s.index} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.accent} mark="C ✓" label="closed; call works" />
              <LegendItem color={c.danger} mark="O ✗" label="open; call fails" />
              <LegendItem color={c.warning} mark="H" label="half-open" />
              <LegendItem color={c.textMuted} mark="–" label="refused at once" />
            </Row>
            <StepControls s={s} note={`Second ${row.t}. ${row.note}`} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">What it changed</T>
            <T variant="small" testID="cb-saved">{`The breaker opened ${times(r.opened)} and saved ${r.waitedWithout - r.waited} s of waiting for timeouts.`}</T>
            <T variant="small" testID="cb-missed">
              {r.missed ? `The price: ${r.missed} ${r.missed === 1 ? 'call was' : 'calls were'} refused although the service was already up. A shorter rest makes this smaller.` : 'No call was refused while the service was up.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'closed → open:      too many failures\nopen → half-open:   the rest is over\nhalf-open → closed: the trials work\nhalf-open → open:   a trial fails'}
            </T>
            <T variant="small">{'Without a breaker, every caller waits for a timeout and holds a thread and a connection. Soon the caller is down as well, and the failure spreads.'}</T>
            <T variant="small">{'While the breaker is open, give a useful fallback: a saved copy, a default value or a clear message.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: one call a second, and each result is known before the next call, although a real timeout takes longer. Many libraries open on a failure rate over a window of calls instead of failures in a row.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="circbreak" />
      </Stack>
    </Screen>
  );
}
