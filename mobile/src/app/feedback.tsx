/** Tell Learnivo's team about a wrong answer, a bug or an idea; rate the app; read the team's replies. */
import { correctAnswerText, isNumeric } from '@learnivo/shared';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { LogIn, MessageSquareWarning, Send, Star, Trash2 } from 'lucide-react-native';
import { useCallback, useState } from 'react';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection, useRecord } from '@/hooks/useCollection';
import { useAuth } from '@/services/auth';
import { buildContext, checkFeedback, deleteFeedback, FEEDBACK_KIND_LABEL, FEEDBACK_KINDS, FEEDBACK_LIMITS, feedbackState, myFeedback, RATING_LABEL, sendFeedback, sendRating, type FeedbackKind, type FeedbackRow } from '@/services/feedback';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const PROMPT: Record<FeedbackKind, string> = {
  wrong_answer: 'What is wrong with the answer? If you know the right one, say where it is from.',
  bug: 'What did you do, what did you expect, and what happened instead?',
  idea: 'What would help you study better?',
  other: 'What would you like to tell us?',
};

export default function Feedback() {
  const params = useLocalSearchParams<{ kind?: string; area?: string; message?: string; quiz?: string; q?: string }>();
  const { c } = useTheme();
  const session = useAuth((s) => s.session);
  const state = feedbackState(!!session);

  // What the report is about, when it was opened from an answer or a quiz question.
  const answer = useRecord('messages', params.message);
  const thread = useCollection('messages', { filter: (m) => !!answer && m.conversationId === answer.conversationId, sort: (a, b) => a.createdAt.localeCompare(b.createdAt) }, [answer?.id]);
  const quiz = useRecord('quizzes', params.quiz);
  const question = quiz?.questions[Number(params.q ?? -1)];
  let attachable: string | null = null;
  let provider: string | null = null;
  if (answer?.role === 'assistant') {
    const before = thread.slice(0, thread.findIndex((m) => m.id === answer.id)).filter((m) => m.role === 'user');
    attachable = buildContext(before.at(-1)?.content, answer.content);
    provider = answer.offline ? 'offline search (not AI)' : (answer.provider ?? null);
  } else if (quiz && question) {
    // A numerical-value question has no options: send the value marked correct instead.
    const options = isNumeric(question)
      ? `Numerical answer marked correct: ${correctAnswerText(question)}`
      : question.options.map((o, i) => `${String.fromCharCode(65 + i)}. ${o}${i === question.answerIndex ? '  (marked correct)' : ''}`).join('\n');
    attachable = buildContext(`${question.prompt}\n${options}`, question.explanation || '(no explanation)');
    provider = quiz.origin === 'ai' ? 'AI-made quiz' : `${quiz.origin} quiz`;
  }

  const startKind = FEEDBACK_KINDS.includes(params.kind as FeedbackKind) ? (params.kind as FeedbackKind) : attachable ? 'wrong_answer' : 'bug';
  const [kind, setKind] = useState<FeedbackKind>(startKind);
  const [text, setText] = useState('');
  const [attach, setAttach] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [mine, setMine] = useState<FeedbackRow[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [rating, setRating] = useState<number | null>(null);

  const load = useCallback(async () => {
    if (state !== 'ready') return;
    try {
      setMine(await myFeedback());
      setLoadError(null);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Could not load your messages.');
    }
  }, [state]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const send = async () => {
    const context = attach ? attachable : null;
    const problem = checkFeedback(text, context);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await sendFeedback({ kind, area: params.area ?? (answer ? 'tutor' : quiz ? 'quiz' : 'general'), message: text, context, provider: context ? provider : null });
      setText('');
      setError(null);
      toast('Sent. Thank you — it goes straight to the team.', 'success');
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The message could not be sent.');
    } finally {
      setBusy(false);
    }
  };

  const rate = async (n: number) => {
    setRating(n);
    try {
      await sendRating(n);
      toast('Thank you for rating Learnivo', 'success');
      await load();
    } catch (e) {
      setRating(null);
      toast(e instanceof Error ? e.message : 'The rating could not be sent.', 'error');
    }
  };

  const remove = async (row: FeedbackRow) => {
    if (!(await confirm('Delete this message?', 'It will be removed from your list and from the team’s inbox.', 'Delete', true))) return;
    try {
      await deleteFeedback(row.id);
      toast('Message deleted');
      await load();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not delete the message.', 'error');
    }
  };

  if (state !== 'ready') {
    return (
      <Screen title="Feedback" subtitle="Report a wrong answer or a bug, or send an idea" back>
        <EmptyState
          icon={MessageSquareWarning}
          title={state === 'signed_out' ? 'Sign in to send feedback' : 'Feedback is not set up in this copy'}
          body={
            state === 'signed_out'
              ? 'Feedback is sent from an account so the team can reply to you here and so nobody can flood the inbox. Signing in is free.'
              : 'This copy of Learnivo runs without the online service, so there is nowhere to send a message. Everything else works as usual.'
          }
        />
        {state === 'signed_out' ? <Button title="Sign in" icon={LogIn} onPress={() => router.push('/account')} testID="feedback-sign-in" /> : null}
      </Screen>
    );
  }

  const messages = (mine ?? []).filter((m) => m.kind !== 'rating');
  const lastRating = (mine ?? []).find((m) => m.kind === 'rating');
  const shownRating = rating ?? lastRating?.rating ?? null;

  return (
    <Screen title="Feedback" subtitle="Report a wrong answer or a bug, or send an idea" back>
      <Stack gap={space.md}>
        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Tell the team</T>
            <Row wrap gap={space.xs}>
              {FEEDBACK_KINDS.map((k) => (
                <Chip key={k} label={FEEDBACK_KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} testID={`feedback-kind-${k}`} />
              ))}
            </Row>
            <Input label="Your message" value={text} onChangeText={setText} placeholder={PROMPT[kind]} multiline maxLength={FEEDBACK_LIMITS.max} testID="feedback-text" />
            {attachable ? (
              <Stack gap={space.xs}>
                <Row>
                  <T variant="bodyStrong" style={{ flex: 1 }}>
                    {answer ? 'Attach this question and answer' : 'Attach this quiz question'}
                  </T>
                  <Toggle label={answer ? 'Attach this question and answer' : 'Attach this quiz question'} value={attach} onValueChange={setAttach} testID="feedback-attach" />
                </Row>
                {attach ? (
                  <Card style={{ padding: space.sm }}>
                    <T variant="caption" tone="muted">
                      This text will be sent with your message{provider ? ` (answered by ${provider})` : ''}:
                    </T>
                    <T variant="small" numberOfLines={12} testID="feedback-context">
                      {attachable}
                    </T>
                  </Card>
                ) : (
                  <T variant="caption" tone="muted">
                    Only your message will be sent.
                  </T>
                )}
              </Stack>
            ) : null}
            {error ? (
              <T variant="small" tone="danger" accessibilityRole="alert" testID="feedback-error">
                {error}
              </T>
            ) : null}
            <Button title="Send" icon={Send} onPress={() => void send()} loading={busy} disabled={busy} testID="feedback-send" />
            <T variant="caption" tone="faint">
              The team sees your message{attachable ? ', the text shown above if you attach it,' : ''} and whether it came from the website or the Android app. They do not see your name, email or anything else in your account. Please leave out personal details. You can send up to {FEEDBACK_LIMITS.perDay} messages a day and delete any of them below.
            </T>
          </Stack>
        </Card>

        <Card testID="feedback-rating">
          <Stack gap={space.sm}>
            <Row>
              <Star size={18} color={c.accent} />
              <T variant="h3" style={{ flex: 1 }}>
                How useful is Learnivo for your studies?
              </T>
            </Row>
            <Row wrap gap={space.xs}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Chip key={n} label={`${n} · ${RATING_LABEL[n]}`} selected={shownRating === n} onPress={() => void rate(n)} testID={`feedback-rate-${n}`} />
              ))}
            </Row>
            <T variant="caption" tone="faint" testID="feedback-rating-note">
              {lastRating ? `You rated it ${lastRating.rating} out of 5 ${relativeTime(lastRating.created_at)}. You can rate again a week after that.` : 'One tap, once a week at most. Only the number is sent.'}
            </T>
          </Stack>
        </Card>

        <SectionHeader title="Your messages" />
        {loadError ? (
          <Card>
            <T tone="danger" testID="feedback-load-error">
              {loadError}
            </T>
            <Button title="Try again" size="sm" variant="secondary" onPress={() => void load()} />
          </Card>
        ) : mine === null ? (
          <T tone="muted">Loading…</T>
        ) : messages.length ? (
          messages.map((m) => (
            <Card key={m.id} testID="feedback-item">
              <Stack gap={space.xs}>
                <Row>
                  <Badge label={FEEDBACK_KIND_LABEL[m.kind]} tone="secondary" />
                  <Badge label={m.status === 'open' ? 'Sent' : m.reply ? 'Answered' : 'Closed'} tone={m.status === 'open' ? 'muted' : 'accent'} />
                  <T variant="caption" tone="muted" style={{ flex: 1, textAlign: 'right' }}>
                    {relativeTime(m.created_at)}
                  </T>
                  <IconButton icon={Trash2} label="Delete this message" tone="danger" size={18} onPress={() => void remove(m)} testID="feedback-delete" />
                </Row>
                <T testID="feedback-item-message">{m.message}</T>
                {m.context ? (
                  <T variant="caption" tone="muted" numberOfLines={3}>
                    Attached: {m.context}
                  </T>
                ) : null}
                {m.reply ? (
                  <Card accent style={{ padding: space.sm }}>
                    <T variant="caption" tone="muted">
                      Reply from the Learnivo team
                    </T>
                    <T testID="feedback-item-reply">{m.reply}</T>
                  </Card>
                ) : null}
              </Stack>
            </Card>
          ))
        ) : (
          <T tone="muted" testID="feedback-empty">
            You have not sent any messages yet. Replies from the team appear here.
          </T>
        )}
      </Stack>
    </Screen>
  );
}
