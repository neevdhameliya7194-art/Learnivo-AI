import { router, useLocalSearchParams } from 'expo-router';
import { Check, Layers, Pause, Play, SkipForward, Square } from 'lucide-react-native';
import { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { FOCUS_LIMITS, FOCUS_PRESETS, clockLabel, focusSummary, focusClock, isPaused, minutesText, phaseProgress, remainingMs } from '@learnivo/shared';
import { Badge, Button, Card, Chip, Input, ProgressBar, Row, Screen, Stack, T, haptic } from '@/components/ui/core';
import { xpToast } from '@/components/ui/feedback';
import { TryNext } from '@/components/TryNext';
import { useToday } from '@/hooks/useToday';
import { beginFocus, nextFocusRound, pauseFocus, resumeFocus, skipFocusBreak, stopFocus, syncFocus, type FocusResult } from '@/services/focus';
import { dueCards, setTaskDone, weekProgress } from '@/services/learning';
import { remindersSupported } from '@/services/notifications';
import { markTried } from '@/services/toolUsage';
import { live, useDb } from '@/stores/db';
import { space } from '@/theme/tokens';

type PresetId = (typeof FOCUS_PRESETS)[number]['id'] | 'custom';

export default function FocusScreen() {
  const params = useLocalSearchParams<{ task?: string }>();
  const timer = useDb((s) => s.settings.focus ?? null);
  const sessions = useDb((s) => s.data.sessions);
  const tasksMap = useDb((s) => s.data.tasks);
  const cards = useDb((s) => s.data.cards);
  const decks = useDb((s) => s.data.decks);
  const profile = useDb((s) => s.profile);
  const remindersOn = useDb((s) => s.settings.remindersEnabled);
  const today = useToday();

  const [label, setLabel] = useState('');
  const [taskId, setTaskId] = useState<string | null>(params.task ?? null);
  const [preset, setPreset] = useState<PresetId>('classic');
  const [customFocus, setCustomFocus] = useState('40');
  const [customBreak, setCustomBreak] = useState('8');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<FocusResult | null>(null);
  const [now, setNow] = useState(() => Date.now());

  // Tick while a timer exists; a finished focus period is logged the moment it is noticed.
  const active = !!timer;
  useEffect(() => {
    const step = () => {
      const t = Date.now();
      const r = syncFocus(t);
      if (r) {
        setResult(r);
        markTried('focus');
        haptic('success');
        xpToast(r.xp, 'focus session');
      }
      setNow(t);
    };
    step();
    if (!active) return;
    const id = setInterval(step, 500);
    return () => clearInterval(id);
  }, [active]);

  const openTasks = useMemo(
    () =>
      live(tasksMap)
        .filter((t) => !t.done)
        .sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || b.priority - a.priority)
        .slice(0, 6),
    [tasksMap],
  );
  const summary = useMemo(() => focusSummary(live(sessions), today), [sessions, today]);
  const week = useMemo(() => weekProgress(sessions, profile, today), [sessions, profile, today]);
  const due = useMemo(() => dueCards(new Date(), { cards, decks }, profile.timeZone).length, [cards, decks, profile.timeZone]);
  const task = taskId ? tasksMap[taskId] : undefined;
  const resultTask = result?.taskId ? tasksMap[result.taskId] : undefined;

  const start = () => {
    const p = FOCUS_PRESETS.find((x) => x.id === preset);
    const focusMin = p ? p.focusMin : /^\d+$/.test(customFocus.trim()) ? Number(customFocus) : NaN;
    const breakMin = p ? p.breakMin : /^\d+$/.test(customBreak.trim()) ? Number(customBreak) : NaN;
    const e = beginFocus({ focusMin, breakMin, label: label.trim() || task?.title || '', taskId: task && !task.done ? task.id : null });
    setError(e);
    if (!e) {
      setResult(null);
      haptic();
    }
  };
  const stop = () => {
    const r = stopFocus();
    if (r) setResult(r);
    if (r?.minutes) markTried('focus');
  };
  const markDone = () => {
    if (!resultTask) return;
    // The focus time is already logged, so the task's estimate is not added again.
    xpToast(setTaskDone(resultTask, true, { timeAlreadyLogged: true }), 'task done');
  };

  const left = timer ? remainingMs(timer, now) : 0;
  const paused = timer ? isPaused(timer) : false;

  return (
    <Screen title="Focus timer" subtitle="Study in timed sessions with short breaks. Finished focus time counts towards your weekly goal." back>
      <Stack gap={space.md}>
        {result ? (
          <Card accent testID="focus-result">
            <Stack gap={space.sm}>
              <Row wrap>
                <T variant="h3" style={{ flex: 1 }} accessibilityLiveRegion="polite">
                  {result.completed ? 'Focus session complete' : 'Session ended early'}
                </T>
                {result.xp ? <Badge label={`+${result.xp} XP`} tone="accent" /> : null}
              </Row>
              <T variant="small" tone="muted" testID="focus-result-text">
                {result.minutes
                  ? `${minutesText(result.minutes)} of focus logged${result.label ? ` for “${result.label}”` : ''}.`
                  : `Under ${FOCUS_LIMITS.minLogged} minutes of focus, so nothing was logged.`}
                {result.completed || !result.minutes ? '' : ' XP is given for sessions that run to the end.'}
              </T>
              <Row wrap gap={space.sm}>
                {resultTask && !resultTask.done ? <Button title={`Mark “${resultTask.title.slice(0, 40)}” done`} icon={Check} size="sm" onPress={markDone} testID="focus-task-done" /> : null}
                {resultTask?.done ? <Badge label="Task done" tone="accent" /> : null}
                {due ? <Button title={`Review ${due} due card${due === 1 ? '' : 's'}`} icon={Layers} size="sm" variant="secondary" onPress={() => router.push('/review')} testID="focus-review" /> : null}
              </Row>
            </Stack>
          </Card>
        ) : null}
        {/* Suggestions only when the session was logged; the due-cards button above already covers revision. */}
        {result?.minutes ? <TryNext feature="focus_done" topic={result.label || undefined} exclude={due ? ['flashcards'] : []} /> : null}

        {timer ? (
          <Card>
            <Stack gap={space.md} style={{ alignItems: 'center' }}>
              <Row wrap gap={space.xs} style={{ justifyContent: 'center' }}>
                <Badge label={timer.phase === 'focus' ? 'Focus' : timer.phase === 'break' ? 'Break' : 'Break over'} tone={timer.phase === 'focus' ? 'accent' : 'secondary'} />
                {paused ? <Badge label="Paused" tone="warning" /> : null}
                {timer.rounds ? <Badge label={`${timer.rounds} session${timer.rounds === 1 ? '' : 's'} done`} tone="muted" /> : null}
              </Row>
              {timer.label ? (
                <T variant="bodyStrong" style={{ textAlign: 'center' }} numberOfLines={2} testID="focus-current-label">
                  {timer.label}
                </T>
              ) : null}
              <T accessibilityRole="timer" accessibilityLabel={timer.phase === 'ready' ? 'Ready for the next focus session' : clockLabel(left)} style={{ fontSize: 64, lineHeight: 72, fontVariant: ['tabular-nums'], fontWeight: '700' }} testID="focus-clock">
                {focusClock(left)}
              </T>
              <View style={{ alignSelf: 'stretch' }}>
                <ProgressBar value={phaseProgress(timer, now)} label={timer.phase === 'break' ? 'Break progress' : 'Focus progress'} />
              </View>
              <T variant="small" tone="muted" style={{ textAlign: 'center' }} testID="focus-hint">
                {timer.phase === 'focus'
                  ? `${timer.focusMin} minutes of focus, then a ${timer.breakMin}-minute break.`
                  : timer.phase === 'break'
                    ? 'Stand up, drink some water, rest your eyes.'
                    : 'Start another session when you are ready. Nothing starts by itself.'}
              </T>
              <Row wrap gap={space.sm} style={{ justifyContent: 'center' }}>
                {timer.phase === 'ready' ? (
                  <Button title="Start next focus" icon={Play} onPress={() => setError(nextFocusRound())} testID="focus-next" />
                ) : paused ? (
                  <Button title="Resume" icon={Play} onPress={() => resumeFocus()} testID="focus-resume" />
                ) : (
                  <Button title="Pause" icon={Pause} variant="secondary" onPress={() => pauseFocus()} testID="focus-pause" />
                )}
                {timer.phase === 'break' ? <Button title="Skip break" icon={SkipForward} variant="secondary" onPress={skipFocusBreak} testID="focus-skip" /> : null}
                <Button title={timer.phase === 'focus' ? 'End session' : 'Finish'} icon={Square} variant="ghost" onPress={stop} testID="focus-stop" />
              </Row>
              <T variant="caption" tone="faint" style={{ textAlign: 'center' }}>
                The timer keeps correct time if you leave this screen or lock the phone.
                {remindersSupported ? (remindersOn ? ' You get a notification when the time is up.' : ' Turn on reminders in Profile to get a notification when the time is up.') : ' Keep this tab open to see when the time is up.'}
              </T>
            </Stack>
          </Card>
        ) : (
          <Card>
            <Stack gap={space.sm}>
              <Input label="What will you work on? (optional)" value={label} onChangeText={setLabel} placeholder={task?.title ?? 'e.g. DBMS unit 3 numericals'} maxLength={80} testID="focus-label" />
              {openTasks.length ? (
                <>
                  <T variant="caption" tone="muted">
                    Or pick a task from your planner
                  </T>
                  <Row wrap gap={space.xs}>
                    {openTasks.map((t) => (
                      <Chip key={t.id} label={t.title.length > 32 ? `${t.title.slice(0, 31)}…` : t.title} selected={taskId === t.id} onPress={() => setTaskId(taskId === t.id ? null : t.id)} testID="focus-task" />
                    ))}
                  </Row>
                </>
              ) : null}
              <T variant="caption" tone="muted">
                Session length
              </T>
              <Row wrap gap={space.xs}>
                {FOCUS_PRESETS.map((p) => (
                  <Chip key={p.id} label={p.label} selected={preset === p.id} onPress={() => setPreset(p.id)} testID={`focus-preset-${p.id}`} />
                ))}
                <Chip label="Custom" selected={preset === 'custom'} onPress={() => setPreset('custom')} testID="focus-preset-custom" />
              </Row>
              {preset === 'custom' ? (
                <Row wrap gap={space.sm}>
                  <View style={{ flex: 1, minWidth: 130 }}>
                    <Input label={`Focus minutes (${FOCUS_LIMITS.minFocus} to ${FOCUS_LIMITS.maxFocus})`} value={customFocus} onChangeText={setCustomFocus} keyboardType="number-pad" testID="focus-custom-focus" />
                  </View>
                  <View style={{ flex: 1, minWidth: 130 }}>
                    <Input label={`Break minutes (${FOCUS_LIMITS.minBreak} to ${FOCUS_LIMITS.maxBreak})`} value={customBreak} onChangeText={setCustomBreak} keyboardType="number-pad" testID="focus-custom-break" />
                  </View>
                </Row>
              ) : null}
              {error ? (
                <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="focus-error">
                  {error}
                </T>
              ) : null}
              <Button title="Start focus" icon={Play} onPress={start} testID="focus-start" />
            </Stack>
          </Card>
        )}

        <Card>
          <Stack gap={space.sm}>
            <T variant="h3">Your focus time</T>
            <T variant="body" testID="focus-today">
              {summary.todayCount ? `Today: ${summary.todayCount} session${summary.todayCount === 1 ? '' : 's'} · ${minutesText(summary.todayMinutes)}` : 'No focus sessions yet today.'}
            </T>
            <T variant="small" tone="muted" testID="focus-week">
              Last 7 days: {summary.weekCount} session{summary.weekCount === 1 ? '' : 's'} · {minutesText(summary.weekMinutes)}
            </T>
            <ProgressBar value={week.fraction} label="Weekly study goal" />
            <T variant="small" tone="muted" testID="focus-goal">
              Weekly study goal: {minutesText(week.minutes)} of {minutesText(week.goal)} (all study activity, not only the timer).
            </T>
          </Stack>
        </Card>

        <Card>
          <Stack gap={space.xs}>
            <T variant="h3">How it counts</T>
            <T variant="small" tone="muted">
              A session that runs to the end is logged in full and, from {FOCUS_LIMITS.minForXp} minutes up, earns +10 XP (up to 6 learning sessions a day). If you end early, the minutes done are still logged from {FOCUS_LIMITS.minLogged} minutes up, without XP. Paused time and breaks are never counted.
            </T>
          </Stack>
        </Card>
      </Stack>
    </Screen>
  );
}
