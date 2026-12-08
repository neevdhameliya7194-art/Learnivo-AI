import { useState } from 'react';
import { kmpSearch, MATCH_LIMITS, type MatchResult } from '@learnivo/shared';
import { MonoTable } from '@/components/lab/MonoTable';
import { PractiseLink } from '@/components/lab/PractiseLink';
import { Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { space } from '@/theme/tokens';

const EXAMPLES = [
  { label: 'Textbook', text: 'ABABDABACDABABCABAB', pattern: 'ABABCABAB' },
  { label: 'Overlapping matches', text: 'aaaaa', pattern: 'aa' },
  { label: 'Worst case for naive', text: 'aaaaaaaaaaaaaaab', pattern: 'aaab' },
  { label: 'CLRS pattern', text: 'bacbababaabcbab', pattern: 'ababaca' },
] as const;
const cell = (c: string) => (c === ' ' ? '␣' : c);

export default function StringMatchLab() {
  const [text, setText] = useState<string>(EXAMPLES[0].text);
  const [pattern, setPattern] = useState<string>(EXAMPLES[0].pattern);
  const out = kmpSearch(text, pattern);
  // The last valid search stays on screen while a mistake is being corrected.
  const [last, setLast] = useState<{ r: MatchResult; text: string; pattern: string }>(() => ({ r: kmpSearch(EXAMPLES[0].text, EXAMPLES[0].pattern) as MatchResult, text: EXAMPLES[0].text, pattern: EXAMPLES[0].pattern }));
  if (!('error' in out) && (last.text !== text || last.pattern !== pattern)) setLast({ r: out, text, pattern });
  const { r } = last;
  const p = [...last.pattern];
  const t = [...last.text];
  const marks = t.map((_, i) => (r.matches.some((s) => i >= s && i < s + p.length) ? '^' : ' '));

  return (
    <Screen title="String matching: KMP" subtitle="The prefix table, the search without going back in the text, and the comparisons saved." back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap gap={space.xs}>
              {EXAMPLES.map((e, i) => (
                <Chip
                  key={e.label}
                  label={e.label}
                  selected={text === e.text && pattern === e.pattern}
                  onPress={() => {
                    setText(e.text);
                    setPattern(e.pattern);
                  }}
                  testID={`kmp-example-${i}`}
                />
              ))}
            </Row>
            <Input label={`Text (up to ${MATCH_LIMITS.maxText} characters)`} value={text} onChangeText={setText} autoCorrect={false} autoCapitalize="none" testID="kmp-text" />
            <Input label={`Pattern (up to ${MATCH_LIMITS.maxPattern} characters)`} value={pattern} onChangeText={setPattern} autoCorrect={false} autoCapitalize="none" testID="kmp-pattern" />
            {'error' in out ? (
              <T variant="small" tone="danger" testID="kmp-error" accessibilityLiveRegion="polite">
                {out.error} Showing the last search that worked.
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Capital and small letters are different, and a space counts as a character.
            </T>
          </Stack>
        </Card>

        <Card accent>
          <Stack gap={space.sm}>
            <T variant="h3" testID="kmp-answer" accessibilityLiveRegion="polite">
              {r.matches.length === 0 ? 'The pattern does not occur in the text' : `Found at position${r.matches.length === 1 ? '' : 's'} ${r.matches.join(', ')}`}
            </T>
            <MonoTable
              header={t.map((_, i) => String(i))}
              rows={[t.map(cell), marks]}
              label={`The text with its positions from 0${r.matches.length ? `; matches start at ${r.matches.join(', ')}` : ''}`}
              testID="kmp-text-table"
            />
            <T variant="small" testID="kmp-comparisons">
              KMP made {r.comparisons} character comparisons; the naive method makes {r.naiveComparisons}.
            </T>
            <T variant="caption" tone="faint">
              Positions are counted from 0. If your book counts from 1, add 1 to each position.
            </T>
          </Stack>
        </Card>

        <Card testID="kmp-table-card">
          <Stack gap={space.sm}>
            <T variant="h3">Prefix table (LPS)</T>
            <MonoTable header={['i', ...p.map((_, i) => String(i))]} rows={[['char', ...p.map(cell)], ['lps', ...r.lps.map(String)]]} label="The prefix table: for each position in the pattern, the length of the longest proper prefix that is also a suffix" testID="kmp-lps" />
            {r.lpsSteps.map((s) => (
              <T key={s} variant="small" testID="kmp-lps-step">
                {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">The search</T>
            {r.trace.map((s, i) => (
              <T key={i} variant="small" testID="kmp-trace">
                {i + 1}. {s}
              </T>
            ))}
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="smallStrong">What to remember</T>
            <T variant="small">Building the table takes O(m) and the search O(n), so KMP is O(n + m). The naive method is O(nm) in the worst case.</T>
            <T variant="small">On a mismatch after j matched characters, the pattern slides so that its first lps[j − 1] characters stay lined up. The text pointer never moves back.</T>
            <T variant="caption" tone="faint">
              Books differ: some call this table π or the failure function, some number positions from 1, and some store a “next” table that is this one shifted by one place. The lengths are the same.
            </T>
          </Stack>
        </Card>
        <PractiseLink topics="kmp" />
      </Stack>
    </Screen>
  );
}
