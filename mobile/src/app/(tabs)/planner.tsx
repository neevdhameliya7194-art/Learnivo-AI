import { router } from 'expo-router';
import { Bell, CalendarCheck, CalendarPlus, Check, Clock, LifeBuoy, Plus } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { haptic, Stagger, usePop } from '@/components/ui/motion';
import { addDaysToKey, planToday, repeatLabel, tasksToIcs } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Row, Screen, SectionHeader, Stack, T, SrOnly } from '@/components/ui/core';
import { toast, xpToast } from '@/components/ui/feedback';
import { QuickAddTask } from '@/components/QuickAddTask';
import { HeroStat, PageHero } from '@/components/ui/PageHero';
import { useCollection } from '@/hooks/useCollection';
import { useToday } from '@/hooks/useToday';
import { dueCardsOn, setTaskDone } from '@/services/learning';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import type { StudyTask } from '@/types/models';
import { exportTextFile } from '@/utils/exportFile';
import { minutesLabel, shortDate } from '@/utils/format';

export default function Planner() {
  const { c } = useTheme();
  const dailyMinutes = useDb((s) => s.profile.dailyMinutes);
  const tasks = useCollection('tasks', { sort: (a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || b.priority - a.priority });
  const exams = useCollection('exams', { sort: (a, b) => a.examDate.localeCompare(b.examDate) });
  const cardsMap = useDb((s) => s.data.cards);
  const decksMap = useDb((s) => s.data.decks);
  const timeZone = useDb((s) => s.profile.timeZone);
  const today = useToday();
  const [selected, setSelected] = useState(today);
  const due = useMemo(() => dueCardsOn(today, { cards: cardsMap, decks: decksMap }, timeZone).length, [today, cardsMap, decksMap, timeZone]);

  const plan = useMemo(() => planToday({ todayKey: today, dailyMinutes, dueReviews: due, tasks: tasks.map((t) => ({ id: t.id, title: t.title, due: t.due, estMinutes: t.estMinutes, priority: t.priority, done: t.done })) }), [tasks, due, today, dailyMinutes]);

  const week = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i));
  const groups: { title: string; items: StudyTask[] }[] = [
    { title: 'Overdue', items: tasks.filter((t) => !t.done && t.due && t.due < today) },
    { title: selected === today ? 'Today' : shortDate(selected), items: tasks.filter((t) => !t.done && t.due === selected) },
    { title: 'Upcoming', items: tasks.filter((t) => !t.done && t.due && t.due > today && t.due !== selected) },
    { title: 'Anytime', items: tasks.filter((t) => !t.done && !t.due) },
    { title: 'Done', items: tasks.filter((t) => t.done).slice(0, 10) },
  ];

  const toggle = (t: StudyTask) => {
    const xp = setTaskDone(t, !t.done);
    xpToast(xp, 'task done');
  };

  return (
    <Screen>
      {/* Sections build up one after another. */}
      <Stagger>
      <PageHero eyebrow="Your week" title="Planner" subtitle={`Daily budget ${minutesLabel(dailyMinutes)} · change in Profile`} icon={CalendarCheck} right={<Button title="Task" icon={Plus} size="sm" onPress={() => router.push('/task')} testID="add-task" />}>
        <Row gap={space.sm}>
          <HeroStat value={tasks.filter((t) => !t.done && t.due === today).length} label="due today" />
          <HeroStat value={tasks.filter((t) => !t.done && !!t.due && t.due < today).length} label="overdue" />
          <HeroStat value={due} label="cards due" />
        </Row>
      </PageHero>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
        {week.map((d) => {
          const sel = d === selected;
          const count = tasks.filter((t) => !t.done && t.due === d).length;
          const date = new Date(`${d}T00:00:00`);
          return (
            <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: sel }} onPress={() => setSelected(d)} style={[styles.day, { backgroundColor: sel ? c.accent : c.card, borderColor: sel ? c.accent : c.border }]}>
              <T variant="caption" tone={sel ? 'onAccent' : 'faint'}>
                {date.toLocaleDateString('en-IN', { weekday: 'short' })}
              </T>
              <T variant="h2" tone={sel ? 'onAccent' : 'default'}>
                {date.getDate()}
              </T>
              <View style={[styles.dot, { backgroundColor: count ? (sel ? c.accentText : c.accent) : 'transparent' }]} />
              <SrOnly>{` ${date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}, ${count} ${count === 1 ? 'task' : 'tasks'}`}</SrOnly>
            </Pressable>
          );
        })}
      </ScrollView>

      <QuickAddTask />

      <Card accent>
        <Row style={{ justifyContent: 'space-between' }}>
          <Row>
            <CalendarCheck size={20} color={c.accent} />
            <T variant="h3">Today’s plan</T>
          </Row>
          <Badge label={`${minutesLabel(plan.usedMinutes)} of ${minutesLabel(dailyMinutes)}`} tone={plan.usedMinutes > dailyMinutes ? 'danger' : 'accent'} />
        </Row>
        {plan.blocks.length ? (
          plan.blocks.map((b, i) => (
            <Pressable key={i} accessibilityRole="button" onPress={() => (b.kind === 'review' ? router.push('/review') : b.refId ? router.push({ pathname: '/task', params: { id: b.refId } }) : undefined)} style={styles.block}>
              <View style={[styles.blockBar, { backgroundColor: b.kind === 'review' ? c.secondary : c.accent }]} />
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong" numberOfLines={1}>
                  {b.title}
                </T>
                <T variant="caption" tone="faint">
                  {b.reason}
                </T>
              </View>
              <Row gap={4}>
                <Clock size={14} color={c.textFaint} />
                <T variant="caption" tone="muted">
                  {minutesLabel(b.minutes)}
                </T>
              </Row>
            </Pressable>
          ))
        ) : (
          <T variant="small" tone="muted">
            Nothing scheduled. Add a task or review some cards.
          </T>
        )}
        {plan.deferred.length ? (
          <T variant="caption" tone="warning">
            {plan.deferred.length} task{plan.deferred.length === 1 ? '' : 's'} didn’t fit today’s budget and moved to later.
          </T>
        ) : null}
      </Card>

      <Card onPress={() => router.push('/exam')} label="Open Exam Rescue">
        <Row>
          <LifeBuoy size={20} color={c.warning} />
          <View style={{ flex: 1 }}>
            <T variant="h3">Exam Rescue</T>
            <T variant="small" tone="muted">
              {exams.length ? `${exams.length} exam plan${exams.length === 1 ? '' : 's'} · next: ${exams.find((e) => e.examDate >= today)?.title ?? '—'}` : 'Exam coming up? Build a realistic revision plan in a minute.'}
            </T>
          </View>
        </Row>
      </Card>

      {groups.map((g) =>
        g.items.length ? (
          <Stack key={g.title} gap={space.sm}>
            <SectionHeader
              title={g.title}
              {...(g.title === 'Overdue'
                ? {
                    action: 'Move all to today',
                    onAction: () => {
                      // Overdue tasks to today in one tap (ADR-169); each keeps its time, repeat and details.
                      for (const t of g.items) getState().update('tasks', t.id, { due: today });
                      toast(`Moved ${g.items.length} task${g.items.length === 1 ? '' : 's'} to today`, 'success');
                    },
                  }
                : {})}
            />
            {g.items.map((t) => (
              <TaskRow key={t.id} t={t} today={today} onToggle={() => toggle(t)} />
            ))}
          </Stack>
        ) : null,
      )}
      {!tasks.length ? <EmptyState icon={CalendarCheck} title="No tasks yet" body="Add assignments, lab work, revision and exams. Learnivo fits them into your daily time budget." action="Add a task" onAction={() => router.push('/task')} /> : null}
      {tasks.some((t) => !t.done && t.due) ? (
        <Row>
          <Button
            title="Add to my calendar (.ics)"
            icon={CalendarPlus}
            size="sm"
            variant="ghost"
            testID="export-ics"
            onPress={async () => {
              // Calendar export (ADR-175): open dated tasks as a file the student's calendar imports.
              const { ics, count } = tasksToIcs(tasks, new Date());
              try {
                await exportTextFile('learnivo-study-plan.ics', ics, 'text/calendar');
                toast(`${count} task${count === 1 ? '' : 's'} saved as a calendar file. Open it with Google Calendar or your phone’s calendar.`, 'success');
              } catch (e) {
                toast(e instanceof Error ? e.message : 'Could not save the calendar file', 'error');
              }
            }}
          />
        </Row>
      ) : null}
      </Stagger>
    </Screen>
  );
}

