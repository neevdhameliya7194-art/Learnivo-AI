import { router } from 'expo-router';
import { ArrowRight, Check, Code2, GraduationCap, Lightbulb, Plus, Rocket, Target } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, View } from 'react-native';
import { Logo, LogoMark } from '@/components/Logo';
import { Button, Card, Chip, Input, ProgressBar, Row, Screen, Segmented, Stack, T } from '@/components/ui/core';
import { Aurora, FadeIn } from '@/components/ui/motion';
import { toast } from '@/components/ui/feedback';
import { loadDemoData } from '@/data/demo';
import { cloudConfigured } from '@/services/config';
import { signInWithApple, signInWithGoogle, useAuth } from '@/services/auth';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space, SUBJECT_COLORS } from '@/theme/tokens';
import type { Profile } from '@/types/models';
import { minutesLabel } from '@/utils/format';

const CORE_SUBJECTS = ['Data Structures & Algorithms', 'Operating Systems', 'DBMS', 'Computer Networks', 'OOP', 'Python', 'Java', 'C / C++', 'JavaScript', 'Software Engineering', 'Discrete Maths', 'Calculus', 'Linear Algebra', 'Probability & Statistics', 'AI / ML', 'Digital Logic', 'Microprocessors', 'Web Development', 'Cloud Computing', 'Git'];
const BRANCHES = ['Computer Science', 'Information Technology', 'Electronics & Communication', 'Electrical', 'Mechanical', 'Civil', 'Other'];
const GOALS = [
  { id: 'exams', label: 'Score well in exams', icon: GraduationCap },
  { id: 'concepts', label: 'Understand concepts deeply', icon: Lightbulb },
  { id: 'coding', label: 'Get better at coding', icon: Code2 },
  { id: 'placements', label: 'Prepare for placements', icon: Rocket },
];

