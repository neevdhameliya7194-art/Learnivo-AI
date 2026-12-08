import { useState } from 'react';
import { buildTrie, parseTrieQuery, parseTrieWords, queryTrie, type TrieQuery, type TrieResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Shared prefixes', words: 'app, apple, apt, bat, bath, cat', query: 'ap' },
  { label: 'A word inside a word', words: 'apple, app, apple', query: 'app' },
  { label: 'Nothing shared', words: 'dog, cat, emu', query: 'do' },
  { label: 'Autocomplete', words: 'tree, trie, trip, try, tea, team, ten', query: 'tr' },
] as const;

interface Shown {
  key: string;
  words: string[];
  r: TrieResult;
}
const solve = (text: string): { shown?: Shown; error?: string } => {
  const p = parseTrieWords(text);
  if (!p.words) return { error: p.error };
  return { shown: { key: p.words.join(','), words: p.words, r: buildTrie(p.words) } };
};

export default function TrieLab() {
  const [text, setText] = useState<string>(EXAMPLES[0].words);
  const [query, setQuery] = useState<string>(EXAMPLES[0].query);
  const now = solve(text);
  // The last valid answers stay on screen while a mistake is being corrected.
  const [last, setLast] = useState<Shown>(() => solve(EXAMPLES[0].words).shown!);
  if (now.shown && now.shown.key !== last.key) setLast(now.shown);
  const { r } = last;
  const pq = parseTrieQuery(query);
  const [lastQuery, setLastQuery] = useState<{ key: string; q: TrieQuery }>(() => ({ key: `${last.key}|${EXAMPLES[0].query}`, q: queryTrie(last.words, EXAMPLES[0].query) }));
  const queryKey = pq.query !== undefined ? `${last.key}|${pq.query}` : null;
  if (pq.query !== undefined && queryKey !== null && queryKey !== lastQuery.key) setLastQuery({ key: queryKey, q: queryTrie(last.words, pq.query) });
  const q = lastQuery.q;

  return (
    <Screen title="Trie" subtitle="A prefix tree: words that start the same way share nodes, so a lookup takes one step per letter." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.words && query === e.query}
                  onPress={() => {
                    setText(e.words);
                    setQuery(e.query);
                  }}
                  testID={`trie-example-${i}`}
                />
              ))}
            </Row>
            <Input label="Words to store, in order" value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" testID="trie-words" />
            {now.error ? (
              <T variant="small" tone="danger" testID="trie-error" accessibilityLiveRegion="polite">
                {now.error} Showing the last answer that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              {'Up to 16 words of up to 12 letters. Capital letters are treated as small letters.'}
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="trie-answer" accessibilityLiveRegion="polite">
              {r.nodes} node{r.nodes === 1 ? '' : 's'} for {r.words.length} word{r.words.length === 1 ? '' : 's'}
            </T>
            <T variant="small" testID="trie-count">
              {r.countLine}
            </T>
            <T variant="small" tone="muted" testID="trie-height">
              Height {r.height}: the longest word has {r.height} letter{r.height === 1 ? '' : 's'}, so no lookup takes more than {r.height} step{r.height === 1 ? '' : 's'}.
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Look up a word or a prefix</T>
            <Input label="Word or start of a word" value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none" testID="trie-query" />
            {pq.error ? (
              <T variant="small" tone="danger" testID="trie-query-error" accessibilityLiveRegion="polite">
                {pq.error}
              </T>
            ) : null}
            <T variant="small" testID="trie-walk">
              {q.walk}
            </T>
            <T variant="smallStrong" testID="trie-word-line">
              {q.wordLine}
            </T>
            <T variant="small" testID="trie-prefix-line">
              {q.prefixLine}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Insertions</T>
            {r.inserts.map((ins, i) => (
              <T key={i} variant="small" testID={`trie-insert-${i}`}>
                {ins.line}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The tree</T>
            <MonoTable header={['Node', 'Word ending here']} rows={r.outline.map((o) => [o.text, o.word ?? ''])} label="Every node of the trie as an outline: each dot is one level below the root, and a word is shown where one ends" testID="trie-outline" />
            <T variant="caption" tone="muted">
              {'Each dot is one level down. Children are listed in alphabetical order, so reading the marked words from top to bottom gives the words in sorted order.'}
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">{'Insert, search and prefix lookup each take O(L) steps for a word of L letters, however many words are stored.'}</T>
            <T variant="small">{'A node is marked when a word ends there. Without the mark, "app" could not be told apart from the first three letters of "apple".'}</T>
            <T variant="caption" tone="faint">
              {'The cost is memory: one node per distinct prefix, each with room for its children. Deletion, compressed (radix) tries and suffix trees are not shown here.'}
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="trie" />
      </Stack>
    </Screen>
  );
}
