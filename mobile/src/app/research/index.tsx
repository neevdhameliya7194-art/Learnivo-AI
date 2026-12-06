import { router } from 'expo-router';
import { BookOpenCheck, Search } from 'lucide-react-native';
import { useState } from 'react';
import { Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { subjectName } from '@/services/learning';
import { createResearch } from '@/services/research';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const SINCE = [
  { label: 'Any year', value: null },
  { label: 'Since 2015', value: 2015 },
  { label: 'Since 2020', value: 2020 },
] as const;

export default function ResearchListScreen() {
  const list = useCollection('research', { sort: byUpdatedDesc });
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [question, setQuestion] = useState('');
  const [fromYear, setFromYear] = useState<number | null>(null);
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    if (question.trim().length < 5) return setError('Type your research question (at least a few words).');
    const r = createResearch({ question, fromYear, subjectId });
    setQuestion('');
    setError(null);
    router.push({ pathname: '/research/[id]', params: { id: r.id, search: '1' } });
  };

  return (
    <Screen title="Research with citations" subtitle="Find real papers, choose your sources, get a reading guide and a reference list" back>
      <Card>
        <Stack gap={space.md}>
          <Input label="Research question" value={question} onChangeText={setQuestion} multiline style={{ minHeight: 80 }} placeholder="e.g. How do LRU and CLOCK page replacement compare in real systems?" error={error} testID="research-question" />
          <Row wrap gap={space.xs}>
            {SINCE.map((s) => (
              <Chip key={s.label} label={s.label} selected={fromYear === s.value} onPress={() => setFromYear(s.value)} />
            ))}
          </Row>
          {subjects.length ? (
            <Row wrap gap={space.xs}>
              {subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? null : s.id)} />
              ))}
            </Row>
          ) : null}
          <Button title="Find sources" icon={Search} onPress={start} testID="research-start" />
          <T variant="caption" tone="faint">
            Searches Crossref and OpenAlex, two free scholarly indexes. Only your search words are sent to them, never your name or account. Every title, author and link comes from their records, not from AI.
          </T>
        </Stack>
      </Card>

      <SectionHeader title="Saved research" />
      {list.length ? (
        <Stack gap={space.sm}>
          {list.map((r) => (
            <Card key={r.id} onPress={() => router.push(`/research/${r.id}`)}>
              <T variant="bodyStrong" numberOfLines={2}>
                {r.question}
              </T>
              <T variant="caption" tone="faint">
                {[subjectName(r.subjectId), `${r.selected.length} chosen of ${r.sources.length} found`, r.summary ? 'reading guide' : null, relativeTime(r.updatedAt)].filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={BookOpenCheck} title="No research yet" body="Ask a question to find real papers you can read and cite. Saved research opens offline." />
      )}
    </Screen>
  );
}
