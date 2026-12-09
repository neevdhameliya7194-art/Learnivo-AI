import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { View } from 'react-native';
import { checkPractice, PRACTICE_TOPICS, practiceSet, weakestPracticeTopics, type PracticeQuestion, type PracticeTopic } from '@learnivo/shared';
import { Badge, Button, Card, Chip, Input, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { finishPracticeSet, PRACTICE_SET_SIZE, practiceStats, recordPracticeAnswer } from '@/services/labPractice';
import { space } from '@/theme/tokens';

interface Outcome {
  q: PracticeQuestion;
  typed: string;
  correct: boolean;
  hinted: boolean;
}

const SUBJECTS = [...new Set(PRACTICE_TOPICS.map((t) => t.subject))];

export default function LabPractice() {
  // A fixed seed in the address gives a repeatable set (used by the browser tests).
  const params = useLocalSearchParams<{ seed?: string; topic?: string }>();
  const fixedSeed = params.seed && /^\d{1,9}$/.test(params.seed) ? Number(params.seed) : null;
  // A lab screen can open practice with its own topics already chosen.
  const [topics, setTopics] = useState<PracticeTopic[]>(() => PRACTICE_TOPICS.map((t) => t.id).filter((id) => (params.topic ?? '').split(',').includes(id)));
  const [seed, setSeed] = useState(0);
  const [questions, setQuestions] = useState<PracticeQuestion[] | null>(null);
  const [index, setIndex] = useState(0);
  const [typed, setTyped] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [hinted, setHinted] = useState(false);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const [xp, setXp] = useState(0);
  const [startedAt, setStartedAt] = useState(0);
  const evidence = useCollection('evidence');
  const stats = useMemo(() => practiceStats(evidence), [evidence]);
  const tried = stats.filter((s) => s.attempts > 0);
  const weakest = useMemo(() => weakestPracticeTopics(stats), [stats]);

  const q = questions?.[index];
  const marked = q ? outcomes[index] : undefined;
  const done = !!questions && outcomes.length === questions.length && index >= questions.length;

  const start = (again = false, chosen: PracticeTopic[] = topics) => {
    const next = fixedSeed !== null ? fixedSeed + (again ? seed - fixedSeed + 1 : 0) : (Date.now() % 1_000_000_000) + 1;
    setSeed(next);
    setStartedAt(Date.now());
    setTopics(chosen);
    setQuestions(practiceSet(next, PRACTICE_SET_SIZE, chosen));
    setIndex(0);
    setTyped('');
    setProblem(null);
    setHinted(false);
    setOutcomes([]);
    setXp(0);
  };
  const toggle = (id: PracticeTopic) => setTopics((t) => (t.includes(id) ? t.filter((x) => x !== id) : [...t, id]));

  const mark = (giveUp: boolean) => {
    if (!q || marked) return;
    const verdict = giveUp ? { correct: false } : checkPractice(q, typed);
    if ('problem' in verdict && verdict.problem) {
      setProblem(verdict.problem);
      return;
    }
    setProblem(null);
    const earned = recordPracticeAnswer(q, verdict.correct, hinted);
    setXp((v) => v + earned);
    setOutcomes((o) => [...o, { q, typed: giveUp ? '' : typed.trim(), correct: verdict.correct, hinted }]);
  };
  const next = () => {
    if (!questions) return;
    if (index + 1 >= questions.length) setXp((v) => v + finishPracticeSet(seed, startedAt));
    setIndex(index + 1);
    setTyped('');
    setProblem(null);
    setHinted(false);
  };

  if (!questions) {
    return (
      <Screen title="Lab practice" subtitle="Random exam-style numericals, checked on your device with the full working." back>
        <Stack gap={space.md}>
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Choose what to practise</T>
              <T variant="small" tone="muted">
                Pick one or more topics, or leave them all off for a mix of everything.
              </T>
              {/* The topic list is long on a phone, so the set can also be started from the top. */}
              <Button
                title={topics.length ? `Start ${PRACTICE_SET_SIZE} questions (${topics.length} topic${topics.length === 1 ? '' : 's'})` : `Start a mixed set of ${PRACTICE_SET_SIZE}`}
                onPress={() => start()}
                testID="practice-start-top"
              />
              {SUBJECTS.map((subject) => (
                <View key={subject} style={{ gap: space.xs }}>
                  <T variant="smallStrong">{subject}</T>
                  <Row wrap gap={space.xs}>
                    {PRACTICE_TOPICS.filter((t) => t.subject === subject).map((t) => (
                      <Chip key={t.id} label={t.name} selected={topics.includes(t.id)} onPress={() => toggle(t.id)} testID={`practice-topic-${t.id}`} />
                    ))}
                  </Row>
                </View>
              ))}
              <T variant="caption" tone="muted" testID="practice-choice" accessibilityLiveRegion="polite">
                {topics.length ? `${topics.length} topic${topics.length === 1 ? '' : 's'} chosen.` : `All ${PRACTICE_TOPICS.length} topics, mixed.`}
              </T>
              <Button title={`Start ${PRACTICE_SET_SIZE} questions`} onPress={() => start()} testID="practice-start" />
            </Stack>
          </Card>
          {tried.length ? (
            <Card>
              <Stack gap={space.sm}>
                <T variant="h3">Your record</T>
                {tried.map((s) => (
                  <Row key={s.id} wrap style={{ justifyContent: 'space-between' }}>
                    <T variant="small" style={{ flex: 1 }} testID="practice-stat">
                      {s.name}: {s.mastery === null ? `not enough answers yet (${s.attempts})` : `${Math.round(s.mastery * 100)}% mastery from ${s.attempts} answers`}
                    </T>
                    <Badge label={s.mastery === null ? 'Too early to say' : s.mastery >= 0.8 ? 'Strong' : s.mastery >= 0.5 ? 'Getting there' : 'Needs practice'} tone={s.mastery === null ? 'muted' : s.mastery >= 0.8 ? 'accent' : s.mastery >= 0.5 ? 'secondary' : 'warning'} />
                  </Row>
                ))}
                {weakest.length ? (
                  <>
                    <Button title="Practise my weakest topics" variant="secondary" onPress={() => start(false, weakest)} testID="practice-weakest" />
                    <T variant="caption" tone="muted" testID="practice-weakest-list">
                      Next: {weakest.map((id) => PRACTICE_TOPICS.find((t) => t.id === id)!.name).join(', ')}.
                    </T>
                  </>
                ) : (
                  <T variant="caption" tone="muted">
                    Every topic you have tried is at 80% or above.
                  </T>
                )}
                <T variant="caption" tone="faint">
                  Mastery is worked out from your answers, with recent ones counting more. It needs at least 3 answers on a topic.
                </T>
              </Stack>
            </Card>
          ) : null}
          <Card>
            <Stack gap={space.xs}>
              <T variant="smallStrong">How it works</T>
              <T variant="small">Each question uses new numbers. Work it out on paper, type the answer, and it is checked at once with every step shown.</T>
              <T variant="small">A hint gives the method without the answer. Each answer is added to your Knowledge DNA as practice evidence, and a hinted answer counts for less.</T>
              <T variant="caption" tone="faint">
                The answers come from the same calculations as the Lab screens, not from AI. No internet is needed.
              </T>
            </Stack>
          </Card>
        </Stack>
      </Screen>
    );
  }

  if (done) {
    const right = outcomes.filter((o) => o.correct).length;
    return (
      <Screen title="Lab practice" subtitle="Set finished." back>
        <Stack gap={space.md}>
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="h2" testID="practice-score" accessibilityLiveRegion="polite">
                {right} of {outcomes.length} correct
              </T>
              <T variant="small" tone="muted" testID="practice-xp">
                {xp ? `+${xp} XP. ` : ''}Your answers were added to Knowledge DNA as practice evidence.
              </T>
              {outcomes.map((o, i) => (
                <Row key={i} wrap style={{ justifyContent: 'space-between' }}>
                  <T variant="small" style={{ flex: 1 }} testID="practice-outcome">
                    {i + 1}. {o.q.name}: {o.correct ? 'correct' : `missed (answer ${o.q.answer})`}
                    {o.hinted ? ', with a hint' : ''}
                  </T>
                  <Badge label={o.correct ? 'Correct' : 'Missed'} tone={o.correct ? 'accent' : 'danger'} />
                </Row>
              ))}
              <Row wrap gap={space.sm}>
                <Button title="Another set" onPress={() => start(true)} testID="practice-again" />
                <Button title="Change topics" variant="secondary" onPress={() => setQuestions(null)} testID="practice-change" />
                <Button title="See Knowledge DNA" variant="ghost" onPress={() => router.push('/progress')} />
              </Row>
            </Stack>
          </Card>
        </Stack>
      </Screen>
    );
  }

  if (!q) return null;
  return (
    <Screen title="Lab practice" subtitle={`Question ${index + 1} of ${questions.length}`} back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <Row wrap>
              <T variant="h3" style={{ flex: 1 }} testID="practice-name">
                {q.name}
              </T>
              <Badge label={q.subject} tone="secondary" />
            </Row>
            <View testID="practice-prompt">
              {q.prompt.map((line, i) => (
                <T key={i} variant="body">
                  {line}
                </T>
              ))}
            </View>
            <Input
              label={q.ask}
              value={typed}
              onChangeText={(t) => {
                setTyped(t);
                setProblem(null);
              }}
              editable={!marked}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType={q.kind === 'number' ? 'numbers-and-punctuation' : 'default'}
              onSubmitEditing={() => mark(false)}
              error={problem}
              testID="practice-answer"
            />
            {hinted && !marked ? (
              <T variant="small" tone="muted" testID="practice-hint" accessibilityLiveRegion="polite">
                Hint: {q.hint}
              </T>
            ) : null}
            {!marked ? (
              <Row wrap gap={space.sm}>
                <Button title="Check answer" onPress={() => mark(false)} testID="practice-check" />
                {!hinted ? <Button title="Show a hint" variant="secondary" onPress={() => setHinted(true)} testID="practice-hint-button" /> : null}
                <Button title="Show the answer" variant="ghost" onPress={() => mark(true)} accessibilityHint="Counts as a missed question" testID="practice-giveup" />
              </Row>
            ) : null}
          </Stack>
        </Card>

        {marked ? (
          <Card accent>
            <Stack gap={space.sm}>
              <Row wrap>
                <T variant="h3" style={{ flex: 1 }} testID="practice-verdict" accessibilityLiveRegion="polite">
                  {marked.correct ? 'Correct' : marked.typed ? 'Not quite' : 'Here is the answer'}
                </T>
                <Badge label={marked.correct ? 'Correct' : 'Missed'} tone={marked.correct ? 'accent' : 'danger'} />
              </Row>
              <T variant="bodyStrong" testID="practice-right">
                {q.ask}: {q.answer}
              </T>
              {!marked.correct && marked.typed ? (
                <T variant="small" tone="muted">
                  You typed {marked.typed}.
                </T>
              ) : null}
              <T variant="smallStrong">Working</T>
              {q.working.map((w, i) => (
                <T key={i} variant="small" testID="practice-working">
                  {w}
                </T>
              ))}
              <Row wrap gap={space.sm}>
                <Button title={index + 1 >= questions.length ? 'See results' : 'Next question'} onPress={next} testID="practice-next" />
                <Button title="Open this lab" variant="secondary" onPress={() => router.push(q.href as Href)} accessibilityHint="Try your own numbers with every step shown" testID="practice-open-lab" />
              </Row>
            </Stack>
          </Card>
        ) : null}
      </Stack>
    </Screen>
  );
}