function TaskRow({ t, today, onToggle }: { t: StudyTask; today: string; onToggle: () => void }) {
  const { c, reducedMotion } = useTheme();
  // Ticking a task off: the box fills and springs at once, then the task moves to Done a moment
  // later so the spring can be seen (at once when motion is reduced).
  const tick = usePop(1.3);
  const [ticking, setTicking] = useState(false);
  const later = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (later.current) clearTimeout(later.current);
  }, []);
  const shownDone = t.done || ticking;
  const subject = useDb((s) => (t.subjectId ? s.data.subjects[t.subjectId]?.name : undefined));
  return (
    <View style={[styles.task, { backgroundColor: c.card, borderColor: c.border }]}>
      <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: t.done }} aria-checked={t.done} accessibilityLabel={`Mark ${t.title} ${t.done ? 'not done' : 'done'}`}
        onPress={() => {
          if (ticking) return;
          if (t.done || reducedMotion) {
            if (!t.done) haptic('success');
            onToggle();
            return;
          }
          setTicking(true);
          tick.pop();
          haptic('success');
          later.current = setTimeout(() => {
            later.current = null;
            setTicking(false);
            onToggle();
          }, 380);
        }}
        style={styles.checkboxTarget}>
        <Animated.View style={[styles.checkbox, { borderColor: shownDone ? c.accent : c.border, backgroundColor: shownDone ? c.accent : 'transparent' }, tick.style]}>{shownDone ? <Check size={16} color={c.accentText} /> : null}</Animated.View>
      </Pressable>
      <Pressable accessibilityRole="button" style={{ flex: 1, minHeight: 44, justifyContent: 'center' }} onPress={() => router.push({ pathname: '/task', params: { id: t.id } })}>
        <T variant="bodyStrong" tone={t.done ? 'faint' : 'default'} style={t.done && { textDecorationLine: 'line-through' }} numberOfLines={2}>
          {t.title}
        </T>
        <Row gap={6} wrap>
          {t.due ? (
            <T variant="caption" tone={!t.done && t.due < today ? 'danger' : 'faint'}>
              {t.due === today ? 'Today' : shortDate(t.due)}
              {t.dueTime ? ` ${t.dueTime}` : ''}
            </T>
          ) : null}
          <T variant="caption" tone="faint">
            {minutesLabel(t.estMinutes)}
            {subject ? ` · ${subject}` : ''}
            {t.repeat ? ` · ${repeatLabel(t.repeat)}` : ''}
          </T>
          {t.reminderId ? <Bell size={12} color={c.textFaint} /> : null}
          {t.priority === 3 ? <Badge label="High" tone="danger" /> : null}
          {t.kind === 'exam' ? <Badge label="Exam" tone="warning" /> : t.kind === 'revision' ? <Badge label="Revision" tone="secondary" /> : null}
          {t.demo ? <Badge label="Sample" tone="warning" /> : null}
        </Row>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  day: { width: 58, paddingVertical: space.sm, borderRadius: radius.lg, borderWidth: 1, alignItems: 'center', gap: 2 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  block: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 52 },
  blockBar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  task: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  checkboxTarget: { width: 44, height: 44, marginLeft: -8, alignItems: 'center', justifyContent: 'center' },
  checkbox: { width: 28, height: 28, borderRadius: 8, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
});
