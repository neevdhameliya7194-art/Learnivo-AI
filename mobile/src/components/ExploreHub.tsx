import { router, type Href } from 'expo-router';
import {
  ArrowRight,
  Binary,
  BriefcaseBusiness,
  Camera,
  Code2,
  FileText,
  GraduationCap,
  Layers,
  Library,
  ListChecks,
  Route,
  Sigma,
  Timer,
  Wand2,
  type LucideIcon,
} from 'lucide-react-native';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import type { Stage } from '@learnivo/shared';
import { GradientFill } from '@/components/ui/Gradient';
import { IconBubble } from '@/components/ui/IconBubble';
import { Card, Row, T } from '@/components/ui/core';
import { recordTool } from '@/services/toolUsage';
import { useTheme } from '@/theme/ThemeProvider';
import { useHeroSkin } from '@/components/ui/PageHero';
import { radius, space } from '@/theme/tokens';

interface Feature {
  title: string;
  desc: string;
  icon: LucideIcon;
  href: Href;
  /** Counts towards the Home shortcuts (see services/toolUsage). */
  usage?: string;
}

/**
 * The few features each kind of student gets most from, biggest first. Everything else stays in
 * All tools, so this page never grows into a long list.
 */
const FEATURED: Record<Stage, { lead: Feature; more: Feature[] }> = {
  jee: {
    lead: { title: 'Chapter-wise PYQs and notes', desc: 'JEE Main and Advanced questions by chapter, with notes, flashcards and mind maps for each one', icon: Library, href: '/pyq', usage: 'pyq' },
    more: [
      { title: 'Mock test', desc: 'Timed paper with +4/−1 marking', icon: Timer, href: '/practice?mock=1', usage: 'mock' },
      { title: 'Practice sets', desc: 'Most-asked chapters first', icon: ListChecks, href: '/practice', usage: 'practice' },
      { title: 'Visualizer', desc: 'Any topic as charts, a mind map and 3D', icon: Wand2, href: '/visualize', usage: 'visualize' },
      { title: 'Formula sheet', desc: 'Every formula on one page', icon: Sigma, href: '/formulas', usage: 'formulas' },
    ],
  },
  neet: {
    lead: { title: 'Chapter-wise PYQs and notes', desc: 'NEET questions by chapter, with notes, diagrams, flashcards and mind maps for each one', icon: Library, href: '/pyq', usage: 'pyq' },
    more: [
      { title: 'Mock test', desc: 'Timed paper with +4/−1 marking', icon: Timer, href: '/practice?mock=1', usage: 'mock' },
      { title: 'Practice sets', desc: 'Most-asked chapters first', icon: ListChecks, href: '/practice', usage: 'practice' },
      { title: 'Visualizer', desc: 'Any topic as charts, a mind map and 3D', icon: Wand2, href: '/visualize', usage: 'visualize' },
      { title: 'Ready-made flashcards', desc: 'Biology, chemistry and physics decks', icon: Layers, href: '/deck-library', usage: 'decks' },
    ],
  },
  school: {
    lead: { title: 'Board exam prep', desc: 'NCERT chapter practice, board-style papers with marking, and official sample papers', icon: GraduationCap, href: '/board', usage: 'board' },
    more: [
      { title: 'Visualizer', desc: 'Any topic as charts, a mind map and 3D', icon: Wand2, href: '/visualize', usage: 'visualize' },
      { title: 'Scan a doubt', desc: 'Photo of a question, explained', icon: Camera, href: '/scan', usage: 'scan' },
      { title: 'Ready-made flashcards', desc: 'Decks for every class', icon: Layers, href: '/deck-library', usage: 'decks' },
      { title: 'Formula sheet', desc: 'Every formula on one page', icon: Sigma, href: '/formulas', usage: 'formulas' },
    ],
  },
  college: {
    lead: { title: 'Study from your own PDF', desc: 'Import a chapter or notes, ask questions with page citations, and turn it into notes, a quiz and flashcards', icon: FileText, href: '/import', usage: 'import' },
    more: [
      { title: 'Visualizer', desc: 'Any topic as charts, a mind map and 3D', icon: Wand2, href: '/visualize', usage: 'visualize' },
      { title: 'Engineering lab', desc: 'Step through algorithms and circuits', icon: Binary, href: '/lab' },
      { title: 'Code mentor', desc: 'Explain, debug and test your code', icon: Code2, href: '/code', usage: 'code' },
      { title: 'Placement prep', desc: 'Aptitude, interviews and DSA', icon: BriefcaseBusiness, href: '/placement', usage: 'placement' },
    ],
  },
};

