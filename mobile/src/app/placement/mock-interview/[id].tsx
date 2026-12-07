/** The interview room (one question at a time) and, when finished, the practice scorecard. */
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, CircleDashed, MessagesSquare, RotateCcw, Send, SkipForward, Square, XCircle } from 'lucide-react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { COMPETENCIES, INTERVIEW_TOPICS, interviewOverall, mainQuestionsAsked, MOCK_INTERVIEW_LIMITS, SKIPPED_ANSWER } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Input, ProgressBar, Row, Screen, SectionHeader, Stack, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { ReadAloudButton, VoiceInputButton } from '@/components/VoiceInput';
import { useCollection } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { answer, askNext, endEarly, finish, nextStep, questionThread, startInterview } from '@/services/interview';
import { speak, stopSpeaking } from '@/services/speech';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { InterviewRec } from '@/types/models';

const topicName = (id?: string) => INTERVIEW_TOPICS.find((t) => t.id === id)?.name ?? '';
const VERDICT = {
  strong: { label: 'Strong', tone: 'accent' as const, icon: CheckCircle2 },
  adequate: { label: 'Adequate', tone: 'secondary' as const, icon: CircleDashed },
  weak: { label: 'Needs work', tone: 'warning' as const, icon: XCircle },
  unanswered: { label: 'Not answered', tone: 'muted' as const, icon: CircleDashed },
};

export default function InterviewRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rec = useCollection('interviews').find((i) => i.id === id);
  if (!rec) {
    return (
      <Screen title="Mock interview" back>
        <EmptyState icon={MessagesSquare} title="Interview not found" body="It may have been deleted, or started on another device that hasn't synced." action="New mock interview" onAction={() => router.replace('/placement/mock-interview')} />
      </Screen>
    );
  }
  return rec.status === 'done' && rec.report ? <Scorecard rec={rec} /> : <Room rec={rec} />;
}

