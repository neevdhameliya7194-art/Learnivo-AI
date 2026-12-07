import { Plus } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { bayes, binomial, checkBinomial, checkNormal, checkPoisson, normalProbability, poisson, r4, showP, STAT_LIMITS, type BayesResult, type DiscreteResult, type Hypothesis, type NormalResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';
import { PractiseLink } from '@/components/lab/PractiseLink';

type Mode = 'binomial' | 'poisson' | 'normal' | 'bayes';
const MODES: { value: Mode; label: string }[] = [
  { value: 'binomial', label: 'Binomial' },
  { value: 'poisson', label: 'Poisson' },
  { value: 'normal', label: 'Normal' },
  { value: 'bayes', label: 'Bayes’ theorem' },
];
const num = (t: string) => (/^-?(\d+\.?\d*|\.\d+)$/.test(t.trim()) ? Number(t) : NaN);
const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : NaN);

function Field({ label, value, onChangeText, testID }: { label: string; value: string; onChangeText: (t: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={onChangeText} keyboardType="numbers-and-punctuation" autoCapitalize="none" maxLength={12} testID={testID} />
    </View>
  );
}

function Problem({ children }: { children: string }) {
  return (
    <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="pr-error">
      {children}
    </T>
  );
}

function Steps({ steps }: { steps: string[] }) {
  return (
    <Stack gap={space.xs}>
      {steps.map((s, i) => (
        <T key={i} variant="small" testID="pr-step">
          {i + 1}. {s}
        </T>
      ))}
    </Stack>
  );
}

function Discrete({ r, k }: { r: DiscreteResult; k: number }) {
  return (
    <>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h2" selectable accessibilityLiveRegion="polite" testID="pr-exactly">
            P(X = {k}) = {showP(r.exactly)}
          </T>
          <Row wrap gap={space.md}>
            <T variant="bodyStrong" testID="pr-at-most">
              P(X ≤ {k}) = {showP(r.atMost)}
            </T>
            <T variant="bodyStrong" testID="pr-at-least">
              P(X ≥ {k}) = {showP(r.atLeast)}
            </T>
          </Row>
          <T variant="small" tone="muted" testID="pr-moments">
            Mean {r4(r.mean)}, variance {r4(r.variance)}, standard deviation {r4(Math.sqrt(r.variance))}.
          </T>
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.sm}>
          <T variant="h3">Working</T>
          <Steps steps={r.steps} />
          <MonoTable header={['k', 'P(X = k)', 'P(X ≤ k)']} rows={r.table} label="Probabilities near k" testID="pr-table" />
        </Stack>
      </Card>
    </>
  );
}

function Binomial() {
  const [n, setN] = useState('10');
  const [p, setP] = useState('0.5');
  const [k, setK] = useState('3');
  const error = checkBinomial(whole(n), num(p), whole(k));
  const [shown, setShown] = useState({ n: 10, p: 0.5, k: 3 });
  if (!error && (shown.n !== whole(n) || shown.p !== num(p) || shown.k !== whole(k))) setShown({ n: whole(n), p: num(p), k: whole(k) });
  const r = useMemo(() => binomial(shown.n, shown.p, shown.k), [shown]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <T variant="small" tone="muted">
            n independent trials, each a success with probability p. X is the number of successes.
          </T>
          <Row wrap gap={space.sm}>
            <Field label="Trials n" value={n} onChangeText={setN} testID="pr-n" />
            <Field label="Probability p" value={p} onChangeText={setP} testID="pr-p" />
            <Field label="Successes k" value={k} onChangeText={setK} testID="pr-k" />
          </Row>
          {error ? <Problem>{error}</Problem> : null}
        </Stack>
      </Card>
      <Discrete r={r} k={shown.k} />
    </>
  );
}

function Poisson() {
  const [lambda, setLambda] = useState('2');
  const [k, setK] = useState('3');
  const error = checkPoisson(num(lambda), whole(k));
  const [shown, setShown] = useState({ lambda: 2, k: 3 });
  if (!error && (shown.lambda !== num(lambda) || shown.k !== whole(k))) setShown({ lambda: num(lambda), k: whole(k) });
  const r = useMemo(() => poisson(shown.lambda, shown.k), [shown]);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <T variant="small" tone="muted">
            Events that happen independently at an average rate of λ per interval. X is the number of events in one interval.
          </T>
          <Row wrap gap={space.sm}>
            <Field label="Mean λ" value={lambda} onChangeText={setLambda} testID="pr-lambda" />
            <Field label="Events k" value={k} onChangeText={setK} testID="pr-k" />
          </Row>
          {error ? <Problem>{error}</Problem> : null}
        </Stack>
      </Card>
      <Discrete r={r} k={shown.k} />
    </>
  );
}

