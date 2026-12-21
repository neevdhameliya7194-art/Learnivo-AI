import { router, useLocalSearchParams } from 'expo-router';
import { BookX, Check, CheckCircle2, Flag, ListChecks, Play, RotateCcw, Trash2, X, XCircle } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, View } from 'react-native';
import { answerText, checkNumeric, correctAnswerText, formatNumericValue, gainSentence, isAnswerCorrect, isNumeric, numericTolerance, optionOrder, quizGains, type QuizQuestion, type QuizScore, solutionKeyOf } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, xpToast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { Celebrate, FadeIn, haptic, usePop, useShake } from '@/components/ui/motion';
import { NumericAnswerInput } from '@/components/NumericAnswerInput';
import { OfficialOption, OfficialStem } from '@/components/OfficialQuestion';
import { PyqBookmark } from '@/components/PyqBookmark';
import { SolutionsLink } from '@/components/SolutionsLink';
import { recordPyq } from '@/services/pyqProgress';
import { refreshSolutionCounts } from '@/services/community';
import { OriginBadge } from '@/components/OriginBadge';
import { TryNext } from '@/components/TryNext';
import { useCollection, useRecord } from '@/hooks/useCollection';
import { completeQuiz } from '@/services/learning';
import { markTried } from '@/services/toolUsage';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

type Phase = 'intro' | 'play' | 'result';

/** "Accepted: 11.88 to 12.12 m/s" for a decimal answer; '' when it must be exact. */
function acceptedRange(q: QuizQuestion): string {
  const tol = numericTolerance(q);
  const v = q.answerValue;
  if (!tol || typeof v !== 'number') return '';
  const unit = q.unit ? ` ${q.unit}` : '';
  return `Accepted: ${formatNumericValue(v - tol)} to ${formatNumericValue(v + tol)}${unit}.`;
}