function Room({ rec }: { rec: InterviewRec }) {
  const { c } = useTheme();
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aloud, setAloud] = useState(false);
  const ctrl = useRef<AbortController | null>(null);
  const step = nextStep(rec);
  const n = rec.scoredQuestions ?? rec.questionCount;
  const asked = mainQuestionsAsked(rec.turns);
  const current = [...rec.turns].reverse().find((t) => t.role === 'interviewer');
  const spokenCount = useRef(rec.turns.length);

  const run = useCallback(
    async (what: 'question' | 'report') => {
      setBusy(true);
      setError(null);
      ctrl.current = new AbortController();
      try {
        if (what === 'question') await askNext(rec.id, ctrl.current.signal);
        else {
          const { xp } = await finish(rec.id, ctrl.current.signal);
          toast(xp ? `Scorecard ready · +${xp} XP` : 'Scorecard ready', 'success');
        }
      } catch (e) {
        if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'Something went wrong');
      } finally {
        setBusy(false);
        ctrl.current = null;
      }
    },
    [rec.id],
  );

  // The interviewer speaks next, or the scorecard is due: ask for it automatically (once; errors wait for "Try again").
  useEffect(() => {
    if (busy || error) return;
    if (step !== 'question' && step !== 'report') return;
    const t = setTimeout(() => void run(step), 0);
    return () => clearTimeout(t);
  }, [step, busy, error, run]);

  // Read each new question aloud when switched on.
  useEffect(() => {
    if (rec.turns.length > spokenCount.current) {
      const last = rec.turns.at(-1);
      if (aloud && last?.role === 'interviewer') speak(`iv-${rec.id}-${rec.turns.length}`, [last.reply, last.text].filter(Boolean).join(' '));
    }
    spokenCount.current = rec.turns.length;
  }, [rec.turns, rec.id, aloud]);

  // Leaving the room stops a request in flight and any speech.
  useEffect(
    () => () => {
      ctrl.current?.abort();
      stopSpeaking();
    },
    [],
  );

  const send = (skip = false) => {
    try {
      answer(rec.id, skip ? null : draft);
      setDraft('');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save the answer', 'error');
    }
  };

  const end = async () => {
    if (!(await confirm('End the interview now?', 'You will get feedback on the questions asked so far. An open question counts as skipped.', 'End and get feedback'))) return;
    try {
      ctrl.current?.abort();
      endEarly(rec.id);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not end the interview', 'error');
    }
  };

  return (
    <Screen title="Mock interview" subtitle={rec.title} back>
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="smallStrong" testID="mi-progress">
          {step === 'report' ? 'Writing your scorecard…' : `Question ${Math.max(1, asked)} of ${n}`}
          {current?.kind === 'followup' && step === 'answer' ? ' · follow-up' : ''}
        </T>
        {current?.topic ? <Badge label={topicName(current.topic)} tone="secondary" /> : null}
      </Row>
      <ProgressBar value={Math.min(1, asked / n)} label={`${asked} of ${n} questions asked`} />
      <Row style={{ justifyContent: 'space-between' }}>
        <T variant="small">Read questions aloud</T>
        <Toggle label="Read questions aloud" value={aloud} onValueChange={setAloud} />
      </Row>

      <Stack gap={space.sm}>
        {rec.turns.map((t, i) =>
          t.role === 'interviewer' ? (
            <Card key={i} testID="mi-question">
              <Row style={{ alignItems: 'flex-start' }}>
                <View style={{ flex: 1, gap: space.xs }}>
                  <T variant="caption" tone="faint">
                    Interviewer{t.kind === 'followup' ? ' · follow-up' : ''}
                  </T>
                  {t.reply ? (
                    <T variant="small" tone="muted">
                      {t.reply}
                    </T>
                  ) : null}
                  <T variant="bodyStrong">{t.text}</T>
                </View>
                <ReadAloudButton id={`iv-${rec.id}-${i + 1}`} text={[t.reply, t.text].filter(Boolean).join(' ')} />
              </Row>
            </Card>
          ) : (
            <View key={i} style={{ alignSelf: 'flex-end', maxWidth: '88%', backgroundColor: c.accentSoft, borderRadius: radius.md, padding: space.md }} testID="mi-answer">
              <T variant="body" tone={t.text === SKIPPED_ANSWER ? 'muted' : 'default'}>
                {t.text === SKIPPED_ANSWER ? 'Skipped' : t.text}
              </T>
            </View>
          ),
        )}
      </Stack>

      {busy ? (
        <Card>
          <T variant="small" tone="muted" accessibilityLiveRegion="polite" testID="mi-waiting">
            {step === 'report' ? 'The interviewer is writing your scorecard…' : 'The interviewer is thinking…'}
          </T>
          <Button title="Stop" icon={Square} variant="secondary" onPress={() => ctrl.current?.abort()} testID="mi-stop" />
        </Card>
      ) : null}

      {error ? (
        <Card style={{ borderColor: c.danger }}>
          <T variant="small" tone="danger" testID="mi-error" accessibilityLiveRegion="polite">
            {error}
          </T>
          <Button title="Try again" icon={RotateCcw} variant="secondary" onPress={() => setError(null)} testID="mi-retry" />
        </Card>
      ) : null}

      {step === 'answer' && !busy ? (
        <Card>
          <Stack gap={space.sm}>
            <Input
              label="Your answer"
              value={draft}
              onChangeText={setDraft}
              multiline
              maxLength={MOCK_INTERVIEW_LIMITS.answerChars}
              placeholder="Answer as you would in the room. Think aloud: say what you know, then your example."
              style={{ minHeight: 120 }}
              testID="mi-input"
            />
            <Row wrap gap={space.sm}>
              <VoiceInputButton label="Speak your answer" onText={(t) => setDraft((prev) => (prev.trim() ? `${prev.trimEnd()} ${t}` : t))} />
              <Button title="Send answer" icon={Send} onPress={() => send()} disabled={!draft.trim()} testID="mi-send" />
              <Button title="Skip" icon={SkipForward} variant="secondary" onPress={() => send(true)} testID="mi-skip" />
            </Row>
          </Stack>
        </Card>
      ) : null}

      {asked > 0 && step !== 'report' ? <Button title="End and get feedback" variant="ghost" onPress={() => void end()} testID="mi-end" /> : null}
      <T variant="caption" tone="faint">
        Practice only. The interviewer is an AI and can be wrong; the scorecard is feedback for your preparation, not a hiring prediction.
      </T>
    </Screen>
  );
}

