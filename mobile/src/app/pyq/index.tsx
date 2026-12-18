import { router } from 'expo-router';
import { ChevronRight, Flame, Layers, Target, Timer } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { chapterProgress, officialBank, officialChapterList, OFFICIAL_PAPERS, type CompSubject } from '@learnivo/shared';
import { Badge, Button, Card, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { solvedOn, usePyqProgress } from '@/services/pyqProgress';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

const SUBJECTS: { value: CompSubject; label: string }[] = [
  { value: 'maths', label: 'Maths' },
  { value: 'physics', label: 'Physics' },
  { value: 'chemistry', label: 'Chemistry' },
];
const SUBJECT_OF = { Mathematics: 'maths', Physics: 'physics', Chemistry: 'chemistry' } as const;
const DAILY_GOAL = 20;

/** Chapter-wise official JEE Main questions (ADR-278). */
export default function PyqBankScreen() {
  const { c } = useTheme();
  const [subject, setSubject] = useState<CompSubject>('maths');
  const progress = usePyqProgress();
  const bank = officialBank();
  const chapters = useMemo(() => officialChapterList(subject), [subject]);
  const bySubject = useMemo(() => bank.filter((e) => SUBJECT_OF[e.question.subject] === subject), [bank, subject]);
  const overall = chapterProgress(bySubject, progress);
  const today = solvedOn(progress);
  const years = [...new Set(OFFICIAL_PAPERS.map((p) => p.date.slice(0, 4)))].sort().join('–');

  return (
    <Screen title="Chapter-wise PYQs" subtitle={`JEE Main · ${bank.length} real NTA questions · ${years}`} back>
      <Card testID="pyq-today">
        <Stack gap={space.sm}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row gap={space.sm}>
              <Target size={20} color={c.accent} />
              <T variant="bodyStrong">{`Today: ${Math.min(today, 999)} of ${DAILY_GOAL} questions`}</T>
            </Row>
            {today >= DAILY_GOAL ? <Badge label="Goal reached" /> : null}
          </Row>
          <ProgressBar value={today / DAILY_GOAL} label={`Daily goal: ${today} of ${DAILY_GOAL} questions`} />
          <Row wrap>
            <Button title="Custom test" icon={Timer} variant="secondary" size="sm" onPress={() => router.push('/pyq/custom')} testID="pyq-custom" />
            <Button title="Official papers" icon={Layers} variant="ghost" size="sm" onPress={() => router.push('/official-papers')} testID="pyq-papers" />
          </Row>
        </Stack>
      </Card>

      <Segmented options={SUBJECTS} value={subject} onChange={setSubject} />

      <Card>
        <Stack gap={space.xs}>
          <T variant="smallStrong">{`${overall.attempted} of ${overall.total} attempted${overall.accuracy === null ? '' : ` · ${Math.round(overall.accuracy * 100)}% right`}`}</T>
          <ProgressBar value={overall.total ? overall.attempted / overall.total : 0} label={`${SUBJECTS.find((s) => s.value === subject)!.label}: ${overall.attempted} of ${overall.total} attempted`} />
        </Stack>
      </Card>

      <SectionHeader title={`${chapters.length} chapters`} />
      <Stack gap={space.sm}>
        {chapters.map((ch) => {
          const p = chapterProgress(
            bySubject.filter((e) => e.chapter === ch.id),
            progress,
          );
          return (
            <Card key={ch.id} onPress={() => router.push({ pathname: '/pyq/[chapter]', params: { chapter: ch.id } })} label={`${ch.name}: ${ch.count} questions, ${p.attempted} attempted`} testID={`pyq-chapter-${ch.id}`}>
              <Row gap={space.sm}>
                <Stack gap={6} style={{ flex: 1 }}>
                  <Row wrap gap={6}>
                    <T variant="bodyStrong">{ch.name}</T>
                    {ch.often ? <Flame size={15} color="#F97316" accessibilityLabel="Often asked" /> : null}
                  </Row>
                  <T variant="caption" tone="muted">
                    {`${ch.count} ${ch.count === 1 ? 'question' : 'questions'} · ${p.attempted} attempted${p.accuracy === null ? '' : ` · ${Math.round(p.accuracy * 100)}% right`}`}
                  </T>
                  <ProgressBar value={ch.count ? p.attempted / ch.count : 0} height={5} label={`${ch.name}: ${p.attempted} of ${ch.count} attempted`} />
                </Stack>
                <ChevronRight size={18} color={c.textFaint} />
              </Row>
            </Card>
          );
        })}
      </Stack>
      <T variant="caption" tone="faint">
        An AI model sorted each NTA question into its chapter from the question picture, and samples were checked by hand, so a question may now and then sit in a neighbouring chapter. Each paper downloads from NTA once (about 5 MB) the first time you open one of its questions. Your progress stays on this device.
      </T>
    </Screen>
  );
}
