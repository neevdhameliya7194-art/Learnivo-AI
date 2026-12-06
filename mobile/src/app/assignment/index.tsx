import { router } from 'expo-router';
import { NotebookPen, Plus } from 'lucide-react-native';
import { Button, Card, EmptyState, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { subjectName } from '@/services/learning';
import { space } from '@/theme/tokens';
import { relativeTime, shortDate } from '@/utils/format';

export default function AssignmentsScreen() {
  const list = useCollection('assignments', { sort: byUpdatedDesc });
  return (
    <Screen title="Assignment guide" subtitle="Plan, draft and improve your own work against the marking scheme" back>
      <Stack gap={space.sm}>
        <Button title="New assignment" icon={Plus} onPress={() => router.push('/assignment/new')} testID="assignment-new" />
        <T variant="caption" tone="faint">
          Learnivo helps you plan and gives feedback on your draft. It never writes the assignment for you, and it never makes up references: you find and cite real sources.
        </T>
      </Stack>
      <SectionHeader title="Your assignments" />
      {list.length ? (
        <Stack gap={space.sm}>
          {list.map((a) => {
            const step = a.feedback ? `Feedback ${a.feedback.total}/${a.feedback.maxTotal}` : a.draft.trim() ? 'Drafting' : a.outline.length ? 'Planned' : 'Brief added';
            return (
              <Card key={a.id} onPress={() => router.push(`/assignment/${a.id}`)} label={`Open assignment ${a.title}`}>
                <T variant="bodyStrong">{a.title}</T>
                <Row wrap>
                  <T variant="caption" tone="faint">
                    {[step, subjectName(a.subjectId), a.due ? `due ${shortDate(a.due)}` : null, `updated ${relativeTime(a.updatedAt)}`].filter(Boolean).join(' · ')}
                  </T>
                </Row>
              </Card>
            );
          })}
        </Stack>
      ) : (
        <EmptyState icon={NotebookPen} title="No assignments yet" body="Add the brief and marking scheme you were given. You’ll get a plan, checks on your draft, and feedback per criterion." />
      )}
    </Screen>
  );
}