function Scorecard({ rec }: { rec: InterviewRec }) {
  const { c } = useTheme();
  const report = rec.report!;
  const overall = interviewOverall(report);
  const [open, setOpen] = useState<number | null>(null);

  const again = () => {
    const next = startInterview({ topics: rec.topics, questionCount: rec.questionCount, role: rec.role ?? undefined });
    router.replace(`/placement/mock-interview/${next.id}`);
  };

  return (
    <Screen title="Interview scorecard" subtitle={rec.title} back>
      <Card accent>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <T variant="h2" testID="mi-score">
              {overall.score} / 5
            </T>
            <T variant="bodyStrong">{overall.label}</T>
          </View>
          <Badge label={`AI · ${report.provider ?? 'AI'}`} tone="secondary" />
        </Row>
        <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
          {report.summary}
        </T>
        <T variant="caption" tone="faint" style={{ marginTop: space.xs }}>
          Practice feedback from an AI, not a hiring prediction.
        </T>
      </Card>

      <SectionHeader title="Skills" />
      <Card>
        <Stack gap={space.md}>
          {COMPETENCIES.map((k) => {
            const r = report.competencies.find((x) => x.id === k.id);
            if (!r) return null;
            return (
              <Stack key={k.id} gap={4}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="smallStrong">{k.name}</T>
                  <T variant="smallStrong">{r.score}/5</T>
                </Row>
                <ProgressBar value={r.score / 5} label={`${k.name}: ${r.score} out of 5`} color={r.score >= 4 ? c.accent : r.score >= 3 ? c.secondary : c.warning} />
                <T variant="caption" tone="muted">
                  {r.comment}
                </T>
              </Stack>
            );
          })}
        </Stack>
      </Card>

      <SectionHeader title="Question by question" />
      <Stack gap={space.sm}>
        {report.questions.map((q) => {
          const v = VERDICT[q.verdict];
          const thread = questionThread(rec, q.number);
          const isOpen = open === q.number;
          return (
            <Card key={q.number} onPress={() => setOpen(isOpen ? null : q.number)} label={`Question ${q.number}: ${v.label}. ${isOpen ? 'Hide details' : 'Show details'}`} testID="mi-result">
              <Row style={{ alignItems: 'flex-start' }}>
                <v.icon size={18} color={v.tone === 'accent' ? c.accent : v.tone === 'warning' ? c.warning : c.textMuted} />
                <View style={{ flex: 1, gap: 4 }}>
                  <T variant="bodyStrong">
                    {q.number}. {thread.question}
                  </T>
                  <Badge label={v.label} tone={v.tone} />
                  <T variant="small" tone="muted">
                    {q.feedback}
                  </T>
                </View>
              </Row>
              {isOpen ? (
                <Stack gap={space.xs} style={{ marginTop: space.sm }}>
                  <T variant="smallStrong">A strong answer covers</T>
                  {q.idealPoints.map((p, i) => (
                    <T key={i} variant="small">
                      • {p}
                    </T>
                  ))}
                  <T variant="smallStrong" style={{ marginTop: space.xs }}>
                    What you said
                  </T>
                  {thread.answers.map((a, i) => (
                    <T key={i} variant="small" tone="muted">
                      {i > 0 && thread.followUps[i - 1] ? `Follow-up “${thread.followUps[i - 1]}”: ` : ''}
                      {a === SKIPPED_ANSWER ? 'Skipped' : a}
                    </T>
                  ))}
                </Stack>
              ) : null}
            </Card>
          );
        })}
      </Stack>

      {report.strengths.length ? (
        <>
          <SectionHeader title="What went well" />
          <Card>
            {report.strengths.map((s, i) => (
              <T key={i} variant="small">
                • {s}
              </T>
            ))}
          </Card>
        </>
      ) : null}
      {report.improvements.length ? (
        <>
          <SectionHeader title="Work on next" />
          <Card>
            {report.improvements.map((s, i) => (
              <T key={i} variant="small">
                • {s}
              </T>
            ))}
          </Card>
        </>
      ) : null}

      <Row wrap gap={space.sm} style={{ marginTop: space.md }}>
        <Button title="Practise again" icon={RotateCcw} onPress={again} testID="mi-again" />
        <Button title="Question bank" variant="secondary" onPress={() => router.push('/placement/interview')} />
      </Row>
    </Screen>
  );
}
