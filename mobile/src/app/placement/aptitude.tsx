import { router } from 'expo-router';
import { Calculator, Play } from 'lucide-react-native';
import { useState } from 'react';
import { APTITUDE_CATEGORIES, type AptitudeCategory } from '@learnivo/shared';
import { Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { startAptitude } from '@/services/placement';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const COUNTS = [5, 10, 15, 20];
const GROUPS = ['Arithmetic', 'Money', 'Reasoning'] as const;

export default function AptitudeScreen() {
  const [chosen, setChosen] = useState<AptitudeCategory[]>([]);
  const [count, setCount] = useState(10);
  const quizzes = useCollection('quizzes', { sort: byUpdatedDesc }).filter((q) => q.topicName === 'Aptitude');
  const attempts = useCollection('attempts');

  const toggle = (id: AptitudeCategory) => setChosen((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const start = () => {
    const id = startAptitude({ categories: chosen, count });
    router.push(`/quiz/${id}`);
  };

  return (
    <Screen title="Aptitude practice" subtitle="Fresh questions each time, with worked solutions" back>
      <Card>
        <Stack gap={space.md}>
          {GROUPS.map((g) => (
            <Stack key={g} gap={space.xs}>
              <T variant="smallStrong">{g}</T>
              <Row wrap gap={space.xs}>
                {APTITUDE_CATEGORIES.filter((c) => c.group === g).map((c) => (
                  <Chip key={c.id} label={c.name} selected={chosen.includes(c.id)} onPress={() => toggle(c.id)} testID={`apt-${c.id}`} />
                ))}
              </Row>
            </Stack>
          ))}
          <T variant="caption" tone="faint">
            {chosen.length ? `${chosen.length} topic${chosen.length === 1 ? '' : 's'} chosen.` : 'No topic chosen: you get a mix of all of them.'}
          </T>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Questions</T>
            <Row wrap gap={space.xs}>
              {COUNTS.map((n) => (
                <Chip key={n} label={String(n)} selected={count === n} onPress={() => setCount(n)} />
              ))}
            </Row>
          </Stack>
          <Button title={`Start ${count} questions`} icon={Play} onPress={start} testID="apt-start" />
          <T variant="caption" tone="faint">
            Made on your device from number patterns (not AI), so they work offline and the answers are exact. Aim for about a minute per question, as in most placement tests.
          </T>
        </Stack>
      </Card>

      <SectionHeader title="Your aptitude sets" />
      {quizzes.length ? (
        <Stack gap={space.sm}>
          {quizzes.map((q) => {
            const mine = attempts.filter((a) => a.quizId === q.id);
            const best = mine.length ? Math.max(...mine.map((a) => a.percent)) : null;
            return (
              <Card key={q.id} onPress={() => router.push(`/quiz/${q.id}`)} testID="apt-set">
                <T variant="bodyStrong" numberOfLines={1}>
                  {q.title}
                </T>
                <T variant="caption" tone="faint">
                  {[`${q.questions.length} questions`, best === null ? 'not taken yet' : `best ${best}%`, relativeTime(q.createdAt)].join(' · ')}
                </T>
              </Card>
            );
          })}
        </Stack>
      ) : (
        <EmptyState icon={Calculator} title="No sets yet" body="Pick topics above (or none for a mix) and start. Each set is saved so you can retake it." />
      )}
    </Screen>
  );
}
