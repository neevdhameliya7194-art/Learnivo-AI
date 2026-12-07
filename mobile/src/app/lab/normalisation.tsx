import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { candidateKeys, closure, decompose3nf, decomposeBcnf, minimalCover, normalForm, parseSchema, showSet, type Schema } from '@learnivo/shared';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const START = { attrs: 'A B C D', fds: 'AB -> C\nB -> D' };
const EXAMPLES: { label: string; attrs: string; fds: string }[] = [
  { label: 'Partial dependency', attrs: 'A B C D', fds: 'AB -> C\nB -> D' },
  { label: 'Transitive', attrs: 'roll, name, dept, hod', fds: 'roll -> name, dept\ndept -> hod' },
  { label: '3NF, not BCNF', attrs: 'A B C', fds: 'AB -> C\nC -> B' },
  { label: 'Four keys', attrs: 'A B C D E', fds: 'A -> BC\nCD -> E\nB -> D\nE -> A' },
];
const FORM_NOTE: Record<string, string> = {
  '1NF': 'Values are assumed atomic, so the relation is in 1NF, but it has a partial dependency.',
  '2NF': 'No partial dependency, but a non-prime attribute depends on something that is not a key.',
  '3NF': 'Every dependency has a superkey on the left or a prime attribute on the right, but not all have a superkey.',
  BCNF: 'Every dependency has a superkey on the left. This is the strictest of the four.',
};

export default function NormalisationLab() {
  const { c } = useTheme();
  const [attrs, setAttrs] = useState(START.attrs);
  const [fds, setFds] = useState(START.fds);
  const [of, setOf] = useState('B');
  const [target, setTarget] = useState<'3nf' | 'bcnf'>('3nf');
  const parsed = useMemo(() => parseSchema(attrs, fds), [attrs, fds]);
  // The last valid relation stays on screen while a mistake is being corrected.
  const [schema, setSchema] = useState<Schema>(() => parseSchema(START.attrs, START.fds).schema!);
  if (parsed.schema && JSON.stringify(parsed.schema) !== JSON.stringify(schema)) setSchema(parsed.schema);

  const show = (xs: readonly string[]) => showSet(xs, schema.attrs);
  const nf = useMemo(() => normalForm(schema), [schema]);
  const cover = useMemo(() => minimalCover(schema), [schema]);
  const keys = useMemo(() => candidateKeys(schema), [schema]);
  const dec = useMemo(() => (target === '3nf' ? decompose3nf(schema) : decomposeBcnf(schema)), [schema, target]);
  const closureOf = useMemo(() => {
    const single = schema.attrs.every((a) => a.length === 1);
    const parts = of.split(/[\s,]+/).filter(Boolean);
    const xs = [...new Set(single ? parts.flatMap((p) => [...p]) : parts)];
    if (!xs.length) return { error: 'Write one or more attributes.' };
    const bad = xs.find((x) => !schema.attrs.includes(x));
    if (bad) return { error: `"${bad}" is not one of the attributes (${show(schema.attrs)}).` };
    const r = closure(xs, schema.fds, schema.attrs);
    return { xs, ...r, superkey: r.result.length === schema.attrs.length, key: keys.some((k) => k.length === xs.length && k.every((a) => xs.includes(a))) };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [of, schema, keys]);

  return (
    <Screen title="Normalisation" subtitle="Candidate keys, closure, minimal cover, the highest normal form and how to decompose." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={attrs === e.attrs && fds === e.fds}
                  onPress={() => {
                    setAttrs(e.attrs);
                    setFds(e.fds);
                  }}
                  testID={`norm-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Attributes of the relation (up to 10)" value={attrs} onChangeText={setAttrs} autoCapitalize="none" testID="norm-attrs" />
            <Input label="Functional dependencies, one per line, written as AB -> C" value={fds} onChangeText={setFds} multiline autoCapitalize="none" style={{ minHeight: 110 }} error={parsed.error} testID="norm-fds" />
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="norm-highest">
                Highest normal form: {nf.highest}
              </T>
              <Badge label={nf.highest} tone={nf.highest === 'BCNF' ? 'accent' : 'warning'} />
            </Row>
            <T variant="small" tone="muted">
              {FORM_NOTE[nf.highest]}
            </T>
            <T variant="small" testID="norm-keys">
              Candidate key{keys.length === 1 ? '' : 's'}: {keys.map((k) => show(k)).join(', ')}
            </T>
            <T variant="small" testID="norm-prime">
              Prime attributes: {show(nf.prime)} · Non-prime: {show(nf.nonPrime)}
            </T>
            {nf.checks.map((ch) => (
              <View key={ch.form} style={{ borderLeftWidth: 3, borderLeftColor: ch.ok ? c.accent : c.warning, paddingLeft: space.sm, gap: 4, alignItems: 'flex-start' }} testID={`norm-check-${ch.form}`}>
                <Badge label={`${ch.form}: ${ch.ok ? 'yes' : 'no'}`} tone={ch.ok ? 'accent' : 'warning'} />
                <T variant="small">{ch.reason}</T>
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Closure of a set of attributes</T>
            <Input label="Find the closure of" value={of} onChangeText={setOf} autoCapitalize="none" error={'error' in closureOf ? closureOf.error : null} testID="norm-closure-of" />
            {'result' in closureOf ? (
              <Stack gap={space.xs}>
                <T variant="bodyStrong" testID="norm-closure" accessibilityLiveRegion="polite">
                  ({show(closureOf.xs)})⁺ = {show(closureOf.result)}
                </T>
                <T variant="small" tone="muted" testID="norm-closure-kind">
                  {closureOf.key ? 'It reaches every attribute and nothing can be removed: a candidate key.' : closureOf.superkey ? 'It reaches every attribute: a superkey (but not minimal).' : 'It does not reach every attribute, so it is not a key.'}
                </T>
                {closureOf.steps.map((s, i) => (
                  <T key={i} variant="small" testID="norm-closure-step">
                    {s}
                  </T>
                ))}
              </Stack>
            ) : null}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">Minimal cover</T>
            {cover.steps.map((s, i) => (
              <T key={i} variant="small" testID="norm-cover-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Decompose</T>
            <Row wrap gap={space.xs}>
              <Chip label="Into 3NF" selected={target === '3nf'} onPress={() => setTarget('3nf')} testID="norm-to-3nf" />
              <Chip label="Into BCNF" selected={target === 'bcnf'} onPress={() => setTarget('bcnf')} testID="norm-to-bcnf" />
            </Row>
            {dec.relations.map((r, i) => (
              <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: c.accent, paddingLeft: space.sm }} testID="norm-relation">
                <T variant="bodyStrong">
                  R{i + 1}({show(r.attrs)})
                </T>
                <T variant="caption" tone="muted">
                  key {show(r.key)} · {r.why}
                </T>
              </View>
            ))}
            {dec.steps.map((s, i) => (
              <T key={i} variant="small" testID="norm-dec-step">
                {s}
              </T>
            ))}
            <T variant="caption" tone="faint" testID="norm-dec-note">
              {target === '3nf'
                ? 'The 3NF method (synthesis) always gives a lossless join and keeps every dependency.'
                : dec.lost.length
                  ? 'The join is lossless, but a dependency was lost. Many textbooks stop at 3NF for this relation.'
                  : 'The join is lossless and every dependency is kept.'}
            </T>
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}
