import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import {
  ArrowRight,
  Atom,
  BookOpen,
  Stethoscope,
  Brain,
  Building2,
  Check,
  ChevronLeft,
  Code2,
  Cog,
  Cpu,
  GraduationCap,
  Layers,
  Lightbulb,
  ListChecks,
  Mail,
  MessageCircle,
  Plus,
  Radio,
  Rocket,
  Server,
  Shapes,
  Sparkles,
  WifiOff,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import { useEffect, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, TextInput, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, Pattern, Rect } from 'react-native-svg';
import { GoogleMark } from '@/components/GoogleMark';
import { LogoMark } from '@/components/Logo';
import { Button, Row, Screen, Stack, T } from '@/components/ui/core';
import { toast } from '@/components/ui/feedback';
import { GradientFill, SoftGlow } from '@/components/ui/Gradient';
import { Celebrate, EASE_OUT, FadeIn, haptic, NATIVE_DRIVER } from '@/components/ui/motion';
import { loadDemoData } from '@/data/demo';
import { cloudConfigured } from '@/services/config';
import { signInWithApple, signInWithGoogle, useAuth } from '@/services/auth';
import { getState, useDb } from '@/stores/db';
import { DarkScope, useTheme } from '@/theme/ThemeProvider';
import { radius, space, SUBJECT_COLORS, type } from '@/theme/tokens';
import type { Profile } from '@/types/models';
import { defaultSubjects, gradeLabel, gradesFor, goalsFor, STAGES, stageOf, subjectChoices, type Stage as StudentStage } from '@learnivo/shared';

/*
 * First run (ADR-180). Always dark, whatever the app theme: a midnight-navy stage with slowly
 * drifting glows, glass cards and one decision per screen. Everything after the account step is
 * optional and can be skipped. The last step does the real setup (subjects, sample material,
 * tutor style) one item at a time and shows each as it finishes.
 */

const CORE_SUBJECTS = ['Data Structures & Algorithms', 'Operating Systems', 'DBMS', 'Computer Networks', 'OOP', 'Python', 'Java', 'C / C++', 'JavaScript', 'Software Engineering', 'Discrete Maths', 'Calculus', 'Linear Algebra', 'Probability & Statistics', 'AI / ML', 'Digital Logic', 'Microprocessors', 'Web Development', 'Cloud Computing', 'Git'];
const BRANCHES: { name: string; icon: LucideIcon }[] = [
  { name: 'Computer Science', icon: Cpu },
  { name: 'Information Technology', icon: Server },
  { name: 'Electronics & Communication', icon: Radio },
  { name: 'Electrical', icon: Zap },
  { name: 'Mechanical', icon: Cog },
  { name: 'Civil', icon: Building2 },
  { name: 'Other', icon: Shapes },
];
const GOAL_LOOK: Record<string, { icon: LucideIcon; tint: string }> = {
  exams: { icon: GraduationCap, tint: '#25E8C0' },
  concepts: { icon: Lightbulb, tint: '#FBBF24' },
  coding: { icon: Code2, tint: '#38BDF8' },
  placements: { icon: Rocket, tint: '#A5B4FC' },
  homework: { icon: ListChecks, tint: '#38BDF8' },
  entrance: { icon: Rocket, tint: '#A5B4FC' },
  pyq: { icon: ListChecks, tint: '#38BDF8' },
  revision: { icon: Brain, tint: '#A5B4FC' },
};
const STAGE_ICON: Record<StudentStage, LucideIcon> = { school: BookOpen, jee: Atom, neet: Stethoscope, college: GraduationCap };
const STYLES: { value: Profile['learningStyle']; label: string; desc: string; preview: string }[] = [
  { value: 'concise', label: 'Concise', desc: 'Straight to the point', preview: 'A deadlock is when processes each hold a resource and wait for one another forever. It needs all four Coffman conditions.' },
  { value: 'stepwise', label: 'Step by step', desc: 'Small steps, one at a time', preview: '1. P1 holds the printer.\n2. P2 holds the scanner.\n3. Each now waits for the other’s device.\n4. Neither can continue: that is a deadlock.' },
  { value: 'examples', label: 'Examples first', desc: 'Start from something real', preview: 'Two cars meet on a one-lane bridge and neither reverses. Processes do the same with resources: each holds one and waits for the other. That is a deadlock.' },
  { value: 'detailed', label: 'In depth', desc: 'The full picture, with theory', preview: 'A deadlock is a set of processes blocked forever, each holding resources and waiting for another. It needs mutual exclusion, hold-and-wait, no pre-emption and circular wait; prevention breaks one of them.' },
];

/** Colours on the dark stage (text contrast checked against #0B1325). */
const INK = { text: '#F1F5F9', muted: '#A5B4C8', faint: '#7C8CA3', teal: '#25E8C0', glass: 'rgba(255,255,255,0.05)', glassOn: 'rgba(37,232,192,0.12)', line: 'rgba(255,255,255,0.10)', lineOn: '#25E8C0' };

const STEPS = 6; // welcome, account, about, subjects, goals, style (then the finale)

export default function Onboarding() {
  return (
    <DarkScope>
      <StatusBar style="light" />
      <Flow />
    </DarkScope>
  );
}

function Flow() {
  const profile = useDb((s) => s.profile);
  const session = useAuth((s) => s.session);
  const [step, setStep] = useState(0);
  const [p, setP] = useState<Profile>(profile);
  const stage = stageOf(p);
  const goals = goalsFor(stage).map((g) => ({ ...g, ...(GOAL_LOOK[g.id] ?? GOAL_LOOK.concepts!) }));
  const [subjects, setSubjects] = useState<string[]>(['Data Structures & Algorithms', 'Operating Systems', 'DBMS', 'Computer Networks']);
  const [custom, setCustom] = useState('');
  const [withSample, setWithSample] = useState(true);
  const [busy, setBusy] = useState(false);

  const set = (patch: Partial<Profile>) => setP((x) => ({ ...x, ...patch }));
  const next = () => {
    haptic('light');
    setStep((s) => Math.min(STEPS, s + 1));
  };
  const back = () => setStep((s) => Math.max(0, s - 1));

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

  const addCustom = () => {
    const name = custom.trim();
    if (name.length < 2) return;
    setSubjects((x) => (x.some((y) => y.toLowerCase() === name.toLowerCase()) ? x : [...x, name]));
    setCustom('');
  };

  return (
    <Screen background={<Stage />}>
      {step > 0 && step < STEPS ? <TopBar step={step} onBack={back} onSkip={step >= 2 ? next : undefined} /> : null}

      {/* Each step slides in afresh. */}
      <FadeIn key={step} offset={18} duration={360} style={{ gap: space.lg, paddingTop: step === 0 ? 0 : space.md }}>
        {step === 0 && <Welcome onStart={next} />}

        {step === 1 && (
          <Stack gap={space.lg}>
            <Heading kicker="Step 1 · Account" title="Make it yours" sub="Sign in to keep your library on every device, or start on this device and connect later." />
            {cloudConfigured() ? (
              session ? (
                <Glass on>
                  <Row>
                    <Check size={20} color={INK.teal} />
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong" style={{ color: INK.text }}>
                        Signed in as {session.user.email ?? 'your account'}
                      </T>
                      <T variant="small" style={{ color: INK.muted }}>
                        Your progress syncs across devices.
                      </T>
                    </View>
                  </Row>
                </Glass>
              ) : (
                <Stack gap={space.sm}>
                  <Pressable accessibilityRole="button" onPress={() => void social(signInWithGoogle)} disabled={busy} style={({ pressed }) => [styles.google, pressed && { opacity: 0.85, transform: [{ scale: 0.98 }] }]}>
                    <GoogleMark />
                    <T variant="bodyStrong" style={{ color: '#0B1325' }}>
                      {busy ? 'Opening Google…' : 'Continue with Google'}
                    </T>
                  </Pressable>
                  {Platform.OS === 'ios' ? <Button title="Continue with Apple" variant="secondary" loading={busy} onPress={() => void social(signInWithApple)} /> : null}
                  <Pressable accessibilityRole="button" onPress={() => router.push('/account')} style={({ pressed }) => [styles.ghostBtn, pressed && { backgroundColor: 'rgba(255,255,255,0.08)' }]}>
                    <Mail size={18} color={INK.text} />
                    <T variant="bodyStrong" style={{ color: INK.text }}>
                      Continue with email
                    </T>
                  </Pressable>
                </Stack>
              )
            ) : (
              <Glass>
                <T variant="bodyStrong" style={{ color: INK.text }}>
                  Local mode
                </T>
                <T variant="small" style={{ color: INK.muted }}>
                  Cloud accounts aren’t set up for this build yet, so everything is saved privately on this device. You can connect an account later from Profile.
                </T>
              </Glass>
            )}
            <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: withSample }} aria-checked={withSample} onPress={() => setWithSample(!withSample)} style={({ pressed }) => [styles.glass, withSample && styles.glassOn, pressed && { transform: [{ scale: 0.99 }] }]}>
              <Row style={{ alignItems: 'flex-start' }}>
                <Tile icon={Layers} tint="#A5B4FC" />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong" style={{ color: INK.text }}>
                    Include sample study material
                  </T>
                  <T variant="small" style={{ color: INK.muted }}>
                    A labelled demo to explore: computer-science notes, a document, flashcards and a quiz. Remove it anytime.
                  </T>
                </View>
                <Tick on={withSample} />
              </Row>
            </Pressable>
            <T variant="caption" style={{ color: INK.faint }} testID="age-rule">
              Under 18? Use Learnivo with a parent’s or guardian’s permission. Without an account, your work stays on this device.
            </T>
            <Primary title={session ? 'Continue' : 'Continue without account'} onPress={next} testID="onboarding-next" />
          </Stack>
        )}

        {step === 2 && (
          <Stack gap={space.lg}>
            <Heading kicker="Step 2 · About you" title="Nice to meet you" sub="All optional. It helps the tutor pitch every answer at your level." />
            <GlassInput label="What should we call you?" value={p.name} onChangeText={(name) => set({ name })} placeholder="First name" autoComplete="given-name" testID="name-input" />
            <Label>Which describes you?</Label>
            <View style={styles.grid}>
              {STAGES.map((st) => {
                const Icon = STAGE_ICON[st.id];
                const on = stage === st.id && (st.id !== 'college' || p.stage === 'college');
                return (
                  <Option
                    key={st.id}
                    role="radio"
                    on={on}
                    onPress={() => {
                      const grade = gradesFor(st.id).includes(p.grade ?? '') ? p.grade : '';
                      set({ stage: st.id, grade, goals: [] });
                      setSubjects(defaultSubjects(st.id, grade ?? ''));
                      setWithSample(st.id === 'college');
                    }}
                    style={styles.half}
                    inner={styles.stacked}
                    testID={`stage-${st.id}`}
                  >
                    <Icon size={20} color={on ? INK.teal : INK.muted} />
                    <T variant="bodyStrong" style={{ color: INK.text }}>
                      {st.label}
                    </T>
                    <T variant="caption" style={{ color: INK.muted }}>
                      {st.desc}
                    </T>
                  </Option>
                );
              })}
            </View>
            {stage !== 'college' ? (
              <>
                <Label>Class</Label>
                <Row wrap gap={space.sm}>
                  {gradesFor(stage).map((g) => (
                    <Option
                      key={g}
                      role="radio"
                      on={p.grade === g}
                      compact
                      onPress={() => {
                        set({ grade: g });
                        setSubjects(defaultSubjects(stage, g));
                      }}
                      testID={`grade-${g}`}
                    >
                      <T variant="bodyStrong" style={{ color: p.grade === g ? INK.teal : INK.text }}>
                        {g === 'Dropper' ? 'Dropper' : `Class ${g}`}
                      </T>
                    </Option>
                  ))}
                </Row>
                <GlassInput label="School or coaching (optional)" value={p.university} onChangeText={(university) => set({ university })} placeholder="e.g. Your school" />
                <GlassInput label="Country" value={p.country} onChangeText={(country) => set({ country })} />
                <Primary title="Next" onPress={next} testID="onboarding-next" />
              </>
            ) : (
              <>
            <Label>Your branch</Label>
            <View style={styles.grid}>
              {BRANCHES.map((b) => (
                <Option key={b.name} role="radio" on={p.branch === b.name} onPress={() => set({ branch: b.name })} style={styles.half}>
                  <b.icon size={20} color={p.branch === b.name ? INK.teal : INK.muted} />
                  <T variant="smallStrong" style={{ color: INK.text, flex: 1 }} numberOfLines={2}>
                    {b.name}
                  </T>
                </Option>
              ))}
            </View>
            <Label>Year</Label>
            <Row gap={space.sm}>
              {['1', '2', '3', '4'].map((y) => (
                <Option key={y} role="radio" on={p.year === y} onPress={() => set({ year: p.year === y ? '' : y })} style={{ flex: 1, justifyContent: 'center' }}>
                  <T variant="bodyStrong" style={{ color: p.year === y ? INK.teal : INK.text }}>{`Year ${y}`}</T>
                </Option>
              ))}
            </Row>
            <Row gap={space.md} style={{ alignItems: 'flex-start' }}>
              <View style={{ flex: 1 }}>
                <GlassInput label="College (optional)" value={p.university} onChangeText={(university) => set({ university })} placeholder="e.g. Your college" />
              </View>
              <View style={{ width: 110 }}>
                <GlassInput label="Semester" value={p.semester} onChangeText={(semester) => set({ semester: semester.replace(/[^0-9]/g, '').slice(0, 2) })} placeholder="e.g. 5" keyboardType="number-pad" />
              </View>
            </Row>
            <GlassInput label="Country" value={p.country} onChangeText={(country) => set({ country })} />
            <Primary title="Next" onPress={next} testID="onboarding-next" />
              </>
            )}
          </Stack>
        )}

        {step === 3 && (
          <Stack gap={space.lg}>
            <Heading kicker="Step 3 · Subjects" title="What are you studying?" sub={stage === 'college' ? 'Pick your subjects or add your own. We never assume one university syllabus.' : `Picked for ${p.grade ? gradeLabel(p.grade) : STAGES.find((x) => x.id === stage)?.label}. Change them or add your own.`} />
            <T variant="smallStrong" style={{ color: INK.teal }} accessibilityLiveRegion="polite">
              {subjects.length} selected
            </T>
            <View style={styles.chips}>
              {[...new Set([...(stage === 'college' ? CORE_SUBJECTS : subjectChoices(stage, p.grade ?? '')), ...subjects])].map((s) => {
                const on = subjects.includes(s);
                return (
                  <Option key={s} role="checkbox" on={on} compact onPress={() => setSubjects((x) => (on ? x.filter((y) => y !== s) : [...x, s]))}>
                    {on ? <Check size={14} color={INK.teal} /> : null}
                    <T variant="small" style={{ color: on ? INK.text : INK.muted }}>
                      {s}
                    </T>
                  </Option>
                );
              })}
            </View>
            <Row style={{ alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <GlassInput label="Add your own" placeholder={stage === 'college' ? 'e.g. Compiler Design' : 'e.g. Accountancy'} value={custom} onChangeText={setCustom} onSubmitEditing={addCustom} returnKeyType="done" />
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Add subject" onPress={addCustom} style={({ pressed }) => [styles.addBtn, pressed && { opacity: 0.8 }]}>
                <Plus size={22} color="#0B1325" />
              </Pressable>
            </Row>
            <Primary title="Next" onPress={next} testID="onboarding-next" />
          </Stack>
        )}

        {step === 4 && (
          <Stack gap={space.lg}>
            <Heading kicker="Step 4 · Goals" title="What do you want to achieve?" sub="Choose any. Your home screen and suggestions follow them." />
            <View style={styles.grid}>
              {goals.map((g) => {
                const on = p.goals.includes(g.id);
                return (
                  <Option key={g.id} role="checkbox" on={on} onPress={() => set({ goals: on ? p.goals.filter((x) => x !== g.id) : [...p.goals, g.id] })} style={styles.half} inner={styles.stacked}>
                    <Row style={{ justifyContent: 'space-between', alignSelf: 'stretch' }}>
                      <Tile icon={g.icon} tint={g.tint} />
                      <Tick on={on} />
                    </Row>
                    <T variant="bodyStrong" style={{ color: INK.text }}>
                      {g.label}
                    </T>
                    <T variant="caption" style={{ color: INK.muted }}>
                      {g.desc}
                    </T>
                  </Option>
                );
              })}
            </View>
            <Primary title="Next" onPress={next} testID="onboarding-next" />
          </Stack>
        )}

        {step === 5 && (
          <Stack gap={space.lg}>
            <Heading kicker="Step 5 · Your tutor" title="How should I explain things?" sub="Tap a style to preview it. You can change it any time." />
            <View style={styles.grid}>
              {STYLES.map((s) => (
                <Option key={s.value} role="radio" on={p.learningStyle === s.value} onPress={() => set({ learningStyle: s.value })} style={styles.half} inner={[styles.stacked, { gap: 2 }]}>
                  <T variant="bodyStrong" style={{ color: p.learningStyle === s.value ? INK.teal : INK.text }}>
                    {s.label}
                  </T>
                  <T variant="caption" style={{ color: INK.muted }}>
                    {s.desc}
                  </T>
                </Option>
              ))}
            </View>
            <StylePreview key={p.learningStyle} text={STYLES.find((s) => s.value === p.learningStyle)?.preview ?? STYLES[0]!.preview} />
            <Primary title="Build my study space" icon={Sparkles} onPress={next} testID="onboarding-next" />
          </Stack>
        )}

        {step === STEPS && <Finale profile={p} subjects={subjects} withSample={withSample} />}
      </FadeIn>
    </Screen>
  );
}

/* ───────────── Stage and building blocks ───────────── */

/** The night-sky background: navy gradient, two slowly drifting glows and a faint dot grid. */
function Stage() {
  const { reducedMotion } = useTheme();
  const { width, height } = useWindowDimensions();
  const [t] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(t, { toValue: 1, duration: 11000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(t, { toValue: 0, duration: 11000, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, t]);
  const big = Math.max(width, height) * 0.9;
  const drift = (a: number, b: number) => t.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <View pointerEvents="none" aria-hidden accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
      <GradientFill colors={['#070D1B', '#0B1325', '#0B2233']} angle="vertical" />
      <Animated.View style={{ position: 'absolute', width: big, height: big, top: -big * 0.45, right: -big * 0.4, transform: [{ translateX: drift(0, -40) }, { translateY: drift(0, 30) }] }}>
        <SoftGlow color="#25E8C0" size={big} opacity={0.34} />
      </Animated.View>
      <Animated.View style={{ position: 'absolute', width: big, height: big, bottom: -big * 0.5, left: -big * 0.45, transform: [{ translateX: drift(0, 50) }, { translateY: drift(0, -30) }] }}>
        <SoftGlow color="#818CF8" size={big} opacity={0.26} />
      </Animated.View>
      <View style={[StyleSheet.absoluteFill, { opacity: 0.5 }]}>
        <DotGrid />
      </View>
    </View>
  );
}

/** A faint dot texture, drawn as one SVG pattern (cheap at any screen size). */
function DotGrid() {
  return (
    <Svg width="100%" height="100%">
      <Defs>
        <Pattern id="dots" x="0" y="0" width="28" height="28" patternUnits="userSpaceOnUse">
          <Circle cx="14" cy="14" r="1" fill="rgba(255,255,255,0.22)" />
        </Pattern>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#dots)" />
    </Svg>
  );
}

function TopBar({ step, onBack, onSkip }: { step: number; onBack: () => void; onSkip?: () => void }) {
  return (
    <Row style={{ paddingTop: space.lg, justifyContent: 'space-between' }}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={({ pressed }) => [styles.round, pressed && { backgroundColor: 'rgba(255,255,255,0.14)' }]}>
        <ChevronLeft size={22} color={INK.text} />
      </Pressable>
      <View accessibilityRole="progressbar" accessibilityLabel={`Step ${step} of ${STEPS - 1}`} aria-valuenow={step} aria-valuemin={1} aria-valuemax={STEPS - 1} style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
        {Array.from({ length: STEPS - 1 }, (_, i) => (
          <Dot key={i} state={i + 1 < step ? 'done' : i + 1 === step ? 'now' : 'todo'} />
        ))}
      </View>
      {onSkip ? (
        <Pressable accessibilityRole="button" accessibilityLabel="Skip this step" onPress={onSkip} style={{ minWidth: 44, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' }}>
          <T variant="smallStrong" style={{ color: INK.muted }}>
            Skip
          </T>
        </Pressable>
      ) : (
        <View style={{ width: 44 }} />
      )}
    </Row>
  );
}

function Dot({ state }: { state: 'done' | 'now' | 'todo' }) {
  const { reducedMotion } = useTheme();
  const [w] = useState(() => new Animated.Value(state === 'now' ? 26 : 8));
  useEffect(() => {
    const to = state === 'now' ? 26 : 8;
    if (reducedMotion) {
      w.setValue(to);
      return;
    }
    // Width can't use the native driver; the dots are tiny, so this stays smooth.
    Animated.timing(w, { toValue: to, duration: 320, easing: EASE_OUT, useNativeDriver: false }).start();
  }, [state, reducedMotion, w]);
  return <Animated.View style={{ width: w, height: 8, borderRadius: 4, backgroundColor: state === 'todo' ? 'rgba(255,255,255,0.18)' : INK.teal, opacity: state === 'done' ? 0.55 : 1 }} />;
}

function Heading({ kicker, title, sub }: { kicker: string; title: string; sub: string }) {
  return (
    <Stack gap={6}>
      <T variant="label" style={{ color: INK.teal }}>
        {kicker}
      </T>
      <T variant="hero" accessibilityRole="header" style={{ color: INK.text }}>
        {title}
      </T>
      <T style={{ color: INK.muted, fontSize: 16, lineHeight: 24 }}>{sub}</T>
    </Stack>
  );
}

function Label({ children }: { children: string }) {
  return (
    <T variant="smallStrong" style={{ color: INK.text, marginBottom: -space.sm }}>
      {children}
    </T>
  );
}

function Glass({ children, on }: { children: ReactNode; on?: boolean }) {
  return <View style={[styles.glass, on && styles.glassOn]}>{children}</View>;
}

/** A selectable glass tile: springs a little on press and lights up when chosen. */
function Option({ children, on, onPress, role, style, inner, compact, testID }: { children: ReactNode; on: boolean; onPress: () => void; role: 'radio' | 'checkbox'; style?: object; inner?: object; compact?: boolean; testID?: string }) {
  const { reducedMotion } = useTheme();
  const [s] = useState(() => new Animated.Value(1));
  const bounce = () => {
    haptic('light');
    if (reducedMotion) return;
    s.setValue(0.94);
    Animated.spring(s, { toValue: 1, speed: 18, bounciness: 10, useNativeDriver: NATIVE_DRIVER }).start();
  };
  return (
    <Animated.View style={[{ transform: [{ scale: s }] }, style]}>
      <Pressable
        accessibilityRole={role}
        testID={testID}
        accessibilityState={role === 'radio' ? { selected: on, checked: on } : { checked: on }}
        aria-checked={on}
        onPress={() => {
          bounce();
          onPress();
        }}
        style={({ pressed }) => [compact ? styles.chip : styles.option, inner, on && styles.glassOn, pressed && { backgroundColor: 'rgba(255,255,255,0.09)' }]}>
        {children}
      </Pressable>
    </Animated.View>
  );
}

function Tile({ icon: Icon, tint }: { icon: LucideIcon; tint: string }) {
  return (
    <View style={{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View style={[StyleSheet.absoluteFill, { backgroundColor: tint, opacity: 0.16 }]} />
      <Icon size={20} color={tint} />
    </View>
  );
}

function Tick({ on }: { on: boolean }) {
  return <View style={[styles.tick, on && { backgroundColor: INK.teal, borderColor: INK.teal }]}>{on ? <Check size={14} color="#0B1325" strokeWidth={3} /> : null}</View>;
}

function GlassInput({ label, ...rest }: ComponentProps<typeof TextInput> & { label?: string }) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      {label ? (
        <T variant="smallStrong" style={{ color: INK.text }}>
          {label}
        </T>
      ) : null}
      <TextInput
        placeholderTextColor={INK.faint}
        accessibilityLabel={label ?? rest.placeholder}
        maxFontSizeMultiplier={1.6}
        {...rest}
        onFocus={(e) => {
          setFocused(true);
          rest.onFocus?.(e);
        }}
        onBlur={(e) => {
          setFocused(false);
          rest.onBlur?.(e);
        }}
        style={[styles.input, type.body, { color: INK.text, borderColor: focused ? INK.teal : INK.line }, focused && { backgroundColor: 'rgba(37,232,192,0.06)' }]}
      />
    </View>
  );
}

function Primary({ title, onPress, testID, icon: Icon = ArrowRight, disabled, loading }: { title: string; onPress: () => void; testID?: string; icon?: LucideIcon; disabled?: boolean; loading?: boolean }) {
  const { reducedMotion } = useTheme();
  const [s] = useState(() => new Animated.Value(1));
  const [glow] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion || disabled || Platform.OS !== 'web') return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
        Animated.timing(glow, { toValue: 0, duration: 1600, easing: Easing.inOut(Easing.sin), useNativeDriver: NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, disabled, glow]);
  return (
    <Animated.View style={{ transform: [{ scale: s }], marginTop: space.sm }}>
      {/* A soft halo that breathes behind the main action (browsers can blur it; phones skip it). */}
      {Platform.OS === 'web' ? <Animated.View pointerEvents="none" style={[styles.halo, { opacity: disabled ? 0 : glow.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.6] }) }]} /> : null}
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled: !!disabled, busy: !!loading }}
        disabled={disabled}
        onPress={onPress}
        onPressIn={() => !reducedMotion && Animated.spring(s, { toValue: 0.97, speed: 60, bounciness: 0, useNativeDriver: NATIVE_DRIVER }).start()}
        onPressOut={() => Animated.spring(s, { toValue: 1, speed: 20, bounciness: 8, useNativeDriver: NATIVE_DRIVER }).start()}
        testID={testID}
        style={[styles.primary, disabled && { backgroundColor: 'rgba(37,232,192,0.35)' }]}>
        <T variant="bodyStrong" style={{ color: '#0B1325', fontSize: 17 }}>
          {title}
        </T>
        <Icon size={20} color="#0B1325" />
      </Pressable>
    </Animated.View>
  );
}