const open = (f: Feature) => {
  if (f.usage) recordTool(f.usage);
  router.push(f.href);
};

/** Study → Explore: the stage's best feature as one big card, then four more, then a way to everything else. */
export function ExploreHub({ stage }: { stage: Stage }) {
  const { c } = useTheme();
  // Deep navy in dark mode; a soft teal-to-indigo wash with navy text in light mode, so it never looks like a dark patch.
  const dark = useHeroSkin().dark;
  const ink = dark ? '#FFFFFF' : c.text;
  const { width } = useWindowDimensions();
  const { lead, more } = FEATURED[stage];
  const twoCol = width >= 360;
  return (
    <View style={{ gap: space.md }} testID="study-explore">
      <Pressable
        accessibilityRole="button"
        onPress={() => open(lead)}
        testID="explore-lead"
        style={({ pressed }) => [styles.lead, !dark && { borderWidth: 1, borderColor: c.border }, pressed && { opacity: 0.92, transform: [{ scale: 0.99 }] }]}>
        <GradientFill
          colors={dark ? ['#0B1325', '#0C3B44'] : ['#E8FBF6', '#EEF0FF']}
          glows={[{ color: '#25E8C0', x: '100%', y: '0%', r: '90%', opacity: dark ? 0.45 : 0.35 }, { color: '#818CF8', x: '0%', y: '100%', r: '80%', opacity: dark ? 0.35 : 0.25 }]}
        />
        <View style={[styles.leadIcon, !dark && { backgroundColor: 'rgba(8,126,112,0.10)', borderColor: 'rgba(8,126,112,0.25)' }]}>
          <lead.icon size={26} color={dark ? '#25E8C0' : c.accent} />
        </View>
        <T variant="h2" style={{ color: ink }}>
          {lead.title}
        </T>
        <T variant="small" style={{ color: dark ? 'rgba(255,255,255,0.78)' : c.textMuted }}>
          {lead.desc}
        </T>
        <Row gap={6} style={[styles.leadCta, !dark && { backgroundColor: c.accent }]}>
          <T variant="bodyStrong" style={{ color: dark ? '#0B1325' : '#FFFFFF' }}>
            Open
          </T>
          <ArrowRight size={16} color={dark ? '#0B1325' : '#FFFFFF'} />
        </Row>
      </Pressable>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
        {more.map((f) => (
          <View key={f.title} style={{ width: twoCol ? '47%' : '100%', flexGrow: 1 }}>
            <Card onPress={() => open(f)} label={`${f.title}. ${f.desc}`} style={{ flex: 1, minHeight: 128 }}>
              <IconBubble icon={f.icon} tint={c.accent} size={40} square />
              <T variant="bodyStrong" numberOfLines={2}>
                {f.title}
              </T>
              <T variant="caption" tone="muted" numberOfLines={2}>
                {f.desc}
              </T>
            </Card>
          </View>
        ))}
      </View>

      <Card onPress={() => router.push('/resources')} label="Free courses and textbooks for each subject">
        <Row>
          <IconBubble icon={Route} tint={c.secondary} />
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong">Free courses and textbooks</T>
            <T variant="caption" tone="muted">
              Hand-checked NPTEL, MIT and open books for each subject
            </T>
          </View>
          <ArrowRight size={18} color={c.textMuted} />
        </Row>
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  lead: { borderRadius: radius.xl, overflow: 'hidden', padding: space.lg, gap: space.sm, minHeight: 190, justifyContent: 'flex-end' },
  leadIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(37,232,192,0.14)', borderWidth: 1, borderColor: 'rgba(37,232,192,0.35)', marginBottom: 'auto' },
  leadCta: { alignSelf: 'flex-start', backgroundColor: '#25E8C0', borderRadius: 999, paddingHorizontal: space.md, minHeight: 40, marginTop: space.xs },
});
