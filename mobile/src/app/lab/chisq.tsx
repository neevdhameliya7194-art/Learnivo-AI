import { useState } from 'react';
import { CHI_ALPHAS, parseChi, solveChi, type ChiAlpha, type ChiResult } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES: { label: string; observed: string; ratio: string; alpha: ChiAlpha }[] = [
  { label: 'Is the die fair?', observed: '18 22 20 25 15 20', ratio: '', alpha: 0.05 },
  { label: 'Peas in 9 : 3 : 3 : 1', observed: '315 108 101 32', ratio: '9 3 3 1', alpha: 0.05 },
  { label: 'Coin, 30 heads in 100', observed: '30 70', ratio: '1 1', alpha: 0.01 },
  { label: 'Too little data', observed: '8 2 3', ratio: '', alpha: 0.05 },
];

export default function ChiSquareLab() {
  const [observed, setObserved] = useState(EXAMPLES[0]!.observed);
  const [ratio, setRatio] = useState(EXAMPLES[0]!.ratio);
  const [alpha, setAlpha] = useState<ChiAlpha>(EXAMPLES[0]!.alpha);
  const parsed = parseChi(observed, ratio, alpha);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ChiResult>(() => solveChi({ observed: [18, 22, 20, 25, 15, 20], ratio: undefined, alpha: 0.05 }));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveChi(parsed.values));
  const r = last;

  return (
    <Screen title="Chi-square test" subtitle="Goodness of fit: do observed counts match an expected pattern? Expected counts, the test statistic, critical value, p-value and the decision." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={observed === e.observed && ratio === e.ratio && alpha === e.alpha}
                  onPress={() => {
                    setObserved(e.observed);
                    setRatio(e.ratio);
                    setAlpha(e.alpha);
                  }}
                  testID={`chi-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Observed counts, one for each category" value={observed} onChangeText={setObserved} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="chi-observed" />
            <Input label="Expected ratio (empty = all categories equal)" value={ratio} onChangeText={setRatio} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="chi-ratio" />
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {CHI_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`chi-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="chi-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="chi-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" tone={l.id === 'small' ? 'warning' : 'default'} testID={`chi-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'χ² = Σ(O − E)²/E adds up how far each observed count is from its expected count. A large value means the pattern does not fit; the test is always one-tailed on the right.'}</T>
            <T variant="small">{'Degrees of freedom are the number of categories minus 1, because the expected counts are forced to share the same total.'}</T>
            <T variant="caption" tone="faint">
              {'Goodness of fit with a fully stated pattern and 2 to 12 categories. Critical values are the usual table values. If a parameter is estimated from the data, one more degree of freedom is lost for each, which is not done here. Tests of independence in a two-way table are not covered.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="chisq" />
      </Stack>
    </Screen>
  );
}
