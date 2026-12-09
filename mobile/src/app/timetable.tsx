/** Weekly class timetable: what is next, the classes on a day with one-tap attendance, and the week. */
import { router } from 'expo-router';
import { CalendarClock, Check, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, UserCheck } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import {
  addDaysToKey,
  attendanceStatus,
  classTime,
  clockField,
  dayOfDateKey,
  describeNext,
  durationLabel,
  findClash,
  nextClass,
  SLOT_KIND_LABEL,
  SLOT_KINDS,
  slotsOn,
  TIMETABLE_LIMITS,
  WEEKDAYS,
  WEEKDAYS_SHORT,
  weekSummary,
  type ClassMark,
  type SlotKind,
} from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useClock } from '@/hooks/useClock';
import { useCollection } from '@/hooks/useCollection';
import { addSlot, attendanceFor, editSlot, MARK_BACK_DAYS, markSlot, readSlot, removeSlot, subjectSuggestions, type SlotInput } from '@/services/timetable';
import { space } from '@/theme/tokens';
import type { AttendanceRec, TimetableRec } from '@/types/models';
import { shortDate } from '@/utils/format';

const MARKS: { value: ClassMark; label: string }[] = [
  { value: 'present', label: 'Present' },
  { value: 'absent', label: 'Absent' },
  { value: 'cancelled', label: 'Cancelled' },
];

const timeRange = (s: { start: number; end: number }) => `${classTime(s.start)} to ${classTime(s.end)}`;

function SlotForm({ initial, day, startHint, onSaved, onCancel, prefix }: { initial?: TimetableRec; day: number; startHint?: string; onSaved: (endField: string, day: number) => void; onCancel?: () => void; prefix: string }) {
  const [chosenDay, setChosenDay] = useState(initial?.day ?? day);
  const [subject, setSubject] = useState(initial?.subject ?? '');
  const [start, setStart] = useState(initial ? clockField(initial.start) : (startHint ?? ''));
  const [end, setEnd] = useState(initial ? clockField(initial.end) : '');
  const [room, setRoom] = useState(initial?.room ?? '');
  const [kind, setKind] = useState<SlotKind>(initial?.kind ?? 'lecture');
  const [error, setError] = useState<string | null>(null);
  const [suggestions] = useState(() => subjectSuggestions());

  const input: SlotInput = { day: chosenDay, start, end, subject, room, kind };
  let preview: string | null = null;
  if (start.trim() && end.trim()) {
    try {
      const r = readSlot({ ...input, subject: subject.trim() || 'Class' });
      preview = `${WEEKDAYS[r.day]}, ${timeRange(r)} (${durationLabel(r.end - r.start)})`;
    } catch {
      preview = null;
    }
  }

  const save = () => {
    try {
      const { rec, clash } = initial ? editSlot(initial.id, input) : addSlot(input);
      setError(null);
      toast(clash ? `Saved. It overlaps with ${clash.subject} (${timeRange(clash)}).` : initial ? 'Class saved' : 'Class added', clash ? 'info' : 'success');
      if (!initial) {
        setSubject('');
        setRoom('');
        setStart(clockField(rec.end));
        setEnd('');
      }
      onSaved(clockField(rec.end), rec.day);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save the class.');
    }
  };

  return (
    <Stack gap={space.sm}>
      <Stack gap={space.xs}>
        <T variant="smallStrong">Day</T>
        <Row wrap gap={space.xs}>
          {WEEKDAYS.map((name, i) => (
            <Chip key={name} label={WEEKDAYS_SHORT[i]!} selected={chosenDay === i} onPress={() => setChosenDay(i)} testID={`${prefix}-day-${i}`} />
          ))}
        </Row>
      </Stack>
      <Input label="Subject" value={subject} onChangeText={setSubject} placeholder="e.g. Operating Systems" maxLength={TIMETABLE_LIMITS.subjectMax} testID={`${prefix}-subject`} />
      {!initial && suggestions.length ? (
        <Row wrap gap={space.xs}>
          {suggestions.map((name) => (
            <Chip key={name} label={name} selected={subject.trim().toLowerCase() === name.toLowerCase()} onPress={() => setSubject(name)} testID={`${prefix}-suggestion`} />
          ))}
        </Row>
      ) : null}
      <Row wrap gap={space.sm}>
        <View style={{ flex: 1, minWidth: 120 }}>
          <Input label="Starts" value={start} onChangeText={setStart} placeholder="9:30" maxLength={10} autoCapitalize="none" testID={`${prefix}-start`} />
        </View>
        <View style={{ flex: 1, minWidth: 120 }}>
          <Input label="Ends" value={end} onChangeText={setEnd} placeholder="10:20" maxLength={10} autoCapitalize="none" testID={`${prefix}-end`} />
        </View>
        <View style={{ flex: 1, minWidth: 120 }}>
          <Input label="Room (optional)" value={room} onChangeText={setRoom} placeholder="e.g. B-204" maxLength={TIMETABLE_LIMITS.roomMax} testID={`${prefix}-room`} />
        </View>
      </Row>
      <T variant="caption" tone="faint">
        Type times like 9:30, 2:15 pm or 14:15. A time from 1:00 to 6:59 without am or pm is taken as the afternoon.
      </T>
      <Row wrap gap={space.xs}>
        {SLOT_KINDS.map((k) => (
          <Chip key={k} label={SLOT_KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} testID={`${prefix}-kind-${k}`} />
        ))}
      </Row>
      {preview ? (
        <T variant="small" tone="muted" testID={`${prefix}-preview`} accessibilityLiveRegion="polite">
          {preview}
        </T>
      ) : null}
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert" testID={`${prefix}-error`}>
          {error}
        </T>
      ) : null}
      <Row wrap gap={space.sm}>
        <Button title={initial ? 'Save changes' : 'Add class'} icon={initial ? Check : Plus} onPress={save} testID={`${prefix}-save`} />
        {onCancel ? <Button title="Cancel" variant="ghost" onPress={onCancel} testID={`${prefix}-cancel`} /> : null}
      </Row>
    </Stack>
  );
}

