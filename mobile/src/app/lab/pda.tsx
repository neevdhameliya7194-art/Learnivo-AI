import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Line, Rect, Text as SvgText } from 'react-native-svg';
import { PDA_EPS, PDA_MODES, parsePda, parsePdaInput, runPda, type PdaMode, type PdaResult, type PdaStep } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

type Ex = { label: string; rules: string; bottom: string; accept: string; mode: PdaMode; input: string };
const EXAMPLES: Ex[] = [
  { label: 'aⁿbⁿ, final state', rules: 'q0 a Z -> q0 AZ\nq0 a A -> q0 AA\nq0 b A -> q1 e\nq1 b A -> q1 e\nq1 e Z -> qf Z', bottom: 'Z', accept: 'qf', mode: 'final', input: 'aaabbb' },
  { label: 'Balanced brackets, empty stack', rules: 'q ( Z -> q XZ\nq ( X -> q XX\nq ) X -> q e\nq e Z -> q e', bottom: 'Z', accept: '', mode: 'empty', input: '(()())' },
  {
    label: 'Even palindromes (guesses the middle)',
    rules: 'q0 a Z -> q0 AZ\nq0 a A -> q0 AA\nq0 a B -> q0 AB\nq0 b Z -> q0 BZ\nq0 b A -> q0 BA\nq0 b B -> q0 BB\nq0 e Z -> q1 Z\nq0 e A -> q1 A\nq0 e B -> q1 B\nq1 a A -> q1 e\nq1 b B -> q1 e\nq1 e Z -> qf Z',
    bottom: 'Z',
    accept: 'qf',
    mode: 'final',
    input: 'abba',
  },
  { label: 'aⁿbⁿ, rejected', rules: 'q0 a Z -> q0 AZ\nq0 a A -> q0 AA\nq0 b A -> q1 e\nq1 b A -> q1 e\nq1 e Z -> qf Z', bottom: 'Z', accept: 'qf', mode: 'final', input: 'aabbb' },
];

/** The input tape with the read head, and the stack drawn as boxes with the top at the top. */
function TapeAndStack({ r, step, width }: { r: PdaResult; step: PdaStep; width: number }) {
  const { c } = useTheme();
  const input = r.input;
  const read = input.length - (step.rest === PDA_EPS ? 0 : step.rest.length);
  const stack = step.stack === PDA_EPS ? '' : step.stack;
  const stackW = 64;
  const cell = Math.max(18, Math.min(34, (width - stackW - 30) / Math.max(1, input.length + 1)));
  const box = 24;
  const shown = stack.slice(0, 9);
  const h = Math.max(110, 30 + (shown.length + 1) * box + 10);
  const sx = width - stackW;
  return (
    <Svg width={width} height={h}>
      <SvgText x={4} y={14} fontSize={11} fontWeight="700" fill={c.text}>
        {`Input (state ${step.state})`}
      </SvgText>
      {input.length === 0 ? (
        <SvgText x={4} y={46} fontSize={12} fill={c.text}>
          ε (empty input)
        </SvgText>
      ) : (
        [...input].map((ch, i) => (
          <G key={i}>
            <Rect x={4 + i * cell} y={26} width={cell - 3} height={30} rx={4} fill={i < read ? c.secondary : c.accent} fillOpacity={i < read ? 0.15 : 0.3} stroke={i < read ? c.secondary : c.accent} strokeWidth={1} />
            <SvgText x={4 + i * cell + (cell - 3) / 2} y={46} fontSize={13} fontWeight="700" textAnchor="middle" fill={c.text}>
              {ch}
            </SvgText>
          </G>
        ))
      )}
      {input.length > 0 ? (
        <G>
          <Line x1={4 + read * cell + (cell - 3) / 2} y1={62} x2={4 + read * cell + (cell - 3) / 2} y2={78} stroke={c.text} strokeWidth={2} />
          <SvgText x={4 + read * cell + (cell - 3) / 2} y={92} fontSize={10} textAnchor="middle" fill={c.text}>
            {read === input.length ? 'end' : 'head'}
          </SvgText>
        </G>
      ) : null}
      <SvgText x={sx + stackW / 2} y={14} fontSize={11} fontWeight="700" textAnchor="middle" fill={c.text}>
        Stack
      </SvgText>
      <Line x1={sx + 4} y1={24} x2={sx + 4} y2={28 + Math.max(1, shown.length) * box + 4} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={sx + stackW - 4} y1={24} x2={sx + stackW - 4} y2={28 + Math.max(1, shown.length) * box + 4} stroke={c.textMuted} strokeWidth={1.5} />
      <Line x1={sx + 4} y1={28 + Math.max(1, shown.length) * box + 4} x2={sx + stackW - 4} y2={28 + Math.max(1, shown.length) * box + 4} stroke={c.textMuted} strokeWidth={1.5} />
      {shown.length === 0 ? (
        <SvgText x={sx + stackW / 2} y={46} fontSize={12} textAnchor="middle" fill={c.text}>
          empty
        </SvgText>
      ) : (
        [...shown].map((ch, i) => (
          <G key={i}>
            <Rect x={sx + 8} y={28 + i * box} width={stackW - 16} height={box - 3} rx={4} fill={i === 0 ? c.accent : c.secondary} fillOpacity={i === 0 ? 0.35 : 0.15} stroke={i === 0 ? c.accent : c.secondary} strokeWidth={1} />
            <SvgText x={sx + stackW / 2} y={28 + i * box + 15} fontSize={12} fontWeight={i === 0 ? '700' : '400'} textAnchor="middle" fill={c.text}>
              {ch}
            </SvgText>
          </G>
        ))
      )}
      {stack.length > shown.length ? (
        <SvgText x={sx + stackW / 2} y={h - 2} fontSize={10} textAnchor="middle" fill={c.text}>
          {`+${stack.length - shown.length} more`}
        </SvgText>
      ) : null}
    </Svg>
  );
}

