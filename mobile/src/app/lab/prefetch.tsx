import { useState } from 'react';
import { ScrollView } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { PREFETCH_EXAMPLES, PREFETCH_KINDS, parsePrefetch, solvePrefetch, type PrefetchKind, type PrefetchFields, type PrefetchResult } from '@learnivo/shared';
import { LegendItem, StepControls, useStepper } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const COL = 46;
const ROW = 46;
const LEFT = 44;

/** One box for each load, filled in as the loop runs. The number is the block. */
function Grid({ r, at }: { r: PrefetchResult; at: number }) {
  const { c } = useTheme();
  const { loads, rounds } = r.input;
  const tone = { miss: c.danger, early: c.accent, hit: c.textMuted };
  const mark = { miss: '✕', early: '⚡', hit: '✓' };
  return (
    <Svg width={LEFT + rounds * COL + 6} height={24 + loads.length * ROW}>
      <G>
        {Array.from({ length: rounds }, (_, i) => (
          <SvgText key={i} x={LEFT + i * COL + COL / 2} y={14} fontSize={11} textAnchor="middle" fill={c.text}>
            {String(i + 1)}
          </SvgText>
        ))}
        {loads.map((l, k) => (
          <SvgText key={l.name} x={4} y={24 + k * ROW + 25} fontSize={13} fontWeight="700" fill={c.text}>
            {l.name}
          </SvgText>
        ))}
        {r.steps.map((q, i) => {
          const seen = i <= at;
          const x = LEFT + q.round * COL + 3;
          const y = 22 + q.load * ROW + 2;
          const col = seen ? tone[q.outcome] : c.textMuted;
          return (
            <G key={i}>
              <Rect x={x} y={y} width={COL - 6} height={ROW - 8} rx={6} fill={col} fillOpacity={seen && q.outcome !== 'hit' ? 0.2 : 0.05} stroke={i === at ? c.text : col} strokeWidth={i === at ? 2.6 : 1.2} />
              <SvgText x={x + (COL - 6) / 2} y={y + 16} fontSize={12} fontWeight="700" textAnchor="middle" fill={c.text}>
                {String(q.block)}
              </SvgText>
              <SvgText x={x + (COL - 6) / 2} y={y + 31} fontSize={12} textAnchor="middle" fill={c.text}>
                {seen ? mark[q.outcome] : ''}
              </SvgText>
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

const pct = (v: number | null) => (v === null ? '—' : `${Math.round(v)} %`);

const START = PREFETCH_EXAMPLES[0]!.fields;

export default function PrefetchLab() {
  const { c } = useTheme();
  const [t, setT] = useState<PrefetchFields>(START);
  const parsed = parsePrefetch(t);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<PrefetchResult>(() => solvePrefetch(parsePrefetch(START).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solvePrefetch(parsed.values));
  const r = last;
  const s = useStepper(r.steps.length, JSON.stringify(r.input));
  const now = r.steps[s.index]!;
  const label = (k: PrefetchKind) => PREFETCH_KINDS.find((q) => q.id === k)!.label;

  return (
    <Screen title="Hardware prefetching" subtitle="The cache guesses which block comes next and fetches it before the program asks." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {PREFETCH_EXAMPLES.map((e, i) => (
                <Chip key={e.label} label={e.label} selected={JSON.stringify(t) === JSON.stringify(e.fields)} onPress={() => setT(e.fields)} testID={`pfe-example-${i}`} />
              ))}
            </Row>
            <Input label="Loads: name: start +step, or a list of addresses" value={t.loads} onChangeText={(loads) => setT({ ...t, loads })} multiline numberOfLines={3} autoCorrect={false} testID="pfe-loads" />
            <Input label="Rounds of the loop (3 to 12)" value={t.rounds} onChangeText={(rounds) => setT({ ...t, rounds })} keyboardType="number-pad" testID="pfe-rounds" />
            <T variant="small">Bytes in a block</T>
            <Row wrap gap={space.xs}>
              {([16, 32, 64] as const).map((b) => (
                <Chip key={b} label={String(b)} selected={t.block === b} onPress={() => setT({ ...t, block: b })} testID={`pfe-block-${b}`} />
              ))}
            </Row>
            <T variant="small">Prefetching</T>
            <Row wrap gap={space.xs}>
              {PREFETCH_KINDS.map((k) => (
                <Chip key={k.id} label={k.label} selected={t.kind === k.id} onPress={() => setT({ ...t, kind: k.id })} testID={`pfe-kind-${k.id}`} />
              ))}
            </Row>
            {parsed.error ? (
              <T variant="small" tone="danger" testID="pfe-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <T variant="h3" testID="pfe-answer" accessibilityLiveRegion="polite">
            {r.answer}
          </T>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Round by round</T>
            <ScrollView horizontal tabIndex={0} role="group" accessibilityLabel={`Loads in ${r.input.rounds} rounds. ${now.note} Scroll sideways if it is wider than the screen.`}>
              <Grid r={r} at={s.index} />
            </ScrollView>
            <Row wrap gap={space.sm}>
              <LegendItem color={c.danger} mark="✕" label="miss" />
              <LegendItem color={c.accent} mark="⚡" label="fetched early" />
              <LegendItem color={c.textMuted} mark="✓" label="hit, used before" />
            </Row>
            <StepControls s={s} note={now.note} />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The three methods on the same loop</T>
            <MonoTable label="Misses and prefetches of each method" header={['', 'misses', 'fetched', 'used', 'coverage', 'accuracy']} rows={r.all.map((k) => [label(k.kind), String(k.misses), String(k.issued), String(k.useful), k.kind === 'none' ? '—' : pct(k.coverage), pct(k.accuracy)])} testID="pfe-table" />
            <T variant="small">Coverage: how many of the misses are gone. Accuracy: how many of the fetched blocks were used.</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small" style={{ fontFamily: 'monospace' }}>
              {"step = address − last address\nif step = last step and step ≠ 0:\n  fetch block of (address + step)"}
            </T>
            <T variant="small">{"Fetching the next block suits arrays read in order. It fails when each step jumps over blocks, as in a column of a matrix stored by rows."}</T>
            <T variant="small">{"A stride table keeps the step of each load instruction on its own, so two arrays in one loop do not confuse it. It needs three loads before it dares to fetch."}</T>
            <T variant="small">{"A linked list has no fixed step. Neither method can guess the next node."}</T>
            <T variant="small">{"A wrong guess is not free: it uses memory bandwidth and can push useful blocks out of the cache."}</T>
            <T variant="caption" tone="faint">
              {"The cache never runs out of room and prefetched blocks always arrive in time. In a real processor a prefetch can come too late or push out a useful block, so real designs fetch several steps ahead. Here one matching step is enough to start."}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="prefetch" />
      </Stack>
    </Screen>
  );
}
