/**
 * Private study groups. Talks to Supabase directly: row level security decides who can see, share,
 * report and moderate (see supabase/migrations/20261208030000_study_groups.sql), so nothing here is
 * trusted for access control. Shared content is validated before it is shown or copied.
 */
import {
  GROUP_LIMITS,
  POST_LIMITS,
  checkDisplayName,
  checkGroupName,
  checkPostBody,
  isInviteCode,
  isNumeric,
  newSrsState,
  normaliseInviteCode,
  parseGroupItem,
  type GroupItemKind,
} from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import { useAuth } from './auth';
import { supabase } from './supabase';

export interface GroupRow {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  invite_code: string;
  created_at: string;
  /** Set when Learnivo moderators have frozen the group: it can be read but nothing new can be added. */
  suspended_at?: string | null;
  suspended_reason?: string | null;
}
export interface MemberRow {
  group_id: string;
  user_id: string;
  display_name: string;
  role: 'owner' | 'member';
  joined_at: string;
}
export interface ItemRow {
  id: string;
  group_id: string;
  author_id: string;
  kind: GroupItemKind;
  title: string;
  payload: unknown;
  created_at: string;
  updated_at: string;
}
export interface PostRow {
  id: string;
  group_id: string;
  author_id: string;
  parent_id: string | null;
  body: string;
  created_at: string;
}
export interface ReportRow {
  id: string;
  group_id: string;
  item_id: string | null;
  post_id?: string | null;
  /** What was reported, recorded by the server when the report was sent. */
  excerpt?: string;
  reported_user?: string | null;
  /** Owners no longer see who reported (security review 2026-12-10); only the reporter's own rows carry it. */
  reporter_id?: string;
  /** The report is about the group owner's own post or item: only moderators can close it. */
  about_me?: boolean;
  reason: string;
  status: 'open' | 'resolved';
  created_at: string;
}

export interface BanRow {
  group_id: string;
  user_id: string;
  display_name: string;
  banned_at: string;
}

export class GroupError extends Error {}

const MESSAGES: Record<string, string> = {
  too_many_groups: 'You can own up to 10 groups. Delete one you no longer use first.',
  too_many_attempts: 'Too many wrong codes. Wait an hour, then check the code with the person who invited you.',
  group_full: 'That group is full (50 members).',
  too_many_memberships: 'You are already in 20 groups. Leave one first.',
  group_items_full: 'This group has 200 shared items. Ask the owner to remove old ones.',
  not_owner: 'Only the group owner can do that.',
  cannot_resolve_own_report: 'This report is about you, so Learnivo’s moderators will review it.',
  group_items_author_limit: 'You have shared 300 items across your groups. Remove some old ones first.',
  removed_from_group: 'The owner removed you from this group. Ask them to allow you back.',
  not_signed_in: 'Sign in to use study groups.',
  account_suspended: 'Your account is suspended from study groups by Learnivo moderators. See Study groups for the reason.',
  group_frozen: 'Learnivo moderators have frozen this group. It can be read, but nothing new can be added.',
  posting_too_fast: 'You are posting very fast. Wait a minute, then try again.',
  posting_daily_limit: "You have reached today's limit of 200 messages. Try again tomorrow.",
  duplicate_post: 'You already posted that a moment ago.',
  bad_parent: 'That message was removed, so it cannot be replied to.',
  too_many_reports: 'You have sent 20 reports today. Try again tomorrow.',
  not_moderator: 'Only Learnivo moderators can do that.',
  report_not_found: 'That report no longer exists.',
  cannot_suspend_moderator: 'A moderator account cannot be suspended.',
  user_not_found: 'That account no longer exists.',
  not_suspended: 'Your account is not suspended, so there is nothing to appeal.',
  appeal_exists: 'You have already sent an appeal about this suspension. The moderators will reply here.',
  appeal_bad_message: 'Write between 20 and 1,000 characters.',
  appeal_not_found: 'That appeal no longer exists.',
  appeal_decided: 'Another moderator has already decided that appeal.',
  appeal_bad_reply: 'Write a short reply for the student first.',
};

/** Plain-language message for a Supabase error (never shows raw database text). */
export function groupErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  for (const [code, msg] of Object.entries(MESSAGES)) if (raw.includes(code)) return msg;
  if (/fetch|network|Failed to fetch|timeout/i.test(raw)) return 'Study groups need an internet connection.';
  if (/row-level security|permission|42501/i.test(raw)) return 'You do not have access to that group any more.';
  return 'Something went wrong with the group. Please try again.';
}

function client() {
  const sb = supabase();
  const userId = useAuth.getState().session?.user.id;
  if (!sb || !userId) throw new GroupError(MESSAGES.not_signed_in);
  return { sb, userId };
}

