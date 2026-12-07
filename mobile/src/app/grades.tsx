/** SGPA and CGPA calculator with a saved grade book, a percentage conversion and a target planner. */
import { Check, GraduationCap, Pencil, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import { cgpa, GRADE_LIMITS, PERCENT_RULES, requiredSgpa, toPercent, type PercentRuleId } from '@learnivo/shared';
import { Badge, Button, Card, Chip, EmptyState, IconButton, Input, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { useCollection } from '@/hooks/useCollection';
import { addSemester, draftOf, removeSemester, saveSemester, semesterResult, type SemesterDraft } from '@/services/academics';
import { useDb } from '@/stores/db';
import { space } from '@/theme/tokens';
import type { SemesterRec } from '@/types/models';

const byCreated = (a: SemesterRec, b: SemesterRec) => a.createdAt.localeCompare(b.createdAt) || a.name.localeCompare(b.name);
const MODES: { value: SemesterDraft['mode']; label: string }[] = [
  { value: 'courses', label: 'Course by course' },
  { value: 'sgpa', label: 'I know the SGPA' },
];

function Editor({ rec, name, onDone, onCancel }: { rec?: SemesterRec; name: string; onDone: () => void; onCancel?: () => void }) {
  const [d, setD] = useState<SemesterDraft>(() => draftOf(rec, name));
  const [error, setError] = useState<string | null>(null);
  const setCourse = (i: number, patch: Partial<SemesterDraft['courses'][number]>) => setD((x) => ({ ...x, courses: x.courses.map((c, j) => (j === i ? { ...c, ...patch } : c)) }));
  const save = () => {
    try {
      if (rec) saveSemester(rec.id, d);
      else addSemester(d);
      setError(null);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not save.');
    }
  };
  return (
    <Stack gap={space.sm}>
      <Input label="Semester" value={d.name} onChangeText={(t) => setD((x) => ({ ...x, name: t }))} maxLength={40} testID="sem-name" />
      <Segmented options={MODES} value={d.mode} onChange={(mode) => setD((x) => ({ ...x, mode }))} />
      {d.mode === 'courses' ? (
        <>
          {d.courses.map((c, i) => (
            <Row key={i} wrap gap={space.xs} style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 3, minWidth: 130 }}>
                <Input label={`Course ${i + 1}`} value={c.name} onChangeText={(t) => setCourse(i, { name: t })} placeholder="Name (optional)" maxLength={40} testID={`sem-course-${i}`} />
              </View>
              <View style={{ flex: 1, minWidth: 76 }}>
                <Input label="Credits" accessibilityLabel={`Credits of course ${i + 1}`} value={c.credits} onChangeText={(t) => setCourse(i, { credits: t })} keyboardType="decimal-pad" maxLength={4} testID={`sem-credits-${i}`} />
              </View>
              <View style={{ flex: 1, minWidth: 76 }}>
                <Input label="Grade" accessibilityLabel={`Grade of course ${i + 1}`} value={c.grade} onChangeText={(t) => setCourse(i, { grade: t })} autoCapitalize="characters" autoCorrect={false} maxLength={4} testID={`sem-grade-${i}`} />
              </View>
            </Row>
          ))}
          {d.courses.length < GRADE_LIMITS.maxCourses ? <Button title="Add a course" icon={Plus} size="sm" variant="ghost" onPress={() => setD((x) => ({ ...x, courses: [...x.courses, { name: '', credits: '', grade: '' }] }))} testID="sem-add-course" /> : null}
          <T variant="caption" tone="faint">
            Grade: O, A+, A, B+, B, C, P or F (10, 9, 8, 7, 6, 5, 4, 0 points), or type the grade points your university gives, from 0 to 10. Empty rows are ignored.
          </T>
        </>
      ) : (
        <Row wrap gap={space.sm}>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Input label="SGPA" value={d.sgpa} onChangeText={(t) => setD((x) => ({ ...x, sgpa: t }))} keyboardType="decimal-pad" maxLength={5} testID="sem-sgpa" />
          </View>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Input label="Total credits" value={d.credits} onChangeText={(t) => setD((x) => ({ ...x, credits: t }))} keyboardType="decimal-pad" maxLength={4} testID="sem-total-credits" />
          </View>
        </Row>
      )}
      {error ? (
        <T variant="small" tone="danger" accessibilityLiveRegion="polite" testID="sem-error">
          {error}
        </T>
      ) : null}
      <Row wrap gap={space.sm}>
        <Button title={rec ? 'Save changes' : 'Save semester'} icon={Check} onPress={save} testID="sem-save" />
        {onCancel ? <Button title="Cancel" variant="ghost" onPress={onCancel} testID="sem-cancel" /> : null}
      </Row>
    </Stack>
  );
}