/* ───────────── Welcome ───────────── */

function Welcome({ onStart }: { onStart: () => void }) {
  const { reducedMotion } = useTheme();
  const [ring] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(Animated.timing(ring, { toValue: 1, duration: 2600, easing: Easing.out(Easing.quad), useNativeDriver: NATIVE_DRIVER }));
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, ring]);
  return (
    <Stack gap={space.xl} style={{ paddingTop: space.xxl }}>
      <View style={{ width: 88, height: 88, alignItems: 'center', justifyContent: 'center' }}>
        {/* A ripple that keeps widening out from the logo. */}
        <Animated.View
          pointerEvents="none"
          style={[styles.ripple, { opacity: ring.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0] }), transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.9] }) }] }]}
        />
        <View style={styles.logoWell}>
          <LogoMark size={56} />
        </View>
      </View>
      <Stack gap={space.sm}>
        <T variant="label" style={{ color: INK.teal }}>
          Learnivo AI
        </T>
        <T style={[type.hero, { color: INK.text, fontSize: 40, lineHeight: 46 }]} accessibilityRole="header">
          Learn beyond{'\n'}
          <T style={[type.hero, { color: INK.teal, fontSize: 40, lineHeight: 46 }]}>limits.</T>
        </T>
        <T style={{ color: INK.muted, fontSize: 17, lineHeight: 25 }}>Your personal AI tutor for school, JEE, NEET and college: tutoring, notes, quizzes, flashcards and plans built around your syllabus. Free for students.</T>
      </Stack>

      <FadeIn delay={250} offset={16}>
        <TutorPreview />
      </FadeIn>

      <FadeIn delay={420} offset={12}>
        <View style={styles.pills}>
          {[
            { icon: Brain, label: 'AI tutor & guided hints' },
            { icon: ListChecks, label: 'Quizzes from your notes' },
            { icon: Layers, label: 'Spaced-repetition cards' },
            { icon: WifiOff, label: 'Works offline' },
          ].map((f) => (
            <View key={f.label} style={styles.pill}>
              <f.icon size={14} color={INK.teal} />
              <T variant="caption" style={{ color: INK.text }}>
                {f.label}
              </T>
            </View>
          ))}
        </View>
      </FadeIn>

      <Stack gap={space.sm}>
        <Primary title="Get started" onPress={onStart} testID="get-started" />
        <T variant="caption" style={{ color: INK.faint, textAlign: 'center' }}>
          No ads, no paywalls. Fair daily AI limits, shown openly.
        </T>
      </Stack>
    </Stack>
  );
}