async function run<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) throw new GroupError(groupErrorMessage(error));
  return data as T;
}

export async function listMyGroups(): Promise<(GroupRow & { role: 'owner' | 'member' })[]> {
  const { sb, userId } = client();
  const [groups, mine] = await Promise.all([
    run(sb.from('study_groups').select('*').order('created_at', { ascending: false })),
    run(sb.from('group_members').select('group_id,role').eq('user_id', userId)),
  ]);
  const roles = new Map((mine as { group_id: string; role: 'owner' | 'member' }[]).map((m) => [m.group_id, m.role]));
  return (groups as GroupRow[]).map((g) => ({ ...g, role: roles.get(g.id) ?? 'member' }));
}

export async function createGroup(input: { name: string; description: string; displayName: string }): Promise<GroupRow> {
  const problem = checkGroupName(input.name) ?? checkDisplayName(input.displayName);
  if (problem) throw new GroupError(problem);
  const { sb } = client();
  return run(sb.rpc('create_study_group', { p_name: input.name.trim(), p_description: input.description.trim().slice(0, GROUP_LIMITS.descriptionMax), p_display_name: input.displayName.trim() }));
}

export async function joinGroup(codeInput: string, displayName: string): Promise<string> {
  const code = normaliseInviteCode(codeInput);
  if (!isInviteCode(code)) throw new GroupError('Invite codes have 8 letters and numbers, like ABCD-EF23.');
  const problem = checkDisplayName(displayName);
  if (problem) throw new GroupError(problem);
  const { sb } = client();
  const id = await run<string | null>(sb.rpc('join_study_group', { p_code: code, p_display_name: displayName.trim() }));
  if (!id) throw new GroupError('No group has that code. Check it with the person who invited you.');
  return id;
}

export interface GroupDetail {
  group: GroupRow;
  me: MemberRow;
  members: MemberRow[];
  items: ItemRow[];
  posts: PostRow[];
  blocked: Set<string>;
  reports: ReportRow[];
  /** Members the owner removed (owner only); they cannot rejoin until allowed back. */
  bans: BanRow[];
}

export async function loadGroup(id: string): Promise<GroupDetail | null> {
  const { sb, userId } = client();
  const [groups, members, items, blocks, posts] = await Promise.all([
    run(sb.from('study_groups').select('*').eq('id', id)),
    run(sb.from('group_members').select('*').eq('group_id', id).order('joined_at')),
    run(sb.from('group_items').select('*').eq('group_id', id).order('created_at', { ascending: false })),
    run(sb.from('user_blocks').select('blocked_id')),
    run(sb.from('group_posts').select('*').eq('group_id', id).order('created_at', { ascending: false }).limit(300)),
  ]);
  const group = (groups as GroupRow[])[0];
  const me = (members as MemberRow[]).find((m) => m.user_id === userId);
  if (!group || !me) return null;
  const owner = me.role === 'owner';
  const [reports, bans] = owner
    ? await Promise.all([run(sb.rpc('owner_group_reports', { p_group: id })), run(sb.from('group_bans').select('*').eq('group_id', id).order('banned_at', { ascending: false }))])
    : [[], []];
  return { group, me, members: members as MemberRow[], items: items as ItemRow[], posts: posts as PostRow[], blocked: new Set((blocks as { blocked_id: string }[]).map((b) => b.blocked_id)), reports: reports as ReportRow[], bans: bans as BanRow[] };
}

/**
 * Numerical-value questions (typed answers) in a quiz. Group quizzes are four-option MCQs only, so
 * these are left out when the quiz is shared; the share list says so ("2 numerical questions aren't
 * shared yet").
 */
export function numericQuestionCount(quizId: string): number {
  const q = getState().data.quizzes[quizId];
  return q && !q.deletedAt ? q.questions.filter((x) => isNumeric(x)).length : 0;
}

/** "2 numerical questions aren't shared yet", or null when the quiz has none. */
export function numericShareNote(quizId: string): string | null {
  const n = numericQuestionCount(quizId);
  return n ? `${n} numerical question${n === 1 ? ' isn’t' : 's aren’t'} shared yet` : null;
}

