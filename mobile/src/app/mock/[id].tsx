import {
  analyseMock,
  answerText,
  compChapterForTopic,
  correctAnswerText,
  DEFAULT_CUTOFF,
  formatClock,
  isNumeric,
  MOCK_ANALYSIS_RULES,
  mockEarnsXp,
  mockTimeLeft,
  parseNumericInput,
  scaledMarks,
  sectionResults,
  type MockAnalysis,
  type MockGroupStats,
  solutionKeyOf, isAnswerCorrect } from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, CheckCircle2, Eraser, Flag, MinusCircle, RotateCcw, Save, Send, Timer, Trash2, XCircle } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Pressable, StyleSheet, View } from 'react-native';
import { Badge, Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast, xpToast } from '@/components/ui/feedback';
import { Celebrate } from '@/components/ui/motion';
import { Markdown } from '@/components/ui/Markdown';
import { NumericAnswerInput } from '@/components/NumericAnswerInput';
import { OfficialOption, OfficialStem } from '@/components/OfficialQuestion';
import { SolutionsLink } from '@/components/SolutionsLink';
import { refreshSolutionCounts } from '@/services/community';
import { recordPyqExam } from '@/services/pyqProgress';
import { TryNext } from '@/components/TryNext';
import { useRecord } from '@/hooks/useCollection';
import { deleteMock, saveMockProgress, submitMock } from '@/services/mock';
import { addMockTime } from '@/services/mockTiming';
import { markTried } from '@/services/toolUsage';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { MockExam } from '@/types/models';

export default function MockExamScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mock = useRecord('mocks', id);
  if (!mock) {
    return (
      <Screen title="Mock exam" back>
        <EmptyState icon={Timer} title="Mock exam not found" action="Back to mock exams" onAction={() => router.replace('/mock')} />
      </Screen>
    );
  }
  return mock.status === 'active' ? <ExamInProgress mock={mock} /> : <Results mock={mock} />;
}

/** A saved typed answer as editable text (plain minus sign, no floating-point noise). */
const textOf = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? '' : String(Number.parseFloat(v.toPrecision(12))));

const WARNINGS = [
  { ms: 5 * 60_000, text: '5 minutes left' },
  { ms: 60_000, text: '1 minute left' },
];

