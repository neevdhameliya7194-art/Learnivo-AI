import { router } from 'expo-router';
import { FileQuestion, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { createWritten, parseKeyPoints } from '@/services/assignment';
import { subjectName } from '@/services/learning';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const MARKS = [2, 5, 7, 10, 15];

export default function WrittenScreen() {
  const list = useCollection('written', { sort: byUpdatedDesc });
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const [question, setQuestion] = useState('');
  const [marks, setMarks] = useState(5);
  const [points, setPoints] = useState('');
  const [subjectId, setSubjectId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const n = parseKeyPoints(points).length;

  const add = () => {
    if (question.trim().length < 5) return setError('Type the exam question (at least a few words).');
    const w = createWritten({ question, maxMarks: marks, keyPointsText: points, subjectId });
    setQuestion('');
    setPoints('');
    setError(null);
    router.push(`/written/${w.id}`);
  };

  return (
    <Screen title="Written-answer practice" subtitle="Answer long questions, then see where the marks are" back>
      <Card>
        <Stack gap={space.md}>
          <Input label="Exam question" value={question} onChangeText={setQuestion} multiline placeholder="e.g. Explain the four necessary conditions for deadlock with an example." testID="written-question" />
          <Stack gap={space.xs}>
            <T variant="smallStrong">Marks</T>
            <Row wrap>
              {MARKS.map((m) => (
                <Chip key={m} label={`${m} marks`} selected={marks === m} onPress={() => setMarks(m)} />
              ))}
            </Row>
          </Stack>
          <Input
            label="Marking points (optional)"
            value={points}
            onChangeText={setPoints}
            multiline
            placeholder={'One per line, from your marking scheme or textbook, e.g.\nMutual exclusion\nHold and wait\nNo preemption\nCircular wait'}
            hint={n ? `${n} point${n === 1 ? '' : 's'}. Hidden while you answer.` : 'Without them, the AI uses examiner-style points. With them, you can also check offline.'}
            testID="written-points"
          />
          {subjects.length ? (
            <Row wrap>
              {subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(subjectId === s.id ? null : s.id)} />
              ))}
            </Row>
          ) : null}
          {error ? (
            <T variant="small" tone="danger" accessibilityRole="alert">
              {error}
            </T>
          ) : null}
          <Button title="Start answering" icon={Plus} onPress={add} testID="written-add" />
        </Stack>
      </Card>
      <SectionHeader title="Your questions" />
      {list.length ? (
        <Stack gap={space.sm}>
          {list.map((w) => (
            <Card key={w.id} onPress={() => router.push(`/written/${w.id}`)} label={`Open question: ${w.question}`}>
              <T variant="bodyStrong" numberOfLines={2}>
                {w.question}
              </T>
              <T variant="caption" tone="faint">
                {[w.result ? `${w.result.total}/${w.maxMarks}${w.result.method === 'keywords' ? ' (key-word check)' : ''}` : `${w.maxMarks} marks · not marked yet`, subjectName(w.subjectId), `updated ${relativeTime(w.updatedAt)}`].filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={FileQuestion} title="No practice questions yet" body="Add a question from a past paper above. Answer it as you would in the exam, then get it marked." />
      )}
    </Screen>
  );
}
