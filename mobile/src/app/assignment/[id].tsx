import { router, useLocalSearchParams } from 'expo-router';
import { CalendarPlus, Check, Download, FileSearch, ListTree, MessageSquareText, Square, SquareCheck, Trash2, Wand2, X } from 'lucide-react-native';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { draftChecks, rubricTotal } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Input, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast, xpToast } from '@/components/ui/feedback';
import { useRecord } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { addAssignmentToPlanner, assignmentPlanMarkdown, draftHash, planAssignment, reviewDraft, saveDraft, SELF_CHECKS } from '@/services/assignment';
import { subjectName } from '@/services/learning';
import { getState } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import type { AssignmentRec } from '@/types/models';
import { exportTextFile, safeFileName } from '@/utils/exportFile';
import { shortDate } from '@/utils/format';

type Tab = 'brief' | 'plan' | 'draft' | 'feedback';
const MIN_FEEDBACK_CHARS = 50;

export default function AssignmentScreen() {
  const { id, tab: tabParam } = useLocalSearchParams<{ id: string; tab?: Tab }>();
  const a = useRecord('assignments', id);
  const [tab, setTab] = useState<Tab>(tabParam ?? 'brief');
  const [busy, setBusy] = useState<null | 'plan' | 'feedback'>(null);
  const ctrl = useRef<AbortController | null>(null);

  useEffect(() => () => ctrl.current?.abort(), []);

  if (!a || a.deletedAt) {
    return (
      <Screen title="Assignment" back>
        <EmptyState icon={FileSearch} title="Assignment not found" body="It may have been deleted on this or another device." action="All assignments" onAction={() => router.replace('/assignment')} />
      </Screen>
    );
  }

  const run = async (kind: 'plan' | 'feedback') => {
    ctrl.current = new AbortController();
    setBusy(kind);
    try {
      if (kind === 'plan') {
        const r = await planAssignment(a.id, ctrl.current.signal);
        toast(r.message, r.status === 'ai' ? 'success' : 'info');
      } else {
        const r = await reviewDraft(a.id, ctrl.current.signal);
        toast(`Feedback from ${r.provider}`, 'success');
        if (r.xp) xpToast(r.xp, 'Assignment feedback');
      }
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) toast(e instanceof Error ? e.message : 'Something went wrong', 'error');
    } finally {
      setBusy(null);
      ctrl.current = null;
    }
  };

  return (
    <Screen title={a.title} subtitle={[subjectName(a.subjectId), a.due ? `due ${shortDate(a.due)}` : null].filter(Boolean).join(' · ') || undefined} back>
      <Segmented
        value={tab}
        onChange={setTab}
        options={[
          { value: 'brief', label: 'Brief' },
          { value: 'plan', label: 'Plan' },
          { value: 'draft', label: 'Draft' },
          { value: 'feedback', label: 'Feedback' },
        ]}
      />
      {busy ? (
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <T variant="small" accessibilityLiveRegion="polite">
              {busy === 'plan' ? 'Making a plan…' : 'Reading your draft against the marking scheme…'}
            </T>
            <Button title="Cancel" icon={X} variant="ghost" size="sm" onPress={() => ctrl.current?.abort()} />
          </Row>
        </Card>
      ) : null}
      {tab === 'brief' ? <BriefTab a={a} /> : null}
      {tab === 'plan' ? <PlanTab a={a} busy={!!busy} onPlan={() => run('plan')} /> : null}
      {tab === 'draft' ? <DraftTab a={a} onFeedback={() => setTab('feedback')} /> : null}
      {tab === 'feedback' ? <FeedbackTab a={a} busy={!!busy} onReview={() => run('feedback')} onDraft={() => setTab('draft')} /> : null}
    </Screen>
  );
}