/** Builds what is shared from a record in the student's own library (a copy, not a live link). */
export function payloadFromLocal(kind: GroupItemKind, localId: string): { title: string; payload: unknown } {
  const d = getState().data;
  if (kind === 'note') {
    const n = d.notes[localId];
    if (!n || n.deletedAt) throw new GroupError('Note not found');
    return { title: n.title, payload: { body: n.body, topicName: n.topicName ?? null } };
  }
  if (kind === 'quiz') {
    const q = d.quizzes[localId];
    if (!q || q.deletedAt) throw new GroupError('Quiz not found');
    const mcqs = q.questions.filter((x) => !isNumeric(x));
    if (!mcqs.length && q.questions.length) throw new GroupError('This quiz has only numerical questions, and those can’t be shared to groups yet.');
    return { title: q.title, payload: { questions: mcqs.map(({ id, prompt, options, answerIndex, explanation, difficulty }) => ({ id, prompt, options, answerIndex, explanation, ...(difficulty ? { difficulty } : {}) })), topicName: q.topicName ?? null } };
  }
  const deck = d.decks[localId];
  if (!deck || deck.deletedAt) throw new GroupError('Deck not found');
  const cards = live(d.cards).filter((c) => c.deckId === localId).map((c) => ({ front: c.front, back: c.back }));
  return { title: deck.title, payload: { cards, topicName: deck.topicName ?? null } };
}

export async function shareToGroup(groupId: string, kind: GroupItemKind, localId: string): Promise<void> {
  const { title, payload } = payloadFromLocal(kind, localId);
  const checked = parseGroupItem(kind, payload);
  if (!checked.ok) throw new GroupError(kind === 'deck' ? 'Add at least one complete card before sharing this deck.' : checked.error);
  if (JSON.stringify(checked.payload).length > 190_000) throw new GroupError('That is too large to share. Split it into smaller parts.');
  const { sb, userId } = client();
  await run(sb.from('group_items').insert({ group_id: groupId, author_id: userId, kind, title: title.trim().slice(0, GROUP_LIMITS.titleMax) || 'Untitled', payload: checked.payload }));
}

/**
 * Copies a shared item into the student's own library, after validating it. The copy is labelled
 * with where it came from, so it is never mistaken for the student's own or for checked material.
 */
export function copyToLibrary(item: Pick<ItemRow, 'kind' | 'title' | 'payload'>, from: { group: string; author: string }): { kind: GroupItemKind; id: string } {
  const parsed = parseGroupItem(item.kind, item.payload);
  if (!parsed.ok) throw new GroupError(parsed.error);
  const s = getState();
  const title = item.title.trim().slice(0, GROUP_LIMITS.titleMax) || 'Untitled';
  const credit = `Shared by ${from.author} in "${from.group}". Check it before relying on it.`;
  if (parsed.kind === 'note') {
    const n = s.create('notes', { title, body: `> ${credit}\n\n${parsed.payload.body}`, subjectId: null, topicName: parsed.payload.topicName ?? null, origin: 'import', provider: null, source: null });
    return { kind: 'note', id: n.id };
  }
  if (parsed.kind === 'quiz') {
    const q = s.create('quizzes', { title: `${title} (from ${from.group})`.slice(0, GROUP_LIMITS.titleMax), subjectId: null, topicName: parsed.payload.topicName ?? null, questions: parsed.payload.questions.map((x, i) => ({ ...x, id: `${x.id}-${i}` })), origin: 'import', sourceDocId: null });
    return { kind: 'quiz', id: q.id };
  }
  const deck = s.create('decks', { title: `${title} (from ${from.group})`.slice(0, GROUP_LIMITS.titleMax), subjectId: null, topicName: parsed.payload.topicName ?? null, origin: 'import', sourceDocId: null });
  s.createMany('cards', parsed.payload.cards.map((c) => ({ deckId: deck.id, front: c.front, back: c.back, srs: newSrsState(new Date()) })));
  return { kind: 'deck', id: deck.id };
}

export async function removeItem(itemId: string): Promise<void> {
  const { sb } = client();
  const rows = await run(sb.from('group_items').delete().eq('id', itemId).select('id'));
  if (!(rows as unknown[]).length) throw new GroupError('Only the person who shared it or the group owner can remove it.');
}

export async function reportItem(groupId: string, itemId: string, reason: string): Promise<void> {
  const r = reason.trim();
  if (r.length < GROUP_LIMITS.reasonMin) throw new GroupError('Say briefly what is wrong (for example "wrong answers" or "copied textbook").');
  const { sb, userId } = client();
  await run(sb.from('group_reports').insert({ group_id: groupId, item_id: itemId, reporter_id: userId, reason: r.slice(0, GROUP_LIMITS.reasonMax) }));
}

/** Posts a message, or a reply when `parentId` is the message that started the conversation. */
export async function sendPost(groupId: string, body: string, parentId: string | null = null): Promise<void> {
  const problem = checkPostBody(body);
  if (problem) throw new GroupError(problem);
  const { sb, userId } = client();
  await run(sb.from('group_posts').insert({ group_id: groupId, author_id: userId, parent_id: parentId, body: body.trim() }));
}

