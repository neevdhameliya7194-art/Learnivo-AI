import { MOCK_LIMITS, NEGATIVE_MARKING, formatClock, mockTimeLeft, pickMockQuestions, suggestedMinutes } from '@learnivo/shared';
import { router } from 'expo-router';
import { Clock, FileQuestion, Play, Plus, Timer } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, Chip, EmptyState, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { subjectName } from '@/services/learning';
import { useTheme } from '@/theme/ThemeProvider';
import { questionPool, startMock } from '@/services/mock';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const COUNTS = [10, 20, 30, 50];
const MINUTES = [10, 15, 20, 30, 45, 60, 90, 120, 180];

export default function MockSetupScreen() {
  const { c } = useTheme();
  const quizzes = useCollection('quizzes', { sort: (a, b) => a.title.localeCompare(b.title) });
  const mocks = useCollection('mocks', { sort: (a, b) => b.startedAt.localeCompare(a.startedAt) });
  const active = mocks.find((m) => m.status === 'active');
  const past = mocks.filter((m) => m.status === 'submitted');

  const [excluded, setExcluded] = useState<Set<string>>(new Set());
  const chosen = quizzes.filter((q) => !excluded.has(q.id) && q.questions.length);
  // Unique questions available from the chosen quizzes (duplicates across quizzes count once).
  const available = useMemo(() => pickMockQuestions(questionPool(chosen), MOCK_LIMITS.maxQuestions, 'count').length, [chosen]);

  const [count, setCount] = useState<number | null>(null);
  const questionCount = Math.min(count ?? Math.min(20, available), available);
  const [minutes, setMinutes] = useState<number | null>(null);
  const timeLimit = minutes ?? suggestedMinutes(questionCount);
  const [negative, setNegative] = useState(0);

  // Live countdown for the "exam in progress" card.
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, [active]);

  const countOptions = [...new Set([...COUNTS.filter((n) => n < available), available])].filter((n) => n >= MOCK_LIMITS.minQuestions);
  const minuteOptions = [...new Set([suggestedMinutes(questionCount), ...MINUTES])].sort((a, b) => a - b);
  const enough = available >= MOCK_LIMITS.minQuestions;

  const start = () => {
    const mock = startMock({ quizzes: chosen, count: questionCount, minutes: timeLimit, negative });
    router.push(`/mock/${mock.id}`);
  };

  return (
    <Screen title="Timed mock exam" subtitle="Exam conditions, built from your own quizzes" back>
      {active ? (
        <Card accent>
          <Row>
            <Timer size={20} color={c.accent} />
            <T variant="bodyStrong" style={{ flex: 1 }}>
              Exam in progress
            </T>
            <Badge label={`${formatClock(mockTimeLeft(active.endsAt, now))} left`} tone="warning" />
          </Row>
          <T variant="small" tone="muted">
            {active.title} · {active.answers.filter((a) => a !== null).length} of {active.questions.length} answered. The timer keeps running while you are away.
          </T>
          <Button title="Resume exam" icon={Play} onPress={() => router.push(`/mock/${active.id}`)} testID="resume-mock" />
        </Card>
      ) : null}

      {!quizzes.length ? (
        <EmptyState
          icon={FileQuestion}
          title="No quizzes yet"
          body="A mock exam is made from your quizzes. Create a quiz from a topic or a document first. It works offline."
          action="Create a quiz"
          onAction={() => router.push({ pathname: '/create', params: { kinds: 'quiz' } })}
        />
      ) : active ? null : (
        <>
          <Card>
            <T variant="body">Answers stay hidden until you submit. The timer keeps running if you leave this screen, and the exam submits itself when time is up. Everything is scored on your device and works offline.</T>
          </Card>

          <SectionHeader title="Questions from" />
          <Stack gap={space.sm}>
            {quizzes.map((q) => {
              const on = !excluded.has(q.id) && q.questions.length > 0;
              const subject = subjectName(q.subjectId);
              return (
                <Card
                  key={q.id}
                  checked={on}
                  accent={on}
                  label={q.title}
                  onPress={() =>
                    setExcluded((prev) => {
                      const next = new Set(prev);
                      if (next.has(q.id)) next.delete(q.id);
                      else next.add(q.id);
                      return next;
                    })
                  }>
                  <T variant="bodyStrong">{q.title}</T>
                  <T variant="small" tone="muted">
                    {[subject, `${q.questions.length} questions`, q.demo ? 'sample' : null].filter(Boolean).join(' · ')}
                  </T>
                </Card>
              );
            })}
          </Stack>

          {enough ? (
            <>
              <SectionHeader title="Number of questions" />
              <Row wrap>
                {countOptions.map((n) => (
                  <Chip key={n} label={n === available && !COUNTS.includes(n) ? `All ${n}` : String(n)} selected={questionCount === n} onPress={() => setCount(n)} />
                ))}
              </Row>

              <SectionHeader title="Time limit" />
              <Row wrap>
                {minuteOptions.map((m) => (
                  <Chip key={m} icon={m === suggestedMinutes(questionCount) ? Clock : undefined} label={`${m} min`} selected={timeLimit === m} onPress={() => setMinutes(m)} />
                ))}
              </Row>
              <T variant="caption" tone="faint">
                Suggested: {suggestedMinutes(questionCount)} min (about 1.5 minutes per question).
              </T>

              <SectionHeader title="Negative marking" />
              <Row wrap>
                {NEGATIVE_MARKING.map((n) => (
                  <Chip key={n.label} label={n.label} selected={negative === n.value} onPress={() => setNegative(n.value)} />
                ))}
              </Row>
              <T variant="caption" tone="faint">
                Like GATE and many university MCQ papers: a wrong answer loses marks, a skipped one doesn’t.
              </T>

              <Button title={`Start ${questionCount}-question exam · ${timeLimit} min`} icon={Play} size="lg" onPress={start} testID="start-mock" />
            </>
          ) : (
            <Card>
              <T variant="body">
                The selected quizzes have {available} question{available === 1 ? '' : 's'}. A mock exam needs at least {MOCK_LIMITS.minQuestions}.
              </T>
              <Button title="Create another quiz" icon={Plus} variant="secondary" onPress={() => router.push({ pathname: '/create', params: { kinds: 'quiz' } })} />
            </Card>
          )}
        </>
      )}

      {past.length ? (
        <>
          <SectionHeader title="Past mock exams" />
          <Stack gap={space.sm}>
            {past.map((m) => (
              <Card key={m.id} label="Open results" onPress={() => router.push(`/mock/${m.id}`)}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{m.title}</T>
                    <T variant="small" tone="muted">
                      {relativeTime(m.submittedAt ?? m.startedAt)} · {m.questions.length} questions · {m.minutes} min
                    </T>
                  </View>
                  {m.result ? (
                    <T variant="bodyStrong" tone={m.result.percent >= 70 ? 'success' : m.result.percent >= 40 ? 'warning' : 'danger'}>
                      {m.result.percent}%
                    </T>
                  ) : null}
                </Row>
              </Card>
            ))}
          </Stack>
        </>
      ) : null}
    </Screen>
  );
}
