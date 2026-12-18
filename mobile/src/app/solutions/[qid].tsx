import { officialAnswerNote, officialPaperTitle, officialQuestionByQid } from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, MessagesSquare } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { OfficialOption, OfficialStem } from '@/components/OfficialQuestion';
import { StudentSolutions } from '@/components/StudentSolutions';
import { Badge, Card, EmptyState, Row, Screen, Stack, T } from '@/components/ui/core';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/**
 * Students' worked solutions to one official question (ADR-277): read, mark helpful, report, block,
 * and share your own under a community name. Everything is checked again by the database.
 */
export default function SolutionsScreen() {
  const params = useLocalSearchParams<{ qid?: string; paper?: string }>();
  const found = useMemo(() => officialQuestionByQid(String(params.qid ?? ''), params.paper ? String(params.paper) : undefined), [params.qid, params.paper]);
  const { c } = useTheme();

  if (!found) {
    return (
      <Screen title="Students’ solutions" back>
        <EmptyState icon={MessagesSquare} title="Question not found" body="This question isn’t in Learnivo’s official papers any more." action="Official papers" onAction={() => router.replace('/official-papers')} />
      </Screen>
    );
  }
  const { paper, question } = found;

  return (
    <Screen title="Students’ solutions" subtitle={`JEE Main ${officialPaperTitle(paper)} · Q${question.ref.n} · ${question.subject}`} back>
      <Card testID="solutions-question">
        <OfficialStem official={question.ref} />
        {question.type === 'mcq' ? (
          <Stack gap={space.xs}>
            {[0, 1, 2, 3].map((oi) => (
              <Row key={oi}>
                <T variant="smallStrong" style={{ width: 22 }}>
                  {String.fromCharCode(65 + oi)}
                </T>
                <View style={{ flex: 1 }}>
                  <OfficialOption official={question.ref} index={oi} />
                </View>
              </Row>
            ))}
          </Stack>
        ) : (
          <Badge label="Numerical answer" tone="secondary" />
        )}
        <Row style={{ alignItems: 'flex-start' }}>
          <CheckCircle2 size={18} color={c.success} />
          <T variant="small" tone="success" style={{ flex: 1 }} testID="solutions-key">
            {officialAnswerNote(question)} NTA publishes answers only, so these solutions are written by students.
          </T>
        </Row>
      </Card>

      <StudentSolutions qid={question.ref.qid} paper={paper.id} />
    </Screen>
  );
}