function Normal() {
  const [mu, setMu] = useState('70');
  const [sigma, setSigma] = useState('10');
  const [a, setA] = useState('60');
  const [b, setB] = useState('80');
  const lo = a.trim() === '' ? null : num(a);
  const hi = b.trim() === '' ? null : num(b);
  const error = checkNormal(num(mu), num(sigma), lo, hi);
  const [shown, setShown] = useState<NormalResult>(() => normalProbability(70, 10, 60, 80));
  const current = error ? null : normalProbability(num(mu), num(sigma), lo, hi);
  if (current && current.steps.join('|') !== shown.steps.join('|')) setShown(current);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <T variant="small" tone="muted">
            X is normal with mean μ and standard deviation σ. Leave one box empty for “less than” or “greater than”.
          </T>
          <Row wrap gap={space.sm}>
            <Field label="Mean μ" value={mu} onChangeText={setMu} testID="pr-mu" />
            <Field label="Std. deviation σ" value={sigma} onChangeText={setSigma} testID="pr-sigma" />
          </Row>
          <Row wrap gap={space.sm}>
            <Field label="X greater than" value={a} onChangeText={setA} testID="pr-a" />
            <Field label="X less than" value={b} onChangeText={setB} testID="pr-b" />
          </Row>
          {error ? <Problem>{error}</Problem> : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="h2" selectable accessibilityLiveRegion="polite" testID="pr-normal">
            {shown.label} = {showP(shown.probability)}
          </T>
          <T variant="small" tone="muted">
            That is {r4(shown.probability * 100)}% of the area under the curve.
          </T>
          <Steps steps={shown.steps} />
          <T variant="caption" tone="faint">
            Φ(z) is the standard normal table value, worked out here to 4 decimal places like the printed table.
          </T>
        </Stack>
      </Card>
    </>
  );
}

const MACHINES: Hypothesis[] = [
  { name: 'Machine A', prior: '25%', likelihood: '5%' },
  { name: 'Machine B', prior: '35%', likelihood: '4%' },
  { name: 'Machine C', prior: '40%', likelihood: '2%' },
];
const TEST: Hypothesis[] = [
  { name: 'Ill', prior: '0.01', likelihood: '0.99' },
  { name: 'Healthy', prior: '0.99', likelihood: '0.05' },
];

function Bayes() {
  const [rows, setRows] = useState<Hypothesis[]>(MACHINES);
  const r = useMemo(() => bayes(rows), [rows]);
  const [shown, setShown] = useState<BayesResult>(() => bayes(MACHINES).result!);
  if (r.result && r.result.steps.join('|') !== shown.steps.join('|')) setShown(r.result);
  const set = (i: number, patch: Partial<Hypothesis>) => setRows((x) => x.map((h, j) => (j === i ? { ...h, ...patch } : h)));
  const same = (list: Hypothesis[]) => JSON.stringify(list) === JSON.stringify(rows);
  return (
    <>
      <Card>
        <Stack gap={space.sm}>
          <Row wrap gap={space.xs}>
            <Chip label="Three machines, one defective item" selected={same(MACHINES)} onPress={() => setRows(MACHINES)} testID="pr-bayes-example-0" />
            <Chip label="A positive medical test" selected={same(TEST)} onPress={() => setRows(TEST)} testID="pr-bayes-example-1" />
          </Row>
          <T variant="small" tone="muted">
            For each case, give its probability and the chance of the evidence if that case is true. Write 0.3, 3/10 or 30%.
          </T>
          {rows.map((h, i) => (
            <Row key={i} wrap gap={space.xs} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 2, minWidth: 120 }}>
                <Input label={`Case ${i + 1}`} value={h.name} onChangeText={(t) => set(i, { name: t })} maxLength={24} testID={`pr-h-name-${i}`} />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="P(case)" accessibilityLabel={`Probability of case ${i + 1}`} value={h.prior} onChangeText={(t) => set(i, { prior: t })} autoCapitalize="none" maxLength={12} testID={`pr-h-prior-${i}`} />
              </View>
              <View style={{ flex: 1, minWidth: 90 }}>
                <Input label="P(E | case)" accessibilityLabel={`Chance of the evidence in case ${i + 1}`} value={h.likelihood} onChangeText={(t) => set(i, { likelihood: t })} autoCapitalize="none" maxLength={12} testID={`pr-h-like-${i}`} />
              </View>
            </Row>
          ))}
          {rows.length < STAT_LIMITS.hypotheses ? <Button title="Add a case" icon={Plus} size="sm" variant="ghost" onPress={() => setRows((x) => [...x, { name: '', prior: '', likelihood: '' }])} testID="pr-h-add" /> : null}
          {r.error ? <Problem>{r.error}</Problem> : null}
        </Stack>
      </Card>
      <Card accent>
        <Stack gap={space.sm}>
          <T variant="caption" tone="muted">
            Given that the evidence E happened
          </T>
          {shown.rows.map((x) => (
            <T key={x.name} variant="h3" selectable testID="pr-posterior">
              P({x.name} | E) = {x.posterior}
              {x.posterior.includes('/') ? ` ≈ ${r4(x.posteriorDecimal)}` : ''}
            </T>
          ))}
          <T variant="small" tone="muted" testID="pr-total">
            P(E) = {shown.total}
            {shown.total.includes('/') ? ` ≈ ${r4(shown.totalDecimal)}` : ''}
          </T>
        </Stack>
      </Card>
      <Card>
        <Stack gap={space.sm}>
          <T variant="h3">Working</T>
          <Steps steps={shown.steps} />
          <T variant="caption" tone="faint">
            Everything is kept as exact fractions, so there is no rounding in the working.
          </T>
        </Stack>
      </Card>
    </>
  );
}

export default function ProbabilityLab() {
  const [mode, setMode] = useState<Mode>('binomial');
  return (
    <Screen title="Probability" subtitle="Binomial, Poisson and normal probabilities, and Bayes’ theorem, with the working." back>
      <Stack gap={space.md}>
        <Row wrap gap={space.xs}>
          {MODES.map((m) => (
            <Chip key={m.value} label={m.label} selected={mode === m.value} onPress={() => setMode(m.value)} testID={`pr-mode-${m.value}`} />
          ))}
        </Row>
        {mode === 'binomial' ? <Binomial /> : mode === 'poisson' ? <Poisson /> : mode === 'normal' ? <Normal /> : <Bayes />}
        <PractiseLink topics="binomial" />
      </Stack>
    </Screen>
  );
}
