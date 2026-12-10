/** One syllabus: units and topics to tick off, what to study next, and a revision plan from what is left. */
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { Check, CheckCircle2, ChevronDown, ChevronRight, Circle, CircleDot, ClipboardList, Copy, Layers, LifeBuoy, MessageSquare, NotebookPen, Pencil, Plus, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { nextStatus, syllabusExamTopics, syllabusOutline, syllabusProgress, SYLLABUS_LIMITS, TOPIC_STATUS_LABEL, upNext, type SyllabusTopic, type SyllabusUnit, type TopicStatus } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, IconButton, Input, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { addTopic, addUnit, removeSyllabus, removeTopic, removeUnit, renameSyllabus, renameTopic, renameUnit, setTopicStatus, setUnitStatus } from '@/services/syllabus';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { trustTutorQuestion } from '@/services/tutorAsk';
import { MIN_TOUCH, space } from '@/theme/tokens';

const STATUS_ICON: Record<TopicStatus, LucideIcon> = { todo: Circle, learning: CircleDot, done: CheckCircle2 };
const STATUS_TONE = { todo: 'muted', learning: 'warning', done: 'accent' } as const;

/** Runs an edit and shows its plain-language error, if any. Returns whether it worked. */
function attempt(edit: () => void): boolean {
  try {
    edit();
    return true;
  } catch (e) {
    toast(e instanceof Error ? e.message : 'Could not save.', 'error');
    return false;
  }
}

function TopicRow({ syllabusId, syllabusTitle, unitTitle, topic }: { syllabusId: string; syllabusTitle: string; unitTitle: string; topic: SyllabusTopic }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(topic.name);
  const Icon = STATUS_ICON[topic.status];
  const color = topic.status === 'done' ? c.accent : topic.status === 'learning' ? c.warning : c.textMuted;
  const ask = () =>
    router.push({ pathname: '/tutor', params: { q: trustTutorQuestion(`Teach me "${topic.name}" (${unitTitle}, ${syllabusTitle}). Start with the idea in simple words, then one worked example, then one question to check I understood.`) } });
  return (
    <View testID="syllabus-topic" style={{ borderTopWidth: 1, borderTopColor: c.border }}>
      <Row gap={space.xs} style={{ alignItems: 'center' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${topic.name}: ${TOPIC_STATUS_LABEL[topic.status]}. Change to ${TOPIC_STATUS_LABEL[nextStatus(topic.status)]}`}
          onPress={() => attempt(() => setTopicStatus(syllabusId, topic.id))}
          style={{ width: MIN_TOUCH, height: MIN_TOUCH, alignItems: 'center', justifyContent: 'center' }}
          testID="syllabus-topic-status">
          <Icon size={22} color={color} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${topic.name}. ${open ? 'Hide' : 'Show'} actions`}
          accessibilityState={{ expanded: open }}
          onPress={() => setOpen((o) => !o)}
          style={{ flex: 1, minHeight: MIN_TOUCH, justifyContent: 'center', paddingVertical: space.xs }}
          testID="syllabus-topic-name">
          <T style={topic.status === 'done' ? { textDecorationLine: 'line-through' } : undefined} tone={topic.status === 'done' ? 'muted' : 'default'}>
            {topic.name}
          </T>
        </Pressable>
        <T variant="caption" tone={STATUS_TONE[topic.status]} testID="syllabus-topic-label">
          {TOPIC_STATUS_LABEL[topic.status]}
        </T>
      </Row>
      {open && !editing ? (
        <Row wrap gap={space.xs} style={{ paddingBottom: space.sm, paddingLeft: MIN_TOUCH }}>
          <Button title="Ask the tutor" icon={MessageSquare} size="sm" variant="secondary" onPress={ask} accessibilityLabel={`Ask the tutor about ${topic.name}`} testID="syllabus-topic-tutor" />
          <Button
            title="Notes, cards, quiz"
            icon={Layers}
            size="sm"
            variant="secondary"
            onPress={() => router.push({ pathname: '/create', params: { topic: topic.name } })}
            accessibilityLabel={`Notes, cards, quiz on ${topic.name}`}
            testID="syllabus-topic-pack"
          />
          <IconButton
            icon={Pencil}
            label={`Rename ${topic.name}`}
            tone="muted"
            onPress={() => {
              setName(topic.name);
              setEditing(true);
            }}
            testID="syllabus-topic-rename"
          />
          <IconButton
            icon={Trash2}
            label={`Remove ${topic.name}`}
            tone="danger"
            onPress={() => {
              if (attempt(() => removeTopic(syllabusId, topic.id))) toast('Topic removed');
            }}
            testID="syllabus-topic-remove"
          />
        </Row>
      ) : null}
      {editing ? (
        <Stack gap={space.xs} style={{ paddingBottom: space.sm, paddingLeft: MIN_TOUCH }}>
          <Input label="Topic" value={name} onChangeText={setName} maxLength={SYLLABUS_LIMITS.topicMax} testID="syllabus-topic-input" />
          <Row wrap gap={space.sm}>
            <Button
              title="Save"
              icon={Check}
              size="sm"
              onPress={() => {
                if (attempt(() => renameTopic(syllabusId, topic.id, name))) setEditing(false);
              }}
              testID="syllabus-topic-save"
            />
            <Button title="Cancel" size="sm" variant="ghost" onPress={() => setEditing(false)} />
          </Row>
        </Stack>
      ) : null}
    </View>
  );
}

function UnitCard({ syllabusId, syllabusTitle, unit, startOpen }: { syllabusId: string; syllabusTitle: string; unit: SyllabusUnit; startOpen: boolean }) {
  const { c } = useTheme();
  const [open, setOpen] = useState(startOpen);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(unit.title);
  const [newTopic, setNewTopic] = useState('');
  const p = syllabusProgress([unit]);
  const allDone = p.total > 0 && p.done === p.total;
  const del = async () => {
    if (await confirm('Remove this unit?', `"${unit.title}" and its ${unit.topics.length} topic${unit.topics.length === 1 ? '' : 's'} will be removed from this syllabus.`, 'Remove', true)) {
      if (attempt(() => removeUnit(syllabusId, unit.id))) toast('Unit removed');
    }
  };
  const add = () => {
    if (attempt(() => addTopic(syllabusId, unit.id, newTopic))) setNewTopic('');
  };
  return (
    <Card testID="syllabus-unit">
      <Stack gap={space.sm}>
        <Row gap={space.xs} style={{ alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${unit.title}, ${p.done} of ${p.total} topics done. ${open ? 'Hide' : 'Show'} topics`}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((o) => !o)}
            style={{ flex: 1, minHeight: MIN_TOUCH, flexDirection: 'row', alignItems: 'center', gap: space.xs }}
            testID="syllabus-unit-toggle">
            {open ? <ChevronDown size={20} color={c.textMuted} /> : <ChevronRight size={20} color={c.textMuted} />}
            <T variant="h3" style={{ flex: 1 }}>
              {unit.title}
            </T>
          </Pressable>
          {allDone ? <Badge label="Done" tone="accent" /> : null}
        </Row>
        <ProgressBar value={p.total ? p.done / p.total : 0} label={`${unit.title} progress`} />
        <T variant="small" tone="muted" testID="syllabus-unit-progress">
          {p.done} of {p.total} done{p.learning ? ` · ${p.learning} being learnt` : ''}
        </T>
        {open ? (
          <Stack gap={space.sm}>
            <View>
              {unit.topics.map((t) => (
                <TopicRow key={t.id} syllabusId={syllabusId} syllabusTitle={syllabusTitle} unitTitle={unit.title} topic={t} />
              ))}
            </View>
            {editing ? (
              <Stack gap={space.xs}>
                <Input label="Unit name" value={title} onChangeText={setTitle} maxLength={SYLLABUS_LIMITS.titleMax} testID="syllabus-unit-input" />
                <Row wrap gap={space.sm}>
                  <Button
                    title="Save"
                    icon={Check}
                    size="sm"
                    onPress={() => {
                      if (attempt(() => renameUnit(syllabusId, unit.id, title))) setEditing(false);
                    }}
                    testID="syllabus-unit-save"
                  />
                  <Button title="Cancel" size="sm" variant="ghost" onPress={() => setEditing(false)} />
                </Row>
              </Stack>
            ) : (
              <Stack gap={space.xs}>
                <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
                  <View style={{ flex: 1 }}>
                    <Input label="Add a topic" value={newTopic} onChangeText={setNewTopic} onSubmitEditing={add} maxLength={SYLLABUS_LIMITS.topicMax} placeholder="e.g. Deadlock detection" testID="syllabus-unit-add" />
                  </View>
                  <IconButton icon={Plus} label={`Add the topic to ${unit.title}`} tone="accent" onPress={add} testID="syllabus-unit-add-save" />
                </Row>
                <Row wrap gap={space.xs}>
                  <Button
                    title={allDone ? 'Mark all to do' : 'Mark all done'}
                    icon={allDone ? Circle : CheckCircle2}
                    size="sm"
                    variant="secondary"
                    disabled={!p.total}
                    onPress={() => attempt(() => setUnitStatus(syllabusId, unit.id, allDone ? 'todo' : 'done'))}
                    accessibilityLabel={`${allDone ? 'Mark all to do' : 'Mark all done'} in ${unit.title}`}
                    testID="syllabus-unit-done"
                  />
                  <View style={{ flex: 1 }} />
                  <IconButton
                    icon={Pencil}
                    label={`Rename ${unit.title}`}
                    tone="muted"
                    onPress={() => {
                      setTitle(unit.title);
                      setEditing(true);
                    }}
                    testID="syllabus-unit-rename"
                  />
                  <IconButton icon={Trash2} label={`Remove ${unit.title}`} tone="danger" onPress={() => void del()} testID="syllabus-unit-remove" />
                </Row>
              </Stack>
            )}
          </Stack>
        ) : null}
      </Stack>
    </Card>
  );
}

export default function SyllabusDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const rec = useRecord('syllabi', id);
  const [renaming, setRenaming] = useState(false);
  const [title, setTitle] = useState('');
  const [newUnit, setNewUnit] = useState('');

  if (!rec) {
    return (
      <Screen title="Syllabus" back>
        <EmptyState icon={ClipboardList} title="This syllabus was not found" body="It may have been removed on another device." action="All syllabuses" onAction={() => router.replace('/syllabus')} />
      </Screen>
    );
  }

  const p = syllabusProgress(rec.units);
  const next = upNext(rec.units, 5);
  const firstOpen = rec.units.find((u) => u.topics.some((t) => t.status !== 'done'))?.id ?? rec.units[0]?.id;
  const outline = () => syllabusOutline(rec.title, rec.units);

  const plan = () => {
    const topics = syllabusExamTopics(rec.units);
    if (!topics.length) return toast('Every topic is marked done. Nothing is left to plan.');
    router.push({ pathname: '/exam', params: { title: rec.title, topics: JSON.stringify(topics) } });
  };
  const saveNote = () => {
    const note = getState().create('notes', { title: `${rec.title}: syllabus`, body: outline(), subjectId: rec.subjectId ?? null, origin: 'manual', topicName: null, provider: null, source: null });
    toast('Saved to your notes', 'success');
    router.push(`/note/${note.id}`);
  };
  const del = async () => {
    if (await confirm('Delete this syllabus?', `"${rec.title}" and the progress you marked on it will be deleted. Your notes, quizzes and flashcards are not affected.`, 'Delete', true)) {
      removeSyllabus(rec.id);
      toast('Syllabus deleted');
      // Back to the list it was opened from, rather than a second copy of the list.
      if (router.canGoBack()) router.back();
      else router.replace('/syllabus');
    }
  };
  const addNewUnit = () => {
    if (attempt(() => addUnit(rec.id, newUnit))) setNewUnit('');
  };

  return (
    <Screen title={rec.title} subtitle="Tap the circle to move a topic: to do, learning, done" back>
      <Stack gap={space.md}>
        <Card accent>
          <Stack gap={space.sm}>
            {renaming ? (
              <Stack gap={space.xs}>
                <Input label="Name" value={title} onChangeText={setTitle} maxLength={SYLLABUS_LIMITS.titleMax} testID="syllabus-rename-input" />
                <Row wrap gap={space.sm}>
                  <Button
                    title="Save"
                    icon={Check}
                    size="sm"
                    onPress={() => {
                      if (attempt(() => renameSyllabus(rec.id, title))) setRenaming(false);
                    }}
                    testID="syllabus-rename-save"
                  />
                  <Button title="Cancel" size="sm" variant="ghost" onPress={() => setRenaming(false)} />
                </Row>
              </Stack>
            ) : null}
            <Row style={{ alignItems: 'baseline' }}>
              <T variant="h1" testID="syllabus-percent">
                {p.percent}%
              </T>
              <T variant="small" tone="muted" style={{ flex: 1 }} testID="syllabus-progress" accessibilityLiveRegion="polite">
                {p.done} of {p.total} topics done · {p.learning} being learnt · {p.todo} to do
              </T>
            </Row>
            <ProgressBar value={p.total ? p.done / p.total : 0} label={`${rec.title} progress`} />
            <T variant="caption" tone="faint">
              Only topics you mark done count. This is your own checklist, not a measure of how well you know a topic: for that, take a quiz and look at Progress.
            </T>
            <Row wrap gap={space.xs}>
              <Button title="Plan revision for what is left" icon={LifeBuoy} size="sm" onPress={plan} testID="syllabus-plan" />
              <Button
                title="Copy"
                icon={Copy}
                size="sm"
                variant="secondary"
                onPress={async () => {
                  await Clipboard.setStringAsync(outline());
                  toast('Checklist copied');
                }}
                accessibilityLabel="Copy the checklist as text"
                testID="syllabus-copy"
              />
              <Button title="Save as note" icon={NotebookPen} size="sm" variant="secondary" onPress={saveNote} testID="syllabus-note" />
              <View style={{ flex: 1 }} />
              <IconButton
                icon={Pencil}
                label="Rename this syllabus"
                tone="muted"
                onPress={() => {
                  setTitle(rec.title);
                  setRenaming(true);
                }}
                testID="syllabus-rename"
              />
              <IconButton icon={Trash2} label="Delete this syllabus" tone="danger" onPress={() => void del()} testID="syllabus-delete" />
            </Row>
          </Stack>
        </Card>

        {next.length ? (
          <Card testID="syllabus-upnext">
            <Stack gap={space.xs}>
              <T variant="h3">Up next</T>
              <T variant="caption" tone="muted">
                Topics you are learning come first, then the next ones in syllabus order.
              </T>
              {next.map((n) => (
                <Row key={n.topic.id} gap={space.sm} style={{ alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong" testID="syllabus-upnext-topic">
                      {n.topic.name}
                    </T>
                    <T variant="caption" tone="muted">
                      {n.unit} · {TOPIC_STATUS_LABEL[n.topic.status]}
                    </T>
                  </View>
                  <IconButton
                    icon={MessageSquare}
                    label={`Ask the tutor about ${n.topic.name}`}
                    tone="accent"
                    onPress={() => router.push({ pathname: '/tutor', params: { q: trustTutorQuestion(`Teach me "${n.topic.name}" (${n.unit}, ${rec.title}). Start with the idea in simple words, then one worked example, then one question to check I understood.`) } })}
                    testID="syllabus-upnext-tutor"
                  />
                </Row>
              ))}
            </Stack>
          </Card>
        ) : p.total ? (
          <Card testID="syllabus-alldone">
            <T variant="bodyStrong">Every topic is marked done.</T>
            <T variant="small" tone="muted">
              A good next step is a mock test or a quiz on the units you finished first, to see what stayed.
            </T>
          </Card>
        ) : null}

        <SectionHeader title={`Units (${rec.units.length})`} />
        {rec.units.map((u) => (
          <UnitCard key={u.id} syllabusId={rec.id} syllabusTitle={rec.title} unit={u} startOpen={u.id === firstOpen || rec.units.length <= 3} />
        ))}
        <Card>
          <Row gap={space.sm} style={{ alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <Input label="Add a unit" value={newUnit} onChangeText={setNewUnit} onSubmitEditing={addNewUnit} maxLength={SYLLABUS_LIMITS.titleMax} placeholder="e.g. Unit 6: File systems" testID="syllabus-add-unit" />
            </View>
            <IconButton icon={Plus} label="Add the unit" tone="accent" onPress={addNewUnit} testID="syllabus-add-unit-save" />
          </Row>
        </Card>
        <T variant="caption" tone="faint">
          The units and topics were read from your text by fixed rules, not by AI, so check them against your syllabus and fix anything that was split wrongly.
        </T>
      </Stack>
    </Screen>
  );
}
