import { useState } from 'react';
import { chooseRoot, parseTable, PLAY_TENNIS, show3, type DataTable, type TreeChoice } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Play tennis (14 rows)', text: PLAY_TENNIS },
  { label: 'Buys computer', text: 'Age, Income, Student, Buys\nYouth, High, No, No\nYouth, High, No, No\nMiddle, High, No, Yes\nSenior, Medium, No, Yes\nSenior, Low, Yes, Yes\nSenior, Low, Yes, No\nMiddle, Low, Yes, Yes\nYouth, Medium, No, No\nYouth, Low, Yes, Yes\nSenior, Medium, Yes, Yes' },
  { label: 'ID column trap', text: 'Id, Size, Class\na, big, Yes\nb, big, Yes\nc, big, Yes\nd, small, No\ne, small, No\nf, small, Yes' },
] as const;

export default function DecisionTreeLab() {
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const parsed = parseTable(text);
  // The last valid table stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ t: DataTable; r: TreeChoice; text: string }>(() => {
    const t = parseTable(EXAMPLES[0].text).table!;
    return { t, r: chooseRoot(t), text: EXAMPLES[0].text };
  });
  if (parsed.table && last.text !== text) setLast({ t: parsed.table, r: chooseRoot(parsed.table), text });
  const { t, r } = last;
  const agree = r.bestGain === r.bestRatio && r.bestGain === r.bestGini;

  return (
    <Screen title="Decision tree: choosing the root" subtitle="Entropy of the class, then the information gain, gain ratio and Gini index of every attribute." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={text === e.text} onPress={() => setText(e.text)} testID={`dtree-example-${i}`} />
              ))}
            </Row>
            <Input label="Table: column names, then one row per line" value={text} onChangeText={setText} multiline numberOfLines={8} autoCorrect={false} autoCapitalize="none" testID="dtree-table" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="dtree-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last table that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Put commas between the values. The last column is the class to predict. Up to 24 rows and 5 attributes.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="dtree-answer" accessibilityLiveRegion="polite">
              Root: {r.bestGain} (highest information gain)
            </T>
            {r.steps.map((s) => (
              <T key={s} variant="small" testID="dtree-entropy">
                {s}
              </T>
            ))}
            <MonoTable
              header={['Attribute', 'Entropy after', 'Gain', 'Split info', 'Gain ratio', 'Gini after']}
              rows={r.scores.map((s) => [s.attribute, show3(s.after), show3(s.gain), show3(s.splitInfo), show3(s.gainRatio), show3(s.giniAfter)])}
              label={`Scores of the ${r.scores.length} attributes for predicting ${t.target}`}
              testID="dtree-scores"
            />
            <T variant="small" tone="muted" testID="dtree-choice">
              {agree
                ? `All three measures choose ${r.bestGain}: ID3 (gain), C4.5 (gain ratio) and CART (smallest Gini).`
                : `ID3 (gain) chooses ${r.bestGain}, C4.5 (gain ratio) chooses ${r.bestRatio} and CART (smallest Gini) chooses ${r.bestGini}.`}
            </T>
          </Stack>
        </Card>

        {r.scores.map((s) => (
          <Card key={s.attribute}>
            <Stack gap={space.sm}>
              <T variant="h3">{s.attribute}</T>
              {s.steps.map((line, i) => (
                <T key={i} variant="small" testID="dtree-step">
                  {line}
                </T>
              ))}
              <T variant="small" tone="muted">
                Split info = {show3(s.splitInfo)}, so gain ratio = {show3(s.gainRatio)}. Gini before = {show3(r.gini)}, after = {show3(s.giniAfter)}.
              </T>
            </Stack>
          </Card>
        ))}

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Entropy = −Σ p log₂ p measures how mixed the classes are: 0 when all rows agree, 1 bit for an even two-class split. Gain = entropy before − weighted entropy after.</T>
            <T variant="small">Gain favours attributes with many values (an ID column gets the full gain and predicts nothing new). Gain ratio divides by the split information to correct this.</T>
            <T variant="caption" tone="faint">Values are rounded to 3 decimal places, so the last digit can differ from a book that rounds each step. This lab picks only the root; repeat the same sums on each branch to grow the tree. Gini here is the multi-way weighted index, not the two-way splits CART uses.</T>
          </Stack>
        </Card>
        <PractiseLink topics="entropy" />
      </Stack>
    </Screen>
  );
}
