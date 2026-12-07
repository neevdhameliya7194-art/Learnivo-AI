import { useMemo, useState } from 'react';
import { AUTOMATA_EXAMPLES, automatonKind, inputString, minimiseDfa, missingMoves, parseAutomaton, runAutomaton, showSetOf, toDfa, transitionTable, type Automaton } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const START = AUTOMATA_EXAMPLES[0];
const fingerprint = (a: Automaton) => JSON.stringify([a.states, a.alphabet, a.start, a.accept, a.delta]);

function Table({ a, label, testID }: { a: Automaton; label: string; testID: string }) {
  const t = transitionTable(a);
  return <MonoTable header={t.header} rows={t.rows} label={label} testID={testID} />;
}

function Legend() {
  return (
    <T variant="caption" tone="faint">
      → marks the start state and * an accepting state. – means there is no move.
    </T>
  );
}

function Trace({ a, input, setInput }: { a: Automaton; input: string; setInput: (t: string) => void }) {
  const symbols = useMemo(() => inputString(a, input), [a, input]);
  const r = useMemo(() => (symbols.symbols ? runAutomaton(a, symbols.symbols) : null), [a, symbols]);
  return (
    <Card>
      <Stack gap={space.sm}>
        <T variant="h3">Test a string</T>
        <Input label="Input string" value={input} onChangeText={setInput} autoCapitalize="none" autoCorrect={false} error={symbols.error} placeholder={`Symbols: ${a.alphabet.join(' ')}`} hint="Leave it empty to test the empty string ε." testID="au-input" />
        {r ? (
          <>
            <Row wrap>
              <T variant="bodyStrong" style={{ flex: 1 }} tone={r.accepted ? 'default' : 'danger'} accessibilityLiveRegion="polite" testID="au-verdict">
                {r.message}
              </T>
              <Badge label={r.accepted ? 'Accepted' : 'Rejected'} tone={r.accepted ? 'accent' : 'danger'} />
            </Row>
            <MonoTable header={['Read', 'Possible states']} rows={r.rows.map((x) => [x.read, showSetOf(x.states)])} label="States after each symbol" testID="au-trace" />
          </>
        ) : null}
      </Stack>
    </Card>
  );
}

function Minimal({ d, from }: { d: Automaton; from: string }) {
  const m = useMemo(() => minimiseDfa(d), [d]);
  const merged = m.blocks.filter((b) => b.members.length > 1);
  return (
    <Card>
      <Stack gap={space.sm}>
        <Row wrap>
          <T variant="h3" style={{ flex: 1 }}>
            Minimal DFA
          </T>
          <Badge label={`${m.dfa.states.length} state${m.dfa.states.length === 1 ? '' : 's'}`} tone="secondary" />
        </Row>
        <T variant="small" testID="au-min-summary" accessibilityLiveRegion="polite">
          {m.alreadyMinimal ? `${from} is already minimal: no two states behave the same.` : merged.length ? `States that behave the same are merged: ${merged.map((b) => b.members.join(' = ')).join('; ')}.` : 'No states merge.'}
          {m.unreachable.length ? ` Removed because they cannot be reached from the start: ${m.unreachable.join(', ')}.` : ''}
          {m.trap ? ` A trap state "${m.trap}" was added first so that every state has a move on every symbol.` : ''}
        </T>
        {m.rounds.map((r, i) => (
          <T key={i} variant="small" tone="muted" testID="au-round">
            {r}
          </T>
        ))}
        <Table a={m.dfa} label="Transition table of the minimal DFA" testID="au-min-table" />
        <Legend />
      </Stack>
    </Card>
  );
}

export default function AutomataLab() {
  const [text, setText] = useState<string>(START.text);
  const [input, setInput] = useState<string>(START.input);
  const parsed = useMemo(() => parseAutomaton(text), [text]);
  // The last valid machine stays on screen while a mistake is being corrected.
  const [a, setA] = useState<Automaton>(() => parseAutomaton(START.text).automaton!);
  if (parsed.automaton && fingerprint(parsed.automaton) !== fingerprint(a)) setA(parsed.automaton);
  const kind = automatonKind(a);
  const converted = useMemo(() => (kind === 'DFA' ? null : toDfa(a)), [a, kind]);
  const missing = kind === 'DFA' ? missingMoves(a) : [];
  const dfa = kind === 'DFA' ? a : (converted?.result?.dfa ?? null);

  const pick = (e: (typeof AUTOMATA_EXAMPLES)[number]) => {
    setText(e.text);
    setInput(e.input);
  };

  return (
    <Screen title="Finite automata" subtitle="Trace a string, turn an NFA into a DFA, and minimise a DFA, step by step." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {AUTOMATA_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => pick(e)} testID={`au-example-${i}`} />
              ))}
            </Row>
            <Input label="Machine" value={text} onChangeText={setText} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 150 }} error={parsed.error} testID="au-machine" />
            <T variant="caption" tone="faint">
              One transition per line: state, symbol, arrow, next state or states (q0 a -&gt; q0 q1). Use eps for an ε-move. Add “start: q0” and “accept: q2 q3”.
            </T>
            {parsed.note ? (
              <T variant="small" tone="muted" testID="au-note">
                {parsed.note}
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h2" style={{ flex: 1 }} accessibilityLiveRegion="polite" testID="au-kind">
                {kind === 'DFA' ? 'This is a DFA' : kind === 'NFA' ? 'This is an NFA' : 'This is an ε-NFA'}
              </T>
              <Badge label={`${a.states.length} states`} tone="secondary" />
            </Row>
            <T variant="small" tone="muted" testID="au-why">
              {kind === 'DFA' ? 'Every state has at most one move on each symbol, and there are no ε-moves.' : kind === 'NFA' ? 'Some state has more than one move on the same symbol.' : 'It has ε-moves, which are taken without reading input.'} Alphabet {`{${a.alphabet.join(', ')}}`}; start {a.start}; accepting {a.accept.length ? a.accept.join(', ') : 'none'}.
            </T>
            {missing.length ? (
              <T variant="small" tone="muted" testID="au-missing">
                Not complete: there is no move for {missing.slice(0, 4).map(([s, x]) => `(${s}, ${x})`).join(', ')}{missing.length > 4 ? ` and ${missing.length - 4} more` : ''}. A string that needs one of them is rejected.
              </T>
            ) : null}
            <Table a={a} label="Transition table" testID="au-table" />
            <Legend />
          </Stack>
        </Card>

        <Trace a={a} input={input} setInput={setInput} />

        {converted ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Equivalent DFA (subset construction)</T>
              {converted.error ? (
                <T variant="small" tone="danger" testID="au-dfa-error">
                  {converted.error}
                </T>
              ) : converted.result ? (
                <>
                  <T variant="small" tone="muted" testID="au-legend">
                    {converted.result.legend.map((l) => `${l.name} = ${showSetOf(l.members)}`).join(',  ')}
                  </T>
                  <Table a={converted.result.dfa} label="Transition table of the equivalent DFA" testID="au-dfa-table" />
                  {converted.result.steps.map((s, i) => (
                    <T key={i} variant="small" testID="au-dfa-step">
                      {i + 1}. {s}
                    </T>
                  ))}
                  <T variant="caption" tone="faint">
                    Each DFA state is the set of NFA states the machine could be in. Only sets that can be reached from the start are built.
                  </T>
                </>
              ) : null}
            </Stack>
          </Card>
        ) : null}

        {dfa ? <Minimal d={dfa} from={kind === 'DFA' ? 'This DFA' : 'The equivalent DFA'} /> : null}
      </Stack>
    </Screen>
  );
}
