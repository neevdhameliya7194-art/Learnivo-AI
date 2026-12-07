import { useState } from 'react';
import { View } from 'react-native';
import { checkMaster, checkSubtract, masterTheorem, RECURRENCE_EXAMPLES, subtractRecurrence, type RecurrenceResult } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Form = 'divide' | 'subtract';
const numOf = (t: string) => (/^-?\d+(\.\d+)?$/.test(t.trim()) ? Number(t) : NaN);

function Field({ label, value, onChangeText, testID }: { label: string; value: string; onChangeText: (t: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={onChangeText} keyboardType="numbers-and-punctuation" maxLength={8} testID={testID} />
    </View>
  );
}

export default function RecurrenceLab() {
  const [form, setForm] = useState<Form>('divide');
  const [a, setA] = useState('2');
  const [b, setB] = useState('2');
  const [k, setK] = useState('1');
  const [p, setP] = useState('0');
  const [shown, setShown] = useState<RecurrenceResult>(() => masterTheorem(2, 2, 1, 0));

  const error = form === 'divide' ? checkMaster(numOf(a), numOf(b), numOf(k), numOf(p)) : checkSubtract(numOf(a), numOf(b), numOf(k));
  const current = error ? null : form === 'divide' ? masterTheorem(numOf(a), numOf(b), numOf(k), numOf(p)) : subtractRecurrence(numOf(a), numOf(b), numOf(k));
  // The last valid answer stays on screen while a number is being corrected.
  if (current && (current.answer !== shown.answer || current.steps[0] !== shown.steps[0])) setShown(current);

  const pick = (e: (typeof RECURRENCE_EXAMPLES)[number]) => {
    setForm(e.form);
    setA(String(e.a));
    setB(String(e.b));
    setK(String(e.k));
    setP(String(e.p));
  };
  const isPicked = (e: (typeof RECURRENCE_EXAMPLES)[number]) => e.form === form && numOf(a) === e.a && numOf(b) === e.b && numOf(k) === e.k && (form === 'subtract' || numOf(p) === e.p);

  return (
    <Screen title="Recurrence relations" subtitle="The master theorem, with the comparison that decides the case." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          <Chip label="T(n) = a·T(n/b) + f(n)" selected={form === 'divide'} onPress={() => setForm('divide')} testID="rec-form-divide" />
          <Chip label="T(n) = a·T(n − b) + f(n)" selected={form === 'subtract'} onPress={() => setForm('subtract')} testID="rec-form-subtract" />
        </Row>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {RECURRENCE_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={isPicked(e)} onPress={() => pick(e)} testID={`rec-example-${i}`} />
              ))}
            </Row>
            <T variant="small" tone="muted">
              {form === 'divide' ? 'The extra work is f(n) = Θ(n^k · log^p n). Use p = 0 when there is no log.' : 'The extra work is f(n) = Θ(n^k).'}
            </T>
            <Row wrap gap={space.sm}>
              <Field label="a (subproblems)" value={a} onChangeText={setA} testID="rec-a" />
              <Field label={form === 'divide' ? 'b (n is divided by)' : 'b (n is reduced by)'} value={b} onChangeText={setB} testID="rec-b" />
              <Field label="k (power of n)" value={k} onChangeText={setK} testID="rec-k" />
              {form === 'divide' ? <Field label="p (power of log n)" value={p} onChangeText={setP} testID="rec-p" /> : null}
            </Row>
            {error ? (
              <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="rec-error">
                {error}
              </T>
            ) : null}
          </Stack>
        </Card>
        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h2" style={{ flex: 1 }} selectable accessibilityLiveRegion="polite" testID="rec-answer">
                T(n) = {shown.answer}
              </T>
              <Badge label={shown.caseName} tone="secondary" />
            </Row>
            {shown.steps.map((s, i) => (
              <T key={i} variant="small" testID="rec-step">
                {i + 1}. {s}
              </T>
            ))}
            <T variant="caption" tone="faint">
              {form === 'divide'
                ? 'log_b a is shown to 3 decimal places when it is not a whole number. The theorem assumes f(n) has the form above; for other shapes (for example T(n) = T(n/3) + T(2n/3) + n) use a recursion tree.'
                : 'This rule covers recurrences that reduce n by a constant. Fibonacci, T(n) = T(n − 1) + T(n − 2), has two different reductions and is not of this form.'}
            </T>
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}