export async function removePost(postId: string): Promise<void> {
  const { sb } = client();
  const rows = await run(sb.from('group_posts').delete().eq('id', postId).select('id'));
  if (!(rows as unknown[]).length) throw new GroupError('Only the person who wrote it or the group owner can remove it.');
}

export async function reportPost(groupId: string, postId: string, reason: string): Promise<void> {
  const r = reason.trim();
  if (r.length < POST_LIMITS.reasonMin) throw new GroupError('Say briefly what is wrong (for example "rude", "spam" or "sharing exam answers").');
  const { sb, userId } = client();
  await run(sb.from('group_reports').insert({ group_id: groupId, post_id: postId, reporter_id: userId, reason: r.slice(0, POST_LIMITS.reasonMax) }));
}

/** The student's own suspension from groups, if any (null when not suspended or it has ended). */
export interface Suspension {
  reason: string;
  until: string | null;
  created_at: string;
}

export async function mySuspension(): Promise<Suspension | null> {
  const { sb, userId } = client();
  const rows = (await run(sb.from('user_suspensions').select('reason,until,created_at').eq('user_id', userId))) as Suspension[];
  const s = rows[0];
  return s && (!s.until || new Date(s.until).getTime() > Date.now()) ? s : null;
}

export interface Appeal {
  id: string;
  message: string;
  status: 'open' | 'accepted' | 'declined';
  reply: string | null;
  created_at: string;
  decided_at: string | null;
  suspension_created_at: string;
}

export const APPEAL_LIMITS = { min: 20, max: 1000 } as const;

/** The student's most recent appeal, if they have ever sent one (so a reply can still be read after the suspension ends). */
export async function myLatestAppeal(): Promise<Appeal | null> {
  const { sb, userId } = client();
  const rows = (await run(
    sb.from('suspension_appeals').select('id,message,status,reply,created_at,decided_at,suspension_created_at').eq('user_id', userId).order('created_at', { ascending: false }).limit(1),
  )) as Appeal[];
  return rows[0] ?? null;
}

/** One appeal per suspension; the database enforces it. */
export async function submitAppeal(message: string): Promise<void> {
  const m = message.trim();
  if (m.length < APPEAL_LIMITS.min) throw new GroupError(`Write at least ${APPEAL_LIMITS.min} characters so the moderators can understand your side.`);
  const { sb } = client();
  await run(sb.rpc('submit_appeal', { p_message: m.slice(0, APPEAL_LIMITS.max) }));
}

export async function resolveReport(reportId: string): Promise<void> {
  const { sb } = client();
  await run(sb.rpc('resolve_group_report', { p_report: reportId }));
}

export async function removeMember(groupId: string, userId: string): Promise<void> {
  const { sb } = client();
  const rows = await run(sb.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId).select('user_id'));
  if (!(rows as unknown[]).length) throw new GroupError('Only the group owner can remove members.');
}

/** Lets a removed member join again with the invite code (owner only; enforced by the database). */
export async function allowBack(groupId: string, userId: string): Promise<void> {
  const { sb } = client();
  const rows = await run(sb.from('group_bans').delete().eq('group_id', groupId).eq('user_id', userId).select('user_id'));
  if (!(rows as unknown[]).length) throw new GroupError('Only the owner can delete a group, and not while a report is open or the group is frozen by moderators.');
}

export async function leaveGroup(groupId: string): Promise<void> {
  const { sb, userId } = client();
  await removeMemberSelf(sb, groupId, userId);
}

async function removeMemberSelf(sb: NonNullable<ReturnType<typeof supabase>>, groupId: string, userId: string) {
  const rows = await run(sb.from('group_members').delete().eq('group_id', groupId).eq('user_id', userId).select('user_id'));
  if (!(rows as unknown[]).length) throw new GroupError('The owner cannot leave. Delete the group instead.');
}

export async function deleteGroup(groupId: string): Promise<void> {
  const { sb } = client();
  const rows = await run(sb.from('study_groups').delete().eq('id', groupId).select('id'));
  if (!(rows as unknown[]).length) throw new GroupError(MESSAGES.not_owner);
}

export async function newInviteCode(groupId: string): Promise<string> {
  const { sb } = client();
  return run(sb.rpc('regenerate_group_invite', { p_group: groupId }));
}

export async function setBlocked(userId: string, blocked: boolean): Promise<void> {
  const { sb, userId: me } = client();
  if (blocked) await run(sb.from('user_blocks').upsert({ blocker_id: me, blocked_id: userId }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true }));
  else await run(sb.from('user_blocks').delete().eq('blocker_id', me).eq('blocked_id', userId));
}
