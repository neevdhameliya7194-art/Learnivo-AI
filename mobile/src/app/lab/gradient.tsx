import { useState } from 'react';
import { View } from 'react-native';
import { COST_INFO, gradientDescent, parseGdPoints, parseGdSettings, showG, type CostForm, type GdResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'y = 2x, rate 0.1', points: '(1, 2), (2, 4), (3, 6)', w: '0', b: '0', rate: '0.1', steps: '3' },
  { label: 'Rate too large', points: '(1, 2), (2, 4), (3, 6)', w: '0', b: '0', rate: '1', steps: '4' },
  { label: 'Fifty steps', points: '(1, 3), (2, 5), (3, 7), (4, 9)', w: '0', b: '0', rate: '0.1', steps: '50' },
  { label: 'Noisy data', points: '(1, 1.5), (2, 3.8), (3, 5.2), (4, 8.1), (5, 9.6)', w: '0', b: '0', rate: '0.05', steps: '10' },
] as const;
const FORMS: CostForm[] = ['half', 'mean'];
const DETAIL = 3;

interface Shown {
  key: string;
  r: GdResult;
  form: CostForm;
}
const solve = (points: string, w: string, b: string, rate: string, steps: string, form: CostForm): { shown?: Shown; error?: string } => {
  const p = parseGdPoints(points);
  if (!p.pairs) return { error: p.error };
  const s = parseGdSettings(w, b, rate, steps, form);
  if (!s.settings) return { error: s.error };
  return { shown: { key: [points, w, b, rate, steps, form].join('|'), r: gradientDescent(p.pairs, s.settings), form } };
};

export default function GradientLab() {
  const [points, setPoints] = useState<string>(EXAMPLES[0].points);
  const [w, setW] = useState<string>(EXAMPLES[0].w);
  const [b, setB] = useState<string>(EXAMPLES[0].b);
  const [rate, setRate] = useState<string>(EXAMPLES[0].rate);
  const [steps, setSteps] = useState<string>(EXAMPLES[0].steps);
  const [form, setForm] = useState<CostForm>('half');
  const now = solve(points, w, b, rate, steps, form);
  // The last valid input stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].points, '0', '0', '0.1', '3', 'half').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;

  return (
    <Screen title="Gradient descent" subtitle="Fitting y = wx + b one step at a time: errors, the two gradients, the update and the cost." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={points === e.points && rate === e.rate && steps === e.steps && w === e.w && b === e.b}
                  onPress={() => {
                    setPoints(e.points);
                    setW(e.w);
                    setB(e.b);
                    setRate(e.rate);
                    setSteps(e.steps);
                  }}
                  testID={`gradient-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Data points (x, y)" value={points} onChangeText={setPoints} multiline numberOfLines={2} autoCorrect={false} autoCapitalize="none" testID="gradient-points" />
            <Row wrap gap={space.sm}>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Starting w" value={w} onChangeText={setW} keyboardType="numbers-and-punctuation" testID="gradient-w" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Starting b" value={b} onChangeText={setB} keyboardType="numbers-and-punctuation" testID="gradient-b" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Learning rate α" value={rate} onChangeText={setRate} keyboardType="numbers-and-punctuation" testID="gradient-rate" />
              </View>
              <View style={{ flex: 1, minWidth: 110 }}>
                <Input label="Steps" value={steps} onChangeText={setSteps} keyboardType="number-pad" testID="gradient-steps" />
              </View>
            </Row>
            <Row wrap gap={space.xs}>
              {FORMS.map((f) => (
                <Chip key={f} label={COST_INFO[f].name} selected={form === f} onPress={() => setForm(f)} testID={`gradient-form-${f}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="gradient-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last input that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {COST_INFO[form].gradient}. Pick the cost form your course uses; it changes the gradients by a factor of 2.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="gradient-answer" accessibilityLiveRegion="polite">
              After {r.steps.length} {r.steps.length === 1 ? 'step' : 'steps'}: w = {showG(r.w)}, b = {showG(r.b)}
            </T>
            <T variant="small" testID="gradient-cost">
              Cost went from {showG(r.steps[0]!.cost)} to {showG(r.cost)}.
            </T>
            {r.best ? (
              <T variant="small" tone="muted" testID="gradient-best">
                Least-squares line for comparison: w = {showG(r.best.w)}, b = {showG(r.best.b)}, cost {showG(r.best.cost)}.
              </T>
            ) : null}
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="gradient-note">
                {n}
              </T>
            ))}
            <MonoTable
              header={['Step', 'w before', 'b before', 'Cost', '∂J/∂w', '∂J/∂b', 'w after', 'b after']}
              rows={r.steps.map((s) => [`${s.step}`, showG(s.w), showG(s.b), showG(s.cost), showG(s.dw), showG(s.db), showG(s.newW), showG(s.newB)])}
              label="Every step: the values before, the cost, the two gradients and the values after"
              testID="gradient-table"
            />
          </Stack>
        </Card>

        {r.steps.slice(0, DETAIL).map((s) => (
          <Card key={s.step}>
            <Stack gap={space.sm}>
              <T variant="h3">Step {s.step} in full</T>
              <MonoTable
                header={['x', 'y', 'ŷ = wx + b', 'ŷ − y', '(ŷ − y)x']}
                rows={s.rows.map((row) => [showG(row.x), showG(row.y), showG(row.predicted), showG(row.error), showG(row.error * row.x)])}
                label={`Step ${s.step}: prediction and error for every point`}
                testID="gradient-rows"
              />
              {s.working.map((line) => (
                <T key={line} variant="small" testID="gradient-working">
                  {line}
                </T>
              ))}
            </Stack>
          </Card>
        ))}
        {r.steps.length > DETAIL ? (
          <T variant="caption" tone="faint" testID="gradient-more">
            The first {DETAIL} steps are shown in full; the table above has all {r.steps.length}.
          </T>
        ) : null}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Each step moves w and b a little way downhill: new value = old value − α × gradient. Both gradients are worked out from the old w and b, then both are updated together.</T>
            <T variant="small">Too large a learning rate overshoots and the cost grows; too small a rate is safe but slow. The cost should fall every step.</T>
            <T variant="caption" tone="faint">Values are rounded to 4 decimal places for display only; the next step uses the unrounded values, so the last digit can differ from working carried by hand. This is batch gradient descent: every point is used in every step.</T>
          </Stack>
        </Card>
        <PractiseLink topics="gradient" />
      </Stack>
    </Screen>
  );
}
