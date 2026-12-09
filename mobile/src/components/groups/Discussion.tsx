import { Flag, MessageCircle, Reply, Send, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { GROUP_RULES, POST_LIMITS, checkPostBody, threadPosts } from '@learnivo/shared';
import { Button, Card, Chip, EmptyState, Input, Row, Stack, T } from '@/components/ui/core';
import { confirm } from '@/components/ui/feedback';
import { removePost, reportPost, sendPost, type GroupDetail, type PostRow } from '@/services/groups';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

/**
 * Text-only discussion of one private group. Messages are shown as plain text (links are not
 * clickable and nothing is rendered as Markdown), because they were written by other students.
 */
export function Discussion({ d, attempt }: { d: GroupDetail; attempt: (fn: () => Promise<unknown>, done?: string) => Promise<void> }) {
  const { c } = useTheme();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [reporting, setReporting] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [rules, setRules] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const owner = d.me.role === 'owner';
  const frozen = !!d.group.suspended_at;
  const nameOf = (userId: string) => (userId === d.me.user_id ? 'You' : (d.members.find((m) => m.user_id === userId)?.display_name ?? 'A former member'));
  const { threads, hidden } = threadPosts(d.posts, d.blocked);

  const send = async (body: string, parent: string | null, after: () => void) => {
    const p = checkPostBody(body);
    setProblem(p);
    if (p || busy) return;
    setBusy(true);
    await attempt(async () => {
      await sendPost(d.group.id, body, parent);
      after();
    });
    setBusy(false);
  };

  const message = (p: PostRow, isReply: boolean) => {
    const mine = p.author_id === d.me.user_id;
    return (
      <View key={p.id} testID={isReply ? 'post-reply' : 'post'} style={isReply ? { marginLeft: space.md, paddingLeft: space.sm, borderLeftWidth: 2, borderLeftColor: c.border } : undefined}>
        <T variant="caption" tone="faint">
          {nameOf(p.author_id)}
          {d.members.find((m) => m.user_id === p.author_id)?.role === 'owner' ? ' · owner' : ''} · {relativeTime(p.created_at)}
        </T>
        <T variant="body" selectable testID="post-body">
          {p.body}
        </T>
        <Row gap={space.xs} wrap style={{ marginTop: space.xs }}>
          {!isReply && !frozen ? <Chip label="Reply" icon={Reply} onPress={() => (setReplyTo(replyTo === p.id ? null : p.id), setReplyText(''), setProblem(null))} testID="post-reply-open" /> : null}
          {!mine ? <Chip label="Report" icon={Flag} onPress={() => (setReporting(reporting === p.id ? null : p.id), setReason(''))} testID="post-report-open" /> : null}
          {mine || owner ? (
            <Chip
              label="Remove"
              icon={Trash2}
              onPress={async () => {
                if (await confirm('Remove this message?', isReply ? 'It is removed for everyone.' : 'It is removed for everyone, with its replies.', 'Remove', true)) void attempt(() => removePost(p.id), 'Message removed');
              }}
              testID="post-remove"
            />
          ) : null}
        </Row>
        {reporting === p.id ? (
          <Stack gap={space.xs} style={{ marginTop: space.sm }}>
            <Input label="What is wrong with it?" value={reason} onChangeText={setReason} placeholder="e.g. rude, spam, sharing exam answers" maxLength={POST_LIMITS.reasonMax} testID="post-report-reason" />
            <Button
              title="Send report"
              size="sm"
              variant="danger"
              onPress={() =>
                void attempt(async () => {
                  await reportPost(d.group.id, p.id, reason);
                  setReporting(null);
                  setReason('');
                }, 'Report sent to the group owner and Learnivo moderators')
              }
              testID="post-report-send"
            />
          </Stack>
        ) : null}
      </View>
    );
  };

  return (
    <Stack gap={space.sm}>
      {frozen ? (
        <Card testID="group-frozen">
          <T variant="smallStrong" tone="danger">
            Learnivo moderators have frozen this group.
          </T>
          <T variant="small">{d.group.suspended_reason ? `Reason: ${d.group.suspended_reason}` : 'It can still be read, but nothing new can be posted or shared.'}</T>
        </Card>
      ) : (
        <Card>
          <Stack gap={space.sm}>
            <Input
              label="Message to the group"
              value={text}
              onChangeText={(v) => (setText(v), setProblem(null))}
              placeholder="Ask a question or share a tip"
              multiline
              maxLength={POST_LIMITS.bodyMax}
              hint={text.length > POST_LIMITS.bodyMax - 200 ? `${text.length} of ${POST_LIMITS.bodyMax} characters` : undefined}
              testID="post-text"
            />
            {problem && !replyTo ? (
              <T variant="small" tone="danger" accessibilityRole="alert" testID="post-problem">
                {problem}
              </T>
            ) : null}
            <Row gap={space.sm} wrap>
              <Button title="Post" icon={Send} size="sm" onPress={() => void send(text, null, () => setText(''))} loading={busy && !replyTo} disabled={busy} testID="post-send" />
              <Button title={rules ? 'Hide group rules' : 'Group rules'} size="sm" variant="ghost" onPress={() => setRules(!rules)} testID="post-rules-open" />
            </Row>
            {rules ? (
              <View testID="post-rules" style={{ gap: space.xs }}>
                {GROUP_RULES.map((r, i) => (
                  <T key={i} variant="small" tone="muted">
                    {`${i + 1}. ${r}`}
                  </T>
                ))}
              </View>
            ) : (
              <T variant="caption" tone="faint">
                Text only. Everyone in this group can read it. Do not post contact details or exam answers.
              </T>
            )}
          </Stack>
        </Card>
      )}

      {threads.map((t) => (
        <Card key={t.post.id} testID="post-thread">
          <Stack gap={space.sm}>
            {message(t.post, false)}
            {t.replies.map((r) => message(r, true))}
            {replyTo === t.post.id ? (
              <Stack gap={space.xs} style={{ marginLeft: space.md }}>
                <Input label="Your reply" value={replyText} onChangeText={(v) => (setReplyText(v), setProblem(null))} multiline maxLength={POST_LIMITS.bodyMax} testID="post-reply-text" />
                {problem ? (
                  <T variant="small" tone="danger" accessibilityRole="alert" testID="post-problem">
                    {problem}
                  </T>
                ) : null}
                <Button title="Send reply" icon={Send} size="sm" onPress={() => void send(replyText, t.post.id, () => (setReplyText(''), setReplyTo(null)))} loading={busy} disabled={busy} testID="post-reply-send" />
              </Stack>
            ) : null}
          </Stack>
        </Card>
      ))}
      {!threads.length ? <EmptyState icon={MessageCircle} title="No messages yet" body={frozen ? 'Nothing was posted before the group was frozen.' : 'Start the conversation: ask a question or share a study tip.'} /> : null}
      {hidden ? (
        <T variant="caption" tone="faint">
          {hidden} message{hidden === 1 ? '' : 's'} hidden from people you blocked.
        </T>
      ) : null}
      {d.posts.length >= 300 ? (
        <T variant="caption" tone="faint">
          Showing the latest 300 messages.
        </T>
      ) : null}
    </Stack>
  );
}
