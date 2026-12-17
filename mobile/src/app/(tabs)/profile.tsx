import { router } from 'expo-router';
import { BarChart3, Brain, ChevronRight, CircleHelp, Cloud, GraduationCap, Inbox, Languages, MessageSquareWarning, Moon, Shield, Sparkles, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Pressable, StyleSheet, View } from 'react-native';
import { gradeLabel, gradesFor, levelProgress, STAGES, stageOf, totalXp } from '@learnivo/shared';
import { Badge, Button, Card, Chip, Input, ProgressBar, Row, Screen, SectionHeader, Segmented, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { GradientFill } from '@/components/ui/Gradient';
import { PageHero } from '@/components/ui/PageHero';
import { Sheet } from '@/components/ui/Sheet';
import { clearDemoData, hasDemoData, loadDemoData } from '@/data/demo';
import { useCollection } from '@/hooks/useCollection';
import { useAuth } from '@/services/auth';
import { useModAlerts } from '@/services/moderation';
import { cancelReminder, remindersSupported, requestReminderPermission, scheduleDailyReminder } from '@/services/notifications';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, space } from '@/theme/tokens';
import { minutesLabel } from '@/utils/format';
import { Stagger } from '@/components/ui/motion';
import type { Profile as ProfileData } from '@/types/models';

/** AI answer language: what the tutor and AI tools write in. Offline tools and the app itself stay in English. */
const AI_LANGUAGES: { value: NonNullable<ProfileData['aiLanguage']>; label: string; hint: string }[] = [
  { value: 'en', label: 'English', hint: 'AI answers are in English.' },
  { value: 'hi', label: 'Hindi · हिन्दी', hint: 'AI answers in simple Hindi (Devanagari). Technical terms and formulas stay in English.' },
  { value: 'hinglish', label: 'Hinglish', hint: 'AI answers in Hindi written in English letters, mixed with English terms.' },
];

