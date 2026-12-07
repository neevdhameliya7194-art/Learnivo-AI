/** Mock interview setup: topics, length and an optional target role; plus past interviews. */
import { router } from 'expo-router';
import { MessagesSquare, Play } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { INTERVIEW_TOPICS, type InterviewTopicId, interviewOverall, interviewRequestBudget, MOCK_INTERVIEW_LIMITS } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { getUsage } from '@/services/api';
import { startInterview } from '@/services/interview';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

type Count = (typeof MOCK_INTERVIEW_LIMITS.questionCounts)[number];

export default function MockInterviewSetup() {
  const interviews = useCollection('interviews', { sort: byUpdatedDesc });
  const [topics, setTopics] = useState<InterviewTopicId[]>(['oop', 'dbms', 'hr']);
  const [count, setCount] = useState<Count>(5);
  const [role, setRole] = useState('');
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    let live = true;
    getUsage()
      .then((u) => live && setLeft(u.remainingToday))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  const toggle = (id: InterviewTopicId) => setTopics((ts) => (ts.includes(id) ? ts.filter((t) => t !== id) : [...ts, id]));
  const budget = interviewRequestBudget(count);

  const start = () => {
    try {
      const rec = startInterview({ topics, questionCount: count, role });
      router.push(`/placement/mock-interview/${rec.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not start the interview', 'error');
    }
  };

  return (
    <Screen title="Mock interview" subtitle="An AI interviewer asks one question at a time, follows up, then gives you a scorecard" back>
      <Card>
        <Stack gap={space.md}>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Topics</T>
            <Row wrap gap={space.xs}>
              {INTERVIEW_TOPICS.map((t) => (
                <Chip key={t.id} label={t.name} selected={topics.includes(t.id)} onPress={() => toggle(t.id)} testID={`mi-topic-${t.id}`} />
              ))}
            </Row>
          </Stack>
          <Stack gap={space.xs}>
            <T variant="smallStrong">Length</T>
            <Segmented<`${Count}`>
              options={MOCK_INTERVIEW_LIMITS.questionCounts.map((n) => ({ value: `${n}` as `${Count}`, label: `${n} questions (~${n * 3} min)` }))}
              value={`${count}` as `${Count}`}
              onChange={(v) => setCount(Number(v) as Count)}
            />
          </Stack>
          <Input label="Preparing for (optional)" value={role} onChangeText={setRole} placeholder="e.g. SDE intern at a product company" maxLength={120} testID="mi-role" />
          <T variant="caption" tone="faint" testID="mi-budget">
            Uses up to {budget} AI requests (one per question and follow-up, plus the scorecard){left !== null ? `; you have ${left} left today` : ''}. Answer by typing or with the microphone. Your answers are sent to Groq, the AI service approved for private material, and kept on your device. Don’t share personal details such as your phone number or address.
          </T>
          {left !== null && left < budget ? (
            <T variant="small" tone="danger" testID="mi-allowance">
              {left === 0 ? 'You have no AI requests left today. Try again after the daily reset (05:30 IST).' : `You may run out of AI requests before the end. Choose fewer questions, or continue after the daily reset (05:30 IST); your answers are kept.`}
            </T>
          ) : null}
          <Button title="Start interview" icon={Play} onPress={start} disabled={!topics.length} testID="mi-start" />
        </Stack>
      </Card>

      <SectionHeader title="Your mock interviews" />
      {interviews.length ? (
        <Stack gap={space.sm}>
          {interviews.map((i) => (
            <Card key={i.id} onPress={() => router.push(`/placement/mock-interview/${i.id}`)} testID="mi-item">
              <Row wrap>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {i.title}
                </T>
                {i.report ? <Badge label={`${interviewOverall(i.report).score}/5`} tone="accent" /> : <Badge label="In progress" tone="warning" />}
              </Row>
              <T variant="caption" tone="faint">
                {[`${i.scoredQuestions ?? i.questionCount} questions`, i.role, relativeTime(i.updatedAt)].filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={MessagesSquare} title="No mock interviews yet" body="Pick a few topics and start. You can end early at any time and still get feedback on what you answered." />
      )}
    </Screen>
  );
}