function DayClass({ slot, dateKey, attendance, today }: { slot: TimetableRec; dateKey: string; attendance: AttendanceRec[]; today: string }) {
  const mark = slot.marks?.[dateKey] ?? null;
  const record = attendanceFor(slot, attendance);
  const status = record && record.total ? attendanceStatus(record.attended, record.total, record.target) : null;
  const set = (value: ClassMark) => {
    try {
      markSlot(slot.id, dateKey, mark === value ? null : value, today);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not mark the class.', 'error');
    }
  };
  return (
    <Card testID="tt-class">
      <Stack gap={space.xs}>
        <Row>
          <T variant="h3" style={{ flex: 1 }} testID="tt-class-subject">
            {slot.subject}
          </T>
          <Badge label={SLOT_KIND_LABEL[slot.kind]} tone="secondary" />
        </Row>
        <T variant="small" tone="muted">
          {timeRange(slot)}
          {slot.room ? ` · ${slot.room}` : ''}
        </T>
        <Row wrap gap={space.xs}>
          {MARKS.map((m) => (
            <Chip key={m.value} label={m.label} selected={mark === m.value} onPress={() => set(m.value)} testID={`tt-mark-${m.value}`} />
          ))}
        </Row>
        <T variant="caption" tone={status && (status.status === 'short' || status.status === 'unreachable') ? 'danger' : 'muted'} testID="tt-class-attendance" accessibilityLiveRegion="polite">
          {mark === 'cancelled'
            ? 'Cancelled: not counted as a class held.'
            : status
              ? `Attendance in ${record!.name}: ${status.percent}% (${record!.attended} of ${record!.total}, need ${record!.target}%).`
              : 'Not marked yet. Tap Present or Absent to start counting attendance for this subject.'}
        </T>
      </Stack>
    </Card>
  );
}

