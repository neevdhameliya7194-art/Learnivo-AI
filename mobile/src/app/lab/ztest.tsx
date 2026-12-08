import { useState } from 'react';
import { Z_ALPHAS, Z_TAILS, parseZ, solveZ, type ZAlpha, type ZResult, type ZTail } from '@learnivo/shared';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Mean 52 against 50', mean: '52', mu0: '50', sigma: '6', n: '36', tail: 'two', alpha: 0.05 },
  { label: 'Bulb life below 1600 h', mean: '1570', mu0: '1600', sigma: '120', n: '100', tail: 'less', alpha: 0.01 },
  { label: 'Same sample at 1%', mean: '52', mu0: '50', sigma: '6', n: '36', tail: 'two', alpha: 0.01 },
] as const;

export default function ZTestLab() {
  const [mean, setMean] = useState<string>(EXAMPLES[0].mean);
  const [mu0, setMu0] = useState<string>(EXAMPLES[0].mu0);
  const [sigma, setSigma] = useState<string>(EXAMPLES[0].sigma);
  const [n, setN] = useState<string>(EXAMPLES[0].n);
  const [tail, setTail] = useState<ZTail>('two');
  const [alpha, setAlpha] = useState<ZAlpha>(0.05);
  const parsed = parseZ(mean, mu0, sigma, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<ZResult>(() => solveZ({ mean: 52, mu0: 50, sigma: 6, n: 36, tail: 'two', alpha: 0.05 }));
  const v = parsed.values;
  const li = last.input;
  if (v && (v.mean !== li.mean || v.mu0 !== li.mu0 || v.sigma !== li.sigma || v.n !== li.n || tail !== li.tail || alpha !== li.alpha)) setLast(solveZ({ ...v, tail, alpha }));
  const r = last;

  return (
    <Screen title="Hypothesis test for a mean" subtitle="The one-sample z-test step by step, with the p-value and the confidence interval that goes with it." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={mean === e.mean && mu0 === e.mu0 && sigma === e.sigma && n === e.n && tail === e.tail && alpha === e.alpha}
                  onPress={() => {
                    setMean(e.mean);
                    setMu0(e.mu0);
                    setSigma(e.sigma);
                    setN(e.n);
                    setTail(e.tail);
                    setAlpha(e.alpha);
                  }}
                  testID={`z-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Sample mean x̄" value={mean} onChangeText={setMean} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="z-mean" />
            <Input label="Claimed mean μ₀" value={mu0} onChangeText={setMu0} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="z-mu0" />
            <Input label="Standard deviation σ" value={sigma} onChangeText={setSigma} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="z-sigma" />
            <Input label="Sample size n" value={n} onChangeText={setN} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="z-n" />
            <T variant="smallStrong">Alternative hypothesis</T>
            <Row wrap gap={space.xs}>
              {Z_TAILS.map((t) => (
                <Chip key={t.id} label={t.name} selected={tail === t.id} onPress={() => setTail(t.id)} testID={`z-tail-${t.id}`} />
              ))}
            </Row>
            <T variant="smallStrong">Level of significance</T>
            <Row wrap gap={space.xs}>
              {Z_ALPHAS.map((a) => (
                <Chip key={a} label={`${a * 100}%`} selected={alpha === a} onPress={() => setAlpha(a)} testID={`z-alpha-${a * 100}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="z-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="z-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`z-line-${l.id}`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'The p-value is the chance of a sample at least this far from μ₀ if H₀ were true. Reject H₀ when it is below the level of significance; that is the same as z falling in the critical region.'}</T>
            <T variant="small">{'A two-tailed test at level α rejects exactly when μ₀ lies outside the (1 − α) confidence interval.'}</T>
            <T variant="caption" tone="faint">
              {'The z-test needs σ to be known, or a large sample (about 30 or more) so that the sample standard deviation can stand in for it. For a small sample with σ unknown use the t-test, which this lab does not do. Critical values are the usual table values (1.645, 1.96, 2.576 and 1.282, 1.645, 2.326).'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="ztest" />
      </Stack>
    </Screen>
  );
}
