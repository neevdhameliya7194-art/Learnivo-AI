import { router } from 'expo-router';
import { Bot, Calculator, Code2, FileText, MessagesSquare, Route, Timer } from 'lucide-react-native';
import { View } from 'react-native';
import { DEFAULT_CUTOFF, DSA_PROBLEMS, INTERVIEW_QUESTIONS, sectionResults } from '@learnivo/shared';
import { Card, Row, Screen, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

export default function PlacementHub() {
  const { c } = useTheme();
  const dsa = useCollection('dsa');
  const quizzes = useCollection('quizzes');
  const attempts = useCollection('attempts');
  const written = useCollection('written');
  const aptMocks = useCollection('mocks').filter((m) => m.kind === 'aptitude' && m.status === 'submitted');
  const cleared = aptMocks.filter((m) => sectionResults(m.questions, m.answers, m.negative, m.cutoff ?? DEFAULT_CUTOFF).cleared).length;
  const solved = dsa.filter((d) => d.status === 'solved').length;
  const aptIds = new Set(quizzes.filter((q) => q.topicName === 'Aptitude').map((q) => q.id));
  const aptDone = attempts.filter((a) => aptIds.has(a.quizId));
  const aptBest = aptDone.length ? Math.max(...aptDone.map((a) => a.percent)) : null;
  const questions = new Set(INTERVIEW_QUESTIONS.map((q) => q.question));
  const aiInterviews = useCollection('interviews').filter((i) => i.status === 'done').length;
  const resumes = useCollection('resumes').length;
  const interviewsMarked = written.filter((w) => questions.has(w.question) && w.result).length;

  const sections = [
    {
      href: '/placement/aptitude' as const,
      icon: Calculator,
      title: 'Aptitude practice',
      body: 'Percentages, interest, time and work, speed, series, probability and more. New questions every time, worked solutions, works offline.',
      stat: aptDone.length ? `${aptDone.length} set${aptDone.length === 1 ? '' : 's'} done · best ${aptBest}%` : 'Not started',
      testID: 'placement-aptitude',
    },
    {
      href: '/placement/mock' as const,
      icon: Timer,
      title: 'Aptitude mock test',
      body: 'A timed paper in three sections with a cut-off in each, as in campus tests. Optional negative marking.',
      stat: aptMocks.length ? `${aptMocks.length} taken · ${cleared} cleared` : 'Not taken yet',
      testID: 'placement-mock',
    },
    {
      href: '/placement/interview' as const,
      icon: MessagesSquare,
      title: 'Interview and viva',
      body: 'OOP, DBMS, OS, networks, DSA and HR questions. Answer by typing or speaking, then see which points you covered.',
      stat: interviewsMarked ? `${interviewsMarked} answer${interviewsMarked === 1 ? '' : 's'} marked` : `${INTERVIEW_QUESTIONS.length} questions`,
      testID: 'placement-interview',
    },
    {
      href: '/placement/mock-interview' as const,
      icon: Bot,
      title: 'Mock interview with AI',
      body: 'An AI interviewer asks one question at a time, follows up on vague answers, then gives you a scorecard with what a strong answer covers.',
      stat: aiInterviews ? `${aiInterviews} done` : 'Needs internet and a sign-in',
      testID: 'placement-mock-interview',
    },
    {
      href: '/placement/resume' as const,
      icon: FileText,
      title: 'Resume review',
      body: 'A 12-point check that runs on your device, a skills match against a job description, and an optional AI review that rewrites weak lines without inventing facts.',
      stat: resumes ? `${resumes} saved` : 'Checklist works offline',
      testID: 'placement-resume',
    },
    {
      href: '/placement/dsa' as const,
      icon: Code2,
      title: 'DSA practice',
      body: 'Problems for the 12 patterns interviews use most, with hints one at a time and edge cases to test. Ask the code mentor to review your solution.',
      stat: `${solved}/${DSA_PROBLEMS.length} solved`,
      testID: 'placement-dsa',
    },
    {
      href: '/placement/roadmap' as const,
      icon: Route,
      title: 'Preparation roadmap',
      body: 'A week-by-week plan up to your placement season, for product or service companies, added to your planner.',
      stat: 'Plan in under a minute',
      testID: 'placement-roadmap',
    },
  ];

  return (
    <Screen title="Placement prep" subtitle="Aptitude, interviews, DSA and a plan that fits your time" back>
      <Stack gap={space.sm}>
        {sections.map((s) => (
          <Card key={s.href} onPress={() => router.push(s.href)} testID={s.testID}>
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
                <s.icon size={20} color={c.accent} />
              </View>
              <Stack gap={4} style={{ flex: 1 }}>
                <T variant="bodyStrong">{s.title}</T>
                <T variant="small" tone="muted">
                  {s.body}
                </T>
                <T variant="caption" tone="accent">
                  {s.stat}
                </T>
              </Stack>
            </Row>
          </Card>
        ))}
      </Stack>
      <T variant="caption" tone="faint" style={{ marginTop: space.md }}>
        Practice only: no company questions are copied here, and scores are estimates to guide your preparation.
      </T>
    </Screen>
  );
}
