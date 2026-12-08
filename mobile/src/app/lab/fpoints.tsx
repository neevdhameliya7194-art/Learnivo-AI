import { useState } from 'react';
import { FP_FACTORS, FP_TYPES, parseFactors, parseFpCount, solveFp, type FpCounts, type FpResult, type FpTypeId } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

type Fields = Record<FpTypeId, string> & { factors: string };

const EXAMPLES: { label: string; fields: Fields }[] = [
  { label: 'All average', fields: { ei: '32', eo: '60', eq: '24', ilf: '8', eif: '2', factors: '46' } },
  { label: 'Mixed complexity', fields: { ei: '3 4 2', eo: '0 5 0', eq: '2 0 1', ilf: '1 1 1', eif: '0', factors: '3 3 3 3 3 3 3 3 3 3 3 3 3 3' } },
  { label: 'Small tool', fields: { ei: '6 0 0', eo: '4 0 0', eq: '5 0 0', ilf: '2 0 0', eif: '1 0 0', factors: '14' } },
  { label: 'Every rating 5', fields: { ei: '10', eo: '10', eq: '10', ilf: '10', eif: '10', factors: '70' } },
];

function read(f: Fields): { counts?: FpCounts; sum?: number; error?: string } {
  const counts: Partial<FpCounts> = {};
  for (const t of FP_TYPES) {
    const p = parseFpCount(f[t.id], t.name);
    if (!p.values) return { error: p.error };
    counts[t.id] = p.values;
  }
  const pf = parseFactors(f.factors);
  if (pf.sum === undefined) return { error: pf.error };
  return { counts: counts as FpCounts, sum: pf.sum };
}

const key = (r: FpResult) => `${FP_TYPES.map((t) => r.counts[t.id].join(',')).join(';')}|${r.factorSum}`;

export default function FunctionPointsLab() {
  const [f, setF] = useState<Fields>(EXAMPLES[0]!.fields);
  const parsed = read(f);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<FpResult>(() => {
    const first = read(EXAMPLES[0]!.fields);
    return solveFp(first.counts!, first.sum!);
  });
  if (parsed.counts && parsed.sum !== undefined) {
    const next = solveFp(parsed.counts, parsed.sum);
    if (key(next) !== key(last)) setLast(next);
  }
  const r = last;

  return (
    <Screen title="Function point analysis" subtitle="Size a system from what it does for its users: five weighted function types, then the adjustment for fourteen general characteristics." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={(Object.keys(e.fields) as (keyof Fields)[]).every((k) => f[k] === e.fields[k])} onPress={() => setF(e.fields)} testID={`fp-example-${i}`} />
              ))}
            </Row>
            {FP_TYPES.map((t) => (
              <Input
                key={t.id}
                label={`${t.name} (${t.short})`}
                value={f[t.id]}
                onChangeText={(text) => setF((old) => ({ ...old, [t.id]: text }))}
                autoCorrect={false}
                keyboardType="numbers-and-punctuation"
                testID={`fp-${t.id}`}
              />
            ))}
            <T variant="caption" tone="faint">
              {'Type one count if all are of average complexity, or three counts in the order simple, average, complex (for example 3 4 2).'}
            </T>
            <Input label="Ratings of the 14 characteristics" value={f.factors} onChangeText={(text) => setF((old) => ({ ...old, factors: text }))} autoCorrect={false} keyboardType="numbers-and-punctuation" testID="fp-factors" />
            <T variant="caption" tone="faint">
              {'Type their total (0 to 70), or all 14 ratings, each from 0 (no influence) to 5 (essential).'}
            </T>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="fp-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="fp-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            {r.lines.map((l) => (
              <T key={l.id} variant="small" testID={`fp-${l.id}-line`}>
                {l.text}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Counting the unadjusted points</T>
            <MonoTable
              header={['Type', 'Simple', 'Average', 'Complex', 'Points']}
              rows={[
                ...r.rows.map((x, i) => [x.short, ...x.counts.map((c, j) => `${c} × ${FP_TYPES[i]!.weights[j]}`), String(x.subtotal)]),
                ['UFP', '', '', '', String(r.ufp)],
              ]}
              label="For each function type, the number counted times its weight at each complexity, and the points that gives"
              testID="fp-table"
            />
            {r.rows.map((x) => (
              <T key={x.id} variant="small" testID={`fp-row-${x.id}`}>
                {x.name}: {x.working}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">What is counted</T>
            {FP_TYPES.map((t) => (
              <T key={t.id} variant="small">
                {t.short}: {t.about}.
              </T>
            ))}
            <T variant="smallStrong">The 14 general system characteristics</T>
            <T variant="small" testID="fp-factor-list">
              {FP_FACTORS.join(', ')}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Function points measure size from the user’s side, so they can be counted from the requirements before any code exists and do not depend on the programming language. Lines of code have neither property.'}</T>
            <T variant="small">{'Once you have FP, productivity = FP per person-month, quality = defects per FP and cost = money per FP let you compare projects.'}</T>
            <T variant="caption" tone="faint">
              {'These are the standard Albrecht and IFPUG weights. Deciding whether an item is simple, average or complex needs the counting rules (how many data elements and files it touches), which this lab leaves to you. Some textbooks name the adjustment CAF instead of VAF.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="fp" />
      </Stack>
    </Screen>
  );
}
