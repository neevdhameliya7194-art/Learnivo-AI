import { useState } from 'react';
import { View } from 'react-native';
import { classMetrics, confusionFromLabels, parseConfusion, type Confusion, type ConfusionResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const COUNT_EXAMPLES = [
  { label: 'Balanced test', v: ['40', '10', '20', '30'] },
  { label: 'Rare disease', v: ['1', '1', '9', '989'] },
  { label: 'Spam filter', v: ['90', '30', '10', '870'] },
] as const;
const LABEL_EXAMPLES = [
  { label: 'Ten predictions', actual: '1 0 1 1 0 1 0 0 1 0', predicted: '1 0 0 1 0 1 1 0 1 0', positive: '' },
  { label: 'Spam or ham', actual: 'spam ham spam ham ham spam ham ham', predicted: 'spam ham ham ham spam spam ham ham', positive: 'spam' },
] as const;

interface Shown {
  key: string;
  r: ConfusionResult;
  positive: string;
  negative: string;
}
const START: Confusion = { tp: 40, fp: 10, fn: 20, tn: 30 };

export default function MetricsLab() {
  const [mode, setMode] = useState<'counts' | 'labels'>('counts');
  const [v, setV] = useState<string[]>([...COUNT_EXAMPLES[0].v]);
  const [actual, setActual] = useState<string>(LABEL_EXAMPLES[0].actual);
  const [predicted, setPredicted] = useState<string>(LABEL_EXAMPLES[0].predicted);
  const [positive, setPositive] = useState<string>('');

  let error: string | undefined;
  let now: Shown | undefined;
  if (mode === 'counts') {
    const p = parseConfusion(v[0]!, v[1]!, v[2]!, v[3]!);
    if (p.c) now = { key: `c|${v.join('|')}`, r: classMetrics(p.c), positive: 'Positive', negative: 'Negative' };
    else error = p.error;
  } else {
    const p = confusionFromLabels(actual, predicted, positive);
    if (p.c) now = { key: `l|${actual}|${predicted}|${positive}`, r: classMetrics(p.c), positive: p.positive!, negative: p.negative! };
    else error = p.error;
  }
  // The last valid input stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>({ key: `c|${COUNT_EXAMPLES[0].v.join('|')}`, r: classMetrics(START), positive: 'Positive', negative: 'Negative' });
  if (now && now.key !== last.key) setLast(now);
  const { r } = last;
  const { tp, fp, fn, tn } = r.c;
  const set = (i: number, text: string) => setV((old) => old.map((x, j) => (j === i ? text : x)));

  return (
    <Screen title="Classification metrics" subtitle="Accuracy, precision, recall, specificity and F1 from a confusion matrix, each with its fraction." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              <Chip label="Four counts" selected={mode === 'counts'} onPress={() => setMode('counts')} testID="metrics-mode-counts" />
              <Chip label="Lists of labels" selected={mode === 'labels'} onPress={() => setMode('labels')} testID="metrics-mode-labels" />
            </Row>
            {mode === 'counts' ? (
              <>
                <Row wrap gap={space.xs}>
                  {COUNT_EXAMPLES.map((e, i) => (
                    <Chip key={e.label} label={e.label} selected={e.v.every((x, j) => x === v[j])} onPress={() => setV([...e.v])} testID={`metrics-example-${i}`} />
                  ))}
                </Row>
                <Row wrap gap={space.sm}>
                  {['True positives (TP)', 'False positives (FP)', 'False negatives (FN)', 'True negatives (TN)'].map((label, i) => (
                    <View key={label} style={{ flex: 1, minWidth: 140 }}>
                      <Input label={label} value={v[i]!} onChangeText={(t) => set(i, t)} keyboardType="number-pad" testID={`metrics-${['tp', 'fp', 'fn', 'tn'][i]}`} />
                    </View>
                  ))}
                </Row>
              </>
            ) : (
              <>
                <Row wrap gap={space.xs}>
                  {LABEL_EXAMPLES.map((e, i) => (
                    <Chip
                      key={e.label}
                      label={e.label}
                      selected={actual === e.actual && predicted === e.predicted}
                      onPress={() => {
                        setActual(e.actual);
                        setPredicted(e.predicted);
                        setPositive(e.positive);
                      }}
                      testID={`metrics-labels-${i}`}
                    />
                  ))}
                </Row>
                <Input label="Actual labels" value={actual} onChangeText={setActual} multiline numberOfLines={2} autoCorrect={false} autoCapitalize="none" testID="metrics-actual" />
                <Input label="Predicted labels" value={predicted} onChangeText={setPredicted} multiline numberOfLines={2} autoCorrect={false} autoCapitalize="none" testID="metrics-predicted" />
                <Input label="Positive class (optional)" value={positive} onChangeText={setPositive} autoCorrect={false} autoCapitalize="none" testID="metrics-positive" />
              </>
            )}
            {error ? (
              <T variant="small" tone="danger" testID="metrics-error" accessibilityLiveRegion="polite">
                {error} Showing the last input that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {mode === 'counts' ? 'A false positive is a negative example called positive; a false negative is a positive example that was missed.' : 'Separate labels with spaces or commas. Two classes only. Leave the positive class empty to use 1, yes, true or the first label.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="metrics-answer" accessibilityLiveRegion="polite">
              Accuracy {r.metrics[0]!.text}
            </T>
            <MonoTable
              header={['', `Predicted ${last.positive}`, `Predicted ${last.negative}`, 'Total']}
              rows={[
                [`Actual ${last.positive}`, `TP ${tp}`, `FN ${fn}`, `${tp + fn}`],
                [`Actual ${last.negative}`, `FP ${fp}`, `TN ${tn}`, `${fp + tn}`],
                ['Total', `${tp + fp}`, `${fn + tn}`, `${r.total}`],
              ]}
              label="The confusion matrix: actual class in the rows, predicted class in the columns"
              testID="metrics-matrix"
            />
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="metrics-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every measure</T>
            {r.metrics.map((m) => (
              <View key={m.id}>
                <T variant="smallStrong">{m.name}</T>
                <T variant="small" testID={`metric-${m.id}`}>
                  {m.formula} = {m.working} = {m.text}
                </T>
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Precision asks: of everything called positive, how much really was? Recall asks: of everything really positive, how much was found? F1 is their harmonic mean, so it is low if either is low.</T>
            <T variant="small">Accuracy misleads when one class is rare: calling everything negative can score 99% and still find nothing.</T>
            <T variant="caption" tone="faint">Values are rounded to 4 decimal places. Some books put predicted classes in the rows and actual in the columns; check which way your matrix is drawn before reading FP and FN from it.</T>
          </Stack>
        </Card>
        <PractiseLink topics="confusion" />
      </Stack>
    </Screen>
  );
}
