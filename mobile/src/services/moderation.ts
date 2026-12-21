/**
 * Learnivo moderator tools. Every call is a database function that checks the moderator role and
 * records the action (see supabase/migrations/20261209100000_group_discussion_admin.sql), so nothing
 * here is trusted for access control. Moderators see only reported content, never whole groups.
 */
import { create } from 'zustand';
import { useAuth } from './auth';
import { cloudConfigured, groupsEnabled } from './config';
import { GroupError, groupErrorMessage } from './groups';
import { supabase } from './supabase';

export interface ModOverview {
  groups: number;
  frozen_groups: number;
  memberships: number;
  shared_items: number;
  posts: number;
  posts_last_day: number;
  open_reports: number;
  open_appeals: number;
  suspended_accounts: number;
  /** Students’ solutions (ADR-277); missing before that database change is applied. */
  solutions?: number;
  solutions_last_day?: number;
  open_solution_reports?: number;
}

export interface ModReport {
  id: string;
  created_at: string;
  status: 'open' | 'resolved';
  resolved_by: 'owner' | 'moderator' | null;
  reason: string;
  excerpt: string;
  kind: 'post' | 'item' | 'removed';
  group_id: string;
  group_name: string;
  group_frozen: boolean;
  reported_user: string | null;
  reported_name: string;
  reported_suspended: boolean;
  reporter_name: string;
  reports_against_user: number;
}

/** A report about a student's solution under an official question (ADR-277). */
export interface ModSolutionReport {
  id: string;
  created_at: string;
  status: 'open' | 'resolved';
  reason: string;
  excerpt: string;
  question_key: string;
  solution_id: string | null;
  solution_hidden: boolean;
  reports_on_solution: number;
  reported_user: string | null;
  reported_name: string;
  reported_suspended: boolean;
  reports_against_user: number;
}

export interface ModSuspension {
  user_id: string;
  name: string;
  reason: string;
  until: string | null;
  created_at: string;
}

export interface ModAppeal {
  id: string;
  user_id: string;
  name: string;
  message: string;
  status: 'open' | 'accepted' | 'declined';
  reply: string | null;
  created_at: string;
  decided_at: string | null;
  suspension_reason: string;
  still_suspended: boolean;
  until: string | null;
  /** True when the moderator reading it is the one who suspended the account. */
  suspended_by_me: boolean;
}

/** Work waiting for a moderator. */
export interface ModAlerts {
  open_reports: number;
  open_appeals: number;
  /** Reported students’ solutions (ADR-277). */
  open_solution_reports?: number;
  /** Feedback messages from students that nobody has closed yet. */
  open_feedback?: number;
  oldest_waiting: string | null;
}

export interface ModFrozenGroup {
  group_id: string;
  name: string;
  reason: string | null;
  frozen_at: string;
  members: number;
}

export interface ModAction {
  id: string;
  action: 'remove_content' | 'resolve_report' | 'suspend_user' | 'lift_suspension' | 'freeze_group' | 'unfreeze_group' | 'accept_appeal' | 'decline_appeal' | 'remove_solution' | 'keep_solution';
  reason: string;
  created_at: string;
  group_name: string | null;
  by_me: boolean;
}

export const ACTION_LABEL: Record<ModAction['action'], string> = {
  remove_content: 'Removed reported content',
  resolve_report: 'Closed a report without removing',
  suspend_user: 'Suspended an account',
  lift_suspension: 'Lifted a suspension',
  freeze_group: 'Froze a group',
  unfreeze_group: 'Unfroze a group',
  accept_appeal: 'Accepted an appeal and lifted the suspension',
  decline_appeal: 'Declined an appeal',
  remove_solution: 'Removed a reported solution',
  keep_solution: 'Kept a reported solution',
};

function sb() {
  const c = supabase();
  if (!c || !useAuth.getState().session) throw new GroupError('Sign in first.');
  return c;
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await sb().rpc(fn, args);
  if (error) throw new GroupError(groupErrorMessage(error));
  return data as T;
}

/** A written reason is required for every action, so the record explains itself later. */
function reasonOf(text: string): string {
  const r = text.trim();
  if (r.length < 3) throw new GroupError('Write a short reason first (it is kept in the moderation record).');
  return r.slice(0, 500);
}

