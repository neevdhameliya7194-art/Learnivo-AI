import { router, type Href } from 'expo-router';
import { recordTool } from '@/services/toolUsage';
import {
  AudioLines,
  Wand2,
  Ruler,
  Calculator,
  BookX,
  Sigma,
  BarChart3,
  Binary,
  Brain,
  BriefcaseBusiness,
  CalendarCheck,
  CalendarClock,
  Camera,
  ClipboardList,
  Code2,
  FileQuestion,
  FileStack,
  FileText,
  GitFork,
  GraduationCap,
  Hourglass,
  Keyboard, Layers,
  Library,
  Route,
  LifeBuoy,
  ListChecks,
  MessageSquare,
  MessageSquareWarning,
  Mic,
  NotebookPen,
  Presentation,
  ScanText,
  Search,
  Sparkles,
  Timer,
  UserCheck,
  Users,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { disclosure, essentialTools, stageOf } from '@learnivo/shared';
import { Badge, Button, Card, Input, Row, Screen, SectionHeader, T } from '@/components/ui/core';
import { IconBubble, tintFor } from '@/components/ui/IconBubble';
import { groupsEnabled } from '@/services/config';
import { loadGuide, setToolsExpanded, useExperience, useGuide } from '@/services/guide';
import { useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';

interface Tool {
  /** Set on tools that can appear in "Start here" (see essentialTools in @learnivo/shared). */
  id?: string;
  name: string;
  desc: string;
  icon: LucideIcon;
  href?: Href;
  release?: string; // set for planned tools
  keywords?: string;
}

const AVAILABLE: Tool[] = [
  { name: 'Mistake book', desc: 'Every quiz question you got wrong last time, with the right answer; practise them as a quiz', icon: BookX, href: '/mistakes', keywords: 'wrong errors mistakes revise practice weak' },
  { name: 'Calculator', desc: 'Scientific calculator with degrees/radians, nCr, factorials, physical constants and engineering notation', icon: Calculator, href: '/calculator', keywords: 'calc maths math scientific sin cos log constants units nCr factorial' },
  { name: 'Unit converter', desc: 'Length, pressure, energy, power, temperature, data sizes (KB vs KiB) and more, in every unit at once', icon: Ruler, href: '/units', keywords: 'convert conversion units si kib mib psi bar atm kwh joule celsius fahrenheit' },
  { name: 'Keyboard shortcuts', desc: 'Every shortcut on the website: search, review, quiz and tutor. Press ? to open it', icon: Keyboard, href: '/shortcuts', keywords: 'keys hotkeys keyboard shortcut ctrl help' },
  { id: 'formulas', name: 'Formula sheet', desc: 'Every formula from a subject’s notes on one page; save, copy or export', icon: Sigma, href: '/formulas', keywords: 'formulas equations exam revision cheat sheet' },
  { name: 'Search everything', desc: 'One search across notes, cards, quizzes, document pages, tutor chats and tasks', icon: Search, href: '/search', keywords: 'find look up where locate' },
  { id: 'pyq', name: 'Chapter-wise PYQs', desc: 'JEE Main, JEE Advanced and NEET questions by chapter and topic, with filters, solutions, bookmarks, mistakes and your own tests', icon: Library, href: '/pyq', keywords: 'jee main advanced neet pyq previous year questions official nta chapter wise bookmark custom test marks question bank' },
  { id: 'practice', name: 'JEE & NEET practice', desc: 'PYQ-pattern questions by chapter, most-asked chapters marked, timed mocks with +4/−1 marking', icon: ListChecks, href: '/practice', keywords: 'jee neet pyq previous year questions mock test entrance physics chemistry maths biology' },
  { id: 'board', name: 'Board exam prep', desc: 'CBSE Class 8–12: NCERT chapter practice, timed board-style papers with self-marking, videos and official sample papers', icon: GraduationCap, href: '/board', keywords: 'cbse board exam ncert class 8 9 10 11 12 school sample paper maths science physics chemistry biology' },
  { id: 'decks', name: 'Ready-made decks', desc: 'Free flashcard decks for school, JEE, NEET and college: add one and review with spaced repetition', icon: Library, href: '/deck-library', keywords: 'flashcards deck library ready made formulas terms revise anki quizlet' },
  { id: 'visualize', name: 'Visualizer', desc: 'Any topic explained with steps, charts, a mind map, videos and 3D models, with real sources', icon: Wand2, href: '/visualize', keywords: 'visual visualise visualize explain diagram chart animation 3d model video research' },
  { id: 'tutor', name: 'AI Tutor', desc: 'Ask anything; quick, deep, exam, viva, Feynman and revision modes', icon: MessageSquare, href: '/tutor', keywords: 'chat ask doubt' },
  { name: 'Guided tutor', desc: 'One hint at a time — you do the thinking', icon: Sparkles, href: { pathname: '/tutor', params: { mode: 'guided' } }, keywords: 'hint socratic' },
  { id: 'pdf', name: 'Chat with a PDF', desc: 'Import a textbook chapter, get answers with page citations', icon: FileText, href: '/import', keywords: 'pdf textbook document upload' },
  { id: 'studyPack', name: 'Study pack', desc: 'One source → notes, quiz, flashcards and mind map', icon: Sparkles, href: '/create', keywords: 'generate notes quiz cards' },
  { name: 'Smart notes', desc: 'Structured summary, key concepts, formulas, examples', icon: NotebookPen, href: { pathname: '/create', params: { kinds: 'notes' } }, keywords: 'summary' },
  { id: 'quiz', name: 'Quiz generator', desc: 'MCQs with explanations, scored on your device', icon: ListChecks, href: { pathname: '/create', params: { kinds: 'quiz' } }, keywords: 'mcq test' },
  { name: 'Mind maps', desc: 'Branching concept maps you can zoom, edit and export, with a text outline', icon: GitFork, href: '/mindmap', keywords: 'mindmap concept map diagram outline' },
  { name: 'Timed mock exam', desc: 'Exam conditions from your quizzes: timer, negative marking, topic breakdown', icon: Timer, href: '/mock', keywords: 'mock test exam timed gate negative marking' },
  { name: 'Assignment guide', desc: 'Plan from the brief and marking scheme, check your draft, get feedback per criterion', icon: NotebookPen, href: '/assignment', keywords: 'assignment essay report rubric marking scheme draft feedback outline' },
  { name: 'Written-answer practice', desc: 'Answer long exam questions and see which marking points you hit', icon: FileQuestion, href: '/written', keywords: 'written long answer descriptive theory exam rubric marks' },
  { name: 'Research with citations', desc: 'Real papers from Crossref and OpenAlex, an AI reading guide that cites them, IEEE/APA references', icon: Search, href: '/research', keywords: 'research papers citations references sources literature review ieee apa doi journal' },
  { name: 'Lecture to notes', desc: 'Record a lecture (with permission) or import audio → timestamped transcript → notes, cards, quiz', icon: AudioLines, href: '/lecture', keywords: 'lecture audio record recording transcript transcription class speech notes whisper' },
  { name: 'Voice tutor', desc: 'Tap the microphone in AI Tutor to ask aloud; tap the speaker to hear answers', icon: Mic, href: '/tutor', keywords: 'voice speak speech microphone talk listen read aloud tts audio' },
  { id: 'scan', name: 'Image doubt scanner', desc: 'Photo of a question → the question as text, then a hint or a worked solution', icon: Camera, href: '/scan', keywords: 'photo camera image scan doubt picture question solve homework numerical ocr' },
  { name: 'Scan pages into a document', desc: 'Photos of book pages or handwritten notes → text with page numbers you can ask about and study from', icon: ScanText, href: '/scan-pages', keywords: 'ocr scan scanned pages photo camera handwritten notes book textbook pdf image text recognition document import' },
  { name: 'Presentation maker', desc: 'Draft slides with speaker notes from a topic or your notes, edit them, download PowerPoint (.pptx)', icon: Presentation, href: '/slides', keywords: 'presentation slides ppt pptx powerpoint seminar deck speaker notes talk' },
  { name: 'Free resources and study paths', desc: 'Hand-checked free NPTEL, MIT OpenCourseWare and open textbooks for each subject, linked to labs, practice and flashcards', icon: Route, href: '/resources', keywords: 'free resources nptel mit ocw openstax textbook course lectures videos study path syllabus books' },
  { name: 'Why Learnivo?', desc: 'What a study app does that a chatbot doesn’t: memory, measured mastery, exact labs, practice and plans', icon: Sparkles, href: '/why', keywords: 'why learnivo chatbot compare difference features about' },
  { name: 'Lab practice', desc: 'Random exam-style numericals (scheduling, paging, subnetting, CRC, Booth, cache, beams and more), checked at once with the working', icon: FileQuestion, href: '/lab/practice', keywords: 'practice numericals problems questions drill exam cpu scheduling page replacement disk subnet crc booth cache twos complement base conversion postfix binomial beam reaction bending moment offline' },
  { name: 'Engineering visual lab', desc: 'Step through sorting, searching, graphs, trees, matrices, logic circuits and a neuron', icon: Binary, href: '/lab', keywords: 'visual lab simulation animation sorting bubble merge quick binary search bfs dfs graph tree bst matrix determinant logic gate adder perceptron neuron dsa' },
  { name: 'Placement prep', desc: 'Aptitude sets, interview and viva practice, DSA problems with hints, and a week-by-week roadmap', icon: BriefcaseBusiness, href: '/placement', keywords: 'placement job interview campus recruitment aptitude quantitative dsa coding problems hr viva roadmap career resume company' },
  { id: 'flashcards', name: 'Flashcards', desc: 'Spaced repetition that schedules your reviews', icon: Layers, href: '/review', keywords: 'srs anki review' },
  { id: 'code', name: 'Code mentor', desc: 'Explain, debug, complexity, test cases, hints', icon: Code2, href: '/code', keywords: 'programming debug dsa' },
  { name: 'Planner', desc: 'Tasks and deadlines fitted to your daily time', icon: CalendarCheck, href: '/planner', keywords: 'schedule todo reminder' },
  { id: 'focus', name: 'Focus timer', desc: 'Timed study sessions with short breaks; finished focus time counts towards your weekly goal', icon: Hourglass, href: '/focus', keywords: 'pomodoro timer concentrate study session break clock stopwatch' },
  { name: 'Syllabus tracker', desc: 'Paste your syllabus and get a checklist of units and topics: tick them off, see what is left, and plan revision from it', icon: ClipboardList, href: '/syllabus', keywords: 'syllabus curriculum units modules chapters topics checklist coverage portion completed remaining course outline' },
  { name: 'Class timetable', desc: 'Your weekly classes with the next one on Home, and one tap to mark each class present or absent', icon: CalendarClock, href: '/timetable', keywords: 'timetable time table schedule classes lectures labs periods routine week next class room attendance' },
  { name: 'Attendance tracker', desc: 'Mark each class present or absent and see how many you can miss, or must attend, to stay above the required percentage', icon: UserCheck, href: '/attendance', keywords: 'attendance bunk 75 percent classes present absent shortage detained leave' },
  { name: 'SGPA and CGPA calculator', desc: 'Grades and credits to SGPA, CGPA and percentage, and the SGPA you need next to reach a target', icon: GraduationCap, href: '/grades', keywords: 'sgpa cgpa gpa grade points credits percentage marks result calculator target' },
  { name: 'Past-paper analyser', desc: 'Add previous years’ question papers and see which topics come up most, which questions repeat, and what to revise first', icon: FileStack, href: '/papers', keywords: 'pyq previous year question papers past paper important topics frequency repeated questions exam university' },
  { name: 'Exam Rescue', desc: 'Realistic revision plan up to exam day', icon: LifeBuoy, href: '/exam', keywords: 'exam plan revision' },
  { name: 'Knowledge DNA', desc: 'Topic mastery from your quiz and card evidence', icon: BarChart3, href: '/progress', keywords: 'analytics progress mastery' },
  { name: 'Offline library', desc: 'Your notes, decks, quizzes and documents', icon: Library, href: '/study', keywords: 'offline saved' },
  { name: 'Learnivo Brain', desc: 'Opt-in memory you can read, edit and delete', icon: Brain, href: '/memory', keywords: 'memory personal' },
  { name: 'Send feedback', desc: 'Report a wrong answer or a bug, or send an idea to the Learnivo team', icon: MessageSquareWarning, href: '/feedback', keywords: 'feedback report bug mistake wrong answer error idea suggestion contact support help rate rating' },
];

const GROUPS: Tool = { name: 'Study groups', desc: 'Private, invite-only groups to share notes, quizzes and flashcards', icon: Users, href: '/groups', keywords: 'group groups friends classmates share community invite' };

/** Study groups stay listed as planned until the owner switches them on (EXPO_PUBLIC_GROUPS=1). */
const toolLists = (): { available: Tool[]; planned: Tool[] } =>
  groupsEnabled() ? { available: [...AVAILABLE, GROUPS], planned: [] } : { available: AVAILABLE, planned: [{ ...GROUPS, desc: 'Private groups with shared notes and quizzes', href: undefined, release: 'V2.0' }] };

/** All tools in a few plain groups, so the full list reads as six short ones instead of one long one. */
const GROUPS_ORDER = ['Exams and practice', 'Understand a topic', 'Make study material', 'Plan and track', 'Handy utilities', 'You and Learnivo'] as const;
const GROUP_OF: Record<string, (typeof GROUPS_ORDER)[number]> = {
  'Chapter-wise PYQs': 'Exams and practice', 'JEE & NEET practice': 'Exams and practice', 'Board exam prep': 'Exams and practice', 'Timed mock exam': 'Exams and practice',
  'Written-answer practice': 'Exams and practice', 'Past-paper analyser': 'Exams and practice', 'Mistake book': 'Exams and practice', 'Lab practice': 'Exams and practice', 'Placement prep': 'Exams and practice',
  Visualizer: 'Understand a topic', 'AI Tutor': 'Understand a topic', 'Guided tutor': 'Understand a topic', 'Voice tutor': 'Understand a topic', 'Image doubt scanner': 'Understand a topic',
  'Engineering visual lab': 'Understand a topic', 'Code mentor': 'Understand a topic', 'Research with citations': 'Understand a topic', 'Free resources and study paths': 'Understand a topic',
  'Chat with a PDF': 'Make study material', 'Study pack': 'Make study material', 'Smart notes': 'Make study material', 'Quiz generator': 'Make study material', 'Mind maps': 'Make study material',
  Flashcards: 'Make study material', 'Ready-made decks': 'Make study material', 'Formula sheet': 'Make study material', 'Lecture to notes': 'Make study material',
  'Scan pages into a document': 'Make study material', 'Presentation maker': 'Make study material', 'Assignment guide': 'Make study material',
  Planner: 'Plan and track', 'Exam Rescue': 'Plan and track', 'Focus timer': 'Plan and track', 'Syllabus tracker': 'Plan and track', 'Class timetable': 'Plan and track',
  'Attendance tracker': 'Plan and track', 'SGPA and CGPA calculator': 'Plan and track', 'Knowledge DNA': 'Plan and track',
  'Learnivo Brain': 'You and Learnivo', 'Send feedback': 'You and Learnivo', 'Why Learnivo?': 'You and Learnivo', 'Study groups': 'You and Learnivo',
};
const groupOf = (t: Tool) => GROUP_OF[t.name] ?? 'Handy utilities';

function matches(t: Tool, q: string) {
  const s = `${t.name} ${t.desc} ${t.keywords ?? ''}`.toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((w) => s.includes(w));
}

/** Tools that can become Home shortcuts: opening them here counts towards the student's favourites. */
const USAGE_ID: Record<string, string> = { '/board': 'board', '/deck-library': 'decks', '/practice': 'practice', '/pyq': 'pyq', '/visualize': 'visualize', '/import': 'import', '/focus': 'focus', '/review': 'flashcards', '/formulas': 'formulas', '/placement': 'placement', '/code': 'code', '/scan': 'scan' };

export default function Tools() {
  const { c } = useTheme();
  const { width } = useWindowDimensions();
  const [q, setQ] = useState('');
  const cols = width >= 1100 ? 3 : width >= 640 ? 2 : 1;
  const lists = toolLists();
  const avail = lists.available.filter((t) => matches(t, q));
  const planned = lists.planned.filter((t) => matches(t, q));
  // Calm first days: a short "Start here" list for the student's type; the rest one tap away, and search finds everything.
  const stage = useDb((s) => stageOf(s.profile));
  const { level } = useExperience();
  const guide = useGuide();
  useEffect(() => {
    void loadGuide();
  }, []);
  const folded = disclosure(level, { showAll: guide.showAll, toolsExpanded: guide.toolsExpanded }).toolsFolded;
  const startIds: string[] = essentialTools(stage, lists.available.flatMap((t) => (t.id ? [t.id] : [])));
  const start = startIds.map((id) => lists.available.find((t) => t.id === id)!);
  const rest = lists.available.filter((t) => !t.id || !startIds.includes(t.id));
  const searching = q.trim().length > 0;
  const who = ({ school: 'school students', jee: 'JEE students', neet: 'NEET students', college: 'college students' } as const)[stage];

  const grid = (list: Tool[]) => (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {list.map((t) => (
        <View key={t.name} style={{ width: cols === 1 ? '100%' : `${100 / cols - 2}%`, flexGrow: 1 }}>
          <Card onPress={t.href ? () => (typeof t.href === 'string' && USAGE_ID[t.href] ? recordTool(USAGE_ID[t.href]!) : undefined, router.push(t.href!)) : undefined} label={t.href ? `Open ${t.name}` : `${t.name}, planned for ${t.release}`} // Planned tools keep full-contrast text (no fading); a dashed border and the badge mark them.
            style={[{ flex: 1 }, !t.href && { borderStyle: 'dashed' }]}>
            <Row style={{ alignItems: 'flex-start' }}>
              <IconBubble icon={t.icon} tint={t.href ? tintFor(t.name, [c.accent, c.secondary, '#0EA5E9', c.warning, '#DB2777']) : c.textFaint} size={40} square />
              <View style={{ flex: 1 }}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="bodyStrong" style={{ flex: 1 }}>
                    {t.name}
                  </T>
                  {t.release ? <Badge label={`Planned · ${t.release}`} tone="muted" /> : null}
                </Row>
                <T variant="small" tone="muted">
                  {t.desc}
                </T>
              </View>
            </Row>
          </Card>
        </View>
      ))}
    </View>
  );

  return (
    <Screen title="All tools" subtitle="Everything Learnivo can do today — and what’s coming" back>
      <Input value={q} onChangeText={setQ} placeholder="Search tools (e.g. pdf, quiz, code)" accessibilityLabel="Search tools" autoCapitalize="none" />
      {searching ? (
        avail.length ? grid(avail) : null
      ) : (
        <>
          <SectionHeader title="Start here" />
          <T variant="small" tone="muted">
            The tools {who} usually begin with.
          </T>
          {grid(start)}
          {folded ? (
            <Button title={`Show all tools (${rest.length} more)`} variant="secondary" onPress={() => setToolsExpanded(true)} testID="tools-show-all" style={{ alignSelf: 'flex-start' }} />
          ) : (
            <>
              <SectionHeader title="All tools by group" action="Show fewer" onAction={() => setToolsExpanded(false)} />
              {GROUPS_ORDER.map((g) => {
                const list = rest.filter((t) => groupOf(t) === g);
                return list.length ? (
                  <View key={g} style={{ gap: space.sm }} testID={`tools-group-${g}`}>
                    <T variant="h3" accessibilityRole="header">
                      {g}
                    </T>
                    {grid(list)}
                  </View>
                ) : null;
              })}
            </>
          )}
        </>
      )}
      {planned.length && (searching || !folded) ? (
        <>
          <SectionHeader title="Planned" />
          <T variant="small" tone="faint">
            These are not available yet. They’ll appear here when they really work — no placeholders that pretend.
          </T>
          {grid(planned)}
        </>
      ) : null}
      {!avail.length && !planned.length ? (
        <T variant="small" tone="muted">
          No tool matches “{q}”.
        </T>
      ) : null}
    </Screen>
  );
}