export default function Profile() {
  const { c } = useTheme();
  const profile = useDb((s) => s.profile);
  const settings = useDb((s) => s.settings);
  const session = useAuth((s) => s.session);
  const xp = totalXp(useCollection('xp'));
  const lvl = levelProgress(xp);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(profile);
  const demo = useDb(() => hasDemoData());
  // Set only for Learnivo's own moderators (asked on Home); students never see the team inbox row.
  const teamAlerts = useModAlerts((x) => x.alerts);

  return (
    <Screen>
      {/* Sections build up one after another. */}
      <Stagger>
      <PageHero eyebrow="Profile" title={profile.name || 'Student'} subtitle={(stageOf(profile) === 'college' ? [profile.branch, profile.year && `Year ${profile.year}`, profile.semester && `Sem ${profile.semester}`, profile.university] : [STAGES.find((x) => x.id === stageOf(profile))?.label, profile.grade && gradeLabel(profile.grade), profile.university]).filter(Boolean).join(' · ') || 'Add your academic details'} right={<Button title="Edit" size="sm" variant="secondary" onPress={() => { setDraft(profile); setEditing(true); }} />}>
        <Row>
          {/* Initial in a teal-to-indigo ring. */}
          <View style={{ width: 60, height: 60, borderRadius: 30, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <GradientFill colors={['#25E8C0', '#818CF8']} />
            <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: '#10263F', alignItems: 'center', justifyContent: 'center' }}>
              <T variant="h1" style={{ color: '#25E8C0' }}>
                {(profile.name || 'S').slice(0, 1).toUpperCase()}
              </T>
            </View>
          </View>
          <View style={{ flex: 1, gap: 6 }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <T variant="smallStrong">
                Level {lvl.level} · {lvl.title}
              </T>
              <T variant="small" tone="muted">
                {xp} XP total
              </T>
            </Row>
            <ProgressBar value={lvl.fraction} label="Level progress" />
          </View>
        </Row>
      </PageHero>

      {/* One grouped glass list instead of eight separate cards. */}
      <View style={[{ borderRadius: 26, borderWidth: 1, borderColor: c.glassBorder, backgroundColor: c.glass, overflow: 'hidden' }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
        <LinkRow icon={BarChart3} label="Progress & Knowledge DNA" hint="Mastery by topic, quiz history, study time" onPress={() => router.push('/progress')} />
        <LinkRow icon={Brain} label="Learnivo Brain (AI memory)" hint={settings.memoryEnabled ? 'On — you control every entry' : 'Off — opt-in'} onPress={() => router.push('/memory')} />
        <LinkRow icon={Cloud} label="Account & sync" hint={session ? `Signed in · ${session.user.email ?? ''}` : 'Local mode — sign in to sync'} onPress={() => router.push('/account')} />
        <LinkRow icon={Shield} label="Privacy, data & AI usage" hint="Export, delete, providers, daily limits" onPress={() => router.push('/privacy')} />
        <LinkRow icon={MessageSquareWarning} label="Send feedback" hint="Report a wrong answer or a bug, or send an idea" onPress={() => router.push('/feedback')} testID="profile-feedback" />
        {teamAlerts ? <LinkRow icon={Inbox} label="Team inbox" hint={teamAlerts.open_feedback ? `${teamAlerts.open_feedback} feedback message${teamAlerts.open_feedback === 1 ? '' : 's'} waiting · product numbers` : 'Feedback from students · product numbers'} onPress={() => router.push('/team')} testID="profile-team" /> : null}
        <LinkRow icon={Sparkles} label="Why Learnivo?" hint="What it does that a chatbot doesn’t" onPress={() => router.push('/why')} />
        <LinkRow icon={CircleHelp} label="Help & about" hint="How Learnivo works and fair use" onPress={() => router.push('/about')} last />
      </View>

      <SectionHeader title="Appearance" />
      <Card>
        <Row>
          <Moon size={18} color={c.textMuted} />
          <T variant="bodyStrong">Theme</T>
        </Row>
        <Segmented value={settings.theme} onChange={(theme) => getState().setSettings({ theme })} options={[{ value: 'system', label: 'System' }, { value: 'dark', label: 'Dark' }, { value: 'light', label: 'Light' }]} />
        <ToggleRow label="Reduce motion" hint="Turns off screen animations" value={settings.reducedMotion} onChange={(reducedMotion) => getState().setSettings({ reducedMotion })} />
        <ToggleRow label="Haptic feedback" hint="Light taps on supported phones" value={settings.haptics} onChange={(haptics) => getState().setSettings({ haptics })} />
      </Card>

      <SectionHeader title="Study preferences" />
      <Card>
        <T variant="bodyStrong">Daily study time</T>
        <Row wrap>
          {[20, 30, 45, 60, 90, 120, 180].map((m) => (
            <Chip key={m} label={minutesLabel(m)} selected={profile.dailyMinutes === m} onPress={() => getState().setProfile({ dailyMinutes: m })} />
          ))}
        </Row>
        <View style={{ gap: space.xs }} testID="ai-language">
          <Row>
            <Languages size={18} color={c.textMuted} />
            <T variant="bodyStrong">AI answer language</T>
          </Row>
          <Row wrap>
            {AI_LANGUAGES.map((l) => (
              <Chip key={l.value} label={l.label} selected={(profile.aiLanguage ?? 'en') === l.value} onPress={() => getState().setProfile({ aiLanguage: l.value })} testID={`ai-language-${l.value}`} />
            ))}
          </Row>
          <T variant="caption" tone="faint">
            {AI_LANGUAGES.find((l) => l.value === (profile.aiLanguage ?? 'en'))?.hint}
          </T>
        </View>
        <ToggleRow
          label="Study reminders"
          hint={remindersSupported ? 'Allows reminders you set on tasks. Off by default.' : 'Available in the Android/iOS app.'}
          value={settings.remindersEnabled}
          disabled={!remindersSupported}
          testID="toggle-reminders"
          onChange={async (v) => {
            if (v && !(await requestReminderPermission())) {
              toast('Notification permission was not granted.', 'error');
              return;
            }
            if (!v) {
              await cancelReminder(settings.dailyReminder?.id);
              getState().setSettings({ remindersEnabled: false, dailyReminder: null });
              return;
            }
            getState().setSettings({ remindersEnabled: v });
          }}
        />
        {remindersSupported && settings.remindersEnabled ? (
          <View style={{ gap: space.xs }} testID="daily-reminder">
            <T variant="bodyStrong">Daily study nudge</T>
            <T variant="caption" tone="faint">
              One gentle reminder a day at the time you choose. Skipping a day costs nothing.
            </T>
            <Row wrap>
              {[null, '07:00', '13:00', '18:00', '20:00', '21:30'].map((t) => (
                <Chip
                  key={t ?? 'off'}
                  label={t ?? 'Off'}
                  selected={(settings.dailyReminder?.time ?? null) === t}
                  testID={`daily-reminder-${t ?? 'off'}`}
                  onPress={async () => {
                    await cancelReminder(settings.dailyReminder?.id);
                    if (!t) return getState().setSettings({ dailyReminder: null });
                    const id = await scheduleDailyReminder(t);
                    if (!id) return toast('Couldn’t set the reminder. Check that notifications are allowed for Learnivo.', 'error');
                    getState().setSettings({ dailyReminder: { time: t, id } });
                    toast(`Daily nudge set for ${t}`, 'success');
                  }}
                />
              ))}
            </Row>
          </View>
        ) : null}
      </Card>

      <SectionHeader title="Sample content" />
      <Card>
        <Row>
          <Sparkles size={18} color={c.warning} />
          <T variant="small" tone="muted" style={{ flex: 1 }}>
            {demo ? 'Labelled sample CSE material is in your library.' : 'Add labelled sample material to explore features.'}
          </T>
          {demo ? <Badge label="Sample on" tone="warning" /> : null}
        </Row>
        {demo ? (
          <Button
            title="Remove sample content"
            icon={Trash2}
            variant="danger"
            onPress={async () => {
              if (await confirm('Remove sample content?', 'All items labelled “Sample” will be deleted. Your own work stays.', 'Remove', true)) {
                clearDemoData();
                toast('Sample content removed');
              }
            }}
          />
        ) : (
          <Button title="Add sample content" variant="secondary" onPress={() => { loadDemoData(); toast('Sample content added'); }} />
        )}
      </Card>
      <T variant="caption" tone="faint" style={{ textAlign: 'center' }}>
        Learnivo AI · v0.1.0 · Free for students. No ads, no paywalls.
      </T>

      <Sheet visible={editing} title="Academic details" onClose={() => setEditing(false)}>
        <Input label="Name" value={draft.name} onChangeText={(name) => setDraft({ ...draft, name })} />
        <T variant="smallStrong">I am in</T>
        <Row wrap gap={space.xs}>
          {STAGES.map((st) => (
            <Chip key={st.id} label={st.label} selected={stageOf(draft) === st.id} onPress={() => setDraft({ ...draft, stage: st.id, grade: gradesFor(st.id).includes(draft.grade ?? '') ? draft.grade : '' })} testID={`profile-stage-${st.id}`} />
          ))}
        </Row>
        {stageOf(draft) !== 'college' ? (
          <Row wrap gap={space.xs}>
            {gradesFor(stageOf(draft)).map((g) => (
              <Chip key={g} label={g === 'Dropper' ? 'Dropper' : `Class ${g}`} selected={draft.grade === g} onPress={() => setDraft({ ...draft, grade: g })} />
            ))}
          </Row>
        ) : null}
        {stageOf(draft) === 'college' ? <Input label="Branch" value={draft.branch} onChangeText={(branch) => setDraft({ ...draft, branch })} /> : null}
        {stageOf(draft) === 'college' ? <Row gap={space.md}>
          <View style={{ flex: 1 }}>
            <Input label="Year" value={draft.year} onChangeText={(year) => setDraft({ ...draft, year: year.replace(/[^0-9]/g, '').slice(0, 1) })} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Semester" value={draft.semester} onChangeText={(semester) => setDraft({ ...draft, semester: semester.replace(/[^0-9]/g, '').slice(0, 2) })} keyboardType="number-pad" />
          </View>
        </Row> : null}
        <Input label={stageOf(draft) === 'college' ? 'University / college' : 'School or coaching'} value={draft.university} onChangeText={(university) => setDraft({ ...draft, university })} />
        <Input label="Country" value={draft.country} onChangeText={(country) => setDraft({ ...draft, country })} />
        <Input label="Time zone" value={draft.timeZone} onChangeText={(timeZone) => setDraft({ ...draft, timeZone })} hint="IANA name, e.g. Asia/Kolkata. Used for streaks and due dates." autoCapitalize="none" />
        <Button
          title="Save"
          icon={GraduationCap}
          onPress={() => {
            try {
              new Intl.DateTimeFormat('en', { timeZone: draft.timeZone });
            } catch {
              toast('Unknown time zone name', 'error');
              return;
            }
            getState().setProfile(draft);
            setEditing(false);
            toast('Profile updated', 'success');
          }}
        />
      </Sheet>
      </Stagger>
    </Screen>
  );
}

function LinkRow({ icon: Icon, label, hint, onPress, testID, last }: { icon: LucideIcon; label: string; hint?: string; onPress: () => void; testID?: string; last?: boolean }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} testID={testID} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md, minHeight: 60, borderBottomWidth: last ? 0 : StyleSheet.hairlineWidth, borderColor: c.glassBorder, backgroundColor: pressed ? c.cardAlt : 'transparent' }]}>
      <Icon size={20} color={c.accent} />
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong">{label}</T>
        {hint ? (
          <T variant="caption" tone="faint" numberOfLines={1}>
            {hint}
          </T>
        ) : null}
      </View>
      <ChevronRight size={18} color={c.textFaint} />
    </Pressable>
  );
}

function ToggleRow({ label, hint, value, onChange, disabled, testID }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean; testID?: string }) {
  return (
    <Row style={{ justifyContent: 'space-between', minHeight: 48 }}>
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong">{label}</T>
        {hint ? (
          <T variant="caption" tone="faint">
            {hint}
          </T>
        ) : null}
      </View>
      <Toggle value={value} onValueChange={onChange} disabled={disabled} label={label} testID={testID} />
    </Row>
  );
}
