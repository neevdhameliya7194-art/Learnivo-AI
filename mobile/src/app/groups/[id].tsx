import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { Copy, Flag, KeyRound, LibraryBig, LogOut, Share2, Trash2, UserX, Users } from 'lucide-react-native';
import { useCallback, useEffect, useState } from 'react';
import { formatInviteCode, parseGroupItem, type GroupItemKind } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, Input, Row, Screen, Segmented, SectionHeader, Stack, T } from '@/components/ui/core';
import { Discussion } from '@/components/groups/Discussion';
import { confirm, toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { byUpdatedDesc, useCollection } from '@/hooks/useCollection';
import {
  allowBack,
  copyToLibrary,
  deleteGroup,
  leaveGroup,
  loadGroup,
  newInviteCode,
  numericShareNote,
  removeItem,
  removeMember,
  removePost,
  reportItem,
  resolveReport,
  setBlocked,
  shareToGroup,
  type GroupDetail,
  type ItemRow,
} from '@/services/groups';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const KIND_LABEL: Record<GroupItemKind, string> = { note: 'Note', quiz: 'Quiz', deck: 'Flashcards' };

export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Remember which group the loaded data belongs to, so opening another group shows "Loading…"
  // instead of the previous group.
  const [loaded, setLoaded] = useState<{ id: string; detail: GroupDetail | null } | undefined>(undefined);
  const d = loaded?.id === String(id) ? loaded.detail : undefined;
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [shareKind, setShareKind] = useState<GroupItemKind>('note');
  const [open, setOpen] = useState<string | null>(null);
  const [reporting, setReporting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const notes = useCollection('notes', { sort: byUpdatedDesc });
  const quizzes = useCollection('quizzes', { sort: byUpdatedDesc });
  const decks = useCollection('decks', { sort: byUpdatedDesc });
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  useEffect(() => {
    let alive = true;
    loadGroup(String(id))
      .then((r) => alive && (setLoaded({ id: String(id), detail: r }), setError(null)))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : 'Could not load the group'));
    return () => {
      alive = false;
    };
  }, [id, version]);

  const attempt = async (fn: () => Promise<unknown>, done?: string) => {
    try {
      await fn();
      if (done) toast(done, 'success');
      reload();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Something went wrong', 'error');
    }
  };

  if (error || d === null) {
    return (
      <Screen title="Study group" back>
        <EmptyState icon={Users} title={error ? 'Could not open the group' : 'Group not found'} body={error ?? 'You may have left it, been removed, or the owner deleted it.'} />
      </Screen>
    );
  }
  if (d === undefined) {
    return (
      <Screen title="Study group" back>
        <T tone="faint">Loading…</T>
      </Screen>
    );
  }

  const owner = d.me.role === 'owner';
  const nameOf = (userId: string) => d.members.find((m) => m.user_id === userId)?.display_name ?? 'A former member';
  const visible = d.items.filter((i) => !d.blocked.has(i.author_id));
  const hidden = d.items.length - visible.length;
  const openReports = d.reports.filter((r) => r.status === 'open');
  const mine = shareKind === 'note' ? notes.map((n) => ({ id: n.id, title: n.title })) : shareKind === 'quiz' ? quizzes.map((q) => ({ id: q.id, title: q.title })) : decks.map((k) => ({ id: k.id, title: k.title }));

  const copy = (item: ItemRow) => {
    try {
      const r = copyToLibrary(item, { group: d.group.name, author: nameOf(item.author_id) });
      toast('Copied to your library', 'success');
      router.push(r.kind === 'note' ? `/note/${r.id}` : r.kind === 'quiz' ? `/quiz/${r.id}` : `/deck/${r.id}`);
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not copy it', 'error');
    }
  };

  return (
    <Screen title={d.group.name} subtitle={d.group.description || `${d.members.length} member${d.members.length === 1 ? '' : 's'}`} back>
      <Card>
        <Stack gap={space.sm}>
          <T variant="smallStrong">Invite code</T>
          <Row gap={space.sm} wrap>
            <T variant="h2" selectable testID="group-code">
              {formatInviteCode(d.group.invite_code)}
            </T>
            <Button
              title="Copy"
              icon={Copy}
              size="sm"
              variant="ghost"
              onPress={async () => {
                await Clipboard.setStringAsync(formatInviteCode(d.group.invite_code));
                toast('Invite code copied');
              }}
            />
            {owner ? (
              <Button
                title="New code"
                icon={KeyRound}
                size="sm"
                variant="ghost"
                onPress={async () => {
                  if (await confirm('Make a new code?', 'The old code will stop working. Members stay in the group.', 'New code')) void attempt(() => newInviteCode(d.group.id), 'New invite code ready');
                }}
                testID="group-new-code"
              />
            ) : null}
          </Row>
          <T variant="caption" tone="faint">
            Share it only with classmates you want in this group. Up to 50 members.
          </T>
        </Stack>
      </Card>

      {owner && openReports.length ? (
        <>
          <SectionHeader title={`Reports to review (${openReports.length})`} />
          <Stack gap={space.sm}>
            {openReports.map((r) => {
              const item = d.items.find((i) => i.id === r.item_id);
              const post = r.post_id ? d.posts.find((p) => p.id === r.post_id) : undefined;
              return (
                <Card key={r.id} testID="group-report">
                  <T variant="bodyStrong">
                    {item ? `"${item.title}" by ${nameOf(item.author_id)}` : post ? `Message by ${nameOf(post.author_id)}` : r.excerpt ? 'Something that was already removed' : 'An item that was already removed'}
                  </T>
                  {post || (!item && r.excerpt) ? (
                    <T variant="small" tone="muted" testID="group-report-excerpt">
                      {`"${post ? post.body.slice(0, 500) : r.excerpt}"`}
                    </T>
                  ) : null}
                  <T variant="small">Reason: {r.reason}</T>
                  <T variant="caption" tone="faint">
                    {r.about_me ? 'About your post or item. Learnivo’s moderators will review it.' : 'Reported by a member'} · {relativeTime(r.created_at)}
                  </T>
                  {r.about_me ? null : (
                  <Row gap={space.sm} wrap style={{ marginTop: space.xs }}>
                    {post ? <Button title="Remove message" icon={Trash2} size="sm" variant="danger" onPress={() => void attempt(async () => (await removePost(post.id), await resolveReport(r.id)), 'Message removed')} testID="group-report-remove-post" /> : null}
                    {item ? <Button title="Remove item" icon={Trash2} size="sm" variant="danger" onPress={() => void attempt(async () => (await removeItem(item.id), await resolveReport(r.id)), 'Item removed')} /> : null}
                    <Button title="Mark as handled" size="sm" variant="secondary" onPress={() => void attempt(() => resolveReport(r.id), 'Report closed')} testID="group-resolve" />
                  </Row>
                  )}
                </Card>
              );
            })}
          </Stack>
        </>
      ) : null}

      <SectionHeader title="Shared in this group" />
      <Button title={sharing ? 'Close' : 'Share something of mine'} icon={Share2} variant={sharing ? 'ghost' : 'secondary'} onPress={() => setSharing(!sharing)} testID="group-share-open" />
      {sharing ? (
        <Card style={{ marginTop: space.sm }}>
          <Stack gap={space.sm}>
            <Segmented
              options={[
                { value: 'note', label: 'Notes' },
                { value: 'quiz', label: 'Quizzes' },
                { value: 'deck', label: 'Flashcards' },
              ]}
              value={shareKind}
              onChange={setShareKind}
            />
            <T variant="caption" tone="faint">
              A copy is shared; later edits to yours are not. Members can copy it into their own library.
            </T>
            {mine.length ? (
              mine.slice(0, 30).map((m) => (
                <Row key={m.id} gap={space.sm} style={{ justifyContent: 'space-between' }}>
                  <Stack gap={2} style={{ flex: 1 }}>
                    <T variant="small" numberOfLines={1}>
                      {m.title}
                    </T>
                    {shareKind === 'quiz' && numericShareNote(m.id) ? (
                      <T variant="caption" tone="faint" testID="group-share-numeric-note">
                        {numericShareNote(m.id)}
                      </T>
                    ) : null}
                  </Stack>
                  <Button
                    title="Share"
                    size="sm"
                    onPress={() =>
                      void attempt(async () => {
                        await shareToGroup(d.group.id, shareKind, m.id);
                        setSharing(false);
                      }, 'Shared with the group')
                    }
                    testID="group-share-item"
                  />
                </Row>
              ))
            ) : (
              <T variant="small" tone="faint">
                Nothing of this kind in your library yet.
              </T>
            )}
          </Stack>
        </Card>
      ) : null}

      <Stack gap={space.sm} style={{ marginTop: space.sm }}>
        {visible.map((item) => {
          const parsed = parseGroupItem(item.kind, item.payload);
          const mineItem = item.author_id === d.me.user_id;
          return (
            <Card key={item.id} testID="group-shared">
              <Row gap={space.sm} style={{ justifyContent: 'space-between' }}>
                <T variant="bodyStrong" style={{ flex: 1 }}>
                  {item.title}
                </T>
                <Badge label={KIND_LABEL[item.kind] ?? 'Item'} tone="secondary" />
              </Row>
              <T variant="caption" tone="faint">
                {mineItem ? 'Shared by you' : `Shared by ${nameOf(item.author_id)}`} · {relativeTime(item.created_at)}
                {parsed.ok ? (parsed.kind === 'quiz' ? ` · ${parsed.payload.questions.length} questions` : parsed.kind === 'deck' ? ` · ${parsed.payload.cards.length} cards` : '') : ''}
              </T>
              {!parsed.ok ? (
                <T variant="small" tone="danger">
                  {parsed.error}
                </T>
              ) : open === item.id && parsed.kind === 'note' ? (
                <Markdown source={parsed.payload.body} compact />
              ) : null}
              <Row gap={space.xs} wrap style={{ marginTop: space.xs }}>
                {parsed.ok && parsed.kind === 'note' ? <Chip label={open === item.id ? 'Hide' : 'Read'} onPress={() => setOpen(open === item.id ? null : item.id)} /> : null}
                {parsed.ok ? <Chip label="Copy to my library" icon={LibraryBig} onPress={() => copy(item)} testID="group-copy" /> : null}
                {!mineItem ? <Chip label="Report" icon={Flag} onPress={() => setReporting(reporting === item.id ? null : item.id)} testID="group-report-open" /> : null}
                {mineItem || owner ? (
                  <Chip
                    label="Remove"
                    icon={Trash2}
                    onPress={async () => {
                      if (await confirm('Remove from the group?', mineItem ? 'Members will no longer see it. Your own copy stays in your library.' : 'Members will no longer see it.', 'Remove', true)) void attempt(() => removeItem(item.id), 'Removed');
                    }}
                    testID="group-remove-item"
                  />
                ) : null}
              </Row>
              {reporting === item.id ? (
                <Stack gap={space.xs} style={{ marginTop: space.sm }}>
                  <Input label="What is wrong with it?" value={reason} onChangeText={setReason} placeholder="e.g. wrong answers, copied textbook, rude" maxLength={500} testID="group-report-reason" />
                  <Button
                    title="Send report"
                    size="sm"
                    variant="danger"
                    onPress={() =>
                      void attempt(async () => {
                        await reportItem(d.group.id, item.id, reason);
                        setReporting(null);
                        setReason('');
                      }, 'Report sent to the group owner and Learnivo moderators')
                    }
                    testID="group-report-send"
                  />
                </Stack>
              ) : null}
            </Card>
          );
        })}
        {!visible.length ? <EmptyState icon={Share2} title="Nothing shared yet" body="Share a note, quiz or flashcard deck from your library." /> : null}
        {hidden ? (
          <T variant="caption" tone="faint">
            {hidden} item{hidden === 1 ? '' : 's'} hidden from people you blocked.
          </T>
        ) : null}
      </Stack>

      <SectionHeader title="Discussion" />
      <Discussion d={d} attempt={attempt} />

      <SectionHeader title={`Members (${d.members.length})`} />
      <Card>
        <Stack gap={space.sm}>
          {d.members.map((m) => {
            const isMe = m.user_id === d.me.user_id;
            const blocked = d.blocked.has(m.user_id);
            return (
              <Row key={m.user_id} gap={space.sm} wrap style={{ justifyContent: 'space-between' }}>
                <T variant="small" style={{ flex: 1 }}>
                  {m.display_name}
                  {isMe ? ' (you)' : ''}
                  {m.role === 'owner' ? ' · owner' : ''}
                  {blocked ? ' · blocked' : ''}
                </T>
                {!isMe ? <Chip label={blocked ? 'Unblock' : 'Block'} icon={UserX} onPress={() => void attempt(() => setBlocked(m.user_id, !blocked), blocked ? 'Unblocked' : 'Blocked: their items and messages are hidden for you')} testID="group-block" /> : null}
                {owner && !isMe ? (
                  <Chip
                    label="Remove"
                    onPress={async () => {
                      if (await confirm(`Remove ${m.display_name}?`, 'They lose access and cannot rejoin with the code unless you allow them back. What they shared stays until you remove it.', 'Remove', true)) void attempt(() => removeMember(d.group.id, m.user_id), 'Member removed');
                    }}
                    testID="group-remove-member"
                  />
                ) : null}
              </Row>
            );
          })}
        </Stack>
      </Card>

      {owner && d.bans.length ? (
        <>
          <SectionHeader title={`Removed (${d.bans.length})`} />
          <Card>
            <Stack gap={space.sm}>
              {d.bans.map((b) => (
                <Row key={b.user_id} gap={space.sm} wrap style={{ justifyContent: 'space-between' }}>
                  <T variant="small" style={{ flex: 1 }}>
                    {b.display_name || 'A former member'} · removed {relativeTime(b.banned_at)}
                  </T>
                  <Chip label="Allow back" onPress={() => void attempt(() => allowBack(d.group.id, b.user_id), 'They can join again with the code')} testID="group-allow-back" />
                </Row>
              ))}
            </Stack>
          </Card>
        </>
      ) : null}

      <Stack gap={space.sm} style={{ marginTop: space.lg }}>
        {owner ? (
          <Button
            title="Delete group"
            icon={Trash2}
            variant="danger"
            onPress={async () => {
              if (await confirm('Delete this group?', 'Everything shared in it is removed for every member. Copies people made in their own libraries stay. This cannot be undone.', 'Delete', true))
                void attempt(async () => {
                  await deleteGroup(d.group.id);
                  router.replace('/groups');
                }, 'Group deleted');
            }}
            testID="group-delete"
          />
        ) : (
          <Button
            title="Leave group"
            icon={LogOut}
            variant="secondary"
            onPress={async () => {
              if (await confirm('Leave this group?', 'You can rejoin later with the invite code.', 'Leave', true))
                void attempt(async () => {
                  await leaveGroup(d.group.id);
                  router.replace('/groups');
                }, 'You left the group');
            }}
            testID="group-leave"
          />
        )}
      </Stack>
    </Screen>
  );
}
