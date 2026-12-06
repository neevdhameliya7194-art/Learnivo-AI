import { router } from 'expo-router';
import { Mic } from 'lucide-react-native';
import { useState } from 'react';
import { INTERVIEW_QUESTIONS, INTERVIEW_TOPICS, type InterviewTopicId } from '@learnivo/shared';
import { Card, Chip, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { practiseInterview } from '@/services/placement';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function InterviewScreen() {
  const { c } = useTheme();
  const [topic, setTopic] = useState<InterviewTopicId>('oop');
  const written = useCollection('written');
  const questions = INTERVIEW_QUESTIONS.filter((q) => q.topic === topic);

  const open = (id: string) => router.push(`/written/${practiseInterview(id)}`);

  return (
    <Screen title="Interview and viva" subtitle="Answer the way you would in the room, then check your points" back>
      <Row wrap gap={space.xs}>
        {INTERVIEW_TOPICS.map((t) => (
          <Chip key={t.id} label={t.name} selected={topic === t.id} onPress={() => setTopic(t.id)} testID={`interview-topic-${t.id}`} />
        ))}
      </Row>
      <Card style={{ marginTop: space.md }}>
        <Row gap={space.sm} style={{ alignItems: 'flex-start' }}>
          <Mic size={18} color={c.accent} />
          <T variant="small" tone="muted" style={{ flex: 1 }}>
            Practise out loud: tap the microphone in the answer box and speak, as in a real interview or viva. Then mark your answer. The points a strong answer covers stay hidden unless you choose to peek.
          </T>
        </Row>
      </Card>
      <Stack gap={space.sm} style={{ marginTop: space.md }}>
        {questions.map((q) => {
          const tries = written.filter((w) => w.question === q.question);
          const marked = tries.filter((w) => w.result);
          const best = marked.length ? Math.max(...marked.map((w) => w.result!.total)) : null;
          return (
            <Card key={q.id} onPress={() => open(q.id)} testID="interview-question">
              <T variant="bodyStrong">{q.question}</T>
              <T variant="caption" tone="faint">
                {[`${q.marks} points`, best !== null ? `best ${best}/${q.marks}` : tries.length ? 'started' : 'not tried'].join(' · ')}
              </T>
            </Card>
          );
        })}
      </Stack>
    </Screen>
  );
}