function BriefTab({ a }: { a: AssignmentRec }) {
  const addToPlanner = () => {
    try {
      const r = addAssignmentToPlanner(a.id);
      toast(r.created ? 'Deadline added to your planner' : 'Already in your planner', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not add to planner', 'error');
    }
  };
  return (
    <Stack>
      <Card>
        <T variant="smallStrong">Brief</T>
        <T selectable>{a.brief}</T>
        {a.wordTarget ? (
          <T variant="small" tone="muted">
            Length: about {a.wordTarget} words
          </T>
        ) : null}
      </Card>
      <SectionHeader title={`Marking scheme · ${rubricTotal(a.rubric)} marks`} />
      {a.rubricSource === 'general' ? (
        <T variant="small" tone="faint">
          General rubric — you didn’t add a marking scheme, so feedback uses these common criteria. Your teacher’s scheme may differ.
        </T>
      ) : null}
      <Stack gap={space.sm}>
        {a.rubric.map((r) => (
          <Card key={r.id}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <T variant="bodyStrong" style={{ flex: 1 }}>
                {r.name}
              </T>
              <Badge label={`${r.maxMarks} marks`} tone="secondary" />
            </Row>
            {r.description ? (
              <T variant="small" tone="muted">
                {r.description}
              </T>
            ) : null}
          </Card>
        ))}
      </Stack>
      <Row wrap>
        {a.due ? <Button title="Add deadline to planner" icon={CalendarPlus} variant="secondary" onPress={addToPlanner} testID="assignment-planner" /> : null}
        <Button
          title="Delete"
          icon={Trash2}
          variant="danger"
          onPress={async () => {
            if (await confirm('Delete assignment?', `“${a.title}”, its plan, draft and feedback will be deleted.`, 'Delete', true)) {
              getState().remove('assignments', a.id);
              router.back();
            }
          }}
        />
      </Row>
    </Stack>
  );
}

function PlanTab({ a, busy, onPlan }: { a: AssignmentRec; busy: boolean; onPlan: () => void }) {
  const exportPlan = async () => {
    try {
      await exportTextFile(safeFileName(`${a.title}-plan`, 'md'), `${assignmentPlanMarkdown(a)}\n`, 'text/markdown');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Export failed', 'error');
    }
  };
  const plannedWords = a.outline.reduce((s, o) => s + (o.words ?? 0), 0);
  return (
    <Stack>
      <Button title={a.outline.length ? 'Make a new plan' : 'Make a plan'} icon={Wand2} onPress={onPlan} loading={busy} disabled={busy} testID="assignment-plan" />
      <T variant="caption" tone="faint">
        Uses one AI request: an outline with guiding questions, research questions and search terms. Without AI, you get an outline template built from your marking scheme.
      </T>
      {a.outline.length ? (
        <>
          <Row style={{ justifyContent: 'space-between' }} wrap>
            <SectionHeader title="Outline" />
            {a.planOrigin === 'ai' ? <Badge label={`AI · ${a.planProvider ?? ''}`.trim()} /> : <Badge label="Template · not AI" tone="muted" />}
          </Row>
          {plannedWords && a.wordTarget ? (
            <T variant="small" tone="muted">
              Sections add up to about {plannedWords} of {a.wordTarget} words.
            </T>
          ) : null}
          <Stack gap={space.sm}>
            {a.outline.map((o, i) => (
              <Card key={o.id}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <T variant="bodyStrong" style={{ flex: 1 }}>
                    {i + 1}. {o.heading}
                  </T>
                  {o.words ? <Badge label={`~${o.words} words`} tone="muted" /> : null}
                </Row>
                <T variant="small" tone="muted">
                  {o.purpose}
                </T>
                {o.points.map((p, j) => (
                  <T key={j} variant="small">
                    • {p}
                  </T>
                ))}
              </Card>
            ))}
          </Stack>
          {a.plan ? (
            <>
              <PlanList title="Research questions" items={a.plan.researchQuestions} />
              <PlanList title="Search terms" items={a.plan.searchTerms} hint="Try these in your library catalogue or Google Scholar." />
              <PlanList title="Kinds of sources to look for" items={a.plan.sourceTypes} />
              <PlanList title="Watch out for" items={a.plan.pitfalls} />
            </>
          ) : null}
          <Card>
            <T variant="small" tone="muted">
              Learnivo doesn’t suggest specific books, papers or links, because AI can invent them. Find real sources, read them, and cite what you use.
            </T>
          </Card>
          <Button title="Export plan (Markdown)" icon={Download} variant="secondary" onPress={exportPlan} />
        </>
      ) : (
        <EmptyState icon={ListTree} title="No plan yet" body="Make a plan to see the sections your assignment needs and what each should cover." />
      )}
    </Stack>
  );
}

function PlanList({ title, items, hint }: { title: string; items: string[]; hint?: string }) {
  if (!items.length) return null;
  return (
    <Stack gap={space.xs}>
      <SectionHeader title={title} />
      {hint ? (
        <T variant="caption" tone="faint">
          {hint}
        </T>
      ) : null}
      {items.map((x, i) => (
        <T key={i} variant="small" selectable>
          • {x}
        </T>
      ))}
    </Stack>
  );
}

function DraftTab({ a, onFeedback }: { a: AssignmentRec; onFeedback: () => void }) {
  const { c } = useTheme();
  const [text, setText] = useState(a.draft);
  const latest = useRef(text);
  // Save shortly after typing stops, and when leaving the tab.
  useEffect(() => {
    latest.current = text;
    if (text === a.draft) return;
    const t = setTimeout(() => saveDraft(a.id, text), 600);
    return () => clearTimeout(t);
  }, [text, a.id, a.draft]);
  useEffect(
    () => () => {
      const rec = getState().data.assignments[a.id];
      if (rec && !rec.deletedAt && rec.draft !== latest.current) saveDraft(a.id, latest.current);
    },
    [a.id],
  );
  const checks = useMemo(() => draftChecks(text, { wordTarget: a.wordTarget, outline: a.outline }), [text, a.wordTarget, a.outline]);
  const cites = checks.citations.inText + checks.citations.references;
  const toggle = (key: string) => getState().update('assignments', a.id, { checklist: { ...a.checklist, [key]: !a.checklist[key] } });
  const wordLine =
    checks.wordStatus === 'none'
      ? `${checks.words} words`
      : `${checks.words} of ${a.wordTarget} words · ${checks.wordStatus === 'on_target' ? 'within 10% of the limit' : checks.wordStatus === 'short' ? 'under the limit' : 'over the limit'}`;

  return (
    <Stack>
      <Input
        label="Your draft"
        value={text}
        onChangeText={setText}
        multiline
        placeholder="Write or paste your own draft here. Use your outline headings so the checks can find each section."
        style={{ minHeight: 260 }}
        hint="Saved on this device as you type."
        testID="assignment-draft"
      />
      <SectionHeader title="Checks (on your device, no AI)" />
      <Card>
        <T variant="small" testID="draft-words">
          {wordLine}
        </T>
        {a.wordTarget ? <ProgressBar value={Math.min(1, checks.words / a.wordTarget)} label="Words written compared with the limit" /> : null}
        <T variant="small">
          {checks.paragraphs} paragraph{checks.paragraphs === 1 ? '' : 's'} · {cites ? `${checks.citations.inText} in-text citation${checks.citations.inText === 1 ? '' : 's'}, ${checks.citations.references} reference${checks.citations.references === 1 ? '' : 's'} listed` : 'no citations found yet'}
        </T>
        {a.outline.length ? (
          checks.missingSections.length ? (
            <T variant="small" tone="warning">
              Outline sections not found yet: {checks.missingSections.join(', ')}
            </T>
          ) : (
            <T variant="small" tone="success">
              All outline sections appear in your draft.
            </T>
          )
        ) : null}
      </Card>
      <SectionHeader title="Before you submit" />
      <Stack gap={space.xs}>
        {SELF_CHECKS.map((item) => {
          const on = !!a.checklist[item.key];
          const Icon = on ? SquareCheck : Square;
          return (
            <Pressable key={item.key} accessibilityRole="checkbox" accessibilityState={{ checked: on }} aria-checked={on} accessibilityLabel={item.label} onPress={() => toggle(item.key)} style={{ minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <Icon size={22} color={on ? c.accent : c.textFaint} />
              <T variant="small" style={{ flex: 1 }}>
                {item.label}
              </T>
            </Pressable>
          );
        })}
      </Stack>
      <Button title="Go to feedback" icon={MessageSquareText} variant="secondary" onPress={onFeedback} />
    </Stack>
  );
}

function FeedbackTab({ a, busy, onReview, onDraft }: { a: AssignmentRec; busy: boolean; onReview: () => void; onDraft: () => void }) {
  const fb = a.feedback;
  const tooShort = a.draft.trim().length < MIN_FEEDBACK_CHARS;
  const stale = fb && fb.draftHash !== draftHash(a.draft);
  return (
    <Stack>
      {tooShort ? (
        <EmptyState icon={MessageSquareText} title="Write a draft first" body="Feedback compares your own draft with the marking scheme. Write at least a few sentences." action="Open draft" onAction={onDraft} />
      ) : (
        <>
          <Button title={fb ? 'Get feedback on this version' : 'Get feedback'} icon={MessageSquareText} onPress={onReview} loading={busy} disabled={busy} testID="assignment-feedback" />
          <T variant="caption" tone="faint">
            Uses one AI request. Your draft is sent to the AI service for this check only (see Privacy). Feedback points you to improvements; it doesn’t rewrite your work.
          </T>
        </>
      )}
      {fb ? (
        <>
          {stale ? (
            <T variant="small" tone="warning">
              You’ve changed the draft since this feedback.
            </T>
          ) : null}
          <Card accent>
            <Row style={{ justifyContent: 'space-between' }} wrap>
              <T variant="h2" testID="feedback-total">
                {fb.total} / {fb.maxTotal}
              </T>
              <Badge label={`AI · ${fb.provider}`} />
            </Row>
            <ProgressBar value={fb.maxTotal ? fb.total / fb.maxTotal : 0} label={`Estimated ${fb.percent} percent`} />
            <T variant="small" tone="muted">
              Estimated {fb.percent}% — a practice estimate, not your official grade. Markers can differ.
            </T>
          </Card>
          <Stack gap={space.sm}>
            {fb.criteria.map((cr) => (
              <Card key={cr.criterionId}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                  <T variant="bodyStrong" style={{ flex: 1 }}>
                    {cr.name}
                  </T>
                  <T variant="bodyStrong">
                    {cr.marks}/{cr.maxMarks}
                  </T>
                </Row>
                <ProgressBar value={cr.maxMarks ? cr.marks / cr.maxMarks : 0} label={`${cr.name}: ${cr.marks} of ${cr.maxMarks}`} />
                <T variant="small">{cr.comment}</T>
                {cr.evidence ? (
                  <T variant="small" tone="muted">
                    From your draft: “{cr.evidence}”
                  </T>
                ) : null}
                <Row style={{ alignItems: 'flex-start' }}>
                  <Check size={16} color="#818CF8" />
                  <T variant="small" style={{ flex: 1 }}>
                    Next step: {cr.nextStep}
                  </T>
                </Row>
              </Card>
            ))}
          </Stack>
          {fb.strengths.length ? (
            <Stack gap={space.xs}>
              <SectionHeader title="Strengths" />
              {fb.strengths.map((s, i) => (
                <T key={i} variant="small">
                  • {s}
                </T>
              ))}
            </Stack>
          ) : null}
          {fb.improvements.length ? (
            <Stack gap={space.xs}>
              <SectionHeader title="Most important improvements" />
              {fb.improvements.map((s, i) => (
                <T key={i} variant="small">
                  {i + 1}. {s}
                </T>
              ))}
            </Stack>
          ) : null}
          {fb.droppedQuotes ? (
            <T variant="caption" tone="faint">
              {fb.droppedQuotes} quote{fb.droppedQuotes === 1 ? ' was' : 's were'} removed because {fb.droppedQuotes === 1 ? 'it' : 'they'} didn’t match your draft word for word.
            </T>
          ) : null}
          <View />
        </>
      ) : null}
    </Stack>
  );
}