const DEMOS = [
  { q: 'Explain paging vs segmentation', a: 'Paging splits memory into equal fixed-size frames, so there is no external fragmentation. Segmentation splits it by meaning (code, stack, heap) into variable-size parts.' },
  { q: 'Big-O of binary search?', a: 'O(log n): every comparison halves the range that is left, so 1,000,000 items need at most about 20 steps.' },
  { q: 'Why does TCP need a 3-way handshake?', a: 'Both sides must agree on starting sequence numbers and confirm the other can send and receive: SYN, SYN-ACK, ACK.' },
];

/** A looping, clearly labelled example of a tutor exchange, typed out live. */
function TutorPreview() {
  const { reducedMotion } = useTheme();
  const [i, setI] = useState(0);
  const [n, setN] = useState(reducedMotion ? DEMOS[0]!.a.length : 0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const demo = DEMOS[i]!;
  useEffect(() => {
    if (reducedMotion) return;
    if (n < demo.a.length) {
      timer.current = setTimeout(() => setN((x) => Math.min(demo.a.length, x + 3)), 28);
    } else {
      timer.current = setTimeout(() => {
        setI((x) => (x + 1) % DEMOS.length);
        setN(0);
      }, 2600);
    }
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [n, demo.a.length, reducedMotion]);
  const typing = n < demo.a.length;
  return (
    <View style={styles.preview} accessibilityLabel={`Example: you ask “${demo.q}”, the tutor explains.`} accessible>
      <Row style={{ justifyContent: 'space-between' }}>
        <Row gap={8}>
          <View style={styles.liveDot} />
          <T variant="caption" style={{ color: INK.muted }}>
            AI Tutor
          </T>
        </Row>
        <View style={styles.exampleTag}>
          <T variant="caption" style={{ color: INK.muted }}>
            Example
          </T>
        </View>
      </Row>
      <View style={styles.userBubble}>
        <T variant="small" style={{ color: '#0B1325' }}>
          {demo.q}
        </T>
      </View>
      <Row style={{ alignItems: 'flex-start' }} gap={10}>
        <View style={styles.botAvatar}>
          <Sparkles size={14} color={INK.teal} />
        </View>
        <T variant="small" style={{ color: INK.text, flex: 1, minHeight: 60 }}>
          {demo.a.slice(0, n)}
          {typing ? <T style={{ color: INK.teal }}>▍</T> : null}
        </T>
      </Row>
      <Row gap={6}>
        {['Make quiz', 'Flashcards', 'Save note'].map((x) => (
          <View key={x} style={styles.miniChip}>
            <T variant="caption" style={{ color: INK.muted }}>
              {x}
            </T>
          </View>
        ))}
      </Row>
    </View>
  );
}

function StylePreview({ text }: { text: string }) {
  return (
    <FadeIn offset={8} duration={260}>
      <View style={styles.preview}>
        <Row gap={8}>
          <MessageCircle size={14} color={INK.teal} />
          <T variant="caption" style={{ color: INK.muted }}>
            Preview · “What is a deadlock?”
          </T>
        </Row>
        <T variant="small" style={{ color: INK.text }}>
          {text}
        </T>
      </View>
    </FadeIn>
  );
}

/* ───────────── Finale: the real setup, shown as it happens ───────────── */

function Finale({ profile, subjects, withSample }: { profile: Profile; subjects: string[]; withSample: boolean }) {
  const { reducedMotion } = useTheme();
  const tasks = [
    { label: subjects.length ? `Adding your ${subjects.length} subject${subjects.length === 1 ? '' : 's'}` : 'Preparing your library', run: () => addSubjects(subjects) },
    ...(withSample ? [{ label: 'Loading the sample OS material', run: () => loadDemoData() }] : []),
    { label: `Tuning the tutor to “${STYLES.find((s) => s.value === profile.learningStyle)?.label ?? 'Concise'}”`, run: () => getState().setProfile({ ...profile, onboarded: true }) },
    { label: 'Setting up reviews and your planner', run: () => undefined },
  ];
  const [done, setDone] = useState(0);
  const [spin] = useState(() => new Animated.Value(0));
  const ran = useRef(false);

  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    // The work itself is quick; each item is paced so the student can see what was set up.
    let i = 0;
    const step = () => {
      try {
        tasks[i]!.run();
      } catch (e) {
        toast(e instanceof Error ? e.message : 'Setup step failed', 'error');
      }
      i += 1;
      setDone(i);
      if (i < tasks.length) setTimeout(step, reducedMotion ? 0 : 520);
    };
    setTimeout(step, reducedMotion ? 0 : 450);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once with the choices made
  }, []);

  useEffect(() => {
    if (reducedMotion) return;
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1, duration: 1400, easing: Easing.linear, useNativeDriver: NATIVE_DRIVER }));
    loop.start();
    return () => loop.stop();
  }, [reducedMotion, spin]);

  const finished = done >= tasks.length;
  const name = profile.name.trim();
  return (
    <Stack gap={space.xl} style={{ paddingTop: space.xxl }}>
      <View style={{ alignItems: 'center', gap: space.lg }}>
        <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
          {/* Confetti and a success vibration once everything is ready. */}
          <Celebrate trigger={finished ? 'ready' : null} testID="onboarding-celebrate" />
          {finished ? null : <Animated.View style={[styles.spinner, { transform: [{ rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] }) }] }]} />}
          <View style={[styles.logoWell, { width: 96, height: 96, borderRadius: 30 }, finished && { borderColor: INK.teal }]}>{finished ? <Check size={44} color={INK.teal} strokeWidth={3} /> : <LogoMark size={52} />}</View>
        </View>
        <T variant="hero" accessibilityRole="header" accessibilityLiveRegion="polite" style={{ color: INK.text, textAlign: 'center' }}>
          {finished ? (name ? `You’re all set, ${name}!` : 'You’re all set!') : 'Building your study space…'}
        </T>
        <T style={{ color: INK.muted, textAlign: 'center', fontSize: 16, lineHeight: 24 }}>{finished ? 'Everything below is ready. Ask your first question, or open a card deck and start revising.' : 'This takes a moment.'}</T>
      </View>

      <View style={styles.preview}>
        {tasks.map((t, i) => (
          <Row key={t.label} gap={12} style={{ minHeight: 36, opacity: i <= done ? 1 : 0.35 }}>
            <View style={[styles.tick, i < done && { backgroundColor: INK.teal, borderColor: INK.teal }]}>{i < done ? <Check size={14} color="#0B1325" strokeWidth={3} /> : null}</View>
            <T variant="small" style={{ color: i < done ? INK.text : INK.muted, flex: 1 }}>
              {t.label}
            </T>
          </Row>
        ))}
      </View>

      {finished && (profile.goals.length || profile.branch) ? (
        <FadeIn offset={10}>
          <View style={styles.pills}>
            {[
              ...(stageOf(profile) === 'college' ? [profile.branch, profile.year ? `Year ${profile.year}` : ''] : [STAGES.find((x) => x.id === stageOf(profile))?.label ?? '', profile.grade ? gradeLabel(profile.grade) : '']),
              ...goalsFor(stageOf(profile)).filter((g) => profile.goals.includes(g.id)).map((g) => g.label),
            ]
              .filter(Boolean)
              .map((x) => (
                <View key={x} style={styles.pill}>
                  <T variant="caption" style={{ color: INK.text }}>
                    {x}
                  </T>
                </View>
              ))}
          </View>
        </FadeIn>
      ) : null}

      <Primary title={finished ? 'Enter Learnivo' : 'Setting up…'} disabled={!finished} loading={!finished} onPress={() => router.replace('/')} testID="finish-onboarding" />
    </Stack>
  );
}

