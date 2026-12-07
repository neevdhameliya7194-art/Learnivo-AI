import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { checkHash, DS_LIMITS, HASH_INFO, hashInsert, parseKeys, type HashMethod, type HashResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Badge, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook, size 10', keys: '4371, 1323, 6173, 4199, 4344, 9679, 1989', m: '10' },
  { label: 'Prime size 11', keys: '22, 1, 13, 11, 24, 33, 18, 42, 31', m: '11' },
  { label: 'Clustering, size 7', keys: '50, 700, 76, 85, 92, 73, 101', m: '7' },
] as const;
const METHODS: HashMethod[] = ['chaining', 'linear', 'quadratic', 'double'];
const START = EXAMPLES[0];

interface Answer {
  id: string;
  r: HashResult;
}

export default function HashingLab() {
  const [keysText, setKeysText] = useState<string>(START.keys);
  const [mText, setMText] = useState<string>(START.m);
  const [method, setMethod] = useState<HashMethod>('linear');
  const parsed = useMemo(() => parseKeys(keysText, DS_LIMITS.maxKeys), [keysText]);
  const m = /^\d+$/.test(mText.trim()) ? Number(mText.trim()) : null;
  const mError = m === null ? 'Type the table size as a whole number.' : checkHash(m);
  const fresh = useMemo<Answer | null>(() => (parsed.keys && m !== null && !checkHash(m) ? { id: `${parsed.keys.join(',')}|${m}|${method}`, r: hashInsert(parsed.keys, m, method) } : null), [parsed, m, method]);
  // The last valid table stays on screen while a mistake is being corrected.
  const [a, setA] = useState<Answer>(() => ({ id: '', r: hashInsert(parseKeys(START.keys, DS_LIMITS.maxKeys).keys!, 10, 'linear') }));
  if (fresh && fresh.id !== a.id) setA(fresh);
  const { r } = a;
  const info = HASH_INFO[method];

  return (
    <Screen title="Hashing" subtitle="Insert keys with h(k) = k mod m and see every collision and probe." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={keysText === e.keys && mText === e.m}
                  onPress={() => {
                    setKeysText(e.keys);
                    setMText(e.m);
                  }}
                  testID={`hash-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Keys, in the order they are inserted" value={keysText} onChangeText={setKeysText} multiline autoCorrect={false} style={{ minHeight: 64 }} error={parsed.error} testID="hash-keys" />
            <Input label={`Table size m (2 to ${DS_LIMITS.maxTable})`} value={mText} onChangeText={setMText} keyboardType="number-pad" error={mError} testID="hash-m" />
            <T variant="smallStrong">Collisions are handled by</T>
            <Row wrap gap={space.xs}>
              {METHODS.map((x) => (
                <Chip key={x} label={HASH_INFO[x].name} selected={method === x} onPress={() => setMethod(x)} testID={`hash-method-${x}`} />
              ))}
            </Row>
            <T variant="small" tone="muted" testID="hash-rule">
              {info.rule}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }}>
                Final table
              </T>
              <Badge label={`${r.totalCollisions} collision${r.totalCollisions === 1 ? '' : 's'}`} />
            </Row>
            <MonoTable header={['Slot', r.steps.length && r.table.some((t) => t.length > 1) ? 'Chain' : 'Key']} rows={r.table.map((t, i) => [String(i), t.length ? t.join(' → ') : '-'])} label="The hash table, one row per slot" testID="hash-table" />
            <T variant="bodyStrong" testID="hash-stats" accessibilityLiveRegion="polite">
              {r.placed} key{r.placed === 1 ? '' : 's'} in {r.m} slots: load factor α = {r.placed}/{r.m} = {(r.placed / r.m).toFixed(2)}.{r.avgProbes !== null ? ` A successful search looks at ${r.avgProbes.toFixed(2)} slot${r.avgProbes === 1 ? '' : 's'} on average.` : ''}
            </T>
            {r.failed.length ? (
              <T variant="small" tone="danger" testID="hash-failed">
                Not inserted: {r.failed.join(', ')}.
              </T>
            ) : null}
            {r.notes.map((n) => (
              <T key={n} variant="small" tone="muted" testID="hash-note">
                {n}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Working</T>
            {r.steps.map((s, i) => (
              <View key={i} testID="hash-step">
                <T variant="small">
                  {i + 1}. {s.note}
                </T>
              </View>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Chaining never fails and its search cost grows gently, about 1 + α/2 probes. Open addressing keeps everything in the table, so α can never pass 1.</T>
            <T variant="small">Linear probing builds long runs of full slots (primary clustering). Quadratic probing breaks the runs, but keys with the same home slot still follow the same path (secondary clustering). Double hashing gives each key its own step.</T>
            <T variant="caption" tone="faint">
              Here h₂(k) = R − (k mod R) with R the largest prime below m, the form most textbooks use. If your course uses another second hash, the slots will differ.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="hash" />
      </Stack>
    </Screen>
  );
}
