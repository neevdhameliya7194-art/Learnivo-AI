import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { fmtStrat, parseStrat, solveStrat, STRAT_EXAMPLES, type StratResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** For each group: its part of the population, and its part of both samples. */
function Shares({ r, width }: { r: StratResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(Math.max(width, 280), 520);
  const { strata, n } = r.input;
  const parts = strata.map((s, i) => [s.size / r.total, r.proportional[i]! / n, r.neyman[i]! / n] as const);
  const top = Math.max(...parts.flat());
  const colors = [c.textMuted, c.secondary, c.accent];
  const X = (v: number) => (v / top) * (w - 70);
  return (
    <Svg width={w} height={strata.length * 76}>
      <G>
        {strata.map((s, i) => (
          <G key={s.name}>
            <SvgText x={4} y={i * 76 + 15} fontSize={12.5} fontWeight="700" fill={c.text}>
              {`${s.name} (spread ${fmtStrat(s.sd)})`}
            </SvgText>
            {parts[i]!.map((v, k) => (
              <G key={k}>
                <Rect x={4} y={i * 76 + 21 + k * 16} width={Math.max(2, X(v))} height={12} rx={3} fill={colors[k]} />
                <SvgText x={10 + Math.max(2, X(v))} y={i * 76 + 31 + k * 16} fontSize={11} fill={c.text}>
                  {k === 0 ? `${fmtStrat(Number((100 * v).toFixed(1)))}%` : String(k === 1 ? r.proportional[i] : r.neyman[i])}
                </SvgText>
              </G>
            ))}
          </G>
        ))}
      </G>
    </Svg>
  );
}

const START = STRAT_EXAMPLES[0]!;

export default function StratSampLab() {
  const { c } = useTheme();
  const [rows, setRows] = useState(START.rows);
  const [n, setN] = useState(START.n);
  const [width, setWidth] = useState(320);
  const parsed = parseStrat(rows, n);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<StratResult>(() => solveStrat(parseStrat(START.rows, START.n).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveStrat(parsed.values));
  const r = last;
  const f = fmtStrat;
  const { strata } = r.input;
  const sum = strata.reduce((a, s) => a + s.size * s.sd, 0);

  return (
    <Screen title="Stratified sampling" subtitle="Split people into groups first, then decide how many to ask in each one." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {STRAT_EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={rows === e.rows && n === e.n}
                  onPress={() => {
                    setRows(e.rows);
                    setN(e.n);
                  }}
                  testID={`sts-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Groups: name, size, mean, standard deviation" value={rows} onChangeText={setRows} multiline autoCorrect={false} testID="sts-rows" />
            <Input label="People to ask in all" value={n} onChangeText={setN} keyboardType="number-pad" testID="sts-n" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sts-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="sts-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Who gets how many</T>
            <View
              onLayout={(ev) => setWidth(ev.nativeEvent.layout.width)}
              accessible
              accessibilityRole="image"
              accessibilityLabel={strata.map((s, i) => `${s.name}: ${r.proportional[i]} by size, ${r.neyman[i]} by size and spread`).join('. ')}
              style={{ alignItems: 'center' }}>
              <Shares r={r} width={width} />
            </View>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.textMuted} mark="▬" label="part of the population" />
              <LegendItem color={c.secondary} mark="▬" label="sample by size" />
              <LegendItem color={c.accent} mark="▬" label="sample by size × spread" />
            </Row>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">The working</T>
            <MonoTable
              label="Shares of each group"
              header={['group', 'N', 's', 'N·s', 'by size', 'best']}
              rows={strata.map((s, i) => [s.name, f(s.size), f(s.sd), f(s.size * s.sd), f((r.input.n * s.size) / r.total), f((r.input.n * s.size * s.sd) / sum)])}
              testID="sts-table"
            />
            <T variant="caption" tone="muted">
              {'Shares before rounding. Everybody gets at least 1, and no group more than its size.'}
            </T>
            <T variant="small" testID="sts-mean">{`Mean of the whole population: ${f(r.mean)}.`}</T>
            <T variant="small" testID="sts-errors">{`Standard error: ${f(r.seNeyman)} by size × spread, ${f(r.seProportional)} by size, ${f(r.seSimple)} without groups.`}</T>
            <T variant="small" testID="sts-equal">{`A plain random sample needs ${r.equal} people to be as exact as these ${r.input.n}.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {'by size:  n · Nₕ ÷ N\nNeyman:   n · Nₕsₕ ÷ Σ Nₕsₕ'}
            </T>
            <T variant="small">{'Ask more people where they differ more. A group whose members all agree needs only a few.'}</T>
            <T variant="small">{'Groups help when they differ from each other. If all groups are alike, nothing is gained.'}</T>
            <T variant="small">{'With unequal shares, weight each group mean by the size of its group. The plain mean of the whole sample would be wrong.'}</T>
            <T variant="caption" tone="faint">
              {'Limits: the spreads must be known or guessed from an earlier survey, asking costs the same everywhere, and everybody answers. The best whole shares can differ by one from simple rounding.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="stratsamp" />
      </Stack>
    </Screen>
  );
}
