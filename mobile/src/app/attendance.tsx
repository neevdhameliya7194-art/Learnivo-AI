/** Attendance tracker: one card per subject, one tap per class, exact "can miss / must attend" counts. */
import { Check, Pencil, Plus, Trash2, Undo2, UserCheck, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { ATTENDANCE_LIMITS, attendanceForecast, attendanceStatus } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, IconButton, Input, ProgressBar, Row, Screen, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { addAttendance, editAttendance, markClass, removeAttendance, undoClass, type AttendanceInput } from '@/services/academics';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import type { AttendanceRec } from '@/types/models';

const TONE = { none: 'muted', safe: 'accent', edge: 'warning', short: 'danger', unreachable: 'danger' } as const;
const LABEL = { none: 'Not started', safe: 'On track', edge: 'At the limit', short: 'Below the limit', unreachable: 'Below the limit' } as const;
const byName = (a: AttendanceRec, b: AttendanceRec) => a.name.localeCompare(b.name);

function Small({ label, value, onChangeText, testID }: { label: string; value: string; onChangeText: (t: string) => void; testID: string }) {
  return (
    <View style={{ flex: 1, minWidth: 110 }}>
      <Input label={label} value={value} onChangeText={onChangeText} keyboardType="number-pad" maxLength={4} testID={testID} />
    </View>
  );
}

function Form({ initial, submit, onDone, onCancel, prefix }: { initial?: AttendanceRec; submit: (input: AttendanceInput) => void; onDone: () => void; onCancel?: () => void; prefix: string }) {
  const [name, setName] = useState(initial?.name ?? '');
  const [attended, setAttended] = useState(initial ? String(initial.attended) : '');
  const [total, setTotal] = useState(initial ? String(initial.total) : '');
  const [target, setTarget] = useState(String(initial?.target ?? ATTENDANCE_LIMITS.defaultTarget));
  const [remaining, setRemaining] = useState(typeof initial?.remaining === 'number' ? String(initial.remaining) : '');
  const [error, setError] = useState<string | null>(null);
  const save = () => {
    try {
      submit({ name, attended: attended.trim() || 0, total: total.trim() || 0, target, remaining });
      setError(null);
      if (!initial) {
        setName('');
        setAttended('');
        setTotal('');
        setRemaining('');
      }
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    }
  };
  return (
    <Stack gap={space.sm}>
      <Input label="Subject" value={name} onChangeText={setName} placeholder="e.g. Operating Systems" maxLength={60} testID={`${prefix}-name`} />
      <Row wrap gap={space.sm}>
        <Small label="Classes attended" value={attended} onChangeText={setAttended} testID={`${prefix}-attended`} />
        <Small label="Classes held" value={total} onChangeText={setTotal} testID={`${prefix}-total`} />
        <Small label="Required %" value={target} onChangeText={setTarget} testID={`${prefix}-target`} />
        <Small label="Classes left (optional)" value={remaining} onChangeText={setRemaining} testID={`${prefix}-remaining`} />
      </Row>
      {error ? (
        <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID={`${prefix}-error`}>
          {error}
        </T>
      ) : null}
      <Row wrap gap={space.sm}>
        <Button title={initial ? 'Save changes' : 'Add subject'} icon={initial ? Check : Plus} onPress={save} testID={`${prefix}-save`} />
        {onCancel ? <Button title="Cancel" variant="ghost" onPress={onCancel} testID={`${prefix}-cancel`} /> : null}
      </Row>
    </Stack>
  );
}

function SubjectCard({ rec }: { rec: AttendanceRec }) {
  const { c } = useTheme();
  const [editing, setEditing] = useState(false);
  const s = attendanceStatus(rec.attended, rec.total, rec.target);
  const forecast = typeof rec.remaining === 'number' && rec.remaining > 0 ? attendanceForecast(rec.attended, rec.total, rec.target, rec.remaining) : null;
  const color = s.status === 'safe' ? c.accent : s.status === 'edge' ? c.warning : s.status === 'none' ? c.textMuted : c.danger;
  const del = async () => {
    if (await confirm('Remove this subject?', `The attendance count for "${rec.name}" will be deleted.`, 'Remove', true)) {
      removeAttendance(rec.id);
      toast('Subject removed');
    }
  };
  if (editing) {
    return (
      <Card testID="att-card">
        <Form initial={rec} prefix="att-edit" submit={(input) => editAttendance(rec.id, input)} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </Card>
    );
  }
  return (
    <Card testID="att-card">
      <Stack gap={space.sm}>
        <Row>
          <T variant="h3" style={{ flex: 1 }} testID="att-name">
            {rec.name}
          </T>
          <Badge label={LABEL[s.status]} tone={TONE[s.status]} />
        </Row>
        <Row style={{ alignItems: 'baseline' }}>
          <T variant="h1" testID="att-percent">
            {rec.total ? `${s.percent}%` : '–'}
          </T>
          <T variant="small" tone="muted" style={{ flex: 1 }} testID="att-count">
            {rec.attended} of {rec.total} classes · need {rec.target}%
          </T>
        </Row>
        <ProgressBar value={rec.total ? rec.attended / rec.total : 0} color={color} label={`${rec.name} attendance`} />
        <T variant="bodyStrong" testID="att-message" accessibilityLiveRegion="polite">
          {s.message}
        </T>
        {forecast ? (
          <T variant="small" tone="muted" testID="att-forecast">
            By the end of term: {forecast.message}
          </T>
        ) : null}
        <Row wrap gap={space.sm}>
          <Button title="Present" icon={Check} size="sm" onPress={() => markClass(rec.id, 'present')} accessibilityLabel={`Present in ${rec.name}`} testID="att-present" />
          <Button title="Absent" icon={X} size="sm" variant="secondary" onPress={() => markClass(rec.id, 'absent')} accessibilityLabel={`Absent in ${rec.name}`} testID="att-absent" />
          {rec.last ? <Button title="Undo" icon={Undo2} size="sm" variant="ghost" onPress={() => undoClass(rec.id)} accessibilityLabel={`Undo last class in ${rec.name}`} testID="att-undo" /> : null}
          <View style={{ flex: 1 }} />
          <IconButton icon={Pencil} label={`Edit ${rec.name}`} onPress={() => setEditing(true)} tone="muted" testID="att-edit" />
          <IconButton icon={Trash2} label={`Remove ${rec.name}`} onPress={() => void del()} tone="danger" testID="att-remove" />
        </Row>
      </Stack>
    </Card>
  );
}

export default function Attendance() {
  const list = useCollection('attendance', { sort: byName });
  const [adding, setAdding] = useState(false);
  const held = list.reduce((n, a) => n + a.total, 0);
  const attended = list.reduce((n, a) => n + a.attended, 0);
  const short = list.filter((a) => ['short', 'unreachable'].includes(attendanceStatus(a.attended, a.total, a.target).status)).length;
  const showForm = adding || !list.length;
  return (
    <Screen title="Attendance" subtitle="Mark each class and know exactly how many you can miss" back>
      <Stack gap={space.md}>
        {list.length ? (
          <Card accent>
            <Stack gap={space.xs}>
              <T variant="caption" tone="muted">
                All subjects together
              </T>
              <T variant="h2" testID="att-overall">
                {held ? `${Math.round((attended * 1000) / held) / 10}% overall` : 'No classes marked yet'}
              </T>
              <T variant="small" tone={short ? 'danger' : 'muted'} testID="att-summary">
                {attended} of {held} classes attended. {short ? `${short} subject${short === 1 ? ' is' : 's are'} below the required percentage.` : 'No subject is below its required percentage.'}
              </T>
            </Stack>
          </Card>
        ) : (
          <EmptyState icon={UserCheck} title="No subjects yet" body="Add a subject with the classes held so far. After each class, tap Present or Absent." />
        )}
        {list.map((rec) => (
          <SubjectCard key={rec.id} rec={rec} />
        ))}
        {showForm ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Add a subject</T>
              <Form prefix="att-new" submit={addAttendance} onDone={() => setAdding(false)} onCancel={list.length ? () => setAdding(false) : undefined} />
            </Stack>
          </Card>
        ) : (
          <Button title="Add a subject" icon={Plus} variant="secondary" onPress={() => setAdding(true)} testID="att-add" />
        )}
        <T variant="caption" tone="faint">
          The required percentage and how it is counted (per subject or overall, with or without medical leave) are set by your college, so check its rule. Your counts stay on this device and, when you are signed in, in your own account.
        </T>
      </Stack>
    </Screen>
  );
}
