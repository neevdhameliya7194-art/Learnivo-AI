import { useState } from 'react';
import { parseSs, solveSs, type SsResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; num: string; den: string; amplitude: string }[] = [
  { label: 'Type 1: 10/(s(s + 2))', num: '10', den: '1 2 0', amplitude: '1' },
  { label: 'Type 0: 20/((s + 2)(s + 5))', num: '20', den: '1 7 10', amplitude: '1' },
  { label: 'Type 2: 5(s + 1)/(s²(s + 3))', num: '5 5', den: '1 3 0 0', amplitude: '2' },
  { label: 'Unstable loop', num: '10', den: '1 2 3 0', amplitude: '1' },
];

export default function SteadyStateErrorLab() {
  const [num, setNum] = useState(EXAMPLES[0]!.num);
  const [den, setDen] = useState(EXAMPLES[0]!.den);
  const [amplitude, setAmplitude] = useState(EXAMPLES[0]!.amplitude);
  const parsed = parseSs(num, den, amplitude);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SsResult>(() => solveSs({ num: [10], den: [1, 2, 0], amplitude: 1 }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSs(parsed.values));
  const r = last;

  return (
    <Screen title="Steady-state error" subtitle="System type, the error constants Kp, Kv and Ka, and the steady-state error of a unity-feedback system for step, ramp and parabolic inputs." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={num === e.num && den === e.den && amplitude === e.amplitude}
                  onPress={() => {
                    setNum(e.num);
                    setDen(e.den);
                    setAmplitude(e.amplitude);
                  }}
                  testID={`ss-example-${i}`}
                />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {'Type the coefficients of G(s) from the highest power of s down. For 10/(s² + 2s) the numerator is 10 and the denominator is 1 2 0.'}
            </T>
            <Input label="Numerator of G(s)" value={num} onChangeText={setNum} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ss-num" />
            <Input label="Denominator of G(s)" value={den} onChangeText={setDen} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ss-den" />
            <Input label="Size of the input A" value={amplitude} onChangeText={setAmplitude} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="ss-amplitude" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="ss-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="ss-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" tone={l.id === 'stable' && !r.stable ? 'danger' : 'default'} testID={`ss-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The type of a system is the number of poles of G(s) at the origin, that is, the number of integrators in the loop. Each integrator removes the error for one more kind of input.'}</T>
            <T variant="small">{'Type 0: fixed error for a step, growing error for a ramp. Type 1: no error for a step, fixed error A/Kv for a ramp. Type 2: no error for a step or a ramp, fixed error A/Ka for a parabola.'}</T>
            <T variant="caption" tone="faint">
              {'Unity negative feedback only; for another feedback path, first find the equivalent unity-feedback G(s). The final value theorem behind these formulas holds only when the closed loop is stable, which is why it is checked. Disturbance inputs are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="sserror" />
      </Stack>
    </Screen>
  );
}
