import { useState } from 'react';
import { View } from 'react-native';
import Svg, { G, Rect, Text as SvgText } from 'react-native-svg';
import { SUPERKEY_LIMITS, parseSuperkeys, solveSuperkeys, type SuperkeyResult } from '@learnivo/shared';
import { LegendItem } from '@/components/lab/StepPlayer';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'One key', attrs: 'ABCD', keys: 'A' },
  { label: 'Keys A and B', attrs: 'ABCDE', keys: 'A, B' },
  { label: 'Keys AB and CD', attrs: 'ABCD', keys: 'AB, CD' },
  { label: 'Three keys', attrs: 'ABCDEF', keys: 'A, BC, DE' },
];

/** Every attribute set as a cell, smallest sets first; candidate keys and superkeys coloured. */
function SetGrid({ r, width }: { r: SuperkeyResult; width: number }) {
  const { c } = useTheme();
  const w = Math.min(width, 400);
  const count = r.cells.length;
  const cols = count <= 4 ? count : r.n <= 4 ? 4 : r.n <= 6 ? 8 : 16;
  const cell = (w - 4) / cols;
  const rows = Math.ceil(count / cols);
  const labels = cell >= 30;
  const fontSize = Math.min(12, (cell - 4) / Math.max(1, r.n * 0.62));
  return (
    <Svg width={w} height={rows * cell + 4}>
      <G>
        {r.cells.map((x, i) => {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const color = x.kind === 'key' ? c.accent : x.kind === 'super' ? c.secondary : c.textMuted;
          return (
            <G key={x.set}>
              <Rect
                x={2 + col * cell}
                y={2 + row * cell}
                width={cell - 3}
                height={cell - 3}
                rx={3}
                fill={x.kind === 'none' ? c.text : color}
                fillOpacity={x.kind === 'key' ? 0.6 : x.kind === 'super' ? 0.35 : 0.05}
                stroke={color}
                strokeWidth={x.kind === 'key' ? 2 : 1}
              />
              {labels ? (
                <SvgText x={2 + col * cell + (cell - 3) / 2} y={2 + row * cell + (cell - 3) / 2 + fontSize / 3} fontSize={fontSize} fontWeight={x.kind === 'key' ? 'bold' : 'normal'} fill={c.text} textAnchor="middle">
                  {x.set}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </G>
    </Svg>
  );
}

export default function SuperkeyLab() {
  const { c } = useTheme();
  const e0 = EXAMPLES[2]!;
  const [attrs, setAttrs] = useState(e0.attrs);
  const [keys, setKeys] = useState(e0.keys);
  const [width, setWidth] = useState(320);
  const parsed = parseSuperkeys(attrs, keys);
  // The last valid answer stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<SuperkeyResult>(() => solveSuperkeys(parseSuperkeys(e0.attrs, e0.keys).values!));
  if (parsed.values && JSON.stringify(parsed.values) !== JSON.stringify(last.input)) setLast(solveSuperkeys(parsed.values));
  const r = last;
  const supers = r.cells.filter((x) => x.kind !== 'none').map((x) => x.set);

  return (
    <Screen title="Superkeys from candidate keys" subtitle="Every set of attributes that contains a candidate key is a superkey: count them by inclusion–exclusion and see each one." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={attrs === e.attrs && keys === e.keys}
                  onPress={() => {
                    setAttrs(e.attrs);
                    setKeys(e.keys);
                  }}
                  testID={`sk-example-${i}`}
                />
              ))}
            </Row>
            <Input label={`Attributes of R (single letters, up to ${SUPERKEY_LIMITS.maxAttrs})`} value={attrs} onChangeText={setAttrs} autoCapitalize="characters" autoCorrect={false} testID="sk-attrs" />
            <Input label={`Candidate keys, separated by commas (up to ${SUPERKEY_LIMITS.maxKeys})`} value={keys} onChangeText={setKeys} autoCapitalize="characters" autoCorrect={false} testID="sk-keys" />
            {parsed.error ? (
              <T variant="small" tone="danger" testID="sk-error" accessibilityLiveRegion="polite">
                {parsed.error} Showing the last answer that worked.
              </T>
            ) : null}
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="sk-answer" accessibilityLiveRegion="polite">
              {r.answer}
            </T>
            <T variant="mono" testID="sk-sum">
              {r.sum}
            </T>
            <T variant="small" testID="sk-prime">
              {`Prime attributes (in some candidate key): ${r.prime.join(', ')}. Non-prime: ${r.nonPrime.join(', ') || 'none'}.`}
            </T>
            <T variant="caption" tone="faint">{`Checked by listing all ${2 ** r.n} sets one by one: ${r.listed} contain a key.`}</T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Every attribute set</T>
            {r.cells.length ? (
              <>
                <View
                  onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
                  style={{ alignItems: 'center' }}
                  accessible
                  accessibilityRole="image"
                  accessibilityLabel={`All ${r.cells.length} subsets of ${r.input.attrs.join('')}, smallest first. Candidate keys: ${r.input.keys.map((k) => k.join('')).join(', ')}. Superkeys: ${supers.length > 40 ? `${supers.length} sets` : supers.join(', ')}.`}
                >
                  <SetGrid r={r} width={width} />
                </View>
                <Row wrap gap={space.md}>
                  <LegendItem color={c.accent} mark="■" label="Candidate key" />
                  <LegendItem color={c.secondary} mark="■" label="Superkey (contains a key)" />
                  <LegendItem color={c.textMuted} mark="□" label="Not a superkey" />
                </Row>
                <T variant="caption" tone="faint">
                  {r.n > 6 ? 'Sets are in order of size, left to right and top to bottom; there are too many to label.' : 'Sets are in order of size, left to right and top to bottom.'}
                </T>
              </>
            ) : (
              <T variant="small" tone="muted" testID="sk-nogrid">{`With ${r.n} attributes there are ${2 ** r.n} sets, too many to draw; the counts below still list them all.`}</T>
            )}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Inclusion–exclusion</T>
            <T variant="small">{`Sets containing a group of keys must hold all their attributes together; the other attributes are free, so there are 2^(${r.n} − size of the union) of them. Add groups of one key, subtract pairs, add triples…`}</T>
            <MonoTable
              label="Inclusion–exclusion terms"
              header={['±', 'Keys together', 'Union', 'Sets']}
              rows={r.terms.map((t) => [t.sign > 0 ? '+' : '−', t.keys.join(' & '), t.union, `2^${r.n - t.union.length} = ${t.count}`])}
              testID="sk-terms"
            />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Superkeys by size</T>
            <MonoTable label="Superkeys of each size" header={['Size', 'Superkeys', 'All sets']} rows={r.bySize.map((s) => [String(s.size), String(s.superkeys), String(s.sets)])} testID="sk-sizes" />
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'A superkey determines every attribute of R. A candidate key is a minimal superkey: remove any attribute and it stops being one. Every superkey contains at least one candidate key.'}</T>
            <T variant="small">{'One key of k attributes out of n: 2^(n − k) superkeys. Two keys K1 and K2: 2^(n − |K1|) + 2^(n − |K2|) − 2^(n − |K1 ∪ K2|), so keys A and B give 3 × 2^(n − 2).'}</T>
            <T variant="small">{'The whole set of attributes is always a superkey, and so the count is at least 1 and at most 2^n − 1 (the empty set is never one).'}</T>
            <T variant="caption" tone="faint">
              {'The candidate keys are taken as given: find them from the functional dependencies first (the normalisation lab does this). Attributes are single letters here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="superkey" />
      </Stack>
    </Screen>
  );
}
