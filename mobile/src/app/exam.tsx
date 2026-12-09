import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, CalendarPlus, LifeBuoy, Plus, Save, Timer, Trash2, X } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { addDaysToKey, isValidDateKey, planExam, type ExamTopicInput } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { useToday } from '@/hooks/useToday';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import type { ExamPlan } from '@/types/models';
import { minutesLabel, shortDate } from '@/utils/format';

type Draft = { id?: string; title: string; examDate: string; dailyMinutes: string; topics: ExamTopicInput[] };

const CONF_LABEL = ['', 'Lost', 'Shaky', 'Okay', 'Good', 'Confident'];

export default function ExamRescue() {
  const { c } = useTheme();
  const today = useToday();
  const defaultDaily = useDb((s) => s.profile.dailyMinutes);
  const plans = useCollection('exams', { sort: (a, b) => a.examDate.localeCompare(b.examDate) });
  // Opened from the past-paper analyser: start a new plan with those topics.
  const params = useLocalSearchParams<{ title?: string; topics?: string }>();
  const [draft, setDraft] = useState<Draft | null>(() => {
    if (!params.topics) return null;
    try {
      const list = (JSON.parse(params.topics) as ExamTopicInput[]).filter((t) => typeof t?.name === 'string' && t.name.trim()).slice(0, 20);
      if (!list.length) return null;
      const topics = list.map((t) => ({ name: t.name.trim().slice(0, 80), priority: ([1, 2, 3].includes(t.priority) ? t.priority : 2) as 1 | 2 | 3, confidence: ([1, 2, 3, 4, 5].includes(t.confidence) ? t.confidence : 3) as ExamTopicInput['confidence'] }));
      return { title: (params.title ?? '').slice(0, 80), examDate: addDaysToKey(today, 14), dailyMinutes: String(defaultDaily), topics };
    } catch {
      return null;
    }
  });
  const [newTopic, setNewTopic] = useState('');
  const [viewId, setViewId] = useState<string | null>(null);

  const viewing = plans.find((p) => p.id === viewId) ?? null;
  const active: Draft | null = draft ?? (viewing ? { ...viewing, dailyMinutes: String(viewing.dailyMinutes) } : null);

  // Cheap, deterministic — recomputed on every edit so the plan updates live.
  const result = active && isValidDateKey(active.examDate) ? planExam({ todayKey: today, examDate: active.examDate, dailyMinutes: Number(active.dailyMinutes) || 0, topics: active.topics }) : null;

  const startNew = () => {
    setViewId(null);
    setDraft({ title: '', examDate: addDaysToKey(today, 14), dailyMinutes: String(defaultDaily), topics: [] });
  };

  const save = () => {
    if (!draft) return;
    if (draft.title.trim().length < 2) return toast('Name the exam', 'error');
    if (!isValidDateKey(draft.examDate) || draft.examDate <= today) return toast('Exam date must be a future date (YYYY-MM-DD)', 'error');
    if (!draft.topics.length) return toast('Add at least one topic', 'error');
    const rec = { title: draft.title.trim(), examDate: draft.examDate, dailyMinutes: Math.min(720, Math.max(15, Number(draft.dailyMinutes) || 60)), topics: draft.topics, subjectId: null };
    let id = draft.id;
    if (id) getState().update('exams', id, rec);
    else id = getState().create('exams', rec).id;
    setDraft(null);
    setViewId(id);
    toast('Exam plan saved', 'success');
  };

  const addToPlanner = (plan: ExamPlan) => {
    if (!result) return;
    const s = getState();
    const existing = new Set(Object.values(s.data.tasks).filter((t) => !t.deletedAt).map((t) => `${t.due}|${t.title}`));
    let added = 0;
    for (const day of result.days.slice(0, 14)) {
      for (const b of day.blocks) {
        const title = b.kind === 'mock' ? `${plan.title}: timed practice` : `${plan.title}: ${b.kind === 'learn' ? 'learn' : 'revise'} ${b.title}`;
        if (existing.has(`${day.date}|${title}`)) continue;
        s.create('tasks', { title, due: day.date, dueTime: null, estMinutes: b.minutes, priority: 3, done: false, kind: 'revision', subjectId: plan.subjectId ?? null, reminderId: null });
        added++;
      }
    }
    toast(added ? `${added} study blocks added to your planner (next 14 days)` : 'Already in your planner', 'success');
  };

  const updateTopic = (i: number, patch: Partial<ExamTopicInput>) => setDraft((d) => (d ? { ...d, topics: d.topics.map((t, j) => (j === i ? { ...t, ...patch } : t)) } : d));

  return (
    <Screen title="Exam Rescue" subtitle="A realistic plan — not a promise of marks" back right={!draft ? <Button title="New" icon={Plus} size="sm" onPress={startNew} testID="new-exam" /> : null}>
      {!draft && !viewing ? (
        plans.length ? (
          <Stack gap={space.sm}>
            {plans.map((p) => (
              <Card key={p.id} onPress={() => setViewId(p.id)} label={`Open plan ${p.title}`}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="h3">{p.title}</T>
                  <Badge label={p.examDate < today ? 'Past' : `${shortDate(p.examDate)}`} tone={p.examDate < today ? 'muted' : 'warning'} />
                </Row>
                <T variant="small" tone="muted">
                  {p.topics.length} topics · {minutesLabel(p.dailyMinutes)}/day
                </T>
              </Card>
            ))}
          </Stack>
        ) : (
          <EmptyState icon={LifeBuoy} title="Exam coming up?" body="Enter the date, the topics and how much time you have each day. Learnivo splits it into learn, revise and practice blocks — and tells you honestly if it doesn’t fit." action="Build a plan" onAction={startNew} />
        )
      ) : null}

      {draft ? (
        <Stack>
          <Input label="Exam" value={draft.title} onChangeText={(title) => setDraft({ ...draft, title })} placeholder="e.g. Operating Systems — End-sem" testID="exam-title" />
          <Row gap={space.md}>
            <View style={{ flex: 1 }}>
              <Input label="Exam date" value={draft.examDate} onChangeText={(examDate) => setDraft({ ...draft, examDate })} placeholder="YYYY-MM-DD" autoCapitalize="none" />
            </View>
            <View style={{ flex: 1 }}>
              <Input label="Minutes per day" value={draft.dailyMinutes} onChangeText={(v) => setDraft({ ...draft, dailyMinutes: v.replace(/[^0-9]/g, '') })} keyboardType="number-pad" />
            </View>
          </Row>
          <SectionHeader title="Topics" />
          {draft.topics.map((t, i) => (
            <Card key={i}>
              <Row>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {t.name}
                </T>
                <IconButton icon={X} label={`Remove ${t.name}`} size={18} onPress={() => setDraft({ ...draft, topics: draft.topics.filter((_, j) => j !== i) })} />
              </Row>
              <Row wrap>
                <T variant="caption" tone="faint">
                  Priority
                </T>
                {([1, 2, 3] as const).map((p) => (
                  <Chip key={p} label={['', 'Low', 'Med', 'High'][p]!} selected={t.priority === p} onPress={() => updateTopic(i, { priority: p })} />
                ))}
              </Row>
              <Row wrap>
                <T variant="caption" tone="faint">
                  Confidence
                </T>
                {([1, 2, 3, 4, 5] as const).map((v) => (
                  <Chip key={v} label={CONF_LABEL[v]!} selected={t.confidence === v} onPress={() => updateTopic(i, { confidence: v })} />
                ))}
              </Row>
            </Card>
          ))}
          <Row>
            <View style={{ flex: 1 }}>
              <Input
                value={newTopic}
                onChangeText={setNewTopic}
                placeholder="Add a topic, e.g. Deadlocks"
                onSubmitEditing={() => {
                  if (newTopic.trim()) {
                    setDraft({ ...draft, topics: [...draft.topics, { name: newTopic.trim(), priority: 2, confidence: 3 }] });
                    setNewTopic('');
                  }
                }}
                testID="exam-topic"
              />
            </View>
            <Button
              title="Add"
              size="sm"
              variant="secondary"
              onPress={() => {
                if (!newTopic.trim()) return;
                setDraft({ ...draft, topics: [...draft.topics, { name: newTopic.trim(), priority: 2, confidence: 3 }] });
                setNewTopic('');
              }}
              testID="exam-add-topic"
            />
          </Row>
          <Row>
            <Button title="Save plan" icon={Save} onPress={save} style={{ flex: 1 }} testID="save-exam" />
            <Button title="Cancel" variant="ghost" onPress={() => setDraft(null)} />
          </Row>
        </Stack>
      ) : null}

      {viewing && !draft ? (
        <Stack>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="h2">{viewing.title}</T>
              <T variant="small" tone="muted">
                Exam {shortDate(viewing.examDate)} · {minutesLabel(viewing.dailyMinutes)}/day · {viewing.topics.length} topics
              </T>
            </View>
          </Row>
          <Row wrap>
            <Button title="Edit" size="sm" variant="secondary" onPress={() => setDraft({ ...viewing, dailyMinutes: String(viewing.dailyMinutes) })} />
            <Button title="Add to planner" icon={CalendarPlus} size="sm" onPress={() => addToPlanner(viewing)} disabled={!result?.days.length} />
            <Button title="Timed mock" icon={Timer} size="sm" variant="secondary" onPress={() => router.push('/mock')} />
            <Button title="All plans" size="sm" variant="ghost" onPress={() => setViewId(null)} />
            <Button
              title="Delete"
              icon={Trash2}
              size="sm"
              variant="ghost"
              onPress={async () => {
                if (await confirm('Delete exam plan?', viewing.title, 'Delete', true)) {
                  getState().remove('exams', viewing.id);
                  setViewId(null);
                }
              }}
            />
          </Row>
        </Stack>
      ) : null}

      {active && result ? (
        <Stack>
          <Card style={{ borderColor: result.feasible ? c.accent : c.warning }}>
            <Row>
              {result.feasible ? <LifeBuoy size={20} color={c.accent} /> : <AlertTriangle size={20} color={c.warning} />}
              <T variant="h3" style={{ flex: 1 }}>
                {result.daysAvailable <= 0 ? 'Pick a future exam date' : result.feasible ? 'This plan fits your time' : 'This doesn’t fit yet'}
              </T>
            </Row>
            {result.daysAvailable > 0 ? (
              <T variant="small" tone="muted">
                Needs about {minutesLabel(result.requiredMinutes)} · you have {minutesLabel(result.availableMinutes)} over {result.daysAvailable} day{result.daysAvailable === 1 ? '' : 's'}.
              </T>
            ) : null}
            {result.warnings.map((w, i) => (
              <T key={i} variant="small" tone="warning">
                {w}
              </T>
            ))}
            {result.droppedTopics.length ? (
              <T variant="small" tone="warning">
                Not scheduled: {result.droppedTopics.join(', ')}
              </T>
            ) : null}
            <T variant="caption" tone="faint">
              Estimates: 90 min per topic adjusted by your confidence, plus 30% for revision. Adjust confidence and priorities to reshape the plan.
            </T>
          </Card>
          {result.days.slice(0, 30).map((d) =>
            d.blocks.length ? (
              <Card key={d.date}>
                <Row style={{ justifyContent: 'space-between' }}>
                  <T variant="bodyStrong">{d.date === today ? 'Today' : shortDate(d.date)}</T>
                  <T variant="caption" tone="faint">
                    {minutesLabel(d.minutes)}
                  </T>
                </Row>
                {d.blocks.map((b, i) => (
                  <Row key={i}>
                    <Badge label={b.kind === 'learn' ? 'Learn' : b.kind === 'revise' ? 'Revise' : 'Practice'} tone={b.kind === 'learn' ? 'accent' : b.kind === 'revise' ? 'secondary' : 'warning'} />
                    <T variant="small" style={{ flex: 1 }} numberOfLines={1}>
                      {b.title}
                    </T>
                    <T variant="caption" tone="faint">
                      {minutesLabel(b.minutes)}
                    </T>
                  </Row>
                ))}
              </Card>
            ) : null,
          )}
          {viewing ? <Button title="Open planner" variant="ghost" onPress={() => router.push('/planner')} /> : null}
        </Stack>
      ) : null}
    </Screen>
  );
}