function SemesterCard({ rec }: { rec: SemesterRec }) {
  const [editing, setEditing] = useState(false);
  const r = semesterResult(rec);
  const del = async () => {
    if (await confirm('Remove this semester?', `"${rec.name}" and its grades will be deleted.`, 'Remove', true)) {
      removeSemester(rec.id);
      toast('Semester removed');
    }
  };
  if (editing) {
    return (
      <Card testID="sem-card">
        <Editor rec={rec} name={rec.name} onDone={() => setEditing(false)} onCancel={() => setEditing(false)} />
      </Card>
    );
  }
  return (
    <Card testID="sem-card">
      <Stack gap={space.xs}>
        <Row>
          <T variant="h3" style={{ flex: 1 }}>
            {rec.name}
          </T>
          <IconButton icon={Pencil} label={`Edit ${rec.name}`} onPress={() => setEditing(true)} tone="muted" testID="sem-edit" />
          <IconButton icon={Trash2} label={`Remove ${rec.name}`} onPress={() => void del()} tone="danger" testID="sem-remove" />
        </Row>
        <T variant="h2" testID="sem-result">
          {r ? `SGPA ${r.sgpa}` : 'No grades yet'}
        </T>
        {r ? (
          <T variant="small" tone="muted" testID="sem-credits-line">
            {r.credits} credits{rec.courses.length ? ` · ${rec.courses.length} course${rec.courses.length === 1 ? '' : 's'}` : ' · typed from the marksheet'}
          </T>
        ) : null}
        {r?.working.length ? (
          <View>
            {r.working.map((w, i) => (
              <T key={i} variant="caption" tone="muted" testID="sem-working">
                {w}
              </T>
            ))}
            <T variant="caption" tone="faint">
              SGPA = total of credits × grade points ÷ total credits.
            </T>
          </View>
        ) : null}
      </Stack>
    </Card>
  );
}

function Target({ current, credits }: { current: number; credits: number }) {
  const [target, setTarget] = useState('');
  const [next, setNext] = useState('');
  const t = Number(target.trim());
  const n = Number(next.trim());
  const filled = target.trim() !== '' && next.trim() !== '';
  const valid = /^\d+(\.\d+)?$/.test(target.trim()) && t > 0 && t <= 10 && /^\d+(\.\d+)?$/.test(next.trim()) && n > 0 && n <= 60;
  const r = valid ? requiredSgpa(current, credits, t, n) : null;
  return (
    <Card>
      <Stack gap={space.sm}>
        <T variant="h3">What do I need next?</T>
        <Row wrap gap={space.sm}>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Input label="Target CGPA" value={target} onChangeText={setTarget} keyboardType="decimal-pad" maxLength={5} testID="target-cgpa" />
          </View>
          <View style={{ flex: 1, minWidth: 120 }}>
            <Input label="Credits next semester" value={next} onChangeText={setNext} keyboardType="decimal-pad" maxLength={4} testID="target-credits" />
          </View>
        </Row>
        {r ? (
          <Row wrap>
            <T variant="bodyStrong" style={{ flex: 1 }} testID="target-message" accessibilityLiveRegion="polite">
              {r.message}
            </T>
            <Badge label={r.verdict === 'possible' ? 'Possible' : r.verdict === 'already' ? 'Already there' : 'Out of reach'} tone={r.verdict === 'impossible' ? 'danger' : 'accent'} />
          </Row>
        ) : filled ? (
          <T variant="small" tone="danger" testID="target-error">
            The target must be above 0 and at most 10, and the credits above 0 and at most 60.
          </T>
        ) : (
          <T variant="small" tone="muted">
            Type the CGPA you are aiming for and the credits of your next semester.
          </T>
        )}
      </Stack>
    </Card>
  );
}

