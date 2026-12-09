/**
 * For Learnivo's own team (moderators): the feedback inbox and the product numbers. The database
 * decides who may see this and returns totals only; this screen shows what those functions return.
 */
import { router } from 'expo-router';
import { Inbox, Send, ShieldAlert } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { Badge, Button, Card, EmptyState, Input, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { useAuth } from '@/services/auth';
import { cloudConfigured } from '@/services/config';
import { closeFeedback, FEEDBACK_KIND_LABEL, FEEDBACK_LIMITS, loadMetrics, loadTeamFeedback, share, type Metrics, type Retention, type TeamFeedback } from '@/services/feedback';
import { isModerator, refreshModAlerts } from '@/services/moderation';
import { space } from '@/theme/tokens';
import { relativeTime, shortDate } from '@/utils/format';

type Tab = 'open' | 'done' | 'numbers';

function FeedbackCard({ item, onClosed }: { item: TeamFeedback; onClosed: () => void }) {
  const [reply, setReply] = useState('');
  const [busy, setBusy] = useState(false);
  const [whole, setWhole] = useState(false);
  const close = async () => {
    setBusy(true);
    try {
      await closeFeedback(item.id, reply);
      toast(reply.trim() ? 'Closed, and the student will see your reply' : 'Closed', 'success');
      onClosed();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not close the message.', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card testID="team-feedback">
      <Stack gap={space.xs}>
        <Row wrap gap={space.xs}>
          <Badge label={FEEDBACK_KIND_LABEL[item.kind]} tone={item.kind === 'wrong_answer' ? 'warning' : 'secondary'} />
          <Badge label={item.area} tone="muted" />
          <T variant="caption" tone="muted" style={{ flex: 1, textAlign: 'right' }}>
            {item.platform}
            {item.app_version ? ` ${item.app_version}` : ''} · {relativeTime(item.created_at)}
          </T>
        </Row>
        <T testID="team-feedback-message">{item.message}</T>
        {item.context ? (
          <Card style={{ padding: space.sm }}>
            <T variant="caption" tone="muted">
              Attached by the student{item.provider ? ` · answered by ${item.provider}` : ''}
            </T>
            <T variant="small" numberOfLines={whole ? undefined : 6} testID="team-feedback-context">
              {item.context}
            </T>
            <Button title={whole ? 'Show less' : 'Show all'} size="sm" variant="ghost" onPress={() => setWhole((w) => !w)} />
          </Card>
        ) : null}
        {item.status === 'open' ? (
          <Stack gap={space.xs}>
            <Input label="Reply to the student (optional)" value={reply} onChangeText={setReply} multiline maxLength={FEEDBACK_LIMITS.reply} placeholder="e.g. Thank you, this is fixed in the next update." testID="team-feedback-reply" />
            <Button title={reply.trim() ? 'Send reply and close' : 'Close without a reply'} icon={Send} size="sm" onPress={() => void close()} loading={busy} disabled={busy} testID="team-feedback-close" />
          </Stack>
        ) : (
          <T variant="small" tone="muted" testID="team-feedback-replied">
            {item.reply ? `Your team replied: ${item.reply}` : 'Closed without a reply.'}
          </T>
        )}
      </Stack>
    </Card>
  );
}

function Target({ name, value, target, basis, id }: { name: string; value: string; target: string; basis: string; id: string }) {
  return (
    <Card style={{ flexGrow: 1, minWidth: 220, flexBasis: 220 }}>
      <T variant="caption" tone="muted">
        {name}
      </T>
      <T variant="h2" testID={`team-metric-${id}`}>
        {value}
      </T>
      <T variant="caption" tone="faint">
        Target {target} · {basis}
      </T>
    </Card>
  );
}

function Numbers({ m }: { m: Metrics }) {
  const r = (k: 'd1' | 'd7' | 'd30'): Retention => m.retention?.[k] ?? { eligible: 0, came_back: 0, came_back_later: 0 };
  const ai = m.ai;
  const peak = Math.max(1, ...(m.last_14_days ?? []).map((d) => d.students));
  const errorFree = m.student_days !== undefined && m.error_days !== undefined ? m.student_days - m.error_days : undefined;
  return (
    <Stack gap={space.md}>
      <Card accent>
        <T variant="caption" tone="muted">
          Students sharing usage numbers
        </T>
        <T variant="h2" testID="team-measured">
          {m.measured_students} of {m.accounts} accounts
        </T>
        <T variant="small" tone="muted">
          Sharing is off unless a student switches it on, so these figures describe only the students who chose to share.
        </T>
      </Card>

      <SectionHeader title="AI and satisfaction" />
      <Row wrap gap={space.sm}>
        <Target
          id="ai"
          name="AI requests answered"
          value={ai ? share(ai.ok, ai.requests) : '–'}
          target="98%"
          basis={
            ai?.requests
              ? `${ai.requests} in ${ai.days} days: ${ai.busy} found every free provider busy, ${ai.invalid} failed the quality checks, ${ai.failed + ai.interrupted} failed or broke off${ai.median_ms ? `; a typical answer took ${(ai.median_ms / 1000).toFixed(1)} s` : ''}. Requests the student stopped are left out.`
              : 'no requests recorded yet'
          }
        />
        <Target id="rating" name="Satisfaction" value={m.rating_average === null ? '–' : `${Number(m.rating_average).toFixed(1)} / 5`} target="4.5 / 5" basis={`${m.ratings} student${m.ratings === 1 ? '' : 's'} rated`} />
      </Row>

      {m.too_few ? (
        <Card testID="team-too-few">
          <T variant="bodyStrong">Not enough students are sharing yet</T>
          <T variant="small" tone="muted">
            Activity and retention appear once at least {m.minimum} students share their numbers, so that nobody can be picked out of a total. {m.measured_students} {m.measured_students === 1 ? 'is' : 'are'} sharing now.
          </T>
        </Card>
      ) : (
        <>
          <SectionHeader title="Learning and coming back" />
          <Row wrap gap={space.sm}>
            <Target id="first" name="Finished a learning activity on the first day" value={share(m.first_day_activity, m.first_day_students)} target="80%" basis={`of ${m.first_day_students ?? 0} students`} />
            <Target id="d1" name="Came back the next day" value={share(r('d1').came_back, r('d1').eligible)} target="60%" basis={`of ${r('d1').eligible} students who started over a day ago`} />
            <Target id="d7" name="Came back on day 7" value={share(r('d7').came_back, r('d7').eligible)} target="35%" basis={`of ${r('d7').eligible}; ${share(r('d7').came_back_later, r('d7').eligible)} came back on day 7 or later`} />
            <Target id="d30" name="Came back on day 30" value={share(r('d30').came_back, r('d30').eligible)} target="20%" basis={`of ${r('d30').eligible}; ${share(r('d30').came_back_later, r('d30').eligible)} came back on day 30 or later`} />
            <Target id="errors" name="Days with no error screen" value={share(errorFree, m.student_days)} target="99.5%" basis={`of ${m.student_days ?? 0} student-days in 30 days`} />
          </Row>
          <SectionHeader title="Active students" />
          <Row wrap gap={space.sm}>
            <Target id="today" name="Today" value={String(m.active_today ?? 0)} target="–" basis="opened the app" />
            <Target id="week" name="Last 7 days" value={String(m.active_7_days ?? 0)} target="–" basis="opened the app" />
            <Target id="month" name="Last 30 days" value={String(m.active_30_days ?? 0)} target="–" basis="opened the app" />
          </Row>
          <SectionHeader title="Last 14 days" />
          <Card>
            <Stack gap={space.xs}>
              {(m.last_14_days ?? []).map((d) => (
                <View key={d.day} testID="team-day">
                  <Row>
                    <T variant="small" style={{ width: 70 }}>
                      {shortDate(d.day)}
                    </T>
                    <T variant="small" tone="muted" style={{ flex: 1 }}>
                      {d.students} student{d.students === 1 ? '' : 's'} · {d.activities} activit{d.activities === 1 ? 'y' : 'ies'} · {d.minutes} min
                    </T>
                  </Row>
                  <ProgressBar value={d.students / peak} height={6} label={`${d.students} students on ${shortDate(d.day)}`} />
                </View>
              ))}
            </Stack>
          </Card>
        </>
      )}
      <T variant="caption" tone="faint">
        The targets come from the product plan; they are goals to measure against, not results. With few students every figure swings a lot, so read the “of N” beside it. How each figure is worked out is written in docs/METRICS.md. No student is identified anywhere on this screen.
      </T>
    </Stack>
  );
}

export default function Team() {
  const signedIn = useAuth((s) => !!s.session);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('open');
  const [items, setItems] = useState<TeamFeedback[] | null>(null);
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    if (!signedIn || !cloudConfigured()) return;
    void isModerator().then((m) => alive && setAllowed(m));
    return () => {
      alive = false;
    };
  }, [signedIn]);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    const fail = (e: unknown) => alive && setError(e instanceof Error ? e.message : 'Could not load.');
    if (tab === 'numbers') {
      loadMetrics()
        .then((m) => alive && (setMetrics(m), setError(null)))
        .catch(fail);
    } else {
      loadTeamFeedback(tab)
        .then((list) => alive && (setItems(list), setError(null)))
        .catch(fail);
      void refreshModAlerts();
    }
    return () => {
      alive = false;
    };
  }, [allowed, tab, version]);

  if (!cloudConfigured() || !signedIn || allowed === false) {
    return (
      <Screen title="Team inbox" back>
        <EmptyState icon={ShieldAlert} title="Learnivo team only" body="This screen is for the people who run Learnivo. To tell them something, use Feedback." action="Open Feedback" onAction={() => router.replace('/feedback')} />
      </Screen>
    );
  }
  if (allowed === null) {
    return (
      <Screen title="Team inbox" back>
        <T tone="faint">Checking…</T>
      </Screen>
    );
  }

  return (
    <Screen title="Team inbox" subtitle="What students told you, and how the app is doing" back>
      <Stack gap={space.md}>
        <Segmented
          options={[
            { value: 'open', label: 'Feedback' },
            { value: 'done', label: 'Closed' },
            { value: 'numbers', label: 'Numbers' },
          ]}
          value={tab}
          onChange={(t) => {
            setTab(t);
            setItems(null);
          }}
        />
        {error ? (
          <T variant="small" tone="danger" accessibilityRole="alert" testID="team-error">
            {error}
          </T>
        ) : null}
        {tab === 'numbers' ? (
          metrics ? (
            <Numbers m={metrics} />
          ) : (
            <T tone="faint">Loading…</T>
          )
        ) : items === null ? (
          <T tone="faint">Loading…</T>
        ) : items.length ? (
          <Stack gap={space.sm}>
            <T variant="small" tone="muted" testID="team-count">
              {items.length} message{items.length === 1 ? '' : 's'}
              {tab === 'open' ? ', oldest first. You see the message only: no name, email or account.' : ', most recently closed first.'}
            </T>
            {items.map((item) => (
              <FeedbackCard key={item.id} item={item} onClosed={reload} />
            ))}
          </Stack>
        ) : (
          <EmptyState icon={Inbox} title={tab === 'open' ? 'No messages waiting' : 'Nothing closed yet'} body={tab === 'open' ? 'New feedback from students appears here.' : 'Messages you close are listed here.'} />
        )}
      </Stack>
    </Screen>
  );
}
