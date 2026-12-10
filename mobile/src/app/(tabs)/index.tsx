import { router, useFocusEffect } from 'expo-router';
import { UpdateBanner } from '@/components/UpdateBanner';
import { ExamCountdown } from '@/components/ExamCountdown';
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
  TrendingUp,
  UserCheck,
} from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import { Aurora, usePressScale } from '@/components/ui/motion';
import { addDaysToKey, attendanceStatus, computeAllMastery, describeNext, levelProgress, nextClass, recommendNext, SLOT_KIND_LABEL, totalXp } from '@learnivo/shared';
import { LogoMark } from '@/components/Logo';
import { Badge, Card, EmptyState, IconButton, ProgressBar, Row, Screen, SectionHeader, Stack, T, SrOnly } from '@/components/ui/core';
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
import { radius, space, type } from '@/theme/tokens';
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
      <Aurora />
      <Row style={{ justifyContent: 'space-between', paddingTop: space.lg }}>
        <Row gap={space.md} style={{ flex: 1 }}>
          {width < 900 ? <LogoMark size={34} /> : null}
          <View style={{ flex: 1 }}>
            <T variant="small" tone="muted">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
            </T>
            <T variant="h1" accessibilityRole="header" numberOfLines={2}>
              {greeting()}
              {name ? `, ${name}` : ''}
            </T>
          </View>
        </Row>
        <IconButton icon={Search} label="Search everything" onPress={() => router.push('/search')} testID="home-search" />
        <Pressable accessibilityRole="button" accessibilityLabel={`${status === 'checking' ? 'Checking AI' : AI_STATUS_SHORT[status]}: ${AI_STATUS_LABEL[status]}. ${status === 'sign_in' ? 'Open account to sign in' : 'Open AI details'}`} onPress={() => router.push(status === 'sign_in' ? '/account' : '/privacy')} style={{ minHeight: 44, minWidth: 44, justifyContent: 'center' }}>
          <Badge label={AI_STATUS_SHORT[status]} tone={status === 'online' ? 'accent' : 'muted'} />
        </Pressable>
      </Row>

      {/* Universal ask field */}
      <View style={[styles.ask, { backgroundColor: c.card, borderColor: c.accent, shadowColor: c.accent }]}>
        <Sparkles size={20} color={c.accent} />
        <TextInput
          value={q}
          onChangeText={setQ}
          onSubmitEditing={ask}
          returnKeyType="send"
          placeholder="Ask anything — e.g. Explain paging with an example"
          placeholderTextColor={c.textFaint}
          accessibilityLabel="Ask the AI tutor"
          style={[type.body, { flex: 1, color: c.text, minHeight: 48 }]}
          testID="home-ask"
        />
        <Animated.View style={{ transform: [{ scale: sendPress.scale }] }}>
          <Pressable accessibilityRole="button" accessibilityLabel="Send question" onPress={ask} onPressIn={sendPress.pressIn} onPressOut={sendPress.pressOut} style={[styles.send, { backgroundColor: c.accent }]}>
            <Send size={18} color={c.accentText} />
          </Pressable>
        </Animated.View>
      </View>
      {status !== 'online' && status !== 'checking' ? (
        <T variant="small" tone="faint">
          {AI_STATUS_LABEL[status]} — questions are answered by searching your own notes and documents until AI is available.
        </T>
      ) : null}

      <UpdateBanner />

      {classNext ? (
        <Card onPress={() => router.push('/timetable')} label={`${classNext.ongoing ? 'Class going on' : 'Next class'}: ${classNext.slot.subject}, ${describeNext(classNext, clock.day)}. Open the timetable`} testID="home-next-class">
          <Row>
            <CalendarClock size={20} color={c.accent} />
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
      ) : null}

      <View style={[styles.grid, twoCol && { flexDirection: 'row' }]}>
        {/* Streak & XP */}
        <Card style={cell} onPress={() => router.push('/progress')} label="Open progress">
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <Flame size={22} color={derived.streak.current ? '#FB923C' : c.textFaint} />
              <T variant="h2">{derived.streak.current}</T>
              <T variant="small" tone="muted">
                day streak{derived.streak.activeToday ? '' : ' · study today to extend'}
              </T>
            </Row>
            <TrendingUp size={18} color={c.textFaint} />
          </Row>
          <Row style={{ justifyContent: 'space-between', marginTop: space.xs }}>
            <T variant="smallStrong">
              Level {lvl.level} · {lvl.title}
            </T>
            <T variant="small" tone="muted">
              {lvl.current}/{lvl.needed} XP
            </T>
          </Row>
          <ProgressBar value={lvl.fraction} label="Progress to next level" />
          <T variant="caption" tone="faint">
            Rest days are forgiven — one per week never breaks your streak.
          </T>
        </Card>

        {/* Daily mission */}
        <Card style={cell}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Row>
              <Target size={20} color={c.secondary} />
              <T variant="h3">Daily mission</T>
            </Row>
            <Badge label={missionsDone === derived.missions.length ? 'Complete · +50 XP' : `${missionsDone}/${derived.missions.length}`} tone={missionsDone === derived.missions.length ? 'accent' : 'secondary'} />
          </Row>
          {derived.missions.map((m) => (
            <Pressable key={m.id} accessibilityRole="button" onPress={() => router.push(m.route as never)} style={styles.mission}>
              <View style={[styles.check, { borderColor: m.done ? c.accent : c.border, backgroundColor: m.done ? c.accent : 'transparent' }]}>{m.done ? <Check size={14} color={c.accentText} /> : null}</View>
              <T variant="small" tone={m.done ? 'faint' : 'default'} style={[{ flex: 1 }, m.done && { textDecorationLine: 'line-through' }]}>
                {m.title}
              </T>
              {m.target > 1 ? (
                <T variant="caption" tone="faint">
                  {m.progress}/{m.target}
                </T>
              ) : null}
              {m.done ? <SrOnly>, done</SrOnly> : null}
            </Pressable>
          ))}
        </Card>
      </View>

      <View style={[styles.grid, twoCol && { flexDirection: 'row' }]}>
        <Card style={cell} onPress={() => router.push('/review')} label="Review due flashcards" testID="due-card">
          <Row>
            <Layers size={20} color={c.accent} />
            <T variant="h3" style={{ flex: 1 }}>
              Due reviews
            </T>
            <ArrowUpRight size={18} color={c.textFaint} />
          </Row>
          <T variant="hero">{derived.due}</T>
          <T variant="small" tone="muted">
            {derived.due ? 'cards ready for spaced repetition' : 'All caught up — nice work.'}
          </T>
        </Card>
        <Card style={cell}>
          <Row>
            <CalendarClock size={20} color={c.warning} />
            <T variant="h3" style={{ flex: 1 }}>
              Upcoming deadlines
            </T>
          </Row>
          {upcoming.length ? (
            upcoming.map((t) => (
              <Pressable key={t.id} accessibilityRole="button" onPress={() => router.push({ pathname: '/task', params: { id: t.id } })} style={{ minHeight: 44, justifyContent: 'center' }}>
                <Row style={{ justifyContent: 'space-between' }}>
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
              Nothing due this week.
            </T>
          )}
        </Card>
      </View>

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

      <SectionHeader title="Quick tools" action="All tools" onAction={() => router.push('/tools')} />
      <View style={styles.tools}>
        {[
          { label: 'Import PDF / notes', icon: FileUp, go: () => router.push('/import') },
          { label: 'Create study pack', icon: Sparkles, go: () => router.push('/create') },
          { label: 'Exam Rescue', icon: LifeBuoy, go: () => router.push('/exam') },
          { label: 'Code mentor', icon: Code2, go: () => router.push('/code') },
          { label: 'Focus timer', icon: Hourglass, go: () => router.push('/focus') },
          { label: 'All tools', icon: LayoutGrid, go: () => router.push('/tools') },
        ].map((t) => (
          <Pressable key={t.label} accessibilityRole="button" accessibilityLabel={t.label} onPress={t.go} style={({ pressed }) => [styles.tool, { backgroundColor: c.card, borderColor: c.border }, pressed && { backgroundColor: c.cardAlt }]}>
            <View style={[styles.toolIcon, { backgroundColor: c.accentSoft }]}>
              <t.icon size={20} color={c.accent} />
            </View>
            <T variant="smallStrong" style={{ textAlign: 'center' }}>
              {t.label}
            </T>
          </Pressable>
        ))}
      </View>

      {!notes.length && !docs.length ? (
        <EmptyState icon={FileUp} title="Start with your own material" body="Import a chapter PDF or paste your notes. Learnivo turns one upload into notes, quizzes and flashcards — linked to your subject." action="Import material" onAction={() => router.push('/import')} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  // A soft glow in the accent colour (iOS and web shadows; Android uses elevation, which is grey, so it is left flat there).
  ask: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1.5, borderRadius: radius.xl, paddingLeft: space.lg, paddingRight: 6, paddingVertical: 4, shadowOpacity: 0.22, shadowRadius: 18, shadowOffset: { width: 0, height: 6 } },
  send: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  grid: { gap: space.md },
  mission: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  check: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tools: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tool: { flexGrow: 1, flexBasis: 140, minHeight: 96, borderWidth: 1, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.md },
  toolIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
