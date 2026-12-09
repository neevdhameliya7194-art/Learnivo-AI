import { mistakeBook } from '@learnivo/shared';
import { router } from 'expo-router';
import { BookX, CheckCircle2, Play, XCircle } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, EmptyState, Row, Screen, Stack, T } from '@/components/ui/core';
import { Markdown } from '@/components/ui/Markdown';
import { useCollection } from '@/hooks/useCollection';
import { getState, live } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const PRACTICE_TITLE = 'My mistakes — practice';
const MAX_PRACTICE = 20;

const practiceQuiz = () => live(getState().data.quizzes).find((q) => q.title === PRACTICE_TITLE && q.origin === 'offline') ?? null;

/** Mistake book (ADR-151): questions whose latest answer was wrong, and a practice quiz made from them. */
export default function MistakesScreen() {
  const { c } = useTheme();
  const quizzes = useCollection('quizzes');
  const attempts = useCollection('attempts');
  const practiceId = quizzes.find((q) => q.title === PRACTICE_TITLE && q.origin === 'offline')?.id ?? null;
  const book = useMemo(() => mistakeBook(quizzes, attempts, practiceId), [quizzes, attempts, practiceId]);

  const practise = () => {
    const s = getState();
    // Same question ids as the originals, so a right answer here takes a question out of the book.
    const questions = book.slice(0, MAX_PRACTICE).map((m) => ({ ...m.question }));
    const existing = practiceQuiz();
    const id = existing
      ? (s.update('quizzes', existing.id, { questions }), existing.id)
      : s.create('quizzes', { title: PRACTICE_TITLE, subjectId: null, topicName: null, questions, origin: 'offline', sourceDocId: null }).id;
    router.push(`/quiz/${id}`);
  };

  return (
    <Screen title="Mistake book" subtitle="Questions you got wrong last time" back>
      {!book.length ? (
        <EmptyState
          icon={BookX}
          title={attempts.length ? 'No open mistakes' : 'No quiz answers yet'}
          body={attempts.length ? 'Every question you have answered is right on your latest try. Questions you get wrong will appear here.' : 'Take a quiz: any question you get wrong appears here with the right answer, ready to practise.'}
          action="Open quizzes"
          onAction={() => router.push('/study?tab=quizzes')}
        />
      ) : (
        <Stack gap={space.md} testID="mistake-book">
          <Card accent>
            <T variant="bodyStrong">
              {book.length} question{book.length === 1 ? '' : 's'} to fix
            </T>
            <T variant="small" tone="muted">
              Practise them as a quiz{book.length > MAX_PRACTICE ? ` (the ${MAX_PRACTICE} missed most often first)` : ''}. A question leaves the book when you answer it right.
            </T>
            <Button title="Practise my mistakes" icon={Play} onPress={practise} testID="practise-mistakes" style={{ alignSelf: 'flex-start' }} />
          </Card>
          {book.map((m) => (
            <Card key={m.question.id} testID="mistake">
              <Row wrap>
                <Badge label={m.quizTitle} tone="muted" />
                {m.wrongTimes > 1 ? <Badge label={`Missed ${m.wrongTimes} times`} tone="warning" /> : null}
                <T variant="caption" tone="faint">
                  {relativeTime(m.lastAt)}
                </T>
              </Row>
              <Markdown source={m.question.prompt} />
              <Row style={{ alignItems: 'flex-start' }}>
                <XCircle size={18} color={c.danger} />
                <View style={{ flex: 1 }}>
                  <T variant="small" tone="muted">
                    Your answer: {m.question.options[m.chosen] ?? '—'}
                  </T>
                </View>
              </Row>
              <Row style={{ alignItems: 'flex-start' }}>
                <CheckCircle2 size={18} color={c.success} />
                <View style={{ flex: 1 }}>
                  <T variant="smallStrong">Right answer: {m.question.options[m.question.answerIndex]}</T>
                </View>
              </Row>
              {m.question.explanation ? <Markdown source={m.question.explanation} /> : null}
            </Card>
          ))}
        </Stack>
      )}
    </Screen>
  );
}