export default function Grades() {
  const semesters = useCollection('semesters', { sort: byCreated });
  const rule = useDb((s) => s.settings.percentRule) ?? 'x95';
  const setSettings = useDb((s) => s.setSettings);
  const [adding, setAdding] = useState(false);
  const results = semesters.map(semesterResult).filter((r) => r !== null);
  // Unrounded grade points are carried through, so the CGPA is not built from rounded SGPAs.
  const total = cgpa(results.map((r) => ({ sgpa: r.points / r.credits, credits: r.credits })));
  const exact = results.reduce((n, r) => n + r.points, 0) / Math.max(1, results.reduce((n, r) => n + r.credits, 0));
  const showEditor = adding || !semesters.length;
  return (
    <Screen title="SGPA and CGPA" subtitle="Your grades, the working, and what you need next" back>
      <Stack gap={space.md}>
        {total ? (
          <Card accent>
            <Stack gap={space.sm}>
              <T variant="caption" tone="muted">
                {results.length} semester{results.length === 1 ? '' : 's'} · {total.credits} credits
              </T>
              <T variant="h1" testID="cgpa">
                CGPA {total.cgpa}
              </T>
              <T variant="bodyStrong" testID="cgpa-percent" accessibilityLiveRegion="polite">
                ≈ {toPercent(total.cgpa, rule)}% by the rule {PERCENT_RULES.find((r) => r.id === rule)!.label}
              </T>
              <Row wrap gap={space.xs}>
                {PERCENT_RULES.map((r) => (
                  <Chip key={r.id} label={r.label} selected={rule === r.id} onPress={() => setSettings({ percentRule: r.id as PercentRuleId })} testID={`rule-${r.id}`} />
                ))}
              </Row>
              <T variant="caption" tone="faint">
                CGPA = total of SGPA × credits ÷ total credits. Universities convert CGPA to a percentage in different ways; choose the rule printed on your marksheet or in your university’s regulations.
              </T>
            </Stack>
          </Card>
        ) : semesters.length ? null : (
          <EmptyState icon={GraduationCap} title="No semesters yet" body="Add a semester course by course, or type its SGPA and credits from your marksheet." />
        )}
        {total ? <Target current={exact} credits={total.credits} /> : null}
        {semesters.map((s) => (
          <SemesterCard key={s.id} rec={s} />
        ))}
        {showEditor ? (
          <Card>
            <Stack gap={space.sm}>
              <T variant="h3">Add a semester</T>
              <Editor key={semesters.length} name={`Semester ${semesters.length + 1}`} onDone={() => setAdding(false)} onCancel={semesters.length ? () => setAdding(false) : undefined} />
            </Stack>
          </Card>
        ) : semesters.length < GRADE_LIMITS.maxSemesters ? (
          <Button title="Add a semester" icon={Plus} variant="secondary" onPress={() => setAdding(true)} testID="sem-add" />
        ) : null}
        <T variant="caption" tone="faint">
          This is a calculator, not your official result: grade scales and rounding differ between universities. Your grades stay on this device and, when you are signed in, in your own account.
        </T>
      </Stack>
    </Screen>
  );
}