function ExamInProgress({ mock }: { mock: MockExam }) {
  const { c } = useTheme();
  const total = mock.questions.length;
  const [index, setIndex] = useState(() => Math.max(0, mock.answers.findIndex((a) => a === null)));
  const [now, setNow] = useState(() => new Date());
  const [showPalette, setShowPalette] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const submitted = useRef(false);
  const warned = useRef(new Set<number>());
  const left = mockTimeLeft(mock.endsAt, now);
  // Numerical-value questions: the text in the answer box, saved when the student taps "Save answer"
  // or moves to another question (what the box shows is what counts).
  const [typed, setTyped] = useState(() => textOf(mock.answers[index]));
  const [inputError, setInputError] = useState<string | null>(null);
  const draft = useRef({ index, text: '', dirty: false });

  /** Saves the typed answer of the question it belongs to. False when the text isn't a number. */
  const commitDraft = useCallback((): boolean => {
    const d = draft.current;
    if (!d.dirty) return true;
    const m = getState().data.mocks[mock.id];
    const question = m?.questions[d.index];
    if (!m || !question || !isNumeric(question)) return true;
    const text = d.text.trim();
    const value = text ? parseNumericInput(text, question.unit) : null;
    if (text && value === null) return false;
    d.dirty = false;
    if ((m.answers[d.index] ?? null) !== value) saveMockProgress(mock.id, { index: d.index, answer: value });
    return true;
  }, [mock.id]);

  // Time per question for the analysis afterwards: counted while a question is on screen and the
  // app is in front, added to the mock when the student leaves the question.
  const visit = useRef<{ index: number; since: number | null }>({ index, since: null });
  const flushTime = useCallback(() => {
    const v = visit.current;
    if (v.since === null) return;
    const t = Date.now();
    const ms = Math.min(t, Date.parse(mock.endsAt)) - v.since;
    v.since = t;
    if (ms > 0) addMockTime(mock.id, v.index, ms);
  }, [mock.id, mock.endsAt]);
  useEffect(() => {
    flushTime();
    visit.current = { index, since: AppState.currentState === 'background' ? null : Date.now() };
  }, [index, flushTime]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (visit.current.since === null) visit.current.since = Date.now();
      } else if (state === 'background') {
        flushTime();
        visit.current.since = null;
      }
    });
    return () => {
      sub.remove();
      flushTime();
    };
  }, [flushTime]);

  // Every second: update the clock, give gentle warnings (also announced to screen
  // readers), and submit when time is up. The clock always comes from endsAt, so a
  // sleeping phone or a background tab can't stretch the exam.
  useEffect(() => {
    const length = Date.parse(mock.endsAt) - Date.parse(mock.startedAt);
    const tick = () => {
      const d = new Date();
      setNow(d);
      const remaining = mockTimeLeft(mock.endsAt, d);
      for (const w of WARNINGS) {
        if (remaining <= w.ms && remaining > 0 && !warned.current.has(w.ms)) {
          warned.current.add(w.ms);
          // Don't warn about 5 minutes when the whole exam is shorter than that.
          if (length > w.ms) {
            setAnnouncement(w.text);
            toast(w.text, 'info');
          }
        }
      }
      if (remaining === 0 && !submitted.current) {
        submitted.current = true;
        commitDraft();
        flushTime();
        const r = submitMock(mock.id, { auto: true });
        toast('Time’s up. Your exam was submitted.', 'info');
        xpToast(r.xp, 'mock exam');
      }
    };
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [mock.id, mock.endsAt, mock.startedAt, commitDraft, flushTime]);

  const q = mock.questions[index]!;
  const chosen = mock.answers[index] ?? null;
  const numeric = isNumeric(q);
  const flagged = !!mock.flagged[index];
  const answered = mock.answers.filter((a) => a !== null).length;
  const flaggedCount = mock.flagged.filter(Boolean).length;
  const urgent = left <= 60_000;
  const low = left <= 5 * 60_000;

  /** Moves to question i, saving a typed answer first. */
  const go = (i: number) => {
    if (!commitDraft()) toast(`Question ${index + 1}: your typed answer wasn’t saved because it isn’t a number.`, 'error');
    draft.current = { index: i, text: '', dirty: false };
    setTyped(textOf(getState().data.mocks[mock.id]?.answers[i]));
    setInputError(null);
    setIndex(i);
  };

  const saveTyped = () => {
    if (!typed.trim()) {
      setInputError('Type a number first.');
      return;
    }
    draft.current = { index, text: typed, dirty: true };
    if (!commitDraft()) setInputError('That is not a number. Use digits, one decimal point and an optional minus sign, like −2.5.');
    else toast('Answer saved', 'info');
  };

  const submit = async () => {
    if (!commitDraft()) {
      setInputError('That is not a number. Fix it or clear it before submitting.');
      return;
    }
    const unanswered = total - getState().data.mocks[mock.id]!.answers.filter((a) => a !== null).length;
    const parts = [unanswered ? `${unanswered} unanswered` : 'All questions answered', flaggedCount ? `${flaggedCount} marked for review` : null].filter(Boolean).join(', ');
    if (!(await confirm('Submit exam?', `${parts}. You can’t change answers after submitting.`, 'Submit'))) return;
    if (submitted.current) return;
    submitted.current = true;
    flushTime();
    const r = submitMock(mock.id, { auto: false });
    xpToast(r.xp, 'mock exam');
  };

  const timer = (
    <View
      accessibilityRole="timer"
      accessibilityLabel={`Time left ${formatClock(left)}`}
      style={[styles.timer, { backgroundColor: urgent ? c.dangerSoft : low ? c.warningSoft : c.cardAlt, borderColor: urgent ? c.danger : low ? c.warning : c.border }]}>
      <Timer size={16} color={urgent ? c.danger : low ? c.warning : c.textMuted} />
      <T variant="bodyStrong" tone={urgent ? 'danger' : low ? 'warning' : 'default'} style={{ fontVariant: ['tabular-nums'] }}>
        {formatClock(left)}
      </T>
    </View>
  );

  return (
    <Screen
      title={`Question ${index + 1} of ${total}`}
      subtitle={q.topicLabel}
      back
      right={timer}
      footer={
        <View style={[styles.footer, { backgroundColor: c.bgElevated, borderTopColor: c.border }]}>
          <Button title="Previous" icon={ChevronLeft} variant="secondary" disabled={index === 0} onPress={() => go(index - 1)} style={{ flex: 1 }} />
          {index < total - 1 ? (
            <Button title="Next" icon={ChevronRight} onPress={() => go(index + 1)} style={{ flex: 1 }} testID="mock-next" />
          ) : (
            <Button title="Submit" icon={Send} onPress={submit} style={{ flex: 1 }} testID="mock-submit-last" />
          )}
        </View>
      }>
      {/* Polite live region: announces "5 minutes left" once, never the ticking clock. */}
      <View accessibilityLiveRegion="polite" aria-live="polite" style={styles.srOnly}>
        <T>{announcement}</T>
      </View>
      <ProgressBar value={answered / total} label={`${answered} of ${total} answered`} />
      <Card>
        {q.official ? <OfficialStem official={q.official} /> : <Markdown source={q.prompt} />}
        {numeric ? <Badge label="Numerical answer" tone="secondary" /> : null}
      </Card>
      {numeric ? (
        <Stack gap={space.sm}>
          <NumericAnswerInput
            value={typed}
            onChangeText={(t) => {
              setTyped(t);
              draft.current = { index, text: t, dirty: true };
              if (inputError) setInputError(null);
            }}
            onSubmit={saveTyped}
            unit={q.unit}
            error={inputError}
            hint="Decimals and a minus sign are fine. Saved when you tap Save answer or move to another question."
            testID="mock-numeric-answer"
          />
          <Row wrap>
            <Button title="Save answer" icon={Save} variant="secondary" size="sm" onPress={saveTyped} testID="mock-numeric-save" />
            <T variant="small" tone="muted">
              {chosen === null ? 'Not answered yet' : `Saved: ${answerText(q, chosen)}`}
            </T>
          </Row>
        </Stack>
      ) : (
      <Stack gap={space.sm}>
        {q.options.map((opt, oi) => {
          const isChosen = chosen === oi;
          return (
            <Pressable
              key={oi}
              testID={`mock-option-${oi}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: isChosen }}
              aria-checked={isChosen}
              accessibilityLabel={`Option ${String.fromCharCode(65 + oi)}: ${opt}`}
              onPress={() => saveMockProgress(mock.id, { index, answer: oi })}
              style={[styles.option, { borderColor: isChosen ? c.accent : c.border, backgroundColor: isChosen ? c.accentSoft : c.card }]}>
              <View style={[styles.letter, { borderColor: isChosen ? c.accent : c.border, backgroundColor: isChosen ? c.accent : 'transparent' }]}>
                <T variant="smallStrong" tone={isChosen ? 'onAccent' : 'default'}>
                  {String.fromCharCode(65 + oi)}
                </T>
              </View>
              <View style={{ flex: 1 }}>
                {q.official ? <OfficialOption official={q.official} index={oi} /> : <Markdown source={opt} compact />}
              </View>
            </Pressable>
          );
        })}
      </Stack>
      )}
      <Row wrap>
        <Chip label={flagged ? 'Marked for review' : 'Mark for review'} icon={Flag} selected={flagged} onPress={() => saveMockProgress(mock.id, { index, flagged: !flagged })} testID="mock-flag" />
        {chosen !== null ? (
          <Chip
            label="Clear answer"
            icon={Eraser}
            onPress={() => {
              saveMockProgress(mock.id, { index, answer: null });
              draft.current = { index, text: '', dirty: false };
              setTyped('');
              setInputError(null);
            }}
          />
        ) : null}
      </Row>

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="bodyStrong">All questions</T>
          <Button title={showPalette ? 'Hide' : 'Show'} variant="ghost" size="sm" onPress={() => setShowPalette(!showPalette)} testID="mock-palette-toggle" />
        </Row>
        <T variant="small" tone="muted">
          {answered} answered · {total - answered} not answered · {flaggedCount} marked for review
        </T>
        {showPalette ? (
          <View style={styles.palette}>
            {mock.questions.map((_, i) => {
              const a = mock.answers[i] !== null;
              const f = !!mock.flagged[i];
              const current = i === index;
              return (
                <Pressable
                  key={i}
                  accessibilityRole="button"
                  accessibilityLabel={`Question ${i + 1}, ${a ? 'answered' : 'not answered'}${f ? ', marked for review' : ''}${current ? ', current question' : ''}`}
                  accessibilityState={{ selected: current }}
                  onPress={() => {
                    go(i);
                    setShowPalette(false);
                  }}
                  style={[styles.cell, { backgroundColor: a ? c.accent : c.card, borderColor: current ? c.text : f ? c.secondary : a ? c.accent : c.border, borderWidth: current ? 2.5 : 1.5 }]}>
                  <T variant="smallStrong" tone={a ? 'onAccent' : 'default'}>
                    {i + 1}
                  </T>
                  {f ? <Flag size={10} color={a ? c.accentText : c.secondary} style={styles.cellFlag} /> : null}
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <Button title="Submit exam" icon={Send} variant="secondary" onPress={submit} testID="mock-submit" />
      </Card>
      <T variant="caption" tone="faint">
        Your answers are saved as you go. If you leave or close the app, the timer keeps running and you can resume from Study or All tools.
      </T>
    </Screen>
  );
}

type Filter = 'all' | 'wrong' | 'skipped' | 'flagged';

function Results({ mock }: { mock: MockExam }) {
  const { c } = useTheme();
  const [filter, setFilter] = useState<Filter>('all');
  useEffect(() => markTried('mock'), []);
  // Official questions answered here count in chapter-wise PYQs, at the time of submitting (ADR-278).
  useEffect(() => {
    recordPyqExam(mock.questions, mock.answers, (i) => isAnswerCorrect(mock.questions[i]!, mock.answers[i] ?? null), mock.submittedAt ?? mock.endsAt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mock.id]);
  // Students’ solution counts for every official question here, fetched once (ADR-277).
  const officialKeys = mock.questions
    .filter((q) => q.official)
    .map((q) => solutionKeyOf(q.official!.qid))
    .join('|');
  useEffect(() => {
    if (officialKeys) void refreshSolutionCounts(officialKeys.split('|'));
  }, [officialKeys]);
  const usedMs = Date.parse(mock.submittedAt ?? mock.endsAt) - Date.parse(mock.startedAt);
  const analysis = analyseMock({ questions: mock.questions, answers: mock.answers, negative: mock.negative, timeSpentMs: mock.timeSpentMs, timeAllowedMs: mock.minutes * 60_000, timeUsedMs: usedMs });
  const score = analysis.score;
  const quizzes = getState().data.quizzes;
  // Marks are stored in 1-mark units; JEE / NEET mocks (markScale 4) show them as on the real paper.
  const scale = mock.markScale;
  const scaled = !!scale && scale !== 1;
  const negLabel = !mock.negative
    ? 'no negative marking'
    : scaled
      ? `+${scaledMarks(1, scale)} per right answer, −${scaledMarks(mock.negative, scale)} per wrong answer`
      : `−${mock.negative === 0.25 ? '¼' : mock.negative > 0.33 && mock.negative < 0.34 ? '⅓' : mock.negative} per wrong answer`;

  const shown = mock.questions
    .map((q, i) => ({ q, i, p: score.perQuestion[i]! }))
    .filter(({ p, i }) => (filter === 'wrong' ? p.chosen !== null && !p.correct : filter === 'skipped' ? p.chosen === null : filter === 'flagged' ? !!mock.flagged[i] : true));

  return (
    <Screen title="Mock exam results" subtitle={mock.title} back>
      <Celebrate trigger={score.percent >= 80 ? `mock-${mock.id}` : null} />
      <Card accent>
        <Row style={{ alignItems: 'baseline' }}>
          <T variant="hero" testID="mock-marks">{scaledMarks(score.marks, scale)}</T>
          <T variant="h2" tone="muted">
            / {scaledMarks(score.maxMarks, scale)} marks
          </T>
        </Row>
        <T variant="bodyStrong">{score.percent}%</T>
        <Row wrap>
          <Badge label={`${score.correct} correct`} tone="accent" />
          <Badge label={`${score.wrong} wrong`} tone="danger" />
          <Badge label={`${score.skipped} skipped`} tone="muted" />
        </Row>
        <T variant="small" tone="muted">
          Accuracy {score.accuracy === null ? '—' : `${score.accuracy}%`} of answered · time used {formatClock(usedMs)} of {mock.minutes}:00 · {negLabel}
        </T>
        {mock.autoSubmitted ? (
          <T variant="small" tone="warning">
            Time ran out, so the exam was submitted automatically.
          </T>
        ) : null}
        {!mockEarnsXp(score) ? (
          <T variant="caption" tone="faint">
            Mock-exam XP needs at least 10 questions with half of them answered.
          </T>
        ) : null}
      </Card>

      {mock.kind === 'aptitude' ? <Sections mock={mock} /> : null}

      <Analysis mock={mock} a={analysis} />

      <TryNext feature="mock_done" topic={mock.title} />

      <SectionHeader title={mock.kind === 'aptitude' ? 'By section' : 'By topic'} action="Knowledge DNA" onAction={() => router.push('/progress')} />
      <T variant="small" tone="muted">
        Weakest first. Your answers here count towards topic mastery.
      </T>
      <Stack gap={space.sm}>
        {score.byTopic.map((t) => {
          const quizId = mock.questions.find((q) => q.topicKey === t.topicKey)?.sourceQuizId;
          const quizExists = !!quizId && !!quizzes[quizId] && !quizzes[quizId]!.deletedAt;
          return (
            <Card key={t.topicKey}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {t.label}
                </T>
                <T variant="smallStrong" tone={t.percent >= 70 ? 'success' : t.percent >= 40 ? 'warning' : 'danger'}>
                  {t.correct}/{t.total}
                </T>
              </Row>
              <ProgressBar value={t.percent / 100} color={t.percent >= 70 ? c.success : t.percent >= 40 ? c.warning : c.danger} label={`${t.label}: ${t.percent}% correct`} />
              <T variant="caption" tone="faint">
                {t.wrong} wrong · {t.skipped} skipped
              </T>
              {t.percent < 70 && quizExists ? <Button title="Practise this topic" icon={RotateCcw} variant="secondary" size="sm" onPress={() => router.push(`/quiz/${quizId}`)} /> : null}
            </Card>
          );
        })}
      </Stack>

      <Row wrap>
        <Button title={mock.kind === 'aptitude' ? 'New aptitude test' : 'New mock exam'} icon={Timer} onPress={() => router.replace(mock.kind === 'aptitude' ? '/placement/mock' : '/mock')} testID="new-mock" />
        {mock.kind === 'aptitude' ? <Button title="Practise topics" icon={RotateCcw} variant="secondary" onPress={() => router.push('/placement/aptitude')} /> : null}
      </Row>

      <SectionHeader title="Review answers" />
      <Segmented<Filter>
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: `All ${score.total}` },
          { value: 'wrong', label: `Wrong ${score.wrong}` },
          { value: 'skipped', label: `Skipped ${score.skipped}` },
          { value: 'flagged', label: `Marked ${mock.flagged.filter(Boolean).length}` },
        ]}
      />
      {shown.length ? null : (
        <T variant="small" tone="muted">
          Nothing here.
        </T>
      )}
      {shown.map(({ q, i, p }) => (
        <Card key={q.id}>
          <Row style={{ alignItems: 'flex-start' }}>
            {p.chosen === null ? <MinusCircle size={20} color={c.textFaint} /> : p.correct ? <CheckCircle2 size={20} color={c.success} /> : <XCircle size={20} color={c.danger} />}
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
          {isNumeric(q) || analysis.perQuestion[i]!.tooQuick || analysis.perQuestion[i]!.timeSink ? (
            <Row wrap>
              {isNumeric(q) ? <Badge label="Numerical answer" tone="secondary" /> : null}
              {analysis.perQuestion[i]!.tooQuick ? <Badge label="Too quick" tone="warning" /> : null}
              {analysis.perQuestion[i]!.timeSink ? <Badge label="Time sink" tone="warning" /> : null}
            </Row>
          ) : null}
          {!p.correct ? (
            <T variant="small" tone={p.chosen === null ? 'muted' : 'danger'}>
              Your answer: {p.chosen === null ? 'skipped' : answerText(q, p.chosen)}
            </T>
          ) : null}
          <T variant="small" tone="success">
            Correct: {correctAnswerText(q)}
          </T>
          {q.explanation ? <Markdown source={q.explanation} compact /> : null}
          {q.official ? (
            <Row>
              <SolutionsLink official={q.official} fetchCount={false} />
            </Row>
          ) : null}
          <T variant="caption" tone="faint">
            {analysis.perQuestion[i]!.timeMs !== null ? `${q.topicLabel} · time ${formatClock(analysis.perQuestion[i]!.timeMs!)}` : q.topicLabel}
          </T>
        </Card>
      ))}

      <Button
        title="Delete this result"
        icon={Trash2}
        variant="ghost"
        size="sm"
        onPress={async () => {
          if (await confirm('Delete result?', 'This mock exam will be removed from your list. XP and topic progress stay.', 'Delete', true)) {
            deleteMock(mock.id);
            router.replace('/mock');
          }
        }}
      />
    </Screen>
  );
}

const qList = (xs: readonly number[], max = 12) => `${xs.slice(0, max).map((i) => `Q${i + 1}`).join(', ')}${xs.length > max ? ` and ${xs.length - max} more` : ''}`;
const marksText = (n: number) => `${n} mark${n === 1 ? '' : 's'}`;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <T variant="caption" tone="muted">
        {label}
      </T>
      <T variant="bodyStrong">{value}</T>
    </View>
  );
}

/**
 * Mistake analysis (like the post-test reports of coaching platforms, but only what one paper can
 * honestly show): attempts, accuracy, pace, marks lost by subject and chapter, and transparent
 * mistake labels from packages/shared/src/mock.ts (analyseMock). No ranks or percentiles.
 */
function Analysis({ mock, a }: { mock: MockExam; a: MockAnalysis }) {
  const quizzes = getState().data.quizzes;
  const m = (n: number) => scaledMarks(n, mock.markScale);
  const exam = mock.questions.some((q) => q.topicLabel.startsWith('Biology · ')) ? 'neet' : 'jee';
  const R = MOCK_ANALYSIS_RULES;
  const practise = (g: MockGroupStats): (() => void) | null => {
    const q = mock.questions.find((x) => x.topicKey === g.key);
    if (!q) return null;
    if (!q.sourceQuizId) {
      // JEE / NEET papers from the practice page: open that chapter there.
      const chapter = compChapterForTopic(q.topicLabel);
      return chapter ? () => router.push(`/practice?chapter=${encodeURIComponent(chapter)}&exam=${exam}`) : null;
    }
    const quiz = quizzes[q.sourceQuizId];
    return quiz && !quiz.deletedAt ? () => router.push(`/quiz/${quiz.id}`) : null;
  };
  const avg = a.avgMsPerAnswered;
  const gaps = a.conceptGaps;
  return (
    <>
      <SectionHeader title="Analysis" />
      <Card testID="mock-analysis">
        <T variant="caption" tone="faint">
          Estimates from this one test, not a rank or percentile.
        </T>
        <View style={styles.stats}>
          <Stat label="Attempted" value={`${a.attempted} of ${a.score.total}`} />
          <Stat label="Accuracy" value={a.score.accuracy === null ? '—' : `${a.score.accuracy}%`} />
          <Stat label="Time used" value={`${formatClock(a.timeUsedMs)} of ${formatClock(a.timeAllowedMs)}`} />
          <Stat label="Average per question" value={a.avgMsPerQuestion === null ? '—' : formatClock(a.avgMsPerQuestion)} />
        </View>
        {a.negativeLost > 0 ? (
          <T variant="small" testID="mock-could-save">
            {`Marks you could have saved: ${m(a.negativeLost)}. Negative marking on ${a.score.wrong} wrong answer${a.score.wrong === 1 ? '' : 's'} cost you that much; leaving a pure guess blank scores 0 instead.`}
          </T>
        ) : null}
        {a.bySubject.length > 1 ? (
          <Stack gap={space.xs}>
            <T variant="smallStrong">By subject</T>
            {a.bySubject.map((g) => (
              <Row key={g.key} style={{ justifyContent: 'space-between' }}>
                <T variant="small" style={{ flex: 1 }}>
                  {g.label}
                </T>
                <T variant="small" tone="muted">
                  {`${g.correct}/${g.total} right · ${marksText(m(g.marksLost))} lost`}
                </T>
              </Row>
            ))}
          </Stack>
        ) : null}
      </Card>

      <Card testID="mock-mistakes">
        <T variant="bodyStrong">Mistake types</T>
        {a.timed ? (
          <>
            <T variant="small">{a.tooQuick.length ? `Too quick (possible careless slip): ${qList(a.tooQuick)}` : 'Too quick: none'}</T>
            <T variant="small">{a.timeSink.length ? `Time sink: ${qList(a.timeSink)}` : 'Time sink: none'}</T>
          </>
        ) : (
          <T variant="small" tone="muted">
            Time per question wasn’t recorded for this test, so the time-based labels are left out.
          </T>
        )}
        <T variant="small">{gaps.length ? `Concept gap: ${gaps.map((g) => `${g.label} (${g.correct} of ${g.correct + g.wrong} right)`).join('; ')}` : 'Concept gap: none'}</T>
        <T variant="small">{a.skipped.length ? `Skipped: ${qList(a.skipped)}` : 'Skipped: none'}</T>
        <T variant="caption" tone="faint">
          {`How the labels are decided: “too quick” is a wrong answer given in under half your average time per answered question${avg !== null ? ` (${formatClock(avg)})` : ''}; “time sink” is a question that took more than ${R.timeSinkFactor}× that average, right, wrong or left; “concept gap” is a chapter below ${R.conceptGapAccuracy}% accuracy with at least ${R.conceptGapMinAttempted} answered. These are hints from one paper, not a diagnosis: a quick wrong answer can also be a concept you thought you knew.`}
        </T>
      </Card>

      {a.weakest.length ? (
        <>
          <SectionHeader title="Weakest chapters" />
          <Stack gap={space.sm} testID="mock-weakest">
            {a.weakest.map((g) => {
              const go = practise(g);
              return (
                <Card key={g.key}>
                  <T variant="bodyStrong">{g.label}</T>
                  <T variant="small" tone="muted">
                    {`${g.correct} right, ${g.wrong} wrong, ${g.skipped} skipped · ${marksText(m(g.marksLost))} lost${g.accuracy === null ? '' : ` · accuracy ${g.accuracy}%`}`}
                  </T>
                  {go ? <Button title="Practise this chapter" icon={RotateCcw} variant="secondary" size="sm" onPress={go} accessibilityLabel={`Practise this chapter: ${g.label}`} /> : null}
                </Card>
              );
            })}
          </Stack>
        </>
      ) : null}
    </>
  );
}

/** Section cut-offs for aptitude papers: cleared only when every section reaches the cut-off. */
function Sections({ mock }: { mock: MockExam }) {
  const r = sectionResults(mock.questions, mock.answers, mock.negative, mock.cutoff ?? DEFAULT_CUTOFF);
  return (
    <Card testID="aptmock-sections">
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="h3">Section cut-off {r.cutoff}%</T>
        <Badge label={r.cleared ? 'Cleared' : 'Not cleared'} tone={r.cleared ? 'accent' : 'warning'} />
      </Row>
      {r.sections.map((s) => (
        <View key={s.section} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }} testID={`aptmock-section-${s.section}`}>
          <T variant="bodyStrong" style={{ flex: 1 }}>
            {s.section}
          </T>
          <T variant="small" tone="muted" style={{ flex: 1 }}>
            {`${scaledMarks(s.marks, mock.markScale)}/${scaledMarks(s.total, mock.markScale)} marks`}
          </T>
          <T variant="smallStrong" tone={s.cleared ? 'success' : 'danger'}>
            {`${s.percent}% · ${s.cleared ? 'cleared' : 'below cut-off'}`}
          </T>
        </View>
      ))}
      <T variant="small" tone="muted">
        {r.cleared
          ? 'You reached the cut-off in every section. Try a higher cut-off or negative marking next time.'
          : `Below the cut-off in ${r.missed.length > 1 ? `${r.missed.slice(0, -1).join(', ')} and ${r.missed.at(-1)}` : r.missed[0]}. Many tests screen section by section, so a strong total does not make up for one weak section. Practise ${r.missed[0]} topics next.`}
      </T>
    </Card>
  );
}

const styles = StyleSheet.create({
  timer: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, minHeight: 44, borderRadius: radius.pill, borderWidth: 1 },
  footer: { flexDirection: 'row', gap: space.sm, padding: space.md, borderTopWidth: StyleSheet.hairlineWidth },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 56, borderRadius: radius.lg, borderWidth: 1.5 },
  letter: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  palette: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  cell: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  cellFlag: { position: 'absolute', top: 4, right: 4 },
  srOnly: { position: 'absolute', width: 1, height: 1, overflow: 'hidden', opacity: 0 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  stat: { minWidth: 130, flexGrow: 1, gap: 2 },
});
