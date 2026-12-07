/** One resume: the on-device checklist, job-description keywords, the AI review and the text editor. */
import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, Check, CheckCircle2, ChevronDown, ChevronUp, Copy, Lightbulb, Save, Sparkles, Square, Trash2 } from 'lucide-react-native';
import { useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { checkResume, matchKeywords, redactResume, RESUME_LIMITS, RESUME_SCORES, type ResumeFinding, resumeOverall } from '@learnivo/shared';
import { Badge, Button, Card, EmptyState, Input, ProgressBar, Row, Screen, SectionHeader, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { ApiError } from '@/services/api';
import { acceptRewrite, deleteResume, reviewIsStale, reviewResume, updateResume } from '@/services/resume';
import { useTheme } from '@/theme/ThemeProvider';
import { radius, space } from '@/theme/tokens';

const LEVEL = {
  fix: { label: 'Fix first', tone: 'danger', icon: AlertTriangle },
  improve: { label: 'Improve', tone: 'warning', icon: Lightbulb },
  good: { label: 'Passed', tone: 'accent', icon: CheckCircle2 },
} as const;

function plural(n: number, one: string, many = `${one}s`) {
  return `${n} ${n === 1 ? one : many}`;
}

export default function ResumeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const rec = useCollection('resumes').find((r) => r.id === id);
  const [showPassed, setShowPassed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [job, setJob] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);

  const check = useMemo(() => (rec ? checkResume(rec.text) : null), [rec]);
  const keywords = useMemo(() => (rec?.job ? matchKeywords(rec.text, rec.job) : null), [rec]);
  const removed = useMemo(() => (rec ? redactResume(rec.text).removed : null), [rec]);

  if (!rec || !check || !removed) {
    return (
      <Screen title="Resume review" back>
        <EmptyState icon={AlertTriangle} title="Resume not found" body="It may have been deleted on another device." action="Back to resumes" onAction={() => router.replace('/placement/resume')} />
      </Screen>
    );
  }

  const open = check.findings.filter((f) => f.level !== 'good');
  const passed = check.findings.filter((f) => f.level === 'good');
  const review = rec.review;
  const stale = reviewIsStale(rec);
  const removedList = [removed.name && 'your name line', removed.emails && plural(removed.emails, 'email address', 'email addresses'), removed.phones && plural(removed.phones, 'phone number'), removed.links && plural(removed.links, 'link')].filter(Boolean) as string[];

  const runReview = async () => {
    setError(null);
    setBusy(true);
    ctrl.current = new AbortController();
    try {
      await reviewResume(rec.id, ctrl.current.signal);
      toast('AI review ready', 'success');
    } catch (e) {
      if (!(e instanceof ApiError && e.code === 'cancelled')) setError(e instanceof Error ? e.message : 'The review could not be completed.');
    } finally {
      setBusy(false);
    }
  };

  const saveText = () => {
    if (draft === null) return;
    try {
      updateResume(rec.id, { text: draft });
      setDraft(null);
      toast('Saved. The checklist is updated.', 'success');
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Could not save', 'error');
    }
  };

  const saveJob = () => {
    updateResume(rec.id, { job: job ?? '' });
    setJob(null);
  };

  const remove = async () => {
    if (!(await confirm('Delete this resume?', 'The text and its review are removed from this device and from your synced records.', 'Delete', true))) return;
    deleteResume(rec.id);
    router.replace('/placement/resume');
  };

  const finding = (f: ResumeFinding) => {
    const L = LEVEL[f.level];
    return (
      <Card key={f.id} testID={`cv-finding-${f.id}`}>
        <Row style={{ alignItems: 'flex-start' }}>
          <L.icon size={18} color={f.level === 'fix' ? c.danger : f.level === 'improve' ? c.warning : c.accent} />
          <View style={{ flex: 1, gap: 4 }}>
            <Row wrap>
              <T variant="bodyStrong" style={{ flexShrink: 1 }}>
                {f.title}
              </T>
              <Badge label={L.label} tone={L.tone} />
            </Row>
            <T variant="small" tone="muted">
              {f.detail}
            </T>
            {f.examples?.map((e, i) => (
              <View key={i} style={{ borderLeftWidth: 3, borderLeftColor: c.border, paddingLeft: space.sm, marginTop: 2 }}>
                <T variant="small">{e}</T>
              </View>
            ))}
          </View>
        </Row>
      </Card>
    );
  };

  return (
    <Screen title={rec.title} subtitle={rec.role ? `Target: ${rec.role}` : 'Resume review'} back>
      <Card accent>
        <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <T variant="h2" testID="cv-passed">
              {check.passed} of {check.total} checks passed
            </T>
            <T variant="small" tone="muted">
              {check.words} words · {plural(check.statements.length, 'point')} describing your work
            </T>
          </View>
          <Badge label="On your device" tone="muted" />
        </Row>
        <View style={{ marginTop: space.sm }}>
          <ProgressBar value={check.passed / check.total} label={`${check.passed} of ${check.total} checks passed`} />
        </View>
        <T variant="caption" tone="faint" style={{ marginTop: space.xs }}>
          These are fixed rules that recruiters and screening software commonly apply. They cannot judge how good your projects are; the AI review below looks at content.
        </T>
      </Card>

      {open.length ? (
        <>
          <SectionHeader title={`To do (${open.length})`} />
          <Stack gap={space.sm}>{open.map(finding)}</Stack>
        </>
      ) : null}
      <Button
        title={showPassed ? 'Hide passed checks' : `Show passed checks (${passed.length})`}
        icon={showPassed ? ChevronUp : ChevronDown}
        variant="ghost"
        onPress={() => setShowPassed((v) => !v)}
        testID="cv-toggle-passed"
      />
      {showPassed ? <Stack gap={space.sm}>{passed.map(finding)}</Stack> : null}

      <SectionHeader title="Match to a job description" />
      <Card>
        <Stack gap={space.sm}>
          {rec.job && job === null ? (
            keywords ? (
              <>
                <T variant="smallStrong" testID="cv-kw-summary">
                  Your resume names {keywords.matched.length} of the {keywords.matched.length + keywords.missing.length} skills this job description asks for
                </T>
                {keywords.missing.length ? (
                  <Stack gap={4}>
                    <T variant="caption" tone="muted">
                      Not in your resume
                    </T>
                    <Row wrap gap={space.xs}>
                      {keywords.missing.map((k) => (
                        <Badge key={k} label={k} tone="warning" />
                      ))}
                    </Row>
                  </Stack>
                ) : null}
                {keywords.matched.length ? (
                  <Stack gap={4}>
                    <T variant="caption" tone="muted">
                      Already there
                    </T>
                    <Row wrap gap={space.xs}>
                      {keywords.matched.map((k) => (
                        <Badge key={k} label={k} tone="accent" />
                      ))}
                    </Row>
                  </Stack>
                ) : null}
                <T variant="caption" tone="faint">
                  Add a missing skill only if you really have it, and show where you used it. Screening software matches these words, and interviewers ask about every one.
                </T>
              </>
            ) : (
              <T variant="small" tone="muted" testID="cv-kw-none">
                No skill names we recognise were found in that job description. Paste the part that lists requirements.
              </T>
            )
          ) : (
            <Input
              label="Job description (optional)"
              value={job ?? ''}
              onChangeText={setJob}
              multiline
              maxLength={RESUME_LIMITS.jobChars}
              placeholder="Paste the job or internship description to see which of its skills your resume names."
              style={{ minHeight: 90 }}
              testID="cv-job"
            />
          )}
          <Row wrap gap={space.sm}>
            {rec.job && job === null ? (
              <Button title="Change job description" variant="secondary" onPress={() => setJob(rec.job ?? '')} testID="cv-job-edit" />
            ) : (
              <Button title="Compare skills" variant="secondary" onPress={saveJob} disabled={!job?.trim() && !rec.job} testID="cv-job-save" />
            )}
          </Row>
        </Stack>
      </Card>

      <SectionHeader title="AI review" />
      {review ? (
        <>
          <Card accent>
            <Row style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <T variant="h2" testID="cv-score">
                  {resumeOverall(review).score} / 5
                </T>
                <T variant="bodyStrong">{resumeOverall(review).label}</T>
              </View>
              <Badge label={`AI · ${review.provider ?? 'AI'}`} tone="secondary" />
            </Row>
            <T variant="small" tone="muted" style={{ marginTop: space.sm }}>
              {review.summary}
            </T>
            <T variant="caption" tone="faint" style={{ marginTop: space.xs }}>
              Feedback from an AI to guide your edits. It can be wrong and it does not predict a shortlist.
            </T>
            {stale ? (
              <T variant="small" tone="warning" style={{ marginTop: space.xs }} testID="cv-stale">
                You have edited the resume since this review. Review again when you have finished your changes.
              </T>
            ) : null}
          </Card>
          <Card>
            <Stack gap={space.md}>
              {RESUME_SCORES.map((k) => {
                const s = review.scores.find((x) => x.id === k.id);
                if (!s) return null;
                return (
                  <Stack key={k.id} gap={4}>
                    <Row style={{ justifyContent: 'space-between' }}>
                      <T variant="smallStrong">{k.name}</T>
                      <T variant="smallStrong">{s.score}/5</T>
                    </Row>
                    <ProgressBar value={s.score / 5} label={`${k.name}: ${s.score} out of 5`} color={s.score >= 4 ? c.accent : s.score >= 3 ? c.secondary : c.warning} />
                    <T variant="caption" tone="muted">
                      {s.comment}
                    </T>
                  </Stack>
                );
              })}
            </Stack>
          </Card>
          <Card>
            <T variant="smallStrong">Fix these first</T>
            {review.topFixes.map((f, i) => (
              <T key={i} variant="small" style={{ marginTop: 4 }}>
                {i + 1}. {f}
              </T>
            ))}
            {review.strengths.length ? (
              <>
                <T variant="smallStrong" style={{ marginTop: space.md }}>
                  What works
                </T>
                {review.strengths.map((s, i) => (
                  <T key={i} variant="small" style={{ marginTop: 4 }}>
                    • {s}
                  </T>
                ))}
              </>
            ) : null}
          </Card>
          {review.rewrites.length ? (
            <>
              <SectionHeader title="Suggested rewrites" />
              <T variant="caption" tone="faint">
                Each one keeps your facts. Text in [square brackets] is for you to fill in with a real figure; delete it if you do not have one.
              </T>
              <Stack gap={space.sm}>
                {review.rewrites.map((r, i) => {
                  const used = review.applied?.includes(i);
                  return (
                    <Card key={i} testID="cv-rewrite">
                      <Stack gap={space.xs}>
                        <T variant="caption" tone="muted">
                          Before
                        </T>
                        <T variant="small" tone="muted">
                          {r.before}
                        </T>
                        <T variant="caption" tone="accent">
                          After
                        </T>
                        <View style={{ backgroundColor: c.accentSoft, borderRadius: radius.sm, padding: space.sm }}>
                          <T variant="small">{r.after}</T>
                        </View>
                        <T variant="caption" tone="faint">
                          {r.why}
                        </T>
                        <Row wrap gap={space.sm}>
                          <Button
                            title={used ? 'Used in your resume' : 'Use this line'}
                            icon={Check}
                            variant="secondary"
                            disabled={used || draft !== null}
                            onPress={() => {
                              if (acceptRewrite(rec.id, i)) toast('Line replaced in your resume text', 'success');
                              else toast('That line is no longer in your resume as one line. Copy the new line and paste it in.', 'error');
                            }}
                            testID="cv-use"
                          />
                          <Button
                            title="Copy"
                            icon={Copy}
                            variant="ghost"
                            onPress={async () => {
                              await Clipboard.setStringAsync(r.after);
                              toast('Copied');
                            }}
                          />
                        </Row>
                      </Stack>
                    </Card>
                  );
                })}
              </Stack>
            </>
          ) : null}
        </>
      ) : null}
      <Card>
        <Stack gap={space.sm}>
          {!review ? (
            <T variant="small" tone="muted">
              An AI mentor scores impact, clarity, relevance and structure, rewrites your weakest lines without inventing facts, and lists what to fix first.
            </T>
          ) : null}
          <T variant="caption" tone="faint" testID="cv-privacy">
            Uses 1 AI request. {removedList.length ? `Before sending we remove ${removedList.join(', ')}.` : 'No contact details were found to remove.'} The rest of the text goes to Groq, the AI service approved for private material{rec.job ? ', with the job description' : ''}. Remove anything else you do not want sent, such as your address.
          </T>
          {error ? (
            <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="cv-error">
              {error}
            </T>
          ) : null}
          {busy ? (
            <Row wrap gap={space.sm}>
              <T variant="small" tone="muted" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
                Reading your resume…
              </T>
              <Button title="Stop" icon={Square} variant="secondary" onPress={() => ctrl.current?.abort()} />
            </Row>
          ) : (
            <Button title={review ? 'Review again' : 'Get AI review'} icon={Sparkles} variant={review && !stale ? 'secondary' : 'primary'} onPress={() => void runReview()} disabled={draft !== null} testID="cv-review" />
          )}
        </Stack>
      </Card>

      <SectionHeader title="Your resume text" />
      <Card>
        <Stack gap={space.sm}>
          <Input
            label="Edit here, then save to re-run the checklist"
            value={draft ?? rec.text}
            onChangeText={setDraft}
            multiline
            maxLength={RESUME_LIMITS.textChars}
            style={{ minHeight: 220 }}
            testID="cv-edit"
          />
          <Row wrap gap={space.sm}>
            <Button title="Save changes" icon={Save} onPress={saveText} disabled={draft === null || draft === rec.text} testID="cv-save" />
            <Button
              title="Copy text"
              icon={Copy}
              variant="secondary"
              onPress={async () => {
                await Clipboard.setStringAsync(draft ?? rec.text);
                toast('Resume text copied');
              }}
            />
            <Button title="Delete" icon={Trash2} variant="ghost" onPress={() => void remove()} testID="cv-delete" />
          </Row>
          <T variant="caption" tone="faint">
            This is the text only. Paste your final wording back into your own resume file to keep its layout.
          </T>
        </Stack>
      </Card>
    </Screen>
  );
}
