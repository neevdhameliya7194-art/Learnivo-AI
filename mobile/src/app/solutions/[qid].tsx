import {
  COMMUNITY_RULES,
  SOLUTION_LIMITS,
  checkCommunityName,
  checkSolutionBody,
  finalAnswerMatches,
  normaliseFinalAnswer,
  officialAnswerNote,
  officialPaperTitle,
  officialQuestionByQid,
  solutionKeyOf,
  type QuizQuestion,
} from '@learnivo/shared';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2, Flag, MessagesSquare, ThumbsUp, Trash2, UserX } from 'lucide-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { OfficialOption, OfficialStem } from '@/components/OfficialQuestion';
import { Badge, Button, Card, Chip, EmptyState, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { Markdown } from '@/components/ui/Markdown';
import { useAuth } from '@/services/auth';
import {
  blockAuthor,
  deleteSolution,
  loadBlocked,
  loadCommunityName,
  loadSolutions,
  postSolution,
  reportSolution,
  setCommunityName,
  unblockStudent,
  useCommunityName,
  voteSolution,
  type BlockedStudent,
  type Solution,
  type SolutionSort,
} from '@/services/community';
import { cloudConfigured } from '@/services/config';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Please try again.');

/**
 * Students' worked solutions to one official question (ADR-277): read, mark helpful, report, block,
 * and share your own under a community name. Everything is checked again by the database.
 */
export default function SolutionsScreen() {
  const params = useLocalSearchParams<{ qid?: string; paper?: string }>();
  const found = useMemo(() => officialQuestionByQid(String(params.qid ?? ''), params.paper ? String(params.paper) : undefined), [params.qid, params.paper]);
  const signedIn = useAuth((s) => !!s.session);
  const { c } = useTheme();

  if (!found) {
    return (
      <Screen title="Students’ solutions" back>
        <EmptyState icon={MessagesSquare} title="Question not found" body="This question isn’t in Learnivo’s official papers any more." action="Official papers" onAction={() => router.replace('/official-papers')} />
      </Screen>
    );
  }
  const { paper, question, quiz } = found;
  const key = solutionKeyOf(question.ref.qid);

  return (
    <Screen title="Students’ solutions" subtitle={`JEE Main ${officialPaperTitle(paper)} · Q${question.ref.n} · ${question.subject}`} back>
      <Card testID="solutions-question">
        <OfficialStem official={question.ref} />
        {question.type === 'mcq' ? (
          <Stack gap={space.xs}>
            {[0, 1, 2, 3].map((oi) => (
              <Row key={oi}>
                <T variant="smallStrong" style={{ width: 22 }}>
                  {String.fromCharCode(65 + oi)}
                </T>
                <View style={{ flex: 1 }}>
                  <OfficialOption official={question.ref} index={oi} />
                </View>
              </Row>
            ))}
          </Stack>
        ) : (
          <Badge label="Numerical answer" tone="secondary" />
        )}
        <Row style={{ alignItems: 'flex-start' }}>
          <CheckCircle2 size={18} color={c.success} />
          <T variant="small" tone="success" style={{ flex: 1 }} testID="solutions-key">
            {officialAnswerNote(question)} NTA publishes answers only, so these solutions are written by students.
          </T>
        </Row>
      </Card>

      {!cloudConfigured() ? (
        <Card>
          <T variant="bodyStrong">Not available in this version</T>
          <T tone="muted">Students’ solutions need Learnivo’s online service, which this copy of the app isn’t connected to.</T>
        </Card>
      ) : !signedIn ? (
        <Card testID="solutions-sign-in">
          <T variant="bodyStrong">Sign in to see students’ solutions</T>
          <T tone="muted">Solutions are shared between signed-in students only. Sign in to read them, mark the helpful ones and share your own.</T>
          <Button title="Sign in" onPress={() => router.push('/account')} />
        </Card>
      ) : (
        <SignedIn solutionKey={key} quiz={quiz} />
      )}
    </Screen>
  );
}

function SignedIn({ solutionKey, quiz }: { solutionKey: string; quiz: QuizQuestion }) {
  const [sort, setSort] = useState<SolutionSort>('helpful');
  const [list, setList] = useState<Solution[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  // Only this account’s name: never show the previous account’s while switching.
  const userId = useAuth((s) => s.session?.user.id ?? null);
  const name = useCommunityName((s) => (s.userId === userId ? s.name : undefined));

  useEffect(() => {
    let alive = true;
    loadSolutions(solutionKey, sort)
      .then((l) => alive && (setList(l), setError(null)))
      .catch((e) => alive && setError(message(e)));
    return () => {
      alive = false;
    };
  }, [solutionKey, sort, version]);

  useEffect(() => {
    loadCommunityName().catch(() => undefined);
  }, []);

  const update = (id: string, change: Partial<Solution>) => setList((l) => l?.map((s) => (s.id === id ? { ...s, ...change } : s)) ?? null);
  const mine = list?.find((s) => s.mine);

  return (
    <Stack gap={space.md}>
      <Stack gap={space.sm}>
        <SectionHeader title={list ? `${list.length} ${list.length === 1 ? 'solution' : 'solutions'}` : 'Solutions'} />
        <Segmented
          options={[
            { value: 'helpful', label: 'Most helpful' },
            { value: 'newest', label: 'Newest' },
          ]}
          value={sort}
          onChange={(v) => setSort(v as SolutionSort)}
        />
      </Stack>

      {error ? (
        <Card>
          <T tone="danger" accessibilityRole="alert">
            {error}
          </T>
          <Button title="Try again" variant="secondary" size="sm" onPress={() => (setError(null), reload())} />
        </Card>
      ) : list === null ? (
        <T tone="faint">Loading solutions…</T>
      ) : list.length === 0 ? (
        <Card testID="solutions-empty">
          <T variant="bodyStrong">No solutions yet</T>
          <T tone="muted">Be the first to explain how to solve it. Your working could help hundreds of students.</T>
        </Card>
      ) : (
        list.map((s) => <SolutionCard key={s.id} s={s} quiz={quiz} solutionKey={solutionKey} onChange={(c) => update(s.id, c)} onGone={reload} />)
      )}

      {mine ? null : name === undefined ? null : name === null ? (
        <NameSetup />
      ) : (
        <Composer solutionKey={solutionKey} name={name} onPosted={() => (setSort('newest'), reload())} />
      )}

      <BlockedList onChange={reload} />
    </Stack>
  );
}

function SolutionCard({ s, quiz, solutionKey, onChange, onGone }: { s: Solution; quiz: QuizQuestion; solutionKey: string; onChange: (c: Partial<Solution>) => void; onGone: () => void }) {
  const { c } = useTheme();
  const [reporting, setReporting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const match = finalAnswerMatches(quiz, s.final_answer);

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(message(e), 'error');
    } finally {
      setBusy(false);
    }
  };

  const vote = () =>
    run(async () => {
      const on = !s.voted;
      onChange({ voted: on, helpful: s.helpful + (on ? 1 : -1) });
      try {
        onChange({ voted: on, helpful: await voteSolution(s.id, on) });
      } catch (e) {
        onChange({ voted: s.voted, helpful: s.helpful });
        throw e;
      }
    });

  return (
    <Card testID={`solution-${s.id}`}>
      <Row wrap>
        <T variant="smallStrong">{s.name}</T>
        <T variant="small" tone="faint">
          {relativeTime(s.created_at)}
        </T>
        {s.mine ? <Badge label="You" tone="secondary" /> : null}
      </Row>
      {s.hidden ? (
        <T variant="small" tone="warning" testID="solution-hidden">
          {s.hidden_reason ?? 'Hidden while a moderator reviews it.'} Only you can see it now.
        </T>
      ) : null}
      {s.final_answer ? (
        <Badge
          label={match === true ? `Answer ${s.final_answer} · matches NTA’s key` : match === false ? `Answer ${s.final_answer} · differs from NTA’s key` : `Answer ${s.final_answer}`}
          tone={match === true ? 'accent' : match === false ? 'warning' : 'muted'}
        />
      ) : null}
      <Markdown source={s.body} compact />
      <Row wrap>
        <Pressable
          onPress={s.mine ? undefined : () => void vote()}
          disabled={s.mine || busy}
          accessibilityRole="button"
          accessibilityState={{ selected: s.voted, disabled: s.mine }}
          accessibilityLabel={`Helpful: ${s.helpful} ${s.helpful === 1 ? 'student' : 'students'}${s.mine ? '' : s.voted ? '. You marked it helpful; tap to undo' : '. Tap if it helped you'}`}
          testID={`solution-helpful-${s.id}`}
          style={[styles.helpful, { borderColor: s.voted ? c.accent : c.border, backgroundColor: s.voted ? c.accentSoft : 'transparent' }]}>
          <ThumbsUp size={16} color={s.voted ? c.accent : c.textMuted} />
          <T variant="smallStrong" tone={s.voted ? 'accent' : 'muted'}>
            {`Helpful · ${s.helpful}`}
          </T>
        </Pressable>
        {s.mine ? (
          <Button
            title="Delete"
            icon={Trash2}
            size="sm"
            variant="ghost"
            testID={`solution-delete-${s.id}`}
            onPress={() =>
              void (async () => {
                if (!(await confirm('Delete your solution?', 'It disappears for everyone, along with its helpful marks.', 'Delete', true))) return;
                await run(async () => {
                  await deleteSolution(solutionKey, s.id);
                  toast('Solution deleted', 'success');
                  onGone();
                });
              })()
            }
          />
        ) : (
          <>
            {s.reported ? (
              <T variant="small" tone="faint">
                Reported
              </T>
            ) : (
              <Button title="Report" icon={Flag} size="sm" variant="ghost" testID={`solution-report-${s.id}`} onPress={() => setReporting((r) => !r)} />
            )}
            <Button
              title="Block"
              icon={UserX}
              size="sm"
              variant="ghost"
              testID={`solution-block-${s.id}`}
              onPress={() =>
                void (async () => {
                  if (!(await confirm(`Block ${s.name}?`, 'You won’t see their solutions or group posts any more. They aren’t told. You can unblock them at the bottom of this page.', 'Block', true))) return;
                  await run(async () => {
                    await blockAuthor(s.author_id);
                    toast(`${s.name} is blocked`, 'success');
                    onGone();
                  });
                })()
              }
            />
          </>
        )}
      </Row>
      {reporting && !s.reported ? (
        <Stack gap={space.sm}>
          <Input label="What’s wrong with it?" placeholder="For example: rude, spam, wrong on purpose" value={reason} onChangeText={setReason} maxLength={SOLUTION_LIMITS.reasonMax} testID="report-reason" />
          <Row>
            <Button
              title="Send report"
              size="sm"
              variant="danger"
              loading={busy}
              testID="report-send"
              onPress={() =>
                void run(async () => {
                  await reportSolution(s.id, reason);
                  setReporting(false);
                  onChange({ reported: true });
                  toast('Thanks. A Learnivo moderator will look at it.', 'success');
                })
              }
            />
            <Button title="Cancel" size="sm" variant="ghost" onPress={() => setReporting(false)} />
          </Row>
        </Stack>
      ) : null}
    </Card>
  );
}

function Rules() {
  return (
    <Stack gap={space.xs} testID="community-rules">
      {COMMUNITY_RULES.map((r, i) => (
        <T key={i} variant="small" tone="muted">
          {`${i + 1}. ${r}`}
        </T>
      ))}
    </Stack>
  );
}

function NameSetup({ initial, onDone }: { initial?: string; onDone?: () => void }) {
  const [value, setValue] = useState(initial ?? '');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const save = async () => {
    const problem = checkCommunityName(value);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await setCommunityName(value);
      setError(null);
      onDone?.();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card testID="community-name-setup">
      <T variant="bodyStrong">{initial ? 'Change your community name' : 'Share your solution'}</T>
      {initial ? null : <T tone="muted">First, choose the name other students will see next to your solutions. Use a first name or a nickname, not your full name.</T>}
      <Input label="Community name" placeholder="For example: Asha K" value={value} onChangeText={setValue} maxLength={SOLUTION_LIMITS.nameMax} error={error} testID="community-name" autoCapitalize="words" />
      <T variant="smallStrong">Community rules</T>
      <Rules />
      <Row>
        <Button title={initial ? 'Save name' : 'Agree and continue'} loading={busy} onPress={() => void save()} testID="community-name-save" />
        {onDone ? <Button title="Cancel" variant="ghost" onPress={onDone} /> : null}
      </Row>
    </Card>
  );
}

function Composer({ solutionKey, name, onPosted }: { solutionKey: string; name: string; onPosted: () => void }) {
  const [body, setBody] = useState('');
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [showRules, setShowRules] = useState(false);
  if (renaming) return <NameSetup initial={name} onDone={() => setRenaming(false)} />;

  const post = async () => {
    const problem = checkSolutionBody(body) ?? (normaliseFinalAnswer(answer) === null ? 'Write your final answer as A, B, C or D, or as a number (or leave it empty).' : null);
    if (problem) return setError(problem);
    setBusy(true);
    try {
      await postSolution(solutionKey, body, answer);
      setBody('');
      setAnswer('');
      setError(null);
      toast('Shared. Thank you for helping other students!', 'success');
      onPosted();
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
    }
  };
  const left = SOLUTION_LIMITS.bodyMax - body.trim().length;
  return (
    <Card testID="solution-composer">
      <T variant="bodyStrong">Share your solution</T>
      <Row wrap>
        <T variant="small" tone="muted">{`Posting as ${name}`}</T>
        <Chip label="Change name" onPress={() => setRenaming(true)} testID="community-name-change" />
      </Row>
      <Input
        label="Your working"
        placeholder="Explain how you solved it, step by step. Maths like x^2 and √ is fine."
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={SOLUTION_LIMITS.bodyMax}
        hint={left < 500 ? `${left.toLocaleString('en-US')} characters left` : 'No links or contact details. You can’t edit after posting, only delete.'}
        testID="solution-body"
      />
      <Input label="Your final answer (optional)" placeholder="A, B, C, D or a number" value={answer} onChangeText={setAnswer} maxLength={14} autoCapitalize="characters" testID="solution-answer" />
      {error ? (
        <T variant="small" tone="danger" accessibilityRole="alert" testID="solution-error">
          {error}
        </T>
      ) : null}
      {showRules ? <Rules /> : null}
      <Row wrap>
        <Button title="Share solution" icon={MessagesSquare} loading={busy} onPress={() => void post()} testID="solution-post" />
        <Button title={showRules ? 'Hide rules' : 'Community rules'} variant="ghost" size="sm" onPress={() => setShowRules((r) => !r)} />
      </Row>
    </Card>
  );
}

function BlockedList({ onChange }: { onChange: () => void }) {
  const [open, setOpen] = useState(false);
  const [list, setList] = useState<BlockedStudent[] | null>(null);
  useEffect(() => {
    if (!open) return;
    let alive = true;
    loadBlocked()
      .then((l) => alive && setList(l))
      .catch((e) => alive && (toast(message(e), 'error'), setList([])));
    return () => {
      alive = false;
    };
  }, [open]);
  return (
    <Stack gap={space.sm}>
      <Row>
        <Button title={open ? 'Hide blocked students' : 'Blocked students'} variant="ghost" size="sm" onPress={() => setOpen((o) => !o)} testID="blocked-toggle" />
      </Row>
      {open ? (
        list === null ? (
          <T tone="faint">Loading…</T>
        ) : list.length === 0 ? (
          <T variant="small" tone="muted">
            You haven’t blocked anyone.
          </T>
        ) : (
          list.map((b) => (
            <Row key={b.user_id} style={{ justifyContent: 'space-between' }}>
              <T variant="small">{b.name}</T>
              <Chip
                label="Unblock"
                testID={`unblock-${b.user_id}`}
                onPress={() =>
                  void unblockStudent(b.user_id)
                    .then(() => {
                      setList((l) => l?.filter((x) => x.user_id !== b.user_id) ?? null);
                      toast(`${b.name} is unblocked`, 'success');
                      onChange();
                    })
                    .catch((e) => toast(message(e), 'error'))
                }
              />
            </Row>
          ))
        )
      ) : null}
    </Stack>
  );
}

const styles = StyleSheet.create({
  helpful: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: 14, minHeight: 44 },
});
