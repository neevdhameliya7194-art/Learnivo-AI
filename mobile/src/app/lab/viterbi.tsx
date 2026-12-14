import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, G, Line, Text as SvgText } from 'react-native-svg';
import { parseHmm, showHmm, solveHmm, type HmmResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { LegendItem } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Example {
  label: string;
  states: string;
  symbols: string;
  start: string;
  trans: string;
  emit: string;
  obs: string;
}

const EXAMPLES: Example[] = [
  { label: 'Ice creams: hot or cold?', states: 'Hot Cold', symbols: '1 2 3', start: '0.8 0.2', trans: '0.6 0.4\n0.5 0.5', emit: '0.2 0.4 0.4\n0.5 0.4 0.1', obs: '3 1 3' },
  { label: 'Healthy or fever?', states: 'Healthy Fever', symbols: 'normal cold dizzy', start: '0.6 0.4', trans: '0.7 0.3\n0.4 0.6', emit: '0.5 0.4 0.1\n0.1 0.3 0.6', obs: 'normal cold dizzy' },
  { label: 'Rain from activities', states: 'Rainy Sunny', symbols: 'walk shop clean', start: '0.6 0.4', trans: '0.7 0.3\n0.4 0.6', emit: '0.1 0.4 0.5\n0.6 0.3 0.1', obs: 'walk shop clean walk walk' },
  { label: 'Three-state weather', states: 'Sunny Cloudy Rainy', symbols: 'dry damp wet', start: '0.5 0.3 0.2', trans: '0.6 0.3 0.1\n0.3 0.4 0.3\n0.2 0.3 0.5', emit: '0.7 0.2 0.1\n0.3 0.5 0.2\n0.1 0.3 0.6', obs: 'dry damp wet wet' },
];

/** The trellis: one column per observation, one row per state, the best back pointer into each node and the decoded path. */
function Trellis({ r, width }: { r: HmmResult; width: number }) {
  const { c } = useTheme();
  const { states, symbols, obs } = r.input;
  const T = obs.length;
  const w = Math.max(280, Math.min(width, 620));
  const left = 70;
  const right = 40;
  const top = 34;
  const rowH = 62;
  const h = top + states.length * rowH + 4;
  const X = (t: number) => (T === 1 ? (left + w - right) / 2 : left + (t * (w - left - right)) / (T - 1));
  const Y = (s: number) => top + s * rowH + rowH / 2 - 8;
  const onPath = (t: number, s: number) => r.path[t] === s;
  return (
    <Svg width={w} height={h}>
      <G>
        {obs.map((o, t) => (
          <SvgText key={`o${t}`} x={X(t)} y={16} fontSize={11} fill={c.text} textAnchor="middle" fontWeight="bold">
            {`t${t + 1}: ${symbols[o]}`}
          </SvgText>
        ))}
        {states.map((s, i) => (
          <SvgText key={`s${s}`} x={4} y={Y(i) + 4} fontSize={11} fill={c.text}>
            {s.length > 9 ? `${s.slice(0, 8)}…` : s}
          </SvgText>
        ))}
        {r.cells.map((row, t) =>
          t === 0
            ? null
            : row.map((cell, s) => {
                const best = onPath(t, s) && onPath(t - 1, cell.from);
                return <Line key={`e${t}-${s}`} x1={X(t - 1)} y1={Y(cell.from)} x2={X(t)} y2={Y(s)} stroke={best ? c.accent : c.textFaint} strokeWidth={best ? 3.5 : 1.5} strokeDasharray={best ? undefined : '4 3'} />;
              }),
        )}
        {r.cells.map((row, t) =>
          row.map((cell, s) => {
            const p = onPath(t, s);
            return (
              <G key={`n${t}-${s}`}>
                <Circle cx={X(t)} cy={Y(s)} r={9} fill={p ? c.accent : c.card} fillOpacity={p ? 0.45 : 1} stroke={p ? c.accent : c.textFaint} strokeWidth={2} />
                <SvgText x={X(t)} y={Y(s) + 23} fontSize={10} fill={c.text} textAnchor="middle">
                  {showHmm(cell.delta)}
                </SvgText>
              </G>
            );
          }),
        )}
      </G>
    </Svg>
  );
}

export default function ViterbiLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [states, setStates] = useState(e0.states);
  const [symbols, setSymbols] = useState(e0.symbols);
  const [start, setStart] = useState(e0.start);
  const [trans, setTrans] = useState(e0.trans);
  const [emit, setEmit] = useState(e0.emit);
  const [obs, setObs] = useState(e0.obs);
  const [width, setWidth] = useState(320);
  const parsed = parseHmm(states, symbols, start, trans, emit, obs);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<HmmResult>(() => solveHmm(parseHmm(e0.states, e0.symbols, e0.start, e0.trans, e0.emit, e0.obs).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveHmm(parsed.values));
  const r = last;
  const set = (e: Example) => {
    setStates(e.states);
    setSymbols(e.symbols);
    setStart(e.start);
    setTrans(e.trans);
    setEmit(e.emit);
    setObs(e.obs);
  };
  const same = (e: Example) => e.states === states && e.symbols === symbols && e.start === start && e.trans === trans && e.emit === emit && e.obs === obs;

  return (
    <Screen title="Hidden Markov model: Viterbi" subtitle="Find the most likely hidden states behind what you observe, step by step through the trellis, and the total probability by the forward algorithm." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={same(e)} onPress={() => set(e)} testID={`hm-example-${i}`} />
              ))}
            </Row>
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="Hidden states" value={states} onChangeText={setStates} autoCorrect={false} autoCapitalize="none" testID="hm-states" />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="Observable symbols" value={symbols} onChangeText={setSymbols} autoCorrect={false} autoCapitalize="none" testID="hm-symbols" />
              </View>
            </Row>
            <Input label="Start probabilities π (one per state)" value={start} onChangeText={setStart} keyboardType="numbers-and-punctuation" testID="hm-start" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="Transitions A: one row per state (from), one number per state (to)" value={trans} onChangeText={setTrans} multiline autoCorrect={false} style={{ minHeight: 72 }} testID="hm-trans" />
              </View>
              <View style={{ flex: 1, minWidth: 150 }}>
                <Input label="Emissions B: one row per state, one number per symbol" value={emit} onChangeText={setEmit} multiline autoCorrect={false} style={{ minHeight: 72 }} testID="hm-emit" />
              </View>
            </Row>
            <Input label="Observations, in order" value={obs} onChangeText={setObs} autoCorrect={false} autoCapitalize="none" testID="hm-obs" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="hm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="hm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <Stack gap={space.xs}>
              {r.lines.map((line, i) => (
                <T key={i} variant="small" testID="hm-line">
                  {line}
                </T>
              ))}
            </Stack>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Trellis</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Trellis of ${r.input.states.length} states over ${r.input.obs.length} observations. The decoded path is ${r.path.map((s) => r.input.states[s]).join(', ')}.`}
            >
              <Trellis r={r} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="●" label="Most likely path" />
              <LegendItem color={c.textFaint} mark="┅" label="Best way into each other state" />
            </Row>
            <MonoTable
              label="Viterbi values δ with back pointers, and forward values α"
              header={['t', 'Seen', ...r.input.states.map((s) => `δ ${s}`), ...r.input.states.map((s) => `α ${s}`)]}
              rows={r.cells.map((row, t) => [
                String(t + 1),
                r.input.symbols[r.input.obs[t]!]!,
                ...row.map((cell) => `${showHmm(cell.delta)}${t ? ` ←${r.input.states[cell.from]!.slice(0, 3)}` : ''}`),
                ...row.map((cell) => showHmm(cell.alpha)),
              ])}
              testID="hm-table"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'An HMM has hidden states that follow a Markov chain (transitions A) and emit what we see (emissions B). Decoding asks which state sequence most likely produced the observations.'}</T>
            <T variant="small">{'Viterbi keeps, for every state at every step, only the best path into it: δₜ(s) = maxᵣ δₜ₋₁(r)·A(r, s) · B(s, oₜ), and remembers which r won. The answer is read backwards from the largest δ at the end.'}</T>
            <T variant="small">{'The forward algorithm uses a sum instead of the max, giving P(observations) over every path. Both take N²·T steps instead of trying all Nᵀ paths.'}</T>
            <T variant="caption" tone="faint">
              {'This lab decodes a model you give it; it does not learn A and B from data (that is Baum–Welch). Ties go to the state listed first. Real systems add logarithms so long sequences do not underflow.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hmm" />
      </Stack>
    </Screen>
  );
}
