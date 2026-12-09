import { useState } from 'react';
import { parseEvm, solveEvm, type EvmResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; bac: string; planned: string; done: string; ac: string }[] = [
  { label: 'Late and over budget', bac: '100000', planned: '50', done: '40', ac: '45000' },
  { label: 'Ahead and under budget', bac: '200000', planned: '30', done: '35', ac: '60000' },
  { label: 'Exactly on plan', bac: '80000', planned: '25', done: '25', ac: '20000' },
  { label: 'Nothing finished yet', bac: '50000', planned: '20', done: '0', ac: '5000' },
];

export default function EarnedValueLab() {
  const [bac, setBac] = useState(EXAMPLES[0]!.bac);
  const [planned, setPlanned] = useState(EXAMPLES[0]!.planned);
  const [done, setDone] = useState(EXAMPLES[0]!.done);
  const [ac, setAc] = useState(EXAMPLES[0]!.ac);
  const parsed = parseEvm(bac, planned, done, ac);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<EvmResult>(() => solveEvm({ bac: 100000, planned: 50, done: 40, ac: 45000 }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveEvm(parsed.values));
  const r = last;

  return (
    <Screen title="Earned value analysis" subtitle="Is a project on schedule and on budget? Planned value, earned value, the variances, SPI, CPI and the forecast cost at completion." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={bac === e.bac && planned === e.planned && done === e.done && ac === e.ac}
                  onPress={() => {
                    setBac(e.bac);
                    setPlanned(e.planned);
                    setDone(e.done);
                    setAc(e.ac);
                  }}
                  testID={`evm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Total budget, BAC (any currency)" value={bac} onChangeText={setBac} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="evm-bac" />
            <Input label="Work planned to be done by now (%)" value={planned} onChangeText={setPlanned} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="evm-planned" />
            <Input label="Work actually done (%)" value={done} onChangeText={setDone} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="evm-done" />
            <Input label="Actual cost so far, AC" value={ac} onChangeText={setAc} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="evm-ac" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="evm-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="evm-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`evm-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Earned value is the budgeted cost of the work actually finished. Comparing it with the plan (PV) shows schedule progress; comparing it with what was spent (AC) shows cost performance.'}</T>
            <T variant="small">{'An index below 1 is bad news and above 1 is good news: SPI below 1 means late, CPI below 1 means over budget. A negative variance says the same thing.'}</T>
            <T variant="caption" tone="faint">
              {'Progress is taken as one percentage of the whole budget. EAC = BAC/CPI assumes the rest of the work costs at the same rate as the work so far; other forecasting formulas give different answers. Schedule variance is in money, not in days.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="evm" />
      </Stack>
    </Screen>
  );
}
