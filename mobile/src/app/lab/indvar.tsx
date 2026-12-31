import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { IND_EXAMPLES, indForm, parseInd, solveInd, type IndResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { StepControls, useStepper } from '@/components/lab/StepPlayer';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

type Fields = { start: string; last: string; step: string; code: string; mulCost: string };
const NB = String.fromCharCode(160);

/** A listing in fixed-width text; multiplications and the additions that replace them stand out. */
function Listing({ title, code, mark, testID }: { title: string; code: string[]; mark: (line: string) => 'mul' | 'new' | null; testID: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 220, borderWidth: 1, borderColor: c.border, borderRadius: radius.md, padding: space.sm }}>
      <T variant="smallStrong">{title}</T>
      <ScrollView horizontal tabIndex={0} accessibilityLabel={`${title}. Scroll sideways if it is wider than the screen.`}>
        <View testID={testID}>
          {code.map((l, i) => {
            const m = mark(l);
            return (
              <View key={i} style={{ borderLeftWidth: 3, paddingLeft: space.xs, borderLeftColor: m === 'mul' ? c.danger : m === 'new' ? c.accent : 'transparent', backgroundColor: m === 'mul' ? c.dangerSoft : m === 'new' ? c.accentSoft : 'transparent' }}>
                <T variant="mono" numberOfLines={1}>
                  {l.replace(/^ +/, (s) => NB.repeat(s.length))}
                </T>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const pickFields = (e: Fields): Fields => ({ start: e.start, last: e.last, step: e.step, code: e.code, mulCost: e.mulCost });
const START = pickFields(IND_EXAMPLES[0]!);
const INPUTS: { key: Exclude<keyof Fields, 'code'>; label: string }[] = [
  { key: 'start', label: 'First i' },
  { key: 'last', label: 'Last i' },
  { key: 'step', label: 'Step' },
  { key: 'mulCost', label: 'Cycles for one ×' },
];

export default function IndVarLab() {
  const [t, setT] = useState<Fields>(START);
  const parsed = parseInd(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<IndResult>(() => solveInd(parseInd(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveInd(parsed.values));
  const r = last;
  const s = useStepper(r.rounds, r);
  const row = r.table[s.index]!;
  const prev = r.table[s.index - 1];
  const num = (v: number) => String(v).replace('-', '−');
  const change = (d: number) => (d < 0 ? `− ${-d}` : `+ ${d}`);
  const note = r.vars
    .map((v, j) => (prev ? `${v.name} = ${num(prev[j + 1]!)} ${change(v.inc)} = ${num(row[j + 1]!)}` : `${v.name} starts at ${num(v.init)}`))
    .join('. ');

  return (
    <Screen title="Induction variables" subtitle="A compiler turns the multiplications in a loop into additions. The loop does the same work with cheaper steps." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {IND_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(pickFields(e)) === JSON.stringify(t)} onPress={() => setT(pickFields(e))} testID={`iv-example-${i}`} />
              ))}
            </Row>
            <Input label="Lines in the loop, such as t = 4*i + 2" value={t.code} onChangeText={(v) => setT({ ...t, code: v })} multiline autoCorrect={false} autoCapitalize="none" testID="iv-code" />
            <Row wrap gap={space.sm}>
              {INPUTS.map((x) => (
                <View key={x.key} style={{ flexBasis: 120, flexGrow: 1 }}>
                  <Input label={x.label} value={t[x.key]} onChangeText={(v) => setT({ ...t, [x.key]: v })} testID={`iv-${x.key}`} />
                </View>
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="iv-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="iv-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Before and after</T>
            <Row wrap gap={space.sm}>
              <Listing title="As written" code={r.before} mark={(l) => (l.includes('*') ? 'mul' : null)} testID="iv-before" />
              <Listing title="After strength reduction" code={r.after} mark={(l) => (r.vars.some((v) => l.startsWith(`  ${v.name} = `)) ? 'new' : null)} testID="iv-after" />
            </Row>
            <T variant="small" testID="iv-forms">{r.vars.map((v) => `${v.name} = ${indForm(v)}, so it changes by ${num(v.inc)} each round.`).join(' ')}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            <MonoTable label="Values in each round so far" header={['i', ...r.vars.map((v) => v.name)]} rows={r.table.slice(0, s.index + 1).map((x) => x.map(num))} testID="iv-table" />
            <StepControls s={s} note={`i = ${num(row[0]!)}. ${note}.`} />
          </Stack>
        </Card>

        {r.noI ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">One step further: drop i</T>
              <T variant="small">{`If nothing else uses i, the test can look at ${r.testVar} instead, and i disappears. That saves ${r.rounds} more addition${r.rounds === 1 ? '' : 's'}.`}</T>
              <Listing title="Without i" code={r.noI} mark={() => null} testID="iv-noi" />
            </Stack>
          </Card>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'i is a basic induction variable: it changes by a fixed step. Anything of the form A·i + B is a derived one, and it changes by A × step.'}</T>
            <T variant="small">{'Set the start values once before the loop, then add at the end of each round, after the last use. This is how compilers walk through arrays: the address goes up by the element size.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: whole numbers, a fixed step, and each variable set once in the loop. The cycles count × and + only, not the test, jumps or memory. More variables need more registers, so a real compiler may stop earlier.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="indvar" />
      </Stack>
    </Screen>
  );
}
