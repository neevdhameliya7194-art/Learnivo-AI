import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { ERLANG_EXAMPLES, fmtErlang, parseErlang, solveErlang, type ErlangResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Fields = { calls: string; minutes: string; lines: string; target: string };

/** Lost calls for each number of lines, with the target. */
function Curve({ r, width }: { r: ErlangResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 260), 440);
  const { lines, target } = r.input;
  const end = Math.max(lines, r.needed);
  // Only the last few bars: with fewer lines nearly every call is lost and the rest would look flat.
  const from = Math.max(1, Math.min(lines - 1, end - 8), end - 23);
  const bars = r.curve.slice(from, end + 1).map((b, i) => ({ n: from + i, b }));
  const top = Math.max(target / 100, ...bars.map((x) => x.b)) * 1.05;
  const step = (w - 50) / bars.length;
  const Y = (b: number) => 150 - (b / top) * 128;
  const goal = Y(target / 100);
  return (
    <Svg width={w} height={196}>
      <G>
        {[0, top / 2, top].map((v) => (
          <SvgText key={v} x={38} y={Y(v) + 4} fontSize={11} textAnchor="end" fill={c.text}>
            {`${Number((v * 100).toPrecision(2))}%`}
          </SvgText>
        ))}
        {bars.map(({ n, b }, i) => {
          const ok = b <= target / 100;
          const color = ok ? c.accent : c.danger;
          const now = n === lines;
          return (
            <G key={n}>
              <Rect x={44 + i * step + step * 0.12} y={Y(b)} width={step * 0.76} height={Math.max(0.5, 150 - Y(b))} fill={color} fillOpacity={now ? 0.6 : 0.22} stroke={color} strokeWidth={now ? 2.4 : 1} />
              {now || n === r.needed || bars.length <= 10 ? (
                <SvgText x={44 + (i + 0.5) * step} y={165} fontSize={11} fontWeight={now ? '700' : '400'} textAnchor="middle" fill={c.text}>
                  {n}
                </SvgText>
              ) : null}
            </G>
          );
        })}
        <Line x1={44} x2={w - 4} y1={150} y2={150} stroke={c.textMuted} strokeWidth={1.4} />
        <Line x1={44} x2={w - 4} y1={goal} y2={goal} stroke={c.text} strokeWidth={1.6} strokeDasharray="5 4" />
        <SvgText x={(44 + w) / 2} y={186} fontSize={12} textAnchor="middle" fill={c.text}>
          number of lines
        </SvgText>
      </G>
    </Svg>
  );
}

const pickFields = (e: Fields): Fields => ({ calls: e.calls, minutes: e.minutes, lines: e.lines, target: e.target });
const START = pickFields(ERLANG_EXAMPLES[0]!);
const INPUTS: { key: keyof Fields; label: string }[] = [
  { key: 'calls', label: 'Calls per hour' },
  { key: 'minutes', label: 'Minutes per call' },
  { key: 'lines', label: 'Lines' },
  { key: 'target', label: 'Lost calls allowed (%)' },
];

export default function ErlangBLab() {
  const { c } = useTheme();
  const [t, setT] = useState<Fields>(START);
  const [width, setWidth] = useState(320);
  const parsed = parseErlang(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ErlangResult>(() => solveErlang(parseErlang(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveErlang(parsed.values));
  const r = last;
  const f = fmtErlang;
  const { calls, minutes, lines, target } = r.input;
  const near = [...new Set([lines - 1, lines, lines + 1, r.needed - 1, r.needed])].filter((n) => n >= 1 && n < r.curve.length).sort((a, b) => a - b);

  return (
    <Screen title="Erlang B" subtitle="A caller who finds every line busy is turned away. How many lines keep that rare?" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {ERLANG_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`eb-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 140, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} keyboardType="decimal-pad" testID={`eb-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="eb-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="eb-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Each extra line helps</T>
            <View onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={`Bars of the share of lost calls. With ${lines} lines it is ${f(r.blocking * 100)} percent. It is at or below ${target} percent from ${r.needed} lines.`} style={{ alignItems: 'center' }}>
              <Curve r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="✕" label="too many lost" />
              <LegendItem color={c.accent} mark="✓" label="good enough" />
              <LegendItem color={c.text} mark="¦" label={`${f(target)}% allowed`} />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The traffic</T>
            <T variant="small" testID="eb-offered">{`Offered: A = ${f(calls)} × ${f(minutes)} ÷ 60 = ${f(r.offered)} erlangs. With no limit, ${f(r.offered)} calls would be going on at once on average.`}</T>
            <T variant="small" testID="eb-carried">{`Carried: ${f(r.offered)} × (1 − ${f(r.blocking)}) = ${f(r.carried)} erlangs. About ${f(r.lostCalls)} calls an hour are lost.`}</T>
            <T variant="small" testID="eb-use">{`Each line is busy ${f(r.use * 100)}% of the time on average. The last line adds only ${f(r.lastLine)} erlangs.`}</T>
            <MonoTable label="Lost calls for nearby numbers of lines" header={['lines', 'lost %']} rows={near.map((n) => [String(n), f(r.curve[n]! * 100)])} testID="eb-table" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'B(0) = 1,  B(n) = A·B(n−1) ÷ (n + A·B(n−1))'}
            </T>
            <T variant="small">{'This gives the same value as (Aᴺ/N!) ÷ (sum of Aᵏ/k! for k = 0 … N), without huge factorials.'}</T>
            <T variant="small">{'Sharing pays. Twice the calls on twice the lines lose a smaller part: compare the first and the last example. This is why one large group of lines beats several small ones.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: calls arrive at random at a steady average rate, and a lost caller does not try again. If callers wait in a queue instead, use Erlang C, in the queueing lab.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="erlangb" />
      </Stack>
    </Screen>
  );
}
