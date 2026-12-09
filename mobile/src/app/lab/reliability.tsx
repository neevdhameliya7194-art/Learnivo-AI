import { useState } from 'react';
import { REL_LAYOUTS, parseRel, solveRel, type RelLayout, type RelResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; mtbf: string; mttr: string; mission: string; units: string; layout: RelLayout }[] = [
  { label: 'One server', mtbf: '1000', mttr: '10', mission: '100', units: '1', layout: 'series' },
  { label: 'Three in a chain', mtbf: '1000', mttr: '10', mission: '100', units: '3', layout: 'series' },
  { label: 'Two redundant', mtbf: '1000', mttr: '10', mission: '100', units: '2', layout: 'parallel' },
  { label: 'Disk pair', mtbf: '500', mttr: '4', mission: '', units: '2', layout: 'parallel' },
];

export default function ReliabilityLab() {
  const first = EXAMPLES[0]!;
  const [mtbf, setMtbf] = useState(first.mtbf);
  const [mttr, setMttr] = useState(first.mttr);
  const [mission, setMission] = useState(first.mission);
  const [units, setUnits] = useState(first.units);
  const [layout, setLayout] = useState<RelLayout>(first.layout);
  const parsed = parseRel(mtbf, mttr, mission, units, layout);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<RelResult>(() => solveRel({ mtbf: 1000, mttr: 10, mission: 100, units: 1, layout: 'series' }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveRel(parsed.values));
  const r = last;
  const several = units.trim() !== '' && units.trim() !== '1';

  return (
    <Screen title="Reliability and availability" subtitle="Availability from MTBF and MTTR, downtime in a year, reliability over a mission time, and units in series or in parallel." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mtbf === e.mtbf && mttr === e.mttr && mission === e.mission && units === e.units && layout === e.layout}
                  onPress={() => {
                    setMtbf(e.mtbf);
                    setMttr(e.mttr);
                    setMission(e.mission);
                    setUnits(e.units);
                    setLayout(e.layout);
                  }}
                  testID={`rel-example-${i}`}
                />
              ))}
            </Row>
            <Input label="MTBF, mean time between failures (hours)" value={mtbf} onChangeText={setMtbf} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rel-mtbf" />
            <Input label="MTTR, mean time to repair (hours)" value={mttr} onChangeText={setMttr} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rel-mttr" />
            <Input label="Mission time (hours, optional)" value={mission} onChangeText={setMission} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="rel-mission" />
            <Input label="Number of identical units (1 to 20)" value={units} onChangeText={setUnits} autoCorrect={false} keyboardType="number-pad" testID="rel-units" />
            {several ? (
              <>
                <T variant="smallStrong">How the units are connected</T>
                <Row wrap gap={space.xs}>
                  {REL_LAYOUTS.map((l) => (
                    <Chip key={l.id} label={l.name} selected={layout === l.id} onPress={() => setLayout(l.id)} testID={`rel-layout-${l.id}`} />
                  ))}
                </Row>
              </>
            ) : null}
            {parsed.error ? (
              <T variant="small" tone="danger" testID="rel-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="rel-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`rel-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Availability is the share of time a repairable system is up: A = MTBF/(MTBF + MTTR). Reliability is the chance of running a whole mission with no failure at all: R = e^(−t/MTBF) when failures come at a constant rate.'}</T>
            <T variant="small">{'In series every unit must work, so the values multiply and the system is weaker than its weakest unit. In parallel the system fails only when every unit is down at once, which is why redundancy adds "nines".'}</T>
            <T variant="caption" tone="faint">
              {'Identical units that fail independently, with a constant failure rate. Some books write MTTF for the up time and keep MTBF for MTTF + MTTR; here MTBF means the mean up time between failures. A year is taken as 8,760 hours.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="availability" />
      </Stack>
    </Screen>
  );
}