export default function PdaLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[0]!;
  const [v, setV] = useState<Ex>(e0);
  const [width, setWidth] = useState(320);
  const set = (key: 'rules' | 'bottom' | 'accept' | 'input') => (text: string) => setV((o) => ({ ...o, [key]: text }));
  const parsed = parsePda(v.rules, v.bottom, v.accept, v.mode);
  const parsedInput = parsed.pda ? parsePdaInput(v.input, parsed.pda) : null;
  const error = parsed.error ?? parsedInput?.error;
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PdaResult>(() => {
    const p = parsePda(e0.rules, e0.bottom, e0.accept, e0.mode).pda!;
    return runPda(p, parsePdaInput(e0.input, p).input!);
  });
  if (parsed.pda && parsedInput?.input !== undefined && (JSON.stringify(parsed.pda) !== JSON.stringify(last.pda) || parsedInput.input !== last.input)) setLast(runPda(parsed.pda, parsedInput.input));
  const r = last;
  const s = useStepper(r.path.length, `${JSON.stringify(r.pda)}|${r.input}`);
  const step = r.path[s.index]!;

  return (
    <Screen title="Pushdown automata" subtitle="Run a PDA on a string: every move with the state, the unread input and the stack, accepting by final state or by empty stack, non-deterministic machines included." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(v) === JSON.stringify(e)} onPress={() => setV(e)} testID={`pda-example-${i}`} />
              ))}
            </Row>
            <Input
              label="Moves: state input top -> state push (e for ε; push e to pop)"
              value={v.rules}
              onChangeText={set('rules')}
              autoCorrect={false}
              autoCapitalize="none"
              multiline
              numberOfLines={6}
              testID="pda-rules"
            />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 120 }}>
                <Input label="Start stack symbol" value={v.bottom} onChangeText={set('bottom')} autoCorrect={false} autoCapitalize="none" testID="pda-bottom" />
              </View>
              {v.mode === 'final' ? (
                <View style={{ flex: 1, minWidth: 120 }}>
                  <Input label="Final states" value={v.accept} onChangeText={set('accept')} autoCorrect={false} autoCapitalize="none" testID="pda-accept" />
                </View>
              ) : null}
            </Row>
            <Row wrap gap={space.xs}>
              {PDA_MODES.map((m) => (
                <Chip key={m.id} label={m.name} selected={v.mode === m.id} onPress={() => setV((o) => ({ ...o, mode: m.id }))} testID={`pda-mode-${m.id}`} />
              ))}
            </Row>
            <Input label="Input string (e for the empty string)" value={v.input} onChangeText={set('input')} autoCorrect={false} autoCapitalize="none" testID="pda-input" />
            {error ? (
              <T variant="small" tone="danger" testID="pda-error" accessibilityLiveRegion="polite">
                {error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="pda-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="small" testID="pda-kind">
              {r.deterministic
                ? 'This PDA is deterministic: in every configuration at most one move applies.'
                : `This PDA is non-deterministic: some configuration has a choice of moves, so all ${r.explored} reachable configurations were searched breadth-first.`}
            </T>
            {r.outcome !== 'accept' && r.path.length > 1 ? <T variant="small">{'Below is the run that read the most input before getting stuck.'}</T> : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">{r.outcome === 'accept' ? 'The accepting run' : 'The run that got furthest'}</T>
            <View
              onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={`Move ${step.step}: state ${step.state}, unread input ${step.rest}, stack top first ${step.stack}.`}
            >
              <TapeAndStack r={r} step={step} width={width} />
            </View>
            <Row wrap gap={space.md}>
              <LegendItem color={c.accent} mark="■" label="Unread input / top of stack" />
              <LegendItem color={c.secondary} mark="■" label="Already read / below the top" />
            </Row>
            <StepControls s={s} note={step.rule ? `Move ${step.step}: ${step.rule}. Now in ${step.state}, unread ${step.rest}, stack ${step.stack}.` : `Start in ${step.state} with ${step.stack} on the stack.`} />
            <MonoTable
              label="Instantaneous descriptions"
              testID="pda-table"
              header={['#', 'State', 'Unread', 'Stack', 'Move used']}
              rows={r.path.map((p) => [String(p.step), p.state, p.rest, p.stack, p.rule ?? 'start'])}
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A move δ(q, a, X) ∋ (p, γ) reads a (or nothing, for ε), pops X and pushes γ with its first symbol on top. An instantaneous description (state, unread input, stack) is all the machine knows.'}</T>
            <T variant="small">{'A non-deterministic PDA accepts if any sequence of moves accepts; even palindromes need that guess of the middle, and no deterministic PDA can recognise them. Accepting by final state and by empty stack recognise the same languages, though a given machine may behave differently under the two.'}</T>
            <T variant="caption" tone="faint">
              {`Searches stop at ${'20,000'} configurations or a stack of 40 symbols; then the lab says the answer is not certain rather than guessing. Stack symbols are single characters, the start state is the first state in the moves, and every move pops exactly one symbol.`}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="pda" />
      </Stack>
    </Screen>
  );
}