function WeekRow({ slot, all }: { slot: TimetableRec; all: TimetableRec[] }) {
  const [editing, setEditing] = useState(false);
  const clash = findClash(all, slot, slot.id);
  const del = async () => {
    if (await confirm('Remove this class?', `${slot.subject} on ${WEEKDAYS[slot.day]} at ${classTime(slot.start)} will be removed from your timetable. The attendance already counted stays in the Attendance tracker.`, 'Remove', true)) {
      removeSlot(slot.id);
      toast('Class removed');
    }
  };
  if (editing) {
    return (
      <Card testID="tt-slot">
        <SlotForm initial={slot} day={slot.day} prefix="tt-edit" onSaved={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </Card>
    );
  }
  return (
    <Card testID="tt-slot">
      <Row gap={space.sm} style={{ alignItems: 'center' }}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="bodyStrong" testID="tt-slot-subject">
            {slot.subject}
          </T>
          <T variant="small" tone="muted" testID="tt-slot-time">
            {timeRange(slot)} · {SLOT_KIND_LABEL[slot.kind]}
            {slot.room ? ` · ${slot.room}` : ''}
          </T>
          {clash ? (
            <T variant="caption" tone="warning" testID="tt-slot-clash">
              Overlaps with {clash.subject} ({timeRange(clash)})
            </T>
          ) : null}
        </View>
        <IconButton icon={Pencil} label={`Edit ${slot.subject} on ${WEEKDAYS[slot.day]} at ${classTime(slot.start)}`} tone="muted" onPress={() => setEditing(true)} testID="tt-slot-edit" />
        <IconButton icon={Trash2} label={`Remove ${slot.subject} on ${WEEKDAYS[slot.day]} at ${classTime(slot.start)}`} tone="danger" onPress={() => void del()} testID="tt-slot-remove" />
      </Row>
    </Card>
  );
}

export default function Timetable() {
  const clock = useClock();
  const slots = useCollection('timetable');
  const attendance = useCollection('attendance');
  /** Days back from today that the "classes on" list is showing. */
  const [back, setBack] = useState(0);
  const [adding, setAdding] = useState(false);
  const [formDay, setFormDay] = useState<number | null>(null);
  const [startHint, setStartHint] = useState('');

  const dateKey = addDaysToKey(clock.today, -back);
  const day = dayOfDateKey(dateKey);
  const onDay = slotsOn(slots, day) as TimetableRec[];
  const next = nextClass(slots, clock.day, clock.minutes);
  const week = weekSummary(slots);
  const showForm = adding || !slots.length;
  const dateLabel = back === 0 ? `Today, ${WEEKDAYS[day]}` : back === 1 ? `Yesterday, ${WEEKDAYS[day]}` : `${WEEKDAYS[day]}, ${shortDate(dateKey)}`;

  return (
    <Screen title="Timetable" subtitle="Your weekly classes, with one tap to mark attendance" back>
      <Stack gap={space.md}>
        {slots.length ? (
          <>
            {next ? (
              <Card accent testID="tt-next">
                <Stack gap={space.xs}>
                  <T variant="caption" tone="muted">
                    {next.ongoing ? 'Class going on' : 'Next class'}
                  </T>
                  <T variant="h2" testID="tt-next-subject">
                    {next.slot.subject}
                  </T>
                  <T variant="small" tone="muted" testID="tt-next-when">
                    {describeNext(next, clock.day)}
                    {next.slot.room ? ` · ${next.slot.room}` : ''} · {SLOT_KIND_LABEL[next.slot.kind]}
                  </T>
                </Stack>
              </Card>
            ) : null}

            <Row style={{ alignItems: 'center' }}>
              <IconButton icon={ChevronLeft} label="Previous day" disabled={back >= MARK_BACK_DAYS} onPress={() => setBack((b) => Math.min(MARK_BACK_DAYS, b + 1))} testID="tt-day-back" />
              <T variant="h3" style={{ flex: 1, textAlign: 'center' }} accessibilityRole="header" accessibilityLiveRegion="polite" testID="tt-day-label">
                {dateLabel}
              </T>
              <IconButton icon={ChevronRight} label="Next day" disabled={back === 0} onPress={() => setBack((b) => Math.max(0, b - 1))} testID="tt-day-forward" />
            </Row>
            {onDay.length ? (
              onDay.map((s) => <DayClass key={s.id} slot={s} dateKey={dateKey} attendance={attendance} today={clock.today} />)
            ) : (
              <Card testID="tt-day-empty">
                <T tone="muted">No classes on {WEEKDAYS[day]}.</T>
              </Card>
            )}
            <Row wrap gap={space.sm}>
              <Button title="Open the Attendance tracker" icon={UserCheck} size="sm" variant="secondary" onPress={() => router.push('/attendance')} testID="tt-open-attendance" />
              {back > 0 ? <Button title="Back to today" size="sm" variant="ghost" onPress={() => setBack(0)} testID="tt-day-today" /> : null}
            </Row>

            <SectionHeader title="Your week" />
            <T variant="small" tone="muted" testID="tt-week-summary">
              {week.classes} class{week.classes === 1 ? '' : 'es'} a week · {durationLabel(week.minutes)} · {week.days} day{week.days === 1 ? '' : 's'}
            </T>
            {WEEKDAYS.map((name, i) => {
              const list = slotsOn(slots, i) as TimetableRec[];
              if (!list.length) return null;
              return (
                <Stack key={name} gap={space.xs}>
                  <T variant="smallStrong" accessibilityRole="header" testID="tt-week-day">
                    {name}
                  </T>
                  {list.map((s) => (
                    <WeekRow key={s.id} slot={s} all={slots} />
                  ))}
                </Stack>
              );
            })}
          </>
        ) : (
          <EmptyState icon={CalendarClock} title="No classes yet" body="Add your classes once. Learnivo shows what is next and lets you mark each class present or absent in one tap." />
        )}

        {showForm ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Add a class</T>
              <SlotForm
                key={`${formDay ?? clock.day}-${startHint}`}
                day={formDay ?? clock.day}
                startHint={startHint}
                prefix="tt-new"
                onSaved={(endField, savedDay) => {
                  // Keep the form open for the next class of the day, starting when this one ends.
                  setAdding(true);
                  setStartHint(endField);
                  setFormDay(savedDay);
                }}
                onCancel={slots.length ? () => setAdding(false) : undefined}
              />
            </Stack>
          </Card>
        ) : (
          <Button title="Add a class" icon={Plus} variant="secondary" onPress={() => setAdding(true)} testID="tt-add" />
        )}
        <T variant="caption" tone="faint">
          Marking a class updates the Attendance tracker for the subject of the same name, once per class and date, and a class can be marked up to {MARK_BACK_DAYS} days back. Name a lab differently (for example “OS Lab”) if your college counts it separately. Everything here is worked out on your device, with no AI.
        </T>
      </Stack>
    </Screen>
  );
}