function addSubjects(names: string[]) {
  const s = getState();
  const existing = new Set(Object.values(s.data.subjects).filter((x) => !x.deletedAt).map((x) => x.name.toLowerCase()));
  const toCreate = names.filter((name) => !existing.has(name.toLowerCase()));
  // The student's subjects are created first (theirs to keep); samples attach to them.
  s.createMany('subjects', toCreate.map((name, i) => ({ name, color: SUBJECT_COLORS[i % SUBJECT_COLORS.length]! })));
}

const styles = StyleSheet.create({
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.07)', borderWidth: 1, borderColor: INK.line },
  glass: { backgroundColor: INK.glass, borderWidth: 1, borderColor: INK.line, borderRadius: radius.xl, padding: space.lg, gap: space.sm },
  glassOn: { backgroundColor: INK.glassOn, borderColor: INK.lineOn },
  option: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 56, paddingHorizontal: space.md, paddingVertical: space.md, borderRadius: radius.lg, borderWidth: 1, borderColor: INK.line, backgroundColor: INK.glass },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: INK.line, backgroundColor: INK.glass },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  half: { flexGrow: 1, flexBasis: '45%' },
  stacked: { flexDirection: 'column', alignItems: 'flex-start', flex: 1 },
  tick: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: 'rgba(255,255,255,0.3)', alignItems: 'center', justifyContent: 'center' },
  input: { minHeight: 52, borderWidth: 1, borderRadius: radius.lg, paddingHorizontal: space.md, backgroundColor: 'rgba(255,255,255,0.05)' },
  addBtn: { width: 52, height: 52, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', backgroundColor: INK.teal },
  primary: { minHeight: 58, borderRadius: 999, backgroundColor: INK.teal, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: space.xl },
  halo: { position: 'absolute', left: 12, right: 12, top: 6, bottom: -6, borderRadius: 999, backgroundColor: INK.teal, ...(Platform.OS === 'web' ? ({ filter: 'blur(18px)' } as object) : null) },
  google: { minHeight: 56, borderRadius: 999, backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  ghostBtn: { minHeight: 56, borderRadius: 999, borderWidth: 1, borderColor: 'rgba(255,255,255,0.22)', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  ripple: { position: 'absolute', width: 88, height: 88, borderRadius: 30, borderWidth: 2, borderColor: INK.teal },
  logoWell: { width: 88, height: 88, borderRadius: 28, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: 'rgba(37,232,192,0.35)' },
  spinner: { position: 'absolute', width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: 'rgba(37,232,192,0.15)', borderTopColor: INK.teal },
  preview: { backgroundColor: 'rgba(255,255,255,0.05)', borderWidth: 1, borderColor: INK.line, borderRadius: radius.xl, padding: space.lg, gap: space.md },
  userBubble: { alignSelf: 'flex-end', maxWidth: '85%', backgroundColor: INK.teal, borderRadius: 18, borderBottomRightRadius: 6, paddingHorizontal: 14, paddingVertical: 10 },
  botAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(37,232,192,0.14)' },
  liveDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: INK.teal },
  exampleTag: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1, borderColor: INK.line },
  miniChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.06)', borderWidth: 1, borderColor: INK.line },
});
