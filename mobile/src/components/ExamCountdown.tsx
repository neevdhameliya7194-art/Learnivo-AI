import { countdownLabel, examCountdown } from '@learnivo/shared';
import { router } from 'expo-router';
import { GraduationCap } from 'lucide-react-native';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { Card, Row, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { useTheme } from '@/theme/ThemeProvider';

/** Home: the next exams from Exam Rescue plans and exam tasks (ADR-160). Hidden when none are near. */
export function ExamCountdown({ today }: { today: string }) {
  const { c } = useTheme();
  const plans = useCollection('exams');
  const tasks = useCollection('tasks');
  const items = useMemo(
    () =>
      examCountdown(
        [
          ...plans.map((p) => ({ id: p.id, title: p.title, date: p.examDate, kind: 'plan' as const })),
          ...tasks.filter((t) => t.kind === 'exam' && !t.done && t.due).map((t) => ({ id: t.id, title: t.title, date: t.due!, kind: 'task' as const })),
        ],
        today,
      ),
    [plans, tasks, today],
  );
  if (!items.length) return null;
  return (
    <Card testID="exam-countdown">
      <Row>
        <GraduationCap size={20} color={c.secondary} />
        <T variant="h3" style={{ flex: 1 }}>
          Exams coming up
        </T>
      </Row>
      {items.map((x) => (
        <Pressable
          key={`${x.kind}-${x.id}`}
          accessibilityRole="button"
          accessibilityHint={x.kind === 'plan' ? 'Opens Exam Rescue' : 'Opens the task'}
          onPress={() => (x.kind === 'plan' ? router.push('/exam') : router.push({ pathname: '/task', params: { id: x.id } }))}
          style={{ minHeight: 44, justifyContent: 'center' }}
          testID="exam-countdown-item"
        >
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" numberOfLines={1}>
                {x.title}
              </T>
              <T variant="caption" tone="faint">
                {new Date(`${x.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
              </T>
            </View>
            <T variant="smallStrong" tone={x.daysLeft <= 3 ? 'warning' : 'accent'}>
              {countdownLabel(x.daysLeft)}
            </T>
          </Row>
        </Pressable>
      ))}
    </Card>
  );
}