export default function QuizScreen() {
  const { c } = useTheme();
  const { id, autostart } = useLocalSearchParams<{ id: string; autostart?: string }>();
  const quiz = useRecord('quizzes', id);
  const attempts = useCollection('attempts', { filter: (a) => a.quizId === id, sort: (a, b) => b.at.localeCompare(a.at) }, [id]);
  const [phase, setPhase] = useState<Phase>('intro');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [checked, setChecked] = useState(false);
  // Typed answers of numerical-value questions, and the message when one isn't a number.
  const [typed, setTyped] = useState<string[]>([]);
  const [inputError, setInputError] = useState<string | null>(null);
  // Checking an answer: a right one gives a small pop, a wrong one a quick shake (both still when motion is reduced).
  const shaker = useShake();
  const popper = usePop(1.03);
  const [result, setResult] = useState<{ score: QuizScore; xp: number; at: number } | null>(null);
  const started = useRef(0);
  // Retakes show the options in a new order (ADR-157); null keeps the written order.
  const [seed, setSeed] = useState<number | null>(null);
  // Students’ solution counts for every official question here, fetched once (ADR-277).
  const officialKeys = (quiz?.questions ?? [])
    .filter((q) => q.official)
    .map((q) => solutionKeyOf(q.official!.qid))
    .join('|');
  useEffect(() => {
    if (officialKeys) void refreshSolutionCounts(officialKeys.split('|'));
  }, [officialKeys]);
  // Chapter-wise PYQs open straight on the chosen question, with no intro page (ADR-278).
  const autoStarted = useRef(false);
  useEffect(() => {
    if (autostart !== '1' || autoStarted.current || !quiz || phase !== 'intro') return;
    autoStarted.current = true;
    const n = quiz.questions.length;
    setAnswers(Array<number | null>(n).fill(null));
    setTyped(Array<string>(n).fill(''));
    started.current = Date.now();
    setPhase('play');
  }, [autostart, quiz, phase]);

  // Keyboard on the website (ADR-159): 1–4 or A–D choose the option shown in that place, Enter checks
  // and then moves on. Ignored while typing, with modifier keys, and when Enter is pressed on a
  // focused button (which already activates it).
  useEffect(() => {
    if (Platform.OS !== 'web' || phase !== 'play' || !quiz) return;
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.tagName === 'INPUT' || el?.tagName === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
      const q = quiz.questions[index];
      if (!q) return;
      const k = e.key.toLowerCase();
      const pos = k.length === 1 ? Math.max('1234'.indexOf(k), 'abcd'.indexOf(k)) : -1;
      if (pos >= 0) {
        const order = seed === null || q.official ? q.options.map((_, i) => i) : optionOrder(q.options, seed + index * 7919);
        if (!checked && pos < order.length) setAnswers((a) => a.map((x, i) => (i === index ? order[pos]! : x)));
      } else if (e.key === 'Enter') {
        if (el?.tagName === 'BUTTON' || el?.getAttribute('role') === 'button' || el?.getAttribute('role') === 'radio') return;
        e.preventDefault();
        if (!checked) {
          if (answers[index] !== null && answers[index] !== undefined) setChecked(true);
        } else {
          // The same button a click would press, so "next" and "see results" stay in one place.
          document.querySelector<HTMLElement>('[data-testid="next-question"]')?.click();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [phase, quiz, index, seed, checked, answers]);

  if (!quiz) {
    return (
      <Screen title="Quiz" back>
        <EmptyState icon={ListChecks} title="Quiz not found" action="Back to Study" onAction={() => router.replace('/study')} />
      </Screen>
    );
  }
  const qs = quiz.questions;
  // First try against the latest one, once the quiz has been taken at least twice.
  const gain = gainSentence(quizGains(attempts.map((a) => ({ quizId: quiz.id, percent: a.percent, at: a.at })))[0]);

  const start = () => {
    setAnswers(qs.map(() => null));
    setTyped(qs.map(() => ''));
    setInputError(null);
    setIndex(0);
    setChecked(false);
    setResult(null);
    started.current = Date.now();
    setSeed(attempts.length ? Date.now() : null);
    setPhase('play');
  };

  const finish = (final: (number | null)[]) => {
    const res = completeQuiz(quiz, final, Math.round((Date.now() - started.current) / 1000));
    setResult({ score: res.score, xp: res.xp, at: Date.now() });
    xpToast(res.xp, 'quiz');
    setPhase('result');
    markTried('quiz');
  };

  if (phase === 'intro') {
    const best = attempts.reduce((m, a) => Math.max(m, a.percent), 0);
    return (
      <Screen title={quiz.title} back>
        <Row wrap>
          {quiz.questions.some((x) => x.official) ? <Badge label="Official NTA paper" tone="accent" /> : <OriginBadge origin={quiz.origin} demo={quiz.demo} />}
          <Badge label={`${qs.length} questions`} tone="muted" />
          {attempts.length ? <Badge label={`Best ${best}%`} tone="accent" /> : null}
        </Row>
        {quiz.origin === 'ai' ? (
          <T variant="caption" tone="faint">
            AI-generated questions were checked for format (one correct option, no duplicates), not for factual accuracy. If one is wrong, report it from the review after you finish.
          </T>
        ) : null}
        <Card>
          <T variant="body">
            Answer each question, check it, and read the explanation. Scoring happens on your device and works offline.
            {attempts.length ? ' On a retake the options come in a new order, so you recall the answer, not its position.' : ''}
          </T>
          <Button title={attempts.length ? 'Retake quiz' : 'Start quiz'} icon={Play} onPress={start} disabled={!qs.length} testID="start-quiz" />
        </Card>
        {attempts.length ? (
          <>
            <SectionHeader title="Past attempts" />
            {gain ? (
              <T variant="smallStrong" testID="quiz-gain">
                {gain}
              </T>
            ) : null}
            {attempts.slice(0, 8).map((a) => (
              <Row key={a.id} style={{ justifyContent: 'space-between' }}>
                <T variant="small" tone="muted">
                  {relativeTime(a.at)}
                </T>
                <T variant="smallStrong" tone={a.percent >= 70 ? 'success' : a.percent >= 40 ? 'warning' : 'danger'}>
                  {a.correct}/{a.total} · {a.percent}%
                </T>
              </Row>
            ))}
          </>
        ) : null}
        <Button
          title="Delete quiz"
          icon={Trash2}
          variant="ghost"
          size="sm"
          onPress={async () => {
            if (await confirm('Delete quiz?', `${quiz.title} and its attempt history will be removed from this list. Your XP stays.`, 'Delete', true)) {
              getState().remove('quizzes', quiz.id);
              router.back();
            }
          }}
        />
      </Screen>
    );
  }

  if (phase === 'result' && result) {
    const { score } = result;
    return (
      <Screen title="Results" subtitle={quiz.title} back>
        <Celebrate trigger={score.percent >= 90 ? result.at : null} />
        <Card accent>
          <Row>
            <CheckCircle2 size={28} color={score.percent >= 70 ? c.success : c.warning} />
            <FadeIn offset={6} duration={360}>
              <T variant="hero">{score.percent}%</T>
            </FadeIn>
          </Row>
          <T variant="body">
            {score.correct} of {score.total} correct
            {score.answered < score.total ? ` · ${score.total - score.answered} skipped` : ''}
          </T>
          {result.xp ? (
            <T variant="bodyStrong" tone="accent">
              +{result.xp} XP
            </T>
          ) : null}
          {gain ? (
            <T variant="smallStrong" testID="quiz-gain">
              {gain} The questions were the same, so part of any rise is remembering them.
            </T>
          ) : null}
          <T variant="small" tone="muted">
            {score.percent >= 90 ? 'Excellent — this topic is getting solid.' : score.percent >= 60 ? 'Good progress. Review the misses below, then try again in a day or two.' : 'This topic needs another pass. Read the explanations, then make flashcards for the misses.'}
          </T>
        </Card>
        <Row wrap>
          <Button title="Retake" icon={RotateCcw} onPress={start} />
          <Button title="Done" variant="secondary" onPress={() => setPhase('intro')} />
          {score.answered > score.correct ? <Button title="Mistake book" icon={BookX} variant="ghost" onPress={() => router.push('/mistakes')} testID="open-mistakes" /> : null}
        </Row>
        {/* The Mistake book button is already here when there were misses, so it isn't suggested twice. */}
        <TryNext feature="quiz_done" topic={quiz.questions.some((q) => q.topicKey) ? quiz.title : (quiz.topicName ?? quiz.title)} exclude={score.answered > score.correct ? ['mistakes'] : []} />
        <SectionHeader title="Review answers" />
        {qs.map((q, i) => {
          const pq = score.perQuestion[i]!;
          return (
            <Card key={q.id}>
              <Row style={{ alignItems: 'flex-start' }}>
                {pq.correct ? <CheckCircle2 size={20} color={c.success} /> : <XCircle size={20} color={c.danger} />}
                <View style={{ flex: 1 }}>
                  {q.official ? (
                    <>
                      <T variant="smallStrong">{i + 1}.</T>
                      <OfficialStem official={q.official} />
                    </>
                  ) : (
                    <Markdown source={`**${i + 1}.** ${q.prompt}`} compact />
                  )}
                </View>
              </Row>
              {isNumeric(q) ? <Badge label="Numerical answer" tone="secondary" /> : null}
              {!pq.correct ? (
                <T variant="small" tone="danger">
                  Your answer: {pq.chosen === null ? 'skipped' : answerText(q, pq.chosen)}
                </T>
              ) : null}
              <T variant="small" tone="success">
                Correct: {correctAnswerText(q)}
              </T>
              {q.explanation ? <Markdown source={q.explanation} compact /> : null}
              <Row wrap>
                {q.official ? <SolutionsLink official={q.official} fetchCount={false} /> : null}
                <Button
                  title="Report a mistake"
                  icon={Flag}
                  size="sm"
                  variant="ghost"
                  onPress={() => router.push({ pathname: '/feedback', params: { kind: 'wrong_answer', area: 'quiz', quiz: quiz.id, q: String(i) } })}
                  accessibilityLabel={`Report a mistake in question ${i + 1}`}
                  testID="report-question"
                />
              </Row>
            </Card>
          );
        })}
      </Screen>
    );
  }

  const q = qs[index]!;
  const chosen = answers[index] ?? null;
  const last = index === qs.length - 1;
  const numeric = isNumeric(q);
  const right = isAnswerCorrect(q, chosen);
  // Each question gets its own order from the attempt's seed; answers keep the original option index.
  const order = seed === null ? q.options.map((_, i) => i) : optionOrder(q.options, seed + index * 7919);

  const check = () => {
    let ok = isAnswerCorrect(q, chosen);
    if (numeric) {
      const r = checkNumeric(q, typed[index] ?? '');
      if (!r.valid) {
        setInputError(r.error);
        return;
      }
      setInputError(null);
      setAnswers((a) => a.map((x, i) => (i === index ? r.value : x)));
      ok = isAnswerCorrect(q, r.value);
    }
    setChecked(true);
    // Chapter-wise PYQs: this question's latest result (ADR-278).
    if (q.official) recordPyq(q.official.qid, ok);
    if (ok) {
      popper.pop();
      haptic('success');
    } else {
      shaker.shake();
      haptic('warning');
    }
  };

  return (
    <Screen title={quiz.title} subtitle={`Question ${index + 1} of ${qs.length}`} back>
      <ProgressBar value={index / qs.length} label="Quiz progress" />
      {Platform.OS === 'web' && !numeric ? (
        <T variant="caption" tone="faint">
          Keys: 1–4 or A–D to choose, Enter to check and continue.
        </T>
      ) : null}
      <Card>
        {q.official ? <OfficialStem official={q.official} /> : <Markdown source={q.prompt} />}
        <Row wrap>
          {numeric ? <Badge label="Numerical answer" tone="secondary" /> : null}
          {q.difficulty ? <Badge label={q.difficulty} tone="muted" /> : null}
        </Row>
        {q.official ? <PyqBookmark qid={q.official.qid} /> : null}
      </Card>
      <Animated.View style={shaker.style}>
        {numeric ? (
          <NumericAnswerInput
            value={typed[index] ?? ''}
            onChangeText={(t) => {
              setTyped((a) => a.map((x, i) => (i === index ? t : x)));
              if (inputError) setInputError(null);
            }}
            onSubmit={() => {
              if (!checked) check();
            }}
            unit={q.unit}
            error={inputError}
            disabled={checked}
            testID="numeric-answer"
          />
        ) : (
        <Stack gap={space.sm}>
        {order.map((oi, pi) => {
          const opt = q.options[oi]!;
          const isChosen = chosen === oi;
          // Several options can be right when an official key accepts more than one; none is marked for a dropped question.
          const isRight = checked && !q.dropped && isAnswerCorrect(q, oi);
          const isWrong = checked && isChosen && !isAnswerCorrect(q, oi);
          return (
            <Pressable
              key={oi}
              testID={`option-${oi}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen, disabled: checked }}
              aria-checked={isChosen}
              accessibilityLabel={`Option ${String.fromCharCode(65 + pi)}: ${opt}${isRight ? ', correct answer' : isWrong ? ', incorrect' : ''}`}
              disabled={checked}
              onPress={() => setAnswers((a) => a.map((x, i) => (i === index ? oi : x)))}
              style={[
                styles.option,
                { borderColor: isRight ? c.success : isWrong ? c.danger : isChosen ? c.accent : c.border, backgroundColor: isChosen && !checked ? c.accentSoft : c.card },
              ]}>
              <View style={[styles.letter, { borderColor: isRight ? c.success : isWrong ? c.danger : isChosen ? c.accent : c.border }]}>
                {isRight ? <Check size={16} color={c.success} /> : isWrong ? <X size={16} color={c.danger} /> : <T variant="smallStrong">{String.fromCharCode(65 + pi)}</T>}
              </View>
              <View style={{ flex: 1 }}>
                {q.official ? <OfficialOption official={q.official} index={oi} /> : <Markdown source={opt} compact />}
              </View>
            </Pressable>
          );
        })}
        </Stack>
        )}
      </Animated.View>
      {checked ? (
        <Animated.View style={popper.style}>
          <FadeIn offset={6} duration={220}>
            <Card style={{ borderColor: right ? c.success : c.danger }}>
              <T variant="bodyStrong" tone={right ? 'success' : 'danger'}>
                {right ? 'Correct' : chosen === null ? 'Skipped' : 'Not quite'}
              </T>
              {numeric ? (
                <T variant="small" tone="muted" testID="numeric-correct-value">
                  {`Answer: ${correctAnswerText(q)}${chosen !== null && !right ? ` (you typed ${answerText(q, chosen)})` : ''}. ${acceptedRange(q) || 'This answer must be exact.'}`}
                </T>
              ) : null}
              {q.explanation ? <Markdown source={q.explanation} compact /> : null}
              {q.official ? (
                <Row>
                  <SolutionsLink official={q.official} />
                </Row>
              ) : null}
            </Card>
          </FadeIn>
        </Animated.View>
      ) : null}
      <Row>
        {!checked ? (
          <>
            <Button title="Check" icon={Check} onPress={check} disabled={numeric ? !(typed[index] ?? '').trim() : chosen === null} style={{ flex: 1 }} testID="check-answer" />
            <Button
              title="Skip"
              variant="ghost"
              onPress={() => {
                setInputError(null);
                if (last) finish(answers);
                else setIndex(index + 1);
              }}
            />
          </>
        ) : (
          <Button
            title={last ? 'See results' : 'Next question'}
            style={{ flex: 1 }}
            testID="next-question"
            onPress={() => {
              if (last) finish(answers);
              else {
                setIndex(index + 1);
                setChecked(false);
                setInputError(null);
              }
            }}
          />
        )}
      </Row>
    </Screen>
  );
}

const styles = StyleSheet.create({
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56, borderRadius: radius.lg, borderWidth: 1.5 },
  letter: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
});
