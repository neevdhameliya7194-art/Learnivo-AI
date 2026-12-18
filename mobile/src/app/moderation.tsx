import { router } from 'expo-router';
import { ShieldAlert } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { GROUP_RULES } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useAuth } from '@/services/auth';
import { groupsEnabled } from '@/services/config';
import {
  ACTION_LABEL,
  closeReport,
  decideAppeal,
  freezeGroup,
  isModerator,
  keepSolution,
  loadSolutionReports,
  removeSolution,
  liftSuspension,
  loadActions,
  loadAppeals,
  refreshModAlerts,
  loadFrozen,
  loadOverview,
  loadReports,
  loadSuspended,
  removeReported,
  suspendAccount,
  type ModAction,
  type ModAppeal,
  type ModFrozenGroup,
  type ModOverview,
  type ModReport,
  type ModSolutionReport,
  type ModSuspension,
} from '@/services/moderation';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

type Tab = 'open' | 'solutions' | 'resolved' | 'suspended' | 'log';

/**
 * Learnivo's own moderators review reports from every group here. The database decides who is a
 * moderator and records every action; this screen only shows what those functions return.
 */
export default function ModerationScreen() {
  const signedIn = useAuth((s) => !!s.session);
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>('open');
  const [overview, setOverview] = useState<ModOverview | null>(null);
  const [reports, setReports] = useState<ModReport[] | null>(null);
  const [solutionReports, setSolutionReports] = useState<ModSolutionReport[] | null>(null);
  const [suspended, setSuspended] = useState<ModSuspension[] | null>(null);
  const [frozen, setFrozen] = useState<ModFrozenGroup[] | null>(null);
  const [appeals, setAppeals] = useState<ModAppeal[] | null>(null);
  const [decided, setDecided] = useState<ModAppeal[] | null>(null);
  const [actions, setActions] = useState<ModAction[] | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    if (!signedIn || !groupsEnabled()) return;
    void isModerator().then((m) => alive && setAllowed(m));
    return () => {
      alive = false;
    };
  }, [signedIn]);

  useEffect(() => {
    if (!allowed) return;
    let alive = true;
    const fail = (e: unknown) => alive && setError(e instanceof Error ? e.message : 'Could not load');
    loadOverview()
      .then((o) => alive && (setOverview(o), setError(null)))
      .catch(fail);
    void refreshModAlerts(); // keeps the count on Home and Study groups in step with what is done here
    if (tab === 'open' || tab === 'resolved') {
      loadReports(tab)
        .then((r) => alive && setReports(r))
        .catch(fail);
    } else if (tab === 'solutions') {
      loadSolutionReports('open')
        .then((r) => alive && setSolutionReports(r))
        .catch(fail);
    } else if (tab === 'suspended') {
      loadSuspended()
        .then((r) => alive && setSuspended(r))
        .catch(fail);
      loadFrozen()
        .then((r) => alive && setFrozen(r))
        .catch(fail);
      loadAppeals('open')
        .then((r) => alive && setAppeals(r))
        .catch(fail);
      loadAppeals('decided')
        .then((r) => alive && setDecided(r))
        .catch(fail);
    } else {
      loadActions()
        .then((r) => alive && setActions(r))
        .catch(fail);
    }
    return () => {
      alive = false;
    };
  }, [allowed, tab, version]);

  if (!groupsEnabled() || !signedIn || allowed === false) {
    return (
      <Screen title="Moderator console" back>
        <EmptyState icon={ShieldAlert} title="Moderators only" body="This screen is for the people who look after Learnivo's study groups." action="Back to study groups" onAction={() => router.replace('/groups')} />
      </Screen>
    );
  }
  if (allowed === null) {
    return (
      <Screen title="Moderator console" back>
        <T tone="faint">Checking…</T>
      </Screen>
    );
  }

  const act = async (fn: () => Promise<unknown>, done: string) => {
    try {
      await fn();
      toast(done, 'success');
      setReason('');
      reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong', 'error');
    }
  };

  const stat = (label: string, value: number | undefined, id: string) => (
    <Card style={{ flexGrow: 1, minWidth: 130 }}>
      <T variant="h2" testID={`mod-stat-${id}`}>
        {value ?? '…'}
      </T>
      <T variant="caption" tone="faint">
        {label}
      </T>
    </Card>
  );

  return (
    <Screen title="Moderator console" subtitle="Reports from study groups and students’ solutions. Every action is recorded with your reason." back>
      <Row gap={space.sm} wrap>
        {stat('Open reports', overview?.open_reports, 'open')}
        {stat('Reported solutions', overview?.open_solution_reports, 'solution-reports')}
        {stat('Open appeals', overview?.open_appeals, 'appeals')}
        {stat('Groups', overview?.groups, 'groups')}
        {stat('Messages in 24 h', overview?.posts_last_day, 'posts')}
        {stat('Suspended accounts', overview?.suspended_accounts, 'suspended')}
        {stat('Frozen groups', overview?.frozen_groups, 'frozen')}
      </Row>
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert" style={{ marginTop: space.sm }}>
          {error}
        </T>
      ) : null}

      <Stack gap={space.sm} style={{ marginTop: space.md }}>
        <Segmented
          options={[
            { value: 'open', label: 'Open' },
            { value: 'solutions', label: overview?.open_solution_reports ? `Solutions (${overview.open_solution_reports})` : 'Solutions' },
            { value: 'resolved', label: 'Closed' },
            { value: 'suspended', label: overview?.open_appeals ? `Suspended (${overview.open_appeals})` : 'Suspended' },
            { value: 'log', label: 'Record' },
          ]}
          value={tab}
          onChange={(t) => {
            setTab(t);
            setReports(null);
          }}
        />
        {tab === 'open' || tab === 'solutions' || tab === 'suspended' ? (
          <Input label={tab === 'suspended' ? 'Reason for your next action, or your reply to an appeal (kept in the record)' : 'Reason for your next action (kept in the record)'} value={reason} onChangeText={setReason} placeholder="e.g. insulting another member, rule 1" maxLength={500} testID="mod-reason" />
        ) : null}
      </Stack>

      {tab === 'open' || tab === 'resolved' ? (
        <Stack gap={space.sm} style={{ marginTop: space.sm }}>
          {reports === null ? <T tone="faint">Loading…</T> : null}
          {reports?.map((r) => (
            <Card key={r.id} testID="mod-report">
              <Stack gap={space.xs}>
                <Row gap={space.xs} wrap>
                  <Badge label={r.kind === 'post' ? 'Message' : r.kind === 'item' ? 'Shared item' : 'Already removed'} tone={r.kind === 'removed' ? 'muted' : 'secondary'} />
                  {r.group_frozen ? <Badge label="Group frozen" tone="warning" /> : null}
                  {r.reported_suspended ? <Badge label="Author suspended" tone="warning" /> : null}
                  {r.status === 'resolved' ? <Badge label={r.resolved_by === 'moderator' ? 'Closed by a moderator' : 'Closed by the group owner'} tone="muted" /> : null}
                </Row>
                <T variant="bodyStrong" testID="mod-report-excerpt">{`"${r.excerpt || 'No text recorded'}"`}</T>
                <T variant="small">Reason given: {r.reason}</T>
                <T variant="caption" tone="faint">
                  {`By ${r.reported_name} in "${r.group_name}" · reported by ${r.reporter_name} ${relativeTime(r.created_at)} · ${r.reports_against_user} report${r.reports_against_user === 1 ? '' : 's'} against this author in all`}
                </T>
                {r.status === 'open' ? (
                  <Row gap={space.xs} wrap style={{ marginTop: space.xs }}>
                    {r.kind !== 'removed' ? <Chip label="Remove it" onPress={() => void act(() => removeReported(r.id, reason), 'Removed and report closed')} testID="mod-remove" /> : null}
                    <Chip label="Close, no action" onPress={() => void act(() => closeReport(r.id, reason), 'Report closed')} testID="mod-close" />
                    {r.reported_user && !r.reported_suspended ? (
                      <>
                        <Chip label="Suspend author 7 days" onPress={() => void act(() => suspendAccount(r.reported_user!, 7, reason), 'Account suspended from groups for 7 days')} testID="mod-suspend-7" />
                        <Chip
                          label="Suspend until lifted"
                          onPress={async () => {
                            if (await confirm('Suspend until lifted?', 'The account cannot post, share, join or create groups, or share solutions, until a moderator lifts it. The rest of Learnivo keeps working for them.', 'Suspend', true))
                              void act(() => suspendAccount(r.reported_user!, null, reason), 'Account suspended from groups');
                          }}
                          testID="mod-suspend"
                        />
                      </>
                    ) : null}
                    <Chip
                      label={r.group_frozen ? 'Unfreeze group' : 'Freeze group'}
                      onPress={async () => {
                        if (r.group_frozen || (await confirm('Freeze the whole group?', 'Members can still read it, but nobody can post, share or join until it is unfrozen. Use this only when the group itself is the problem.', 'Freeze', true)))
                          void act(() => freezeGroup(r.group_id, !r.group_frozen, reason), r.group_frozen ? 'Group unfrozen' : 'Group frozen');
                      }}
                      testID="mod-freeze"
                    />
                  </Row>
                ) : null}
              </Stack>
            </Card>
          ))}
          {reports && !reports.length ? <EmptyState icon={ShieldAlert} title={tab === 'open' ? 'No open reports' : 'No closed reports yet'} body={tab === 'open' ? 'Nothing is waiting for review.' : undefined} /> : null}
        </Stack>
      ) : null}

      {tab === 'solutions' ? (
        <Stack gap={space.sm} style={{ marginTop: space.sm }}>
          {solutionReports === null ? <T tone="faint">Loading…</T> : null}
          {solutionReports?.map((r) => (
            <Card key={r.id} testID="mod-solution-report">
              <Stack gap={space.xs}>
                <Row gap={space.xs} wrap>
                  <Badge label={r.solution_id ? 'Student solution' : 'Deleted by its author'} tone={r.solution_id ? 'secondary' : 'muted'} />
                  {r.solution_hidden ? <Badge label="Hidden by reports" tone="warning" /> : null}
                  {r.reported_suspended ? <Badge label="Author suspended" tone="warning" /> : null}
                </Row>
                <T variant="bodyStrong" testID="mod-solution-excerpt">{`"${r.excerpt || 'No text recorded'}"`}</T>
                <T variant="small">Reason given: {r.reason}</T>
                <T variant="caption" tone="faint">
                  {`By ${r.reported_name} · reported ${relativeTime(r.created_at)} · ${r.reports_on_solution} report${r.reports_on_solution === 1 ? '' : 's'} on this solution · ${r.reports_against_user} against this student in all`}
                </T>
                <Row gap={space.xs} wrap style={{ marginTop: space.xs }}>
                  {r.solution_id ? (
                    <>
                      <Chip label="Remove it" onPress={() => void act(() => removeSolution(r.id, reason), 'Solution removed and reports closed')} testID="mod-solution-remove" />
                      <Chip label={r.solution_hidden ? 'Keep it and show it again' : 'Keep it'} onPress={() => void act(() => keepSolution(r.id, reason), 'Solution kept and reports closed')} testID="mod-solution-keep" />
                    </>
                  ) : (
                    <Chip label="Close, nothing to remove" onPress={() => void act(() => removeSolution(r.id, reason), 'Report closed')} testID="mod-solution-close" />
                  )}
                  <Chip label="Open the question" onPress={() => router.push({ pathname: '/solutions/[qid]', params: { qid: r.question_key.replace(/^nta:/, '') } })} />
                  {r.reported_user && !r.reported_suspended ? (
                    <Chip label="Suspend author 7 days" onPress={() => void act(() => suspendAccount(r.reported_user!, 7, reason), 'Account suspended for 7 days')} testID="mod-solution-suspend-7" />
                  ) : null}
                </Row>
              </Stack>
            </Card>
          ))}
          {solutionReports && !solutionReports.length ? <EmptyState icon={ShieldAlert} title="No reported solutions" body="Nothing is waiting for review." /> : null}
        </Stack>
      ) : null}

      {tab === 'suspended' ? (
        <Stack gap={space.sm} style={{ marginTop: space.sm }}>
          {appeals?.length ? <SectionHeader title="Appeals waiting" /> : null}
          {appeals?.map((a) => (
            <Card key={a.id} testID="mod-appeal">
              <Stack gap={space.xs}>
                <Row gap={space.xs} wrap>
                  <Badge label="Appeal" tone="secondary" />
                  {!a.still_suspended ? <Badge label="Suspension already over" tone="muted" /> : null}
                  {a.suspended_by_me ? <Badge label="You suspended this account" tone="warning" /> : null}
                </Row>
                <T variant="bodyStrong" testID="mod-appeal-message">{`"${a.message}"`}</T>
                <T variant="small">Suspended for: {a.suspension_reason}</T>
                <T variant="caption" tone="faint">
                  {`From ${a.name} · sent ${relativeTime(a.created_at)}${a.still_suspended ? ` · ${a.until ? `suspension ends ${new Date(a.until).toLocaleDateString()}` : 'suspended until lifted'}` : ''}`}
                </T>
                {a.suspended_by_me ? (
                  <T variant="caption" tone="faint">
                    Where possible, leave this decision to another moderator, so the student gets a second opinion.
                  </T>
                ) : null}
                <T variant="caption" tone="faint">
                  The student will see what you write in the box above as your reply.
                </T>
                <Row gap={space.xs} wrap style={{ marginTop: space.xs }}>
                  <Chip label="Accept and lift suspension" onPress={() => void act(() => decideAppeal(a.id, true, reason), 'Appeal accepted and suspension lifted')} testID="mod-appeal-accept" />
                  <Chip label="Decline" onPress={() => void act(() => decideAppeal(a.id, false, reason), 'Appeal declined')} testID="mod-appeal-decline" />
                </Row>
              </Stack>
            </Card>
          ))}
          {appeals?.length ? <SectionHeader title="Suspended accounts" /> : null}
          {suspended?.map((s) => (
            <Card key={s.user_id} testID="mod-suspended">
              <T variant="bodyStrong">{s.name}</T>
              <T variant="small">Reason: {s.reason}</T>
              <T variant="caption" tone="faint">
                {`Suspended ${relativeTime(s.created_at)} · ${s.until ? `ends ${new Date(s.until).toLocaleDateString()}` : 'until lifted'}`}
              </T>
              <Row gap={space.xs} style={{ marginTop: space.xs }}>
                <Chip label="Lift suspension" onPress={() => void act(() => liftSuspension(s.user_id, reason), 'Suspension lifted')} testID="mod-lift" />
              </Row>
            </Card>
          ))}
          {suspended && !suspended.length ? <EmptyState icon={ShieldAlert} title="No suspended accounts" /> : null}
          {suspended === null ? <T tone="faint">Loading…</T> : null}
          {decided?.length ? <SectionHeader title="Appeals already decided" /> : null}
          {decided?.slice(0, 20).map((a) => (
            <Card key={a.id} testID="mod-appeal-decided">
              <Row gap={space.xs} wrap>
                <Badge label={a.status === 'accepted' ? 'Accepted' : 'Declined'} tone="muted" />
              </Row>
              <T variant="small">{`"${a.message}"`}</T>
              <T variant="small">Reply: {a.reply}</T>
              <T variant="caption" tone="faint">
                {`From ${a.name}${a.decided_at ? ` · decided ${relativeTime(a.decided_at)}` : ''}`}
              </T>
            </Card>
          ))}
          {frozen?.length ? <SectionHeader title="Frozen groups" /> : null}
          {frozen?.map((g) => (
            <Card key={g.group_id} testID="mod-frozen">
              <T variant="bodyStrong">{g.name}</T>
              <T variant="small">Reason: {g.reason || 'Not recorded'}</T>
              <T variant="caption" tone="faint">
                {`Frozen ${relativeTime(g.frozen_at)} · ${g.members} member${g.members === 1 ? '' : 's'}`}
              </T>
              <Row gap={space.xs} style={{ marginTop: space.xs }}>
                <Chip label="Unfreeze group" onPress={() => void act(() => freezeGroup(g.group_id, false, reason), 'Group unfrozen')} testID="mod-unfreeze" />
              </Row>
            </Card>
          ))}
        </Stack>
      ) : null}

      {tab === 'log' ? (
        <Stack gap={space.sm} style={{ marginTop: space.sm }}>
          {actions?.map((a) => (
            <Card key={a.id} testID="mod-action">
              <T variant="smallStrong">{ACTION_LABEL[a.action] ?? a.action}</T>
              <T variant="small">Reason: {a.reason}</T>
              <T variant="caption" tone="faint">
                {[a.by_me ? 'By you' : 'By another moderator', a.group_name ? `in "${a.group_name}"` : null, relativeTime(a.created_at)].filter(Boolean).join(' · ')}
              </T>
            </Card>
          ))}
          {actions && !actions.length ? <EmptyState icon={ShieldAlert} title="No actions recorded yet" /> : null}
          {actions === null ? <T tone="faint">Loading…</T> : null}
        </Stack>
      ) : null}

      <SectionHeader title="The rules members agreed to" />
      <Card>
        <Stack gap={space.xs}>
          {GROUP_RULES.map((r, i) => (
            <T key={i} variant="small" tone="muted">
              {`${i + 1}. ${r}`}
            </T>
          ))}
          <T variant="caption" tone="faint">
            You see only what was reported, by the names members chose for that group. Emails and unreported content are never shown here. The full procedure is in docs/MODERATION.md.
          </T>
        </Stack>
      </Card>
      <Button title="Refresh" variant="ghost" onPress={reload} style={{ marginTop: space.sm }} testID="mod-refresh" />
    </Screen>
  );
}
