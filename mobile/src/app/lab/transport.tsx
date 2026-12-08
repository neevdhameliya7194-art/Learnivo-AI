import { useState } from 'react';
import { TRANSPORT_METHODS, parseTransport, solveTransport, type TransportMethod, type TransportResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook 3 × 4', costs: '19 30 50 10\n70 30 40 60\n40 8 70 20', supply: '7 9 18', demand: '5 8 7 14' },
  { label: 'More supply than demand', costs: '4 6\n5 3', supply: '30 40', demand: '20 25' },
  { label: 'More demand than supply', costs: '6 4 1\n3 8 7\n4 4 2', supply: '50 40 60', demand: '20 95 80' },
  { label: 'Degenerate start', costs: '2 3\n4 1', supply: '10 20', demand: '10 20' },
] as const;

interface Shown {
  key: string;
  r: TransportResult;
}
const solve = (costs: string, supply: string, demand: string, method: TransportMethod): { shown?: Shown; error?: string } => {
  const p = parseTransport(costs, supply, demand);
  if (!p.problem) return { error: p.error };
  return { shown: { key: `${method}|${p.problem.costs.map((r) => r.join(',')).join(';')}|${p.problem.supply.join(',')}|${p.problem.demand.join(',')}`, r: solveTransport(p.problem, method) } };
};

export default function TransportLab() {
  const [costs, setCosts] = useState<string>(EXAMPLES[0].costs);
  const [supply, setSupply] = useState<string>(EXAMPLES[0].supply);
  const [demand, setDemand] = useState<string>(EXAMPLES[0].demand);
  const [method, setMethod] = useState<TransportMethod>('vam');
  const now = solve(costs, supply, demand, method);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].costs, EXAMPLES[0].supply, EXAMPLES[0].demand, 'vam').shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const label = TRANSPORT_METHODS.find((m) => m.id === r.method)!.label;

  return (
    <Screen title="Transportation problem" subtitle="A starting solution by the north-west corner rule, least cost or Vogel's method, compared with the true minimum." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={costs === e.costs && supply === e.supply && demand === e.demand}
                  onPress={() => {
                    setCosts(e.costs);
                    setSupply(e.supply);
                    setDemand(e.demand);
                  }}
                  testID={`tr-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Cost table: one source per line" value={costs} onChangeText={setCosts} multiline numberOfLines={4} autoCorrect={false} testID="tr-costs" />
            <Input label="Supply of each source" value={supply} onChangeText={setSupply} testID="tr-supply" />
            <Input label="Demand of each destination" value={demand} onChangeText={setDemand} testID="tr-demand" />
            <T variant="smallStrong">Method</T>
            <Row wrap gap={space.xs}>
              {TRANSPORT_METHODS.map((m) => (
                <Chip key={m.id} label={m.label} selected={method === m.id} onPress={() => setMethod(m.id)} testID={`tr-method-${m.id}`} />
              ))}
            </Row>
            {now.error ? (
              <T variant="small" tone="danger" testID="tr-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Whole numbers separated by spaces. Up to 5 sources and 6 destinations.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="tr-answer" accessibilityLiveRegion="polite">
              {label}: total cost {r.total}
            </T>
            <T variant="small" testID="tr-balance">
              {r.balanceLine}
            </T>
            <T variant="small" testID="tr-cost-line">
              {r.costLine}
            </T>
            <T variant="small" testID="tr-degenerate">
              {r.degenerateLine}
            </T>
            <T variant="smallStrong" testID="tr-optimum">
              {r.optimumLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Allocation</T>
            <MonoTable
              header={['', ...r.colNames, 'Supply']}
              rows={[...r.allocation.map((row, i) => [r.rowNames[i]!, ...row.map((x, j) => (x === null ? `(${r.costs[i]![j]})` : `${x} (${r.costs[i]![j]})`)), String(r.supply[i])]), ['Demand', ...r.demand.map(String), String(r.supply.reduce((a, b) => a + b, 0))]]}
              label="The amount sent from each source to each destination, with the unit cost of every cell in brackets, and the supply and demand totals"
              testID="tr-table"
            />
            <T variant="caption" tone="muted">
              {'Each cell shows the amount sent, then the unit cost in brackets. A cell with only a bracket is not used.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Steps</T>
            {r.steps.map((s, i) => (
              <T key={i} variant="small" testID={`tr-step-${i}`}>
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'North-west corner ignores the costs, so it is quick but usually far from the best. Least cost always takes the cheapest open cell. Vogel looks one step ahead: the penalty of a row or column is the gap between its two cheapest open cells, the price of missing the cheapest.'}</T>
            <T variant="small">{'All three give only a starting solution. It is then tested and improved by the MODI (u-v) or stepping-stone method, which needs exactly m + n − 1 used cells.'}</T>
            <T variant="caption" tone="faint">
              {'Ties are broken by the cheaper cell, then the larger amount, then the earlier row or column; books break ties differently, so your table can differ and still be correct. The minimum cost shown is computed exactly, but the MODI steps that reach it are not shown here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="transport" />
      </Stack>
    </Screen>
  );
}
