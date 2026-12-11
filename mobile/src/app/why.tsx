import { router, type Href } from 'expo-router';
import { BookCheck, CalendarClock, ChevronRight, FileSearch, FlaskConical, Layers, Library, NotebookPen, Target, TrendingUp, WifiOff } from 'lucide-react-native';
import type { LucideIcon } from 'lucide-react-native';
import { View } from 'react-native';
import { Card, Row, Screen, Stack, T } from '@/components/ui/core';
import { IconBubble } from '@/components/ui/IconBubble';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Reason {
  icon: LucideIcon;
  title: string;
  chatbot: string;
  learnivo: string;
  href: Href;
  cta: string;
}

/** Each line describes something Learnivo actually does today (no claims about other products' internals). */
const REASONS: Reason[] = [
  {
    icon: Layers,
    title: 'It remembers what you’re about to forget',
    chatbot: 'A chat answers what you ask, then it’s up to you to come back.',
    learnivo: 'Flashcards return just before you’d forget them (spaced repetition), and the planner reminds you.',
    href: '/review',
    cta: 'Review cards',
  },
  {
    icon: TrendingUp,
    title: 'It measures what you actually know',
    chatbot: 'A chat can’t tell how much of it stuck.',
    learnivo: 'Mastery comes from your own answers in quizzes, cards and practice. With too few answers it says “not measured yet” instead of guessing.',
    href: '/progress',
    cta: 'See my progress',
  },
  {
    icon: FlaskConical,
    title: 'Exact answers you can check',
    chatbot: 'AI can make arithmetic slips and states them confidently.',
    learnivo: 'Over 120 interactive labs (scheduling, subnetting, circuits, DP and more) are computed by tested code, step by step, with the working shown.',
    href: '/lab',
    cta: 'Open the labs',
  },
  {
    icon: Target,
    title: 'Practice that never runs out',
    chatbot: 'You have to think up the next question yourself.',
    learnivo: 'Lab practice makes new numbers every time and marks each answer at once, offline, and can start with your weakest topics.',
    href: '/lab/practice',
    cta: 'Practise now',
  },
  {
    icon: NotebookPen,
    title: 'Your mistakes become your revision',
    chatbot: 'Wrong answers are lost in the scroll.',
    learnivo: 'Every wrong quiz answer is kept in your mistake notebook and can be turned into flashcards.',
    href: '/mistakes',
    cta: 'Open mistakes',
  },
  {
    icon: FileSearch,
    title: 'Answers from your own textbook, with page numbers',
    chatbot: 'Answers from general knowledge, unless you paste the text in every time.',
    learnivo: 'Import a chapter once. Learnivo answers from it with the page, says when the book doesn’t cover the question, and keeps it for later.',
    href: '/import',
    cta: 'Import a PDF',
  },
  {
    icon: CalendarClock,
    title: 'A plan to your exam date',
    chatbot: 'A chat can write a plan, but it won’t adjust it when you fall behind.',
    learnivo: 'Exam Rescue spreads your syllabus over the days left, fits your daily time, and warns you when the plan doesn’t fit.',
    href: '/exam',
    cta: 'Plan an exam',
  },
  {
    icon: Library,
    title: 'Free courses picked for your subjects',
    chatbot: 'Links from memory can be wrong or dead.',
    learnivo: 'Hand-checked NPTEL, MIT OpenCourseWare and open textbooks for each subject, with the licence shown, linked into a study path.',
    href: '/resources',
    cta: 'Browse resources',
  },
  {
    icon: WifiOff,
    title: 'Works offline, free, no ads',
    chatbot: 'Needs the internet for everything.',
    learnivo: 'Notes, cards, quizzes, labs, practice and your plan all work offline and sync when you’re back. No paywall, no ads.',
    href: '/(tabs)/study',
    cta: 'Open my library',
  },
];

/** "Why Learnivo, not just a chatbot" (ADR-193). */
export default function WhyScreen() {
  const { c } = useTheme();
  return (
    <Screen title="Why Learnivo?" subtitle="What a study app does that a chatbot doesn’t" back>
      <Card accent>
        <Row style={{ alignItems: 'flex-start' }}>
          <BookCheck size={20} color={c.accent} />
          <T variant="small" style={{ flex: 1 }}>
            A chatbot is good at explaining, and Learnivo has an AI tutor for that too. Learnivo also does the rest of studying: it keeps your material, tests you, tracks what sticks and plans what’s next.
          </T>
        </Row>
      </Card>
      <Stack>
        {REASONS.map((r, i) => (
          <Card key={r.title} onPress={() => router.push(r.href)} label={`${r.title}. ${r.cta}`} testID={`why-${i}`}>
            <Row style={{ alignItems: 'flex-start' }}>
              <IconBubble icon={r.icon} tint={c.accent} size={40} />
              <View style={{ flex: 1, gap: space.xs }}>
                <T variant="h3">{r.title}</T>
                <T variant="small" tone="muted">
                  Chatbot: {r.chatbot}
                </T>
                <T variant="small">Learnivo: {r.learnivo}</T>
                <T variant="smallStrong" tone="accent">
                  {r.cta}
                </T>
              </View>
              <ChevronRight size={18} color={c.textFaint} />
            </Row>
          </Card>
        ))}
      </Stack>
    </Screen>
  );
}