export default function Onboarding() {
  const { c } = useTheme();
  const profile = useDb((s) => s.profile);
  const session = useAuth((s) => s.session);
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(profile);
  const [subjects, setSubjects] = useState<string[]>(['Data Structures & Algorithms', 'Operating Systems', 'DBMS', 'Computer Networks']);
  const [custom, setCustom] = useState('');
  const [withSample, setWithSample] = useState(true);
  const [busy, setBusy] = useState(false);
  const total = 5;

  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const next = () => setStep((s) => Math.min(total, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const finish = () => {
    const s = getState();
    s.setProfile({ ...p, onboarded: true });
    const existing = new Set(Object.values(s.data.subjects).filter((x) => !x.deletedAt).map((x) => x.name.toLowerCase()));
    const toCreate = subjects.filter((name) => !existing.has(name.toLowerCase()));
    // The student's subjects are created first (theirs to keep); samples attach to them.
    s.createMany('subjects', toCreate.map((name, i) => ({ name, color: SUBJECT_COLORS[i % SUBJECT_COLORS.length]! })));
    if (withSample) loadDemoData();
    router.replace('/');
  };

  const social = async (fn: () => Promise<boolean | void>) => {
    setBusy(true);
    try {
      if ((await fn()) === false) {
        // Browser closed without signing in: stay here rather than carry on as if signed in.
        toast('Sign-in cancelled. Try again, or continue without an account.', 'info');
        return;
      }
      next();
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Sign-in failed', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      {step === 0 ? <Aurora height={340} /> : null}
      <View style={{ paddingTop: space.xl, gap: space.sm }}>
        {step > 0 ? <ProgressBar value={step / total} label={`Step ${step} of ${total}`} height={6} /> : null}
      </View>
      {/* Each step slides in afresh. */}
      <FadeIn key={step} offset={14} duration={300} style={{ gap: space.lg }}>

      {step === 0 && (
        <Stack gap={space.xl} style={{ paddingTop: space.xxl, alignItems: 'flex-start' }}>
          <LogoMark size={84} />
          <Stack gap={space.sm}>
            <T variant="hero">Learn beyond limits.</T>
            <T tone="muted" style={{ fontSize: 17, lineHeight: 25 }}>
              One app. Every subject. Your personal AI professor — tutoring, notes, quizzes, flashcards and plans built around your syllabus. Free for students.
            </T>
          </Stack>
          <Stack gap={space.sm} style={{ alignSelf: 'stretch' }}>
            {[
              'Learn → Understand → Practise → Revise → Master',
              'Your notes, cards and plans work offline',
              'No ads, no paywalls. Fair-use AI limits, shown openly',
            ].map((t, i) => (
              <FadeIn key={t} delay={180 + i * 90} offset={8}>
                <Row>
                  <Check size={18} color={c.accent} />
                  <T tone="muted" style={{ flex: 1 }}>
                    {t}
                  </T>
                </Row>
              </FadeIn>
            ))}
          </Stack>
          <Button title="Get started" icon={ArrowRight} size="lg" onPress={next} style={{ alignSelf: 'stretch' }} testID="get-started" />
        </Stack>
      )}

      {step === 1 && (
        <Stack gap={space.lg}>
          <T variant="h1">How do you want to start?</T>
          {cloudConfigured() ? (
            session ? (
              <Card accent>
                <T variant="bodyStrong">Signed in as {session.user.email ?? 'your account'}</T>
                <T variant="small" tone="muted">Your progress will sync across devices.</T>
              </Card>
            ) : (
              <Stack gap={space.sm}>
                <Button title="Continue with Google" variant="secondary" loading={busy} onPress={() => social(signInWithGoogle)} />
                {Platform.OS === 'ios' ? <Button title="Continue with Apple" variant="secondary" loading={busy} onPress={() => social(signInWithApple)} /> : null}
                <Button title="Use email" variant="secondary" onPress={() => router.push('/account')} />
              </Stack>
            )
          ) : (
            <Card>
              <T variant="bodyStrong">Local mode</T>
              <T variant="small" tone="muted">
                Cloud accounts aren’t set up for this build yet, so everything is saved privately on this device. You can connect an account later from Profile.
              </T>
            </Card>
          )}
          <Card onPress={() => setWithSample(!withSample)} accent={withSample} checked={withSample} label="Include sample study material">
            <Row style={{ justifyContent: 'space-between' }}>
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">Include sample CSE material</T>
                <T variant="small" tone="muted">
                  A labelled demo: OS notes, a document, flashcards and a quiz. Remove it anytime.
                </T>
              </View>
              <View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: c.accent, alignItems: 'center', justifyContent: 'center', backgroundColor: withSample ? c.accent : 'transparent' }}>
                {withSample ? <Check size={16} color={c.accentText} /> : null}
              </View>
            </Row>
          </Card>
          <T variant="small" tone="muted" testID="age-rule">
            Learnivo is for students aged 18 and over. By continuing, you confirm you are 18 or older.
          </T>
          <NavButtons onBack={back} onNext={next} nextLabel={session ? 'Continue' : 'Continue without account'} />
        </Stack>
      )}

      {step === 2 && (
        <Stack gap={space.lg}>
          <Stack gap={4}>
            <T variant="h1">About you</T>
            <T tone="muted">All optional — it helps the tutor pitch explanations at your level.</T>
          </Stack>
          <Input label="What should we call you?" value={p.name} onChangeText={(name) => set({ name })} placeholder="First name" autoComplete="given-name" testID="name-input" />
          <T variant="smallStrong">Branch</T>
          <Row wrap>
            {BRANCHES.map((b) => (
              <Chip key={b} label={b} selected={p.branch === b} onPress={() => set({ branch: b })} />
            ))}
          </Row>
          <T variant="smallStrong">Year</T>
          <Segmented value={p.year || '—'} onChange={(year) => set({ year: year === '—' ? '' : year })} options={['—', '1', '2', '3', '4'].map((v) => ({ value: v, label: v === '—' ? 'Skip' : `Year ${v}` }))} />
          <Row gap={space.md}>
            <View style={{ flex: 1 }}>
              <Input label="University / college" value={p.university} onChangeText={(university) => set({ university })} placeholder="Optional" />
            </View>
            <View style={{ width: 120 }}>
              <Input label="Semester" value={p.semester} onChangeText={(semester) => set({ semester: semester.replace(/[^0-9]/g, '').slice(0, 2) })} placeholder="e.g. 5" keyboardType="number-pad" />
            </View>
          </Row>
          <Input label="Country" value={p.country} onChangeText={(country) => set({ country })} />
          <NavButtons onBack={back} onNext={next} />
        </Stack>
      )}

      {step === 3 && (
        <Stack gap={space.lg}>
          <Stack gap={4}>
            <T variant="h1">Your subjects</T>
            <T tone="muted">Pick what you’re studying. Add any subject — we don’t assume one university syllabus.</T>
          </Stack>
          <Row wrap>
            {[...new Set([...CORE_SUBJECTS, ...subjects])].map((s) => (
              <Chip key={s} label={s} selected={subjects.includes(s)} onPress={() => setSubjects((x) => (x.includes(s) ? x.filter((y) => y !== s) : [...x, s]))} />
            ))}
          </Row>
          <Row>
            <View style={{ flex: 1 }}>
              <Input placeholder="Add a custom subject" value={custom} onChangeText={setCustom} onSubmitEditing={() => addCustom()} returnKeyType="done" />
            </View>
            <Button title="Add" icon={Plus} variant="secondary" onPress={() => addCustom()} />
          </Row>
          <NavButtons onBack={back} onNext={next} />
        </Stack>
      )}

      {step === 4 && (
        <Stack gap={space.lg}>
          <T variant="h1">What are your goals?</T>
          <Stack gap={space.sm}>
            {GOALS.map((g) => {
              const sel = p.goals.includes(g.id);
              return (
                <Card key={g.id} accent={sel} onPress={() => set({ goals: sel ? p.goals.filter((x) => x !== g.id) : [...p.goals, g.id] })} label={g.label}>
                  <Row>
                    <g.icon size={22} color={sel ? c.accent : c.textMuted} />
                    <T variant="bodyStrong" style={{ flex: 1 }}>
                      {g.label}
                    </T>
                    {sel ? <Check size={20} color={c.accent} /> : null}
                  </Row>
                </Card>
              );
            })}
          </Stack>
          <NavButtons onBack={back} onNext={next} />
        </Stack>
      )}

      {step === 5 && (
        <Stack gap={space.lg}>
          <T variant="h1">How do you like to learn?</T>
          <T variant="smallStrong">Explanations</T>
          <Segmented
            value={p.learningStyle}
            onChange={(learningStyle) => set({ learningStyle })}
            options={[
              { value: 'concise', label: 'Concise' },
              { value: 'stepwise', label: 'Step-by-step' },
              { value: 'examples', label: 'Examples' },
              { value: 'detailed', label: 'Detailed' },
            ]}
          />
          <T variant="smallStrong">Daily study time</T>
          <Row wrap>
            {[20, 30, 45, 60, 90, 120, 180].map((m) => (
              <Chip key={m} label={minutesLabel(m)} selected={p.dailyMinutes === m} onPress={() => set({ dailyMinutes: m })} />
            ))}
          </Row>
          <Card>
            <Row>
              <Target size={18} color={c.accent} />
              <T variant="small" tone="muted" style={{ flex: 1 }}>
                Your planner fits tasks and reviews into this budget. Change it anytime in Profile.
              </T>
            </Row>
          </Card>
          <NavButtons onBack={back} onNext={finish} nextLabel="Start learning" testID="finish-onboarding" />
        </Stack>
      )}
      </FadeIn>
      {step === 0 ? (
        <View style={{ alignItems: 'center', paddingTop: space.lg }}>
          <Logo size={22} />
        </View>
      ) : null}
    </Screen>
  );

  function addCustom() {
    const name = custom.trim();
    if (name.length < 2) return;
    setSubjects((x) => (x.some((y) => y.toLowerCase() === name.toLowerCase()) ? x : [...x, name]));
    setCustom('');
  }
}

function NavButtons({ onBack, onNext, nextLabel = 'Next', testID }: { onBack: () => void; onNext: () => void; nextLabel?: string; testID?: string }) {
  return (
    <Row style={{ marginTop: space.md }}>
      <Button title="Back" variant="ghost" onPress={onBack} />
      <Button title={nextLabel} icon={ArrowRight} onPress={onNext} style={{ flex: 1 }} testID={testID ?? 'onboarding-next'} />
    </Row>
  );
}
