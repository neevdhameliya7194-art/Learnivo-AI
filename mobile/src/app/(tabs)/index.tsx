import { router, useFocusEffect } from 'expo-router';
import { UpdateBanner } from '@/components/UpdateBanner';
import { ExamCountdown } from '@/components/ExamCountdown';
import { StudyPathCard } from '@/components/StudyPathCard';
import {
  ArrowUpRight,
  BrainCircuit,
  CalendarClock,
  Check,
  Code2,
  FileUp,
  Flame,
  Hourglass,
  Inbox,
  Layers,
  LayoutGrid,
  LifeBuoy,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Target,
  Trophy,
  ChevronRight,
  type LucideIcon,
  UserCheck,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Stop } from 'react-native-svg';
import { CountUpText, FadeIn, usePressScale, usePulse } from '@/components/ui/motion';
import { GradientFill } from '@/components/ui/Gradient';
import { useHeroSkin } from '@/components/ui/PageHero';
import { IconBubble } from '@/components/ui/IconBubble';
import { addDaysToKey, attendanceStatus, computeAllMastery, describeNext, levelProgress, nextClass, recommendNext, SLOT_KIND_LABEL, totalXp } from '@learnivo/shared';
import { LogoMark } from '@/components/Logo';
import { Badge, Card, EmptyState, ProgressBar, Row, Screen, SectionHeader, Stack, T, SrOnly } from '@/components/ui/core';
import { AI_STATUS_LABEL, AI_STATUS_SHORT, useAiStatus } from '@/hooks/useAiStatus';
import { useClock } from '@/hooks/useClock';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import { useToday } from '@/hooks/useToday';
import { syncFocus } from '@/services/focus';
import { useAuth } from '@/services/auth';
import { currentMissions, dueCards, streak } from '@/services/learning';
import { alertsText, feedbackText, refreshModAlerts, useModAlerts } from '@/services/moderation';
import { prereqLinks } from '@/services/prereqs';
import { live, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, radius, space, type } from '@/theme/tokens';
import { trustTutorQuestion } from '@/services/tutorAsk';
import { prettyTopic } from '@/utils/format';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Burning the midnight oil';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function Home() {
  const HERO = useHeroSkin();
  const { c } = useTheme();
  // Only moderators ever get a value here; for students the question is asked once and then dropped.
  const userId = useAuth((x) => x.session?.user.id);
  const waiting = alertsText(useModAlerts((x) => x.alerts));
  const feedbackWaiting = feedbackText(useModAlerts((x) => x.alerts));
  const clock = useClock();
  const classes = useCollection('timetable');
  const classNext = nextClass(classes, clock.day, clock.minutes);
  useFocusEffect(
    useCallback(() => {
      void userId;
      void refreshModAlerts();
    }, [userId]),
  );
  const { width } = useWindowDimensions();
  const name = useDb((s) => s.profile.name);
  const data = useDb((s) => s.data);
  const status = useAiStatus();
  const [q, setQ] = useState('');
  const sendPress = usePressScale(0.88);
  // A focus session that ran out while the app was closed is logged as soon as Home opens.
  useEffect(() => {
    syncFocus();
  }, []);
  const notes = useCollection('notes', { sort: byUpdatedDesc });
  const docs = useCollection('documents', { sort: byUpdatedDesc });
  const convs = useCollection('conversations', { sort: byUpdatedDesc });
  const tasks = useCollection('tasks');
  const xpEvents = useCollection('xp');
  const attendance = useCollection('attendance');
  // Subjects at or below the required attendance, the furthest behind first. Nothing is shown when all are safe.
  const atRisk = useMemo(
    () =>
      attendance
        .map((a) => ({ a, s: attendanceStatus(a.attended, a.total, a.target) }))
        .filter((x) => x.s.status === 'short' || x.s.status === 'unreachable' || x.s.status === 'edge')
        .sort((p, q) => p.s.percent - p.a.target - (q.s.percent - q.a.target)),
    [attendance],
  );

  const today = useToday();
  const timeZone = useDb((s) => s.profile.timeZone);
  // Recompute derived learning state whenever data or the date changes.
  const derived = useMemo(() => {
    const evidence = Object.values(data.evidence).filter((e) => !e.deletedAt);
    const mastery = computeAllMastery(evidence.map((e) => ({ ...e })), new Date());
    const rec = recommendNext(mastery, prereqLinks(live(data.topics)));
    const weak = rec[0]?.topicKey.split('/').pop() ?? null;
    return { due: dueCards(new Date(), data, timeZone).length, streak: streak(data, timeZone), missions: currentMissions(weak, today), rec };
  }, [data, today, timeZone]);

  const xp = totalXp(xpEvents);
  const lvl = levelProgress(xp);
  const upcoming = tasks
    .filter((t) => !t.done && t.due && t.due <= addDaysToKey(today, 7))
    .sort((a, b) => (a.due ?? '').localeCompare(b.due ?? ''))
    .slice(0, 3);
  const latest = [
    ...notes.slice(0, 1).map((n) => ({ kind: 'Note', title: n.title, at: n.updatedAt, go: () => router.push(`/note/${n.id}`) })),
    ...docs.slice(0, 1).map((d) => ({ kind: 'Document', title: d.title, at: d.updatedAt, go: () => router.push(`/document/${d.id}`) })),
    ...convs.slice(0, 1).map((cv) => ({ kind: 'Tutor chat', title: cv.title, at: cv.updatedAt, go: () => router.push({ pathname: '/tutor', params: { c: cv.id } }) })),
  ].sort((a, b) => b.at.localeCompare(a.at))[0];

  const ask = () => {
    const text = q.trim();
    if (!text) return;
    setQ('');
    router.push({ pathname: '/tutor', params: { q: trustTutorQuestion(text) } });
  };
  const missionsDone = derived.missions.filter((m) => m.done).length;
  const twoCol = width >= 720;
  // Equal-width columns on wide screens only; stacked cards keep their natural height.
  const cell = twoCol ? { flex: 1 } : undefined;

  return (
    <Screen>
      {/* Hero: greeting, AI status and the universal ask field on the brand gradient. */}
      <FadeIn offset={12} style={{ paddingTop: space.lg }}>
        <View style={styles.hero}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <Row gap={space.md} style={{ flex: 1 }}>
              {width < 900 ? <LogoMark size={34} /> : null}
              <View style={{ flex: 1 }}>
                <T variant="small" style={{ color: HERO.muted }}>
                  {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                </T>
                <T variant="hero" accessibilityRole="header" numberOfLines={2} style={{ color: HERO.text }}>
                  {greeting()}
                  {name ? `, ${name}` : ''}
                </T>
              </View>
            </Row>
            <Pressable accessibilityRole="button" accessibilityLabel="Search everything" onPress={() => router.push('/search')} testID="home-search" style={({ pressed }) => [styles.heroIcon, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object), pressed && { backgroundColor: HERO.glassPressed }]}>
              <Search size={20} color={HERO.text} />
            </Pressable>
          </Row>
          <Pressable
            accessibilityRole="button"
            accessibilityHint={status === 'sign_in' ? 'Opens account to sign in' : 'Opens AI details'}
            onPress={() => router.push(status === 'sign_in' ? '/account' : '/privacy')}
            style={[styles.statusPill, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
            <PulseDot color={status === 'online' ? HERO.accent : status === 'checking' ? HERO.muted : HERO.dark ? '#FBBF24' : '#B45309'} />
            <T variant="caption" style={{ color: HERO.text }}>
              {status === 'online' ? 'AI tutor online' : status === 'checking' ? 'Checking AI…' : status === 'sign_in' ? 'Sign in to use AI · offline tools work now' : `${AI_STATUS_SHORT[status]} · offline tools work now`}
            </T>
          </Pressable>
          <View style={styles.askRing}>
          <GradientFill colors={[c.accent, c.secondary]} angle="horizontal" />
          <View style={[styles.ask, { backgroundColor: c.bgElevated }]}>
            <Sparkles size={20} color={HERO.accent} />
            <TextInput
              value={q}
              onChangeText={setQ}
              onSubmitEditing={ask}
              returnKeyType="send"
              placeholder="Ask anything, e.g. explain paging"
              placeholderTextColor={HERO.muted}
              accessibilityLabel="Ask the AI tutor"
              style={[type.body, { flex: 1, color: HERO.text, minHeight: 48 }]}
              testID="home-ask"
            />
            <Animated.View style={{ transform: [{ scale: sendPress.scale }] }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Send question" onPress={ask} onPressIn={sendPress.pressIn} onPressOut={sendPress.pressOut} style={[styles.send, { backgroundColor: HERO.accentFill }]}>
                <Send size={18} color={HERO.onAccent} />
              </Pressable>
            </Animated.View>
          </View>
          </View>
        </View>
      </FadeIn>

      <UpdateBanner />

      {/* At a glance: streak, level and due cards. */}
      <FadeIn delay={60} style={styles.stats}>
        <LevelTile level={lvl.level} title={lvl.title} fraction={lvl.fraction} current={lvl.current} needed={lvl.needed} onPress={() => router.push('/progress')} />
        <View style={{ flex: 1, gap: space.sm }}>
          <StatTile icon={Flame} tint="#FB923C" value={String(derived.streak.current)} label="day streak" hint={derived.streak.activeToday ? 'Done today' : 'Breaks are fine'} onPress={() => router.push('/progress')} a11y="Opens progress" />
          <StatTile icon={Layers} tint={c.secondary} value={String(derived.due)} label={derived.due === 1 ? 'card due' : 'cards due'} hint={derived.due ? 'Review now' : 'All caught up'} onPress={() => router.push('/review')} a11y="Opens flashcard review" testID="due-card" />
        </View>
      </FadeIn>

      {classNext ? (
        <FadeIn delay={100}>
          <Card onPress={() => router.push('/timetable')} label={`${classNext.ongoing ? 'Class going on' : 'Next class'}: ${classNext.slot.subject}, ${describeNext(classNext, clock.day)}. Open the timetable`} testID="home-next-class">
            <Row>
              <IconBubble icon={CalendarClock} tint={c.accent} />
              <View style={{ flex: 1 }}>
                <T variant="caption" tone="muted">
                  {classNext.ongoing ? 'Class going on' : 'Next class'}
                </T>
                <T variant="h3" numberOfLines={1} testID="home-next-class-subject">
                  {classNext.slot.subject}
                </T>
                <T variant="small" tone="muted" testID="home-next-class-when">
                  {describeNext(classNext, clock.day)}
                  {classNext.slot.room ? ` · ${classNext.slot.room}` : ''} · {SLOT_KIND_LABEL[classNext.slot.kind]}
                </T>
              </View>
            </Row>
          </Card>
        </FadeIn>
      ) : null}

      <FadeIn delay={120} style={[styles.grid, twoCol && { flexDirection: 'row' }]}>
        {/* Daily mission */}
        <Card style={cell}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <IconBubble icon={Target} tint={c.secondary} />
              <View>
                <T variant="h3">Daily mission</T>
                <T variant="caption" tone="muted">
                  {missionsDone === derived.missions.length ? 'Complete · +50 XP earned' : 'Finish all three for +50 XP'}
                </T>
              </View>
            </Row>
            <Badge label={`${missionsDone}/${derived.missions.length}`} tone={missionsDone === derived.missions.length ? 'accent' : 'secondary'} />
          </Row>
          <ProgressBar value={derived.missions.length ? missionsDone / derived.missions.length : 0} label="Daily mission progress" height={6} />
          {derived.missions.map((m) => (
            <Pressable key={m.id} accessibilityRole="button" onPress={() => router.push(m.route as never)} style={({ pressed }) => [styles.mission, { borderColor: c.border }, pressed && { backgroundColor: c.cardAlt }]}>
              <View style={[styles.check, { borderColor: m.done ? c.accent : c.border, backgroundColor: m.done ? c.accent : 'transparent' }]}>{m.done ? <Check size={14} color={c.accentText} /> : null}</View>
              <T variant="small" tone={m.done ? 'faint' : 'default'} style={[{ flex: 1 }, m.done && { textDecorationLine: 'line-through' }]}>
                {m.title}
              </T>
              {m.target > 1 ? (
                <T variant="caption" tone="faint">
                  {m.progress}/{m.target}
                </T>
              ) : null}
              {m.done ? <SrOnly>, done</SrOnly> : <ChevronRight size={16} color={c.textFaint} />}
            </Pressable>
          ))}
        </Card>

        <Card style={cell}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <IconBubble icon={CalendarClock} tint={c.warning} />
              <T variant="h3">Upcoming deadlines</T>
            </Row>
            <Pressable accessibilityRole="button" accessibilityLabel="Open planner" onPress={() => router.push('/planner')} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginVertical: -8, marginRight: -10 }}>
              <ArrowUpRight size={18} color={c.textFaint} />
            </Pressable>
          </Row>
          {upcoming.length ? (
            upcoming.map((t) => (
              <Pressable key={t.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/task', params: { id: t.id } })} style={({ pressed }) => [{ minHeight: 44, justifyContent: 'center', borderRadius: radius.md, paddingHorizontal: space.xs }, pressed && { backgroundColor: c.cardAlt }]}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <View style={[styles.dueDot, { backgroundColor: t.due! < today ? c.danger : t.due === today ? c.warning : c.accent }]} />
                  <T variant="small" numberOfLines={1} style={{ flex: 1 }}>
                    {t.title}
                  </T>
                  <T variant="caption" tone={t.due! < today ? 'danger' : t.due === today ? 'warning' : 'faint'}>
                    {t.due! < today ? 'Overdue' : t.due === today ? 'Today' : new Date(`${t.due}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                  </T>
                </Row>
              </Pressable>
            ))
          ) : (
            <T variant="small" tone="muted">
              Nothing due this week. Add a task from the Planner.
            </T>
          )}
        </Card>
      </FadeIn>

      {waiting ? (
        <Card onPress={() => router.push('/moderation')} label={`Moderator: ${waiting}. Open the moderator console`} testID="home-moderation">
          <Row>
            <ShieldAlert size={20} color={c.warning} />
            <T variant="h3" style={{ flex: 1 }}>
              {`Moderator: ${waiting}`}
            </T>
          </Row>
          <T variant="small" tone="muted">
            Reports and appeals from study groups need a moderator to look at them.
          </T>
        </Card>
      ) : null}

      {feedbackWaiting ? (
        <Card onPress={() => router.push('/team')} label={`Team: ${feedbackWaiting}. Open the team inbox`} testID="home-feedback">
          <Row>
            <Inbox size={20} color={c.accent} />
            <T variant="h3" style={{ flex: 1 }}>
              {`Team: ${feedbackWaiting}`}
            </T>
          </Row>
          <T variant="small" tone="muted">
            Students reported a wrong answer or a bug, or sent an idea.
          </T>
        </Card>
      ) : null}

      {atRisk.length ? (
        <Card onPress={() => router.push('/attendance')} label={`Attendance needs attention in ${atRisk.length} subject${atRisk.length === 1 ? '' : 's'}. Open the attendance tracker`} testID="home-attendance">
          <Row>
            <UserCheck size={20} color={c.warning} />
            <T variant="h3" style={{ flex: 1 }}>
              Attendance needs attention
            </T>
            <ArrowUpRight size={18} color={c.textFaint} />
          </Row>
          {atRisk.slice(0, 3).map(({ a, s }) => (
            <View key={a.id} style={{ marginTop: space.xs }}>
              <T variant="smallStrong" numberOfLines={1}>
                {a.name}: {s.percent}% (needs {a.target}%)
              </T>
              <T variant="small" tone="muted">
                {s.message}
              </T>
            </View>
          ))}
          {atRisk.length > 3 ? (
            <T variant="caption" tone="muted" style={{ marginTop: space.xs }}>
              and {atRisk.length - 3} more.
            </T>
          ) : null}
        </Card>
      ) : null}

      <ExamCountdown today={today} />

      {latest ? (
        <>
          <SectionHeader title="Continue learning" />
          <Card onPress={latest.go} accent label={`Continue ${latest.title}`}>
            <T variant="label" tone="accent">
              {latest.kind}
            </T>
            <T variant="h3" numberOfLines={2}>
              {latest.title}
            </T>
          </Card>
        </>
      ) : null}

      {derived.rec.length ? (
        <>
          <SectionHeader title="Recommended next" action="Knowledge DNA" onAction={() => router.push('/progress')} />
          <Stack gap={space.sm}>
            {derived.rec.map((r) => (
              <Card key={r.topicKey} onPress={() => router.push({ pathname: '/create', params: { topic: r.topicKey.split('/').pop() ?? r.topicKey } })} label={`Practise ${r.topicKey}`}>
                <Row>
                  <BrainCircuit size={18} color={c.secondary} />
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{prettyTopic(r.topicKey)}</T>
                    <T variant="small" tone="muted">
                      {r.reason}
                    </T>
                  </View>
                </Row>
              </Card>
            ))}
          </Stack>
        </>
      ) : null}

      <StudyPathCard />

      <SectionHeader title="Quick tools" action="All tools" onAction={() => router.push('/tools')} />
      <View style={styles.tools}>
        {[
          { label: 'Import PDF / notes', icon: FileUp, tint: c.accent, go: () => router.push('/import') },
          { label: 'Create study pack', icon: Sparkles, tint: c.secondary, go: () => router.push('/create') },
          { label: 'Exam Rescue', icon: LifeBuoy, tint: c.danger, go: () => router.push('/exam') },
          { label: 'Code mentor', icon: Code2, tint: '#0EA5E9', go: () => router.push('/code') },
          { label: 'Focus timer', icon: Hourglass, tint: c.warning, go: () => router.push('/focus') },
          { label: 'All tools', icon: LayoutGrid, tint: c.textMuted, go: () => router.push('/tools') },
        ].map((t, i) => (
          <FadeIn key={t.label} delay={40 * i} style={styles.toolCell}>
          <Pressable accessibilityRole="button" accessibilityLabel={t.label} onPress={t.go} style={({ pressed }) => [styles.tool, { backgroundColor: c.card, borderColor: c.border }, pressed && { backgroundColor: c.cardAlt, transform: [{ scale: 0.97 }] }]}>
            <IconBubble icon={t.icon} tint={t.tint} size={44} />
            <T variant="smallStrong" style={{ textAlign: 'center' }}>
              {t.label}
            </T>
          </Pressable>
          </FadeIn>
        ))}
      </View>

      {!notes.length && !docs.length ? (
        <EmptyState icon={FileUp} title="Start with your own material" body="Import a chapter PDF or paste your notes. Learnivo turns one upload into notes, quizzes and flashcards — linked to your subject." action="Import material" onAction={() => router.push('/import')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { gap: space.md },
  askRing: { borderRadius: radius.xl + 2, padding: 1.5, overflow: 'hidden' },
  levelTile: { flex: 1, borderWidth: 1, borderRadius: radius.xl, padding: space.md, alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  heroIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  statusPill: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', minHeight: 44, paddingHorizontal: 12, borderRadius: 999, borderWidth: 1 },
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderRadius: radius.xl, paddingLeft: space.lg, paddingRight: 6, paddingVertical: 4 },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  stats: { flexDirection: 'row', gap: space.sm },
  dueDot: { width: 8, height: 8, borderRadius: 4 },
  grid: { gap: space.md },
  statTile: { flex: 1, borderWidth: 1, borderRadius: radius.xl, padding: space.md, gap: 2 },
  mission: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.xs },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  toolCell: { flexGrow: 1, flexBasis: 140 },
  tool: { flexGrow: 1, minHeight: 104, borderWidth: 1, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.md },
  toolIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});


function StatTile({ icon, tint, value, label, hint, progress, onPress, a11y, testID }: { icon: LucideIcon; tint: string; value: string; label: string; hint: string; progress?: number; onPress: () => void; a11y: string; testID?: string }) {
  const { c } = useTheme();
  const press = usePressScale(0.95);
  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: press.scale }] }}>
      <Pressable accessibilityRole="button" accessibilityHint={a11y} onPress={onPress} onPressIn={press.pressIn} onPressOut={press.pressOut} testID={testID} style={[styles.statTile, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
        <IconBubble icon={icon} tint={tint} size={30} />
        <T variant="h2" numberOfLines={1} adjustsFontSizeToFit>
          <CountUpText text={value} />
        </T>
        <T variant="caption" tone="muted" numberOfLines={1}>
          {label}
        </T>
        {progress !== undefined ? <ProgressBar value={progress} label="Progress to next level" height={4} /> : null}
        <T variant="caption" tone="faint" numberOfLines={1}>
          {hint}
        </T>
      </Pressable>
    </Animated.View>
  );
}

/** The level ring: XP towards the next level, teal to indigo, with the current XP in the middle. */
function LevelTile({ level, title, fraction, current, needed, onPress }: { level: number; title: string; fraction: number; current: number; needed: number; onPress: () => void }) {
  const { c } = useTheme();
  const press = usePressScale(0.96);
  const size = 112;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const shown = Math.max(0.02, Math.min(1, fraction));
  return (
    <Animated.View style={{ flex: 1, transform: [{ scale: press.scale }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Level ${level}, ${title}. ${current} of ${needed} XP to the next level`}
        accessibilityHint="Opens progress"
        onPress={onPress}
        onPressIn={press.pressIn}
        onPressOut={press.pressOut}
        testID="level-tile"
        style={[styles.levelTile, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
        <Row style={{ alignSelf: 'stretch', justifyContent: 'space-between' }}>
          <T variant="caption" tone="muted">
            Level {level}
          </T>
          <Trophy size={16} color={c.accent} />
        </Row>
        <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
          <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
            <Defs>
              <SvgGradient id="lvRing" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={c.accent} />
                <Stop offset="1" stopColor={c.secondary} />
              </SvgGradient>
            </Defs>
            <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.cardAlt} strokeWidth={stroke} fill="none" />
            <Circle cx={size / 2} cy={size / 2} r={r} stroke="url(#lvRing)" strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${shown * len} ${len}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
          </Svg>
          <T variant="h1" numberOfLines={1}>
            <CountUpText text={String(current)} />
          </T>
          <T variant="caption" tone="muted">
            of {needed} XP
          </T>
        </View>
        <T variant="smallStrong" numberOfLines={1}>
          {title}
        </T>
      </Pressable>
    </Animated.View>
  );
}

/** A small status light that breathes gently (still with reduced motion). */
function PulseDot({ color }: { color: string }) {
  const pulse = usePulse();
  return <Animated.View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, opacity: pulse }} />;
}
