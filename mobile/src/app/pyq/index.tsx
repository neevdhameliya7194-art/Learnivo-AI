import { router } from 'expo-router';
import { ChevronRight, Layers, Target } from 'lucide-react-native';
import { useMemo } from 'react';
import { View } from 'react-native';
import { PYQ_EXAMS, pyqChapter, pyqHasOfficial, pyqItems, type PyqExamId } from '@learnivo/shared';
import { examSummary, PYQ_DAILY_GOAL } from '@/components/pyq/PyqUi';
import { Badge, Button, Card, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { solvedOn, usePyqProgress } from '@/services/pyqProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

/** Chapter-wise PYQs (ADR-279): pick an exam. */
export default function PyqHubScreen() {
  const { c } = useTheme();
  const progress = usePyqProgress();
  const today = solvedOn(progress);
  const last = useMemo(() => {
    let best: { exam: PyqExamId; chapter: string; at: string } | null = null;
    for (const e of PYQ_EXAMS)
      for (const q of pyqItems(e.id)) {
        const at = progress[q.id]?.at;
        if (at && (!best || at > best.at)) best = { exam: e.id, chapter: q.chapter, at };
      }
    return best;
  }, [progress]);

  return (
    <Screen title="Chapter-wise PYQs" subtitle="JEE Main · JEE Advanced · NEET" back>
      <Card testID="pyq-today">
        <Stack gap={space.sm}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={space.sm}>
              <Target size={20} color={c.accent} />
              <T variant="bodyStrong">{`Today: ${Math.min(today, 999)} of ${PYQ_DAILY_GOAL} questions`}</T>
            </Row>
            {today >= PYQ_DAILY_GOAL ? <Badge label="Goal reached" /> : null}
          </Row>
          <ProgressBar value={today / PYQ_DAILY_GOAL} label={`Daily goal: ${today} of ${PYQ_DAILY_GOAL} questions`} />
        </Stack>
      </Card>

      {last ? (
        <Card onPress={() => router.push({ pathname: '/pyq/[exam]/[chapter]', params: { exam: last.exam, chapter: last.chapter } })} label={`Continue solving ${pyqChapter(last.chapter)?.name}`} testID="pyq-continue">
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">{pyqChapter(last.chapter)?.name}</T>
              <T variant="small" tone="accent">
                {`Continue solving · ${PYQ_EXAMS.find((e) => e.id === last.exam)!.name}`}
              </T>
            </View>
            <ChevronRight size={20} color={c.textMuted} />
          </Row>
        </Card>
      ) : null}

      <SectionHeader title="Exams" />
      <Stack gap={space.sm}>
        {PYQ_EXAMS.map((e) => {
          const items = pyqItems(e.id);
          const done = items.filter((q) => progress[q.id]?.status).length;
          return (
            <Card key={e.id} onPress={() => router.push({ pathname: '/pyq/[exam]', params: { exam: e.id } })} label={`${e.name}: ${done} of ${items.length} attempted`} testID={`pyq-exam-${e.id}`}>
              <Stack gap={space.xs}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="h3">{e.name}</T>
                  {pyqHasOfficial(e.id) ? <Badge label="Official papers" /> : <Badge label="Practice" tone="secondary" />}
                </Row>
                <T variant="small" tone="muted">
                  {examSummary(e.id)}
                </T>
                <T variant="small">{`${done} of ${items.length} attempted`}</T>
              </Stack>
            </Card>
          );
        })}
      </Stack>

      <Card>
        <Stack gap={space.xs}>
          <T variant="small" tone="muted">
            JEE Main questions are NTA’s own, shown as printed in NTA’s papers with NTA’s answer key. Official JEE Advanced and NEET question papers aren’t in Learnivo yet, so those exams use Learnivo’s own practice questions in the past-paper pattern.
          </T>
          <Button title="Full official papers" icon={Layers} variant="ghost" size="sm" onPress={() => router.push('/official-papers')} testID="pyq-papers" style={{ alignSelf: 'flex-start' }} />
        </Stack>
      </Card>
    </Screen>
  );
}
