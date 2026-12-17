import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { ArrowRight, Award, BarChart3, Copy, Download, FileText, Flame, Info, Minus, Plus, Share2, ShieldCheck, Sparkles, Target, Trophy } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Platform, View } from 'react-native';
import { addDaysToKey, clampWeeklyGoal, computeAllMastery, GAIN_LABEL, gainSummary, HALF_LIFE_DAYS, quizGains, levelProgress, MASTERY_MILESTONES, MIN_ATTEMPTS, recommendNext, totalXp, WEEKLY_GOAL_LIMITS, XP_RULES, type MasteryLevel } from '@learnivo/shared';
import { ReviewForecast } from '@/components/ReviewForecast';
import { StudyCalendar } from '@/components/StudyCalendar';
import { buildProgressReport, REPORT_PRIVACY_LINE, reportHtml, reportText, type ReportPeriod } from '@learnivo/shared/src/progressReport';
import { Badge, Button, Card, Chip, EmptyState, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { useCollection } from '@/hooks/useCollection';
import { toast, xpToast } from '@/components/ui/feedback';
import { getState, useDb } from '@/stores/db';
import { checkWeeklyGoal, streak, todayKey, weekProgress } from '@/services/learning';
import { addPrereq, knownTopicKeys, possiblePrereqs, prereqLinks, removePrereq } from '@/services/prereqs';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { exportTextFile, safeFileName, shareText } from '@/utils/exportFile';
import { minutesLabel, prettyTopic } from '@/utils/format';

const LEVEL_LABEL: Record<MasteryLevel, string> = {
  insufficient: 'Not enough evidence yet',
  learning: 'Learning',
  developing: 'Developing',
  proficient: 'Proficient',
  mastered: 'Mastered',
};

export default function Progress() {
  const { c } = useTheme();
  const evidence = useCollection('evidence');
  const sessions = useCollection('sessions');
  const attempts = useCollection('attempts');
  const reviews = useCollection('reviews');
  const xpEvents = useCollection('xp');
  const topics = useCollection('topics');
  const [showFormula, setShowFormula] = useState(false);
  const today = todayKey();

  const mastery = useMemo(() => computeAllMastery(evidence.map((e) => ({ ...e })), new Date()).sort((a, b) => (b.mastery ?? -1) - (a.mastery ?? -1)), [evidence]);
  const topicKeys = useMemo(() => knownTopicKeys(topics, evidence), [topics, evidence]);
  const links = useMemo(() => prereqLinks(topics, topicKeys), [topics, topicKeys]);
  const recs = useMemo(() => recommendNext(mastery, links), [mastery, links]);
  const xp = totalXp(xpEvents);
  const lvl = levelProgress(xp);
  const activity = useDb((s) => s.data);
  const timeZone = useDb((s) => s.profile.timeZone);
  const st = useMemo(() => streak({ sessions: activity.sessions, reviews: activity.reviews, attempts: activity.attempts }, timeZone), [activity.sessions, activity.reviews, activity.attempts, timeZone]);

  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => addDaysToKey(today, i - 6));
    return days.map((d) => ({ day: d, minutes: sessions.filter((s) => s.day === d).reduce((m, s) => m + s.minutes, 0) }));
  }, [sessions, today]);
  const maxMin = Math.max(30, ...week.map((w) => w.minutes));
  const profile = useDb((s) => s.profile);
  const goal = useMemo(() => weekProgress(activity.sessions, profile, today), [activity.sessions, profile, today]);
  const setGoal = (minutes: number) => {
    getState().setProfile({ weeklyGoalMinutes: clampWeeklyGoal(minutes) });
    xpToast(checkWeeklyGoal(), XP_RULES.weekly_goal.label);
  };
  // Milestone XP events carry the topic and level in their key: mastery:<topic>:<level>.
  const milestones = useMemo(
    () =>
      xpEvents
        .filter((e) => e.kind === 'mastery_milestone')
        .map((e) => {
          const rest = e.eventKey.slice('mastery:'.length);
          const cut = rest.lastIndexOf(':');
          const level = rest.slice(cut + 1);
          return { id: e.id, topicKey: rest.slice(0, cut), label: MASTERY_MILESTONES.find((m) => m.level === level)?.label ?? level, day: e.day };
        })
        .sort((a, b) => b.day.localeCompare(a.day)),
    [xpEvents],
  );
  const quizzes = useDb((s) => s.data.quizzes);
  // Before and after: quizzes taken at least twice, first try against the latest (the product spec §10).
  const gains = useMemo(() => quizGains(attempts.map((a) => ({ quizId: a.quizId, percent: a.percent, at: a.at }))).filter((g) => quizzes[g.quizId] && !quizzes[g.quizId]!.deletedAt), [attempts, quizzes]);
  const gainTotals = gainSummary(gains);
  const avgQuiz = attempts.length ? Math.round(attempts.reduce((s, a) => s + a.percent, 0) / attempts.length) : null;

  const xpByKind = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of xpEvents) m.set(e.kind, (m.get(e.kind) ?? 0) + e.amount);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [xpEvents]);

  return (
    <Screen title="Progress" subtitle="Knowledge DNA — built only from your quiz and flashcard evidence" back>
      <Row wrap gap={space.md}>
        <Stat icon={Trophy} label={`Level ${lvl.level}`} value={lvl.title} />
        <Stat icon={Sparkles} label="Total XP" value={String(xp)} />
        <Stat icon={Flame} label="Streak" value={`${st.current} day${st.current === 1 ? '' : 's'}`} hint={`Best ${st.best}`} />
        <Stat icon={BarChart3} label="Avg quiz" value={avgQuiz === null ? '—' : `${avgQuiz}%`} hint={`${attempts.length} attempts`} />
      </Row>
      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <T variant="smallStrong">Level {lvl.level} progress</T>
          <T variant="caption" tone="faint">
            {lvl.current}/{lvl.needed} XP
          </T>
        </Row>
        <ProgressBar value={lvl.fraction} label="Level progress" />
        <T variant="caption" tone="faint">
          Streaks are flexible: one rest day a week keeps your streak alive.
        </T>
      </Card>

      <Card testID="weekly-goal">
        <Row>
          <Target size={18} color={c.accent} />
          <T variant="smallStrong" style={{ flex: 1 }}>
            Weekly goal
          </T>
          <T variant="caption" tone="faint">
            Mon–Sun
          </T>
        </Row>
        <T variant="bodyStrong" testID="weekly-goal-status">
          {goal.met ? `Reached: ${minutesLabel(goal.minutes)} of ${minutesLabel(goal.goal)} this week` : `${minutesLabel(goal.minutes)} of ${minutesLabel(goal.goal)} this week`}
        </T>
        <ProgressBar value={goal.fraction} label={`Weekly goal: ${Math.round(goal.fraction * 100)}%`} />
        <T variant="caption" tone="faint">
          {goal.met
            ? `+${XP_RULES.weekly_goal.amount} XP earned for this week. A new week starts on Monday.`
            : `${minutesLabel(goal.goal - goal.minutes)} to go, ${goal.daysLeft === 0 ? 'today is the last day' : `${goal.daysLeft} day${goal.daysLeft === 1 ? '' : 's'} left after today`}. Reaching it earns +${XP_RULES.weekly_goal.amount} XP once a week. Missing it costs nothing.`}
        </T>
        <Row wrap gap={space.xs}>
          <Button title="Lower by 30 min" icon={Minus} size="sm" variant="secondary" disabled={goal.goal <= WEEKLY_GOAL_LIMITS.min} onPress={() => setGoal(goal.goal - WEEKLY_GOAL_LIMITS.step)} testID="weekly-goal-less" />
          <Button title="Raise by 30 min" icon={Plus} size="sm" variant="secondary" disabled={goal.goal >= WEEKLY_GOAL_LIMITS.max} onPress={() => setGoal(goal.goal + WEEKLY_GOAL_LIMITS.step)} testID="weekly-goal-more" />
        </Row>
      </Card>

      <ShareReport streak={st} />

      <SectionHeader title="Study time · last 7 days" />
      <Card>
        <Row style={{ alignItems: 'flex-end', height: 120, gap: space.sm }} >
          {week.map((w) => (
            <View key={w.day} style={{ flex: 1, alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${w.day}: ${minutesLabel(w.minutes)}`}>
              <View style={{ width: '70%', height: Math.max(3, (w.minutes / maxMin) * 90), borderRadius: radius.sm, backgroundColor: w.day === today ? c.accent : c.secondary, opacity: w.minutes ? 1 : 0.25 }} />
              <T variant="caption" tone="faint">
                {new Date(`${w.day}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'narrow' })}
              </T>
            </View>
          ))}
        </Row>
        <T variant="caption" tone="faint">
          {minutesLabel(week.reduce((s, w) => s + w.minutes, 0))} in the last 7 days · {reviews.length} card reviews all-time
        </T>
      </Card>

      <SectionHeader title="Study calendar · 12 weeks" />
      <StudyCalendar sessions={sessions} today={today} timeZone={timeZone} />

      <ReviewForecast />

      {attempts.length ? (
        <>
          <SectionHeader title="Before and after" />
          <Card testID="gain-card">
            {gains.length ? (
              <Stack gap={space.sm}>
                <T variant="bodyStrong" testID="gain-summary">
                  {gainTotals.quizzes} quiz{gainTotals.quizzes === 1 ? '' : 'zes'} retaken: first try {gainTotals.averageFirst}% on average, latest {gainTotals.averageLatest}% ({gainTotals.averageChange > 0 ? '+' : ''}
                  {gainTotals.averageChange} points)
                </T>
                <T variant="small" tone="muted" testID="gain-counts">
                  {gainTotals.improved} higher · {gainTotals.same} the same · {gainTotals.lower} lower
                </T>
                {gains.slice(0, 6).map((g) => (
                  <Row key={g.quizId} style={{ alignItems: 'center' }} testID="gain-row">
                    <View style={{ flex: 1 }}>
                      <T variant="smallStrong" numberOfLines={1}>
                        {quizzes[g.quizId]?.title ?? 'Quiz'}
                      </T>
                      <T variant="caption" tone="muted">
                        {g.first}% → {g.latest}% · {GAIN_LABEL[g.size]} · {g.attempts} attempts{g.days ? ` over ${g.days} day${g.days === 1 ? '' : 's'}` : ''}
                      </T>
                    </View>
                    <Badge label={`${g.change > 0 ? '+' : ''}${g.change}`} tone={g.change > 0 ? 'accent' : g.change < 0 ? 'danger' : 'muted'} />
                    <Button title="Open" size="sm" variant="ghost" onPress={() => router.push(`/quiz/${g.quizId}`)} accessibilityLabel={`Open ${quizzes[g.quizId]?.title ?? 'quiz'}`} />
                  </Row>
                ))}
                <T variant="caption" tone="faint">
                  This compares your first try at a quiz with your latest one. The questions are the same each time, so part of a rise is remembering them: a new quiz on the same topic is a stronger check.
                </T>
              </Stack>
            ) : (
              <T variant="small" tone="muted" testID="gain-empty">
                Take a quiz again after studying and your first and latest scores are compared here.
              </T>
            )}
          </Card>
        </>
      ) : null}

      <SectionHeader title="Knowledge DNA" action={showFormula ? 'Hide method' : 'How it works'} onAction={() => setShowFormula((v) => !v)} />
      {showFormula ? (
        <Card>
          <Row style={{ alignItems: 'flex-start' }}>
            <Info size={18} color={c.secondary} />
            <T variant="small" tone="muted" style={{ flex: 1 }}>
              Mastery is a weighted accuracy of your answers on a topic. Recent answers count more (weight halves every {HALF_LIFE_DAYS} days), harder questions count more, and answers given after a hint count less. You need at least {MIN_ATTEMPTS} answers before an estimate is shown — chatting alone never raises mastery. It is an estimate to guide revision, not a grade.
            </T>
          </Row>
        </Card>
      ) : null}
      {mastery.length ? (
        <Stack gap={space.sm}>
          {mastery.map((m) => (
            <Card key={m.topicKey} onPress={() => router.push({ pathname: '/create', params: { topic: prettyTopic(m.topicKey).split(' › ').pop() ?? m.topicKey } })} label={`Practise ${prettyTopic(m.topicKey)}`}>
              <Row style={{ justifyContent: 'space-between' }}>
                <T variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                  {prettyTopic(m.topicKey)}
                </T>
                <Badge label={m.mastery === null ? LEVEL_LABEL.insufficient : `${Math.round(m.mastery * 100)}% · ${LEVEL_LABEL[m.level]}`} tone={m.mastery === null ? 'muted' : m.mastery >= 0.8 ? 'accent' : m.mastery >= 0.5 ? 'secondary' : 'warning'} />
              </Row>
              {m.mastery !== null ? <ProgressBar value={m.mastery} label={`${prettyTopic(m.topicKey)} mastery`} /> : null}
              <T variant="caption" tone="faint">
                {m.attempts} answer{m.attempts === 1 ? '' : 's'}
                {m.mastery === null ? ` · ${Math.max(0, MIN_ATTEMPTS - m.attempts)} more to estimate` : ''}
              </T>
            </Card>
          ))}
        </Stack>
      ) : (
        <EmptyState icon={BarChart3} title="No evidence yet" body="Take a quiz or review flashcards. Mastery appears per topic after a few answers — an empty chart means “unknown”, not “zero”." action="Find something to practise" onAction={() => router.push('/study')} />
      )}

      {recs.length ? (
        <>
          <SectionHeader title="Recommended next" />
          {recs.map((r) => (
            <Card key={r.topicKey}>
              <T variant="bodyStrong">{prettyTopic(r.topicKey)}</T>
              <T variant="small" tone="muted">
                {r.forTopic ? `Learn this first: it is a foundation for ${prettyTopic(r.forTopic)}, where your answers show gaps.` : r.reason}
              </T>
              <Button title="Practise this" size="sm" variant="secondary" onPress={() => router.push({ pathname: '/create', params: { topic: prettyTopic(r.topicKey).split(' › ').pop() ?? r.topicKey } })} />
            </Card>
          ))}
        </>
      ) : null}

      {milestones.length ? (
        <>
          <SectionHeader title="Mastery milestones" />
          <Card testID="milestones">
            {milestones.map((m) => (
              <Row key={m.id}>
                <Award size={18} color={c.accent} />
                <T variant="small" style={{ flex: 1 }}>
                  {`${prettyTopic(m.topicKey)}: ${m.label}`}
                </T>
                <T variant="caption" tone="faint">
                  {m.day}
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              {`Each topic earns +${XP_RULES.mastery_milestone.amount} XP once at Proficient (70%) and once at Mastered (85%), only after enough answers to measure it.`}
            </T>
          </Card>
        </>
      ) : null}

      <LearningOrder links={links} keys={topicKeys} />

      {xpByKind.length ? (
        <>
          <SectionHeader title="Where your XP came from" />
          <Card>
            {xpByKind.map(([kind, amount]) => (
              <Row key={kind} style={{ justifyContent: 'space-between' }}>
                <T variant="small">{XP_RULES[kind as keyof typeof XP_RULES]?.label ?? kind}</T>
                <T variant="smallStrong" tone="accent">
                  {amount} XP
                </T>
              </Row>
            ))}
            <T variant="caption" tone="faint">
              XP rewards learning actions, each counted once, with daily caps so it can’t be farmed.
            </T>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

function Stat({ icon: Icon, label, value, hint }: { icon: typeof Trophy; label: string; value: string; hint?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ flexGrow: 1, flexBasis: 150, borderRadius: radius.lg, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, padding: space.md, gap: 4 }} accessible accessibilityLabel={`${label}: ${value}${hint ? `, ${hint}` : ''}`}>
      <Row gap={6}>
        <Icon size={16} color={c.accent} />
        <T variant="caption" tone="faint">
          {label}
        </T>
      </Row>
      <T variant="h2" numberOfLines={1}>
        {value}
      </T>
      {hint ? (
        <T variant="caption" tone="faint">
          {hint}
        </T>
      ) : null}
    </View>
  );
}

/** "Learn X before Y" links used by the recommendations: suggested ones and the student's own. */
function LearningOrder({ links, keys }: { links: ReturnType<typeof prereqLinks>; keys: string[] }) {
  const { c } = useTheme();
  const [editing, setEditing] = useState(false);
  const [topic, setTopic] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (keys.length < 2 && !links.length) return null;
  const options = topic ? possiblePrereqs(topic, keys, links) : [];
  const short = (k: string) => prettyTopic(k).split(' › ').pop() ?? k;
  const add = (first: string) => {
    if (!topic) return;
    try {
      addPrereq(topic, first);
      setError(null);
      setTopic(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not add that link.');
    }
  };

  return (
    <>
      <SectionHeader title="Learning order" action={editing ? 'Done' : 'Edit'} onAction={() => (setEditing((v) => !v), setTopic(null), setError(null))} />
      <Card>
        <T variant="small" tone="muted">
          When a topic is weak, recommendations check the topics it builds on first. Suggested links come from a short built-in list and apply only to topics you have in the same subject.
        </T>
        {links.length ? (
          <Stack gap={space.sm}>
            {links.map((l) => (
              <Row key={`${l.topicKey}>${l.requires}`} wrap style={{ justifyContent: 'space-between' }}>
                <Row wrap gap={6} style={{ flex: 1, flexBasis: 220 }}>
                  <T variant="smallStrong">{prettyTopic(l.requires)}</T>
                  <ArrowRight size={14} color={c.textMuted} accessibilityElementsHidden importantForAccessibility="no" />
                  <T variant="small">{prettyTopic(l.topicKey)}</T>
                  <Badge label={l.origin === 'mine' ? 'Yours' : 'Suggested'} tone={l.origin === 'mine' ? 'secondary' : 'muted'} />
                </Row>
                {editing ? (
                  <Button
                    title="Remove"
                    size="sm"
                    variant="ghost"
                    accessibilityLabel={`Remove: learn ${short(l.requires)} before ${short(l.topicKey)}`}
                    testID="prereq-remove"
                    onPress={() => removePrereq(l)}
                  />
                ) : null}
              </Row>
            ))}
          </Stack>
        ) : (
          <T variant="caption" tone="faint">
            No links yet. Tap Edit to say which topic should come first.
          </T>
        )}
        {editing ? (
          <Stack gap={space.sm}>
            <T variant="smallStrong">{topic ? `What should come before ${short(topic)}?` : 'Pick a topic'}</T>
            <Row wrap>
              {(topic ? options : keys).map((k) => (
                <Chip key={k} label={prettyTopic(k)} testID={topic ? 'prereq-first' : 'prereq-topic'} onPress={() => (topic ? add(k) : setTopic(k))} />
              ))}
            </Row>
            {topic && !options.length ? (
              <T variant="caption" tone="faint">
                No other topic can come first without making a loop.
              </T>
            ) : null}
            {topic ? <Button title="Back" size="sm" variant="ghost" onPress={() => setTopic(null)} /> : null}
            {error ? (
              <T variant="small" tone="danger" accessibilityRole="alert">
                {error}
              </T>
            ) : null}
          </Stack>
        ) : null}
      </Card>
    </>
  );
}

/**
 * Progress report for a parent or teacher, built on this device from the records above.
 * Nothing is sent anywhere: the student shares, copies or saves it themselves.
 */
function ShareReport({ streak: st }: { streak: { current: number; best: number } }) {
  const { c } = useTheme();
  const [days, setDays] = useState<ReportPeriod>(7);
  const data = useDb((s) => s.data);
  const profile = useDb((s) => s.profile);
  const report = useMemo(() => {
    // Labelled sample content (demo: true) is left out: a parent or teacher would read sample deadlines
    // and sample study as the student’s own. Sample quiz titles stay, for the student’s own attempts on them.
    const live = <R extends { deletedAt?: string | null; demo?: boolean }>(m: Record<string, R>) => Object.values(m).filter((r) => !r.deletedAt && !r.demo);
    const quizTitles: Record<string, string> = {};
    for (const q of Object.values(data.quizzes)) if (!q.deletedAt) quizTitles[q.id] = q.title;
    return buildProgressReport({
      now: new Date(),
      timeZone: profile.timeZone,
      days,
      studentName: profile.name,
      sessions: live(data.sessions),
      attempts: live(data.attempts),
      quizTitles,
      mocks: live(data.mocks),
      reviews: live(data.reviews),
      evidence: live(data.evidence).map((e) => ({ ...e })),
      streak: st,
      tasks: live(data.tasks),
      topicLabel: prettyTopic,
    });
  }, [data, profile.timeZone, profile.name, days, st]);
  const text = useMemo(() => reportText(report), [report]);
  const fileBase = `learnivo-progress-${report.to}-${days}d`;
  const web = Platform.OS === 'web';
  const run = (work: () => Promise<void>) => async () => {
    try {
      await work();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'That didn’t work. Please try again.', 'error');
    }
  };

  return (
    <Card testID="progress-report">
      <Row>
        <FileText size={18} color={c.accent} />
        <T variant="smallStrong" style={{ flex: 1 }}>
          Share progress report
        </T>
      </Row>
      <T variant="small" tone="muted">
        A short summary for a parent or teacher: study time, quiz and mock scores, cards reviewed, topics improving or needing work, streak and upcoming deadlines.
      </T>
      <Segmented<`${ReportPeriod}`> value={`${days}`} onChange={(v) => setDays(v === '30' ? 30 : 7)} options={[{ value: '7', label: 'Last 7 days' }, { value: '30', label: 'Last 30 days' }]} />
      <T variant="caption" tone="faint" testID="progress-report-summary">
        {report.hasActivity
          ? `${minutesLabel(report.studyMinutes)} studied · ${report.quizzes.count} quiz${report.quizzes.count === 1 ? '' : 'zes'}${report.mocks.count ? ` · ${report.mocks.count} mock${report.mocks.count === 1 ? '' : 's'}` : ''} · ${report.cardsReviewed} card review${report.cardsReviewed === 1 ? '' : 's'}`
          : 'Nothing recorded in this period yet. The report will say so honestly.'}
      </T>
      <Row wrap gap={space.xs}>
        <Button
          title={web ? 'Share or copy' : 'Share'}
          icon={Share2}
          size="sm"
          testID="progress-report-share"
          onPress={run(async () => {
            if ((await shareText('Learnivo progress report', text)) === 'copied') toast('Report copied. Paste it into a message or email.', 'success');
          })}
        />
        <Button
          title="Copy text"
          icon={Copy}
          size="sm"
          variant="secondary"
          testID="progress-report-copy"
          onPress={run(async () => {
            await Clipboard.setStringAsync(text);
            toast('Report copied', 'success');
          })}
        />
        {web ? (
          <>
            <Button title="Download .txt" icon={Download} size="sm" variant="secondary" testID="progress-report-txt" onPress={run(() => exportTextFile(safeFileName(fileBase, 'txt'), text))} />
            <Button title="Printable page" icon={Download} size="sm" variant="secondary" accessibilityLabel="Printable page: download the report as a page to print or save as PDF" testID="progress-report-html" onPress={run(() => exportTextFile(safeFileName(fileBase, 'html'), reportHtml(report), 'text/html'))} />
          </>
        ) : null}
      </Row>
      <Row>
        <ShieldCheck size={14} color={c.textMuted} />
        <T variant="caption" tone="faint" style={{ flex: 1 }}>
          {REPORT_PRIVACY_LINE}
        </T>
      </Row>
    </Card>
  );
}
