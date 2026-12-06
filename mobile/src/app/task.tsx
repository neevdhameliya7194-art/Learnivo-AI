import { router, useLocalSearchParams } from 'expo-router';
import { Bell, Save, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { Switch, View } from 'react-native';
import { addDaysToKey, isValidDateKey } from '@learnivo/shared';
import { Button, Chip, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection, useRecord } from '@/hooks/useCollection';
import { todayKey } from '@/services/learning';
import { cancelReminder, localDateTime, remindersSupported, requestReminderPermission, scheduleReminder } from '@/services/notifications';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import type { StudyTask } from '@/types/models';

export default function TaskEditor() {
  const { c } = useTheme();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const existing = useRecord('tasks', id);
  const subjects = useCollection('subjects', { sort: (a, b) => a.name.localeCompare(b.name) });
  const today = todayKey();
  const [title, setTitle] = useState(existing?.title ?? '');
  const [due, setDue] = useState(existing?.due ?? today);
  const [dueTime, setDueTime] = useState(existing?.dueTime ?? '');
  const [est, setEst] = useState(String(existing?.estMinutes ?? 30));
  const [priority, setPriority] = useState<StudyTask['priority']>(existing?.priority ?? 2);
  const [kind, setKind] = useState<StudyTask['kind']>(existing?.kind ?? 'task');
  const [subjectId, setSubjectId] = useState<string | null>(existing?.subjectId ?? null);
  const [remind, setRemind] = useState(!!existing?.reminderId);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (title.trim().length < 2) return setError('Give the task a short title.');
    if (due && !isValidDateKey(due)) return setError('Use the date format YYYY-MM-DD.');
    if (dueTime && !/^([01]\d|2[0-3]):[0-5]\d$/.test(dueTime)) return setError('Use 24-hour time like 18:30.');
    const estMinutes = Math.min(600, Math.max(5, Number.parseInt(est, 10) || 30));
    await cancelReminder(existing?.reminderId);
    let reminderId: string | null = null;
    if (remind && due) {
      if (await requestReminderPermission()) {
        const at = localDateTime(due, dueTime || '09:00');
        reminderId = await scheduleReminder('Study reminder', title.trim(), new Date(at.getTime() - (dueTime ? 30 * 60_000 : 0)));
        if (!reminderId) toast('That time has already passed, so no reminder was set.');
      } else toast('Notifications are off for Learnivo, so no reminder was set.', 'error');
    }
    const patch = { title: title.trim(), due: due || null, dueTime: dueTime || null, estMinutes, priority, kind, subjectId, reminderId };
    if (existing) getState().update('tasks', existing.id, patch);
    else getState().create('tasks', { ...patch, done: false });
    toast('Task saved', 'success');
    router.back();
  };

  return (
    <Screen title={existing ? 'Edit task' : 'New task'} back>
      <Stack>
        <Input label="What do you need to do?" value={title} onChangeText={setTitle} placeholder="e.g. Finish DBMS assignment 3" autoFocus={!existing} error={error} testID="task-title" />
        <Segmented value={kind} onChange={setKind} options={[{ value: 'task', label: 'Task' }, { value: 'revision', label: 'Revision' }, { value: 'exam', label: 'Exam' }]} />
        <T variant="smallStrong">Due</T>
        <Row wrap>
          {[
            ['Today', today],
            ['Tomorrow', addDaysToKey(today, 1)],
            ['In 3 days', addDaysToKey(today, 3)],
            ['Next week', addDaysToKey(today, 7)],
            ['No date', ''],
          ].map(([label, v]) => (
            <Chip key={label} label={label!} selected={due === v} onPress={() => setDue(v!)} />
          ))}
        </Row>
        <Row gap={space.md}>
          <View style={{ flex: 1 }}>
            <Input label="Date" value={due} onChangeText={setDue} placeholder="YYYY-MM-DD" autoCapitalize="none" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Time (optional)" value={dueTime} onChangeText={setDueTime} placeholder="18:30" autoCapitalize="none" />
          </View>
        </Row>
        <Input label="Estimated minutes" value={est} onChangeText={(v) => setEst(v.replace(/[^0-9]/g, ''))} keyboardType="number-pad" hint="Used to fit tasks into your daily study budget." />
        <T variant="smallStrong">Priority</T>
        <Segmented value={String(priority) as '1' | '2' | '3'} onChange={(v) => setPriority(Number(v) as 1 | 2 | 3)} options={[{ value: '1', label: 'Low' }, { value: '2', label: 'Medium' }, { value: '3', label: 'High' }]} />
        {subjects.length ? (
          <>
            <T variant="smallStrong">Subject</T>
            <Row wrap>
              <Chip label="None" selected={!subjectId} onPress={() => setSubjectId(null)} />
              {subjects.map((s) => (
                <Chip key={s.id} label={s.name} selected={subjectId === s.id} onPress={() => setSubjectId(s.id)} />
              ))}
            </Row>
          </>
        ) : null}
        <Row style={{ justifyContent: 'space-between', paddingVertical: space.sm }}>
          <Row style={{ flex: 1 }}>
            <Bell size={18} color={c.textMuted} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Reminder</T>
              <T variant="caption" tone="faint">
                {remindersSupported ? (dueTime ? '30 minutes before the due time' : 'At 9:00 on the due date') : 'Reminders work in the Android/iOS app, not in the browser.'}
              </T>
            </View>
          </Row>
          <Switch value={remind} onValueChange={setRemind} disabled={!remindersSupported || !due} accessibilityLabel="Reminder" trackColor={{ true: c.accent, false: c.cardAlt }} />
        </Row>
        <Button title="Save task" icon={Save} onPress={() => void save()} testID="save-task" />
        {existing ? (
          <Button
            title="Delete task"
            icon={Trash2}
            variant="danger"
            onPress={async () => {
              if (await confirm('Delete task?', existing.title, 'Delete', true)) {
                await cancelReminder(existing.reminderId);
                getState().remove('tasks', existing.id);
                router.back();
              }
            }}
          />
        ) : null}
      </Stack>
    </Screen>
  );
}
