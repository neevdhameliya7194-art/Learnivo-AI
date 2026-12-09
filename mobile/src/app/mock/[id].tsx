import { DEFAULT_CUTOFF, formatClock, mockEarnsXp, mockTimeLeft, scoreMock, sectionResults, type MockScore } from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, CheckCircle2, Eraser, Flag, MinusCircle, RotateCcw, Send, Timer, Trash2, XCircle } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Badge, Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast, xpToast } from '@/components/ui/feedback';
import { Celebrate } from '@/components/ui/motion';
import { Markdown } from '@/components/ui/Markdown';
import { useRecord } from '@/hooks/useCollection';
import { deleteMock, saveMockProgress, submitMock } from '@/services/mock';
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
        const r = submitMock(mock.id, { auto: true });
        toast('Time’s up. Your exam was submitted.', 'info');
        xpToast(r.xp, 'mock exam');
      }
    };
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [mock.id, mock.endsAt, mock.startedAt]);

  const q = mock.questions[index]!;
  const chosen = mock.answers[index] ?? null;
  const flagged = !!mock.flagged[index];
  const answered = mock.answers.filter((a) => a !== null).length;
  const flaggedCount = mock.flagged.filter(Boolean).length;
  const urgent = left <= 60_000;
  const low = left <= 5 * 60_000;

  const submit = async () => {
    const unanswered = total - answered;
    const parts = [unanswered ? `${unanswered} unanswered` : 'All questions answered', flaggedCount ? `${flaggedCount} marked for review` : null].filter(Boolean).join(', ');
    if (!(await confirm('Submit exam?', `${parts}. You can’t change answers after submitting.`, 'Submit'))) return;
    if (submitted.current) return;
    submitted.current = true;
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
          <Button title="Previous" icon={ChevronLeft} variant="secondary" disabled={index === 0} onPress={() => setIndex(index - 1)} style={{ flex: 1 }} />
          {index < total - 1 ? (
            <Button title="Next" icon={ChevronRight} onPress={() => setIndex(index + 1)} style={{ flex: 1 }} testID="mock-next" />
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
        <Markdown source={q.prompt} />
      </Card>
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
                <Markdown source={opt} compact />
              </View>
            </Pressable>
          );
        })}
      </Stack>
      <Row wrap>
        <Chip label={flagged ? 'Marked for review' : 'Mark for review'} icon={Flag} selected={flagged} onPress={() => saveMockProgress(mock.id, { index, flagged: !flagged })} testID="mock-flag" />
        {chosen !== null ? <Chip label="Clear answer" icon={Eraser} onPress={() => saveMockProgress(mock.id, { index, answer: null })} /> : null}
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
                    setIndex(i);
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
  const score: MockScore = scoreMock(mock.questions, mock.answers, mock.negative);
  const [filter, setFilter] = useState<Filter>('all');
  const usedMs = Date.parse(mock.submittedAt ?? mock.endsAt) - Date.parse(mock.startedAt);
  const quizzes = getState().data.quizzes;
  const negLabel = mock.negative ? `−${mock.negative === 0.25 ? '¼' : mock.negative > 0.33 && mock.negative < 0.34 ? '⅓' : mock.negative} per wrong answer` : 'no negative marking';

  const shown = mock.questions
    .map((q, i) => ({ q, i, p: score.perQuestion[i]! }))
    .filter(({ p, i }) => (filter === 'wrong' ? p.chosen !== null && !p.correct : filter === 'skipped' ? p.chosen === null : filter === 'flagged' ? !!mock.flagged[i] : true));

  return (
    <Screen title="Mock exam results" subtitle={mock.title} back>
      <Celebrate trigger={score.percent >= 80 ? `mock-${mock.id}` : null} />
      <Card accent>
        <Row style={{ alignItems: 'baseline' }}>
          <T variant="hero">{score.marks}</T>
          <T variant="h2" tone="muted">
            / {score.maxMarks} marks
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
              <Markdown source={`**${i + 1}.** ${q.prompt}`} compact />
            </View>
          </Row>
          {!p.correct ? (
            <T variant="small" tone={p.chosen === null ? 'muted' : 'danger'}>
              Your answer: {p.chosen === null ? 'skipped' : q.options[p.chosen]}
            </T>
          ) : null}
          <T variant="small" tone="success">
            Correct: {q.options[q.answerIndex]}
          </T>
          {q.explanation ? <Markdown source={q.explanation} compact /> : null}
          <T variant="caption" tone="faint">
            {q.topicLabel}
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
            {`${s.marks}/${s.total} marks`}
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
});