/** False for everyone except moderators, including when offline or signed out. */
export async function isModerator(): Promise<boolean> {
  try {
    return (await call<boolean>('is_platform_admin')) === true;
  } catch {
    return false;
  }
}

export const loadOverview = () => call<ModOverview>('admin_overview');
export const loadReports = (status: 'open' | 'resolved') => call<ModReport[]>('admin_reports', { p_status: status });
export const loadSuspended = () => call<ModSuspension[]>('admin_suspended');
export const loadFrozen = () => call<ModFrozenGroup[]>('admin_frozen_groups');
export const loadActions = () => call<ModAction[]>('admin_actions');
export const closeReport = (id: string, reason: string) => call<void>('admin_resolve_report', { p_report: id, p_reason: reasonOf(reason) });
export const removeReported = (id: string, reason: string) => call<void>('admin_remove_content', { p_report: id, p_reason: reasonOf(reason) });
export const suspendAccount = (userId: string, days: number | null, reason: string) => call<void>('admin_suspend_user', { p_user: userId, p_days: days, p_reason: reasonOf(reason) });
export const liftSuspension = (userId: string, reason: string) => call<void>('admin_lift_suspension', { p_user: userId, p_reason: reasonOf(reason) });
export const freezeGroup = (groupId: string, freeze: boolean, reason: string) => call<void>('admin_freeze_group', { p_group: groupId, p_freeze: freeze, p_reason: reasonOf(reason) });
export const loadSolutionReports = (status: 'open' | 'resolved') => call<ModSolutionReport[]>('admin_solution_reports', { p_status: status });
export const removeSolution = (id: string, reason: string) => call<void>('admin_remove_solution', { p_report: id, p_reason: reasonOf(reason) });
export const keepSolution = (id: string, reason: string) => call<void>('admin_keep_solution', { p_report: id, p_reason: reasonOf(reason) });
export const loadAppeals = (status: 'open' | 'decided') => call<ModAppeal[]>('admin_appeals', { p_status: status });
export const decideAppeal = (id: string, accept: boolean, reply: string) => call<void>('admin_decide_appeal', { p_appeal: id, p_accept: accept, p_reply: reasonOf(reply) });

/**
 * Reports, appeals and feedback waiting for this moderator, shown on Home and Study groups so they
 * do not have to open the console to find out. Always null for students. Once an account is known not to
 * be a moderator it is not asked about again until the app restarts or the account changes.
 */
export const useModAlerts = create<{ alerts: ModAlerts | null; notModerator: string | null }>(() => ({ alerts: null, notModerator: null }));

export async function refreshModAlerts(): Promise<void> {
  const userId = useAuth.getState().session?.user.id;
  if (!userId || !cloudConfigured()) {
    useModAlerts.setState({ alerts: null, notModerator: null });
    return;
  }
  if (useModAlerts.getState().notModerator === userId) return;
  try {
    const a = await call<ModAlerts | null>('moderator_alerts');
    if (useAuth.getState().session?.user.id !== userId) return; // the account changed while waiting
    useModAlerts.setState(a ? { alerts: a, notModerator: null } : { alerts: null, notModerator: userId });
  } catch {
    // Offline or the server is busy: keep what was shown last.
  }
}

/** "2 reports and 1 appeal waiting", or null when nothing is waiting. */
export function alertsText(a: ModAlerts | null): string | null {
  const reports = a ? a.open_reports + (a.open_solution_reports ?? 0) : 0;
  if (!a || !groupsEnabled() || reports + a.open_appeals === 0) return null;
  const parts = [
    reports ? `${reports} report${reports === 1 ? '' : 's'}` : null,
    a.open_appeals ? `${a.open_appeals} appeal${a.open_appeals === 1 ? '' : 's'}` : null,
  ].filter(Boolean);
  return `${parts.join(' and ')} waiting`;
}

/** "3 feedback messages waiting", or null when none is waiting (or the account is not a moderator). */
export function feedbackText(a: ModAlerts | null): string | null {
  const n = a?.open_feedback ?? 0;
  return n ? `${n} feedback message${n === 1 ? '' : 's'} waiting` : null;
}
