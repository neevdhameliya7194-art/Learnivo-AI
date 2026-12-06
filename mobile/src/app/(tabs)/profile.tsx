import { router } from 'expo-router';
import { BarChart3, Brain, ChevronRight, CircleHelp, Cloud, GraduationCap, Moon, Shield, Sparkles, Trash2, type LucideIcon } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { levelProgress, totalXp } from '@learnivo/shared';
import { Badge, Button, Card, Chip, Input, ProgressBar, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { Sheet } from '@/components/ui/Sheet';
import { clearDemoData, hasDemoData, loadDemoData } from '@/data/demo';
import { useCollection } from '@/hooks/useCollection';
import { useAuth } from '@/services/auth';
import { remindersSupported, requestReminderPermission } from '@/services/notifications';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { space } from '@/theme/tokens';
import { minutesLabel } from '@/utils/format';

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

  return (
    <Screen title="Profile">
      <Card>
        <Row>
          <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: c.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
            <T variant="h1" tone="accent">
              {(profile.name || 'S').slice(0, 1).toUpperCase()}
            </T>
          </View>
          <View style={{ flex: 1 }}>
            <T variant="h2">{profile.name || 'Student'}</T>
            <T variant="small" tone="muted" numberOfLines={2}>
              {[profile.branch, profile.year && `Year ${profile.year}`, profile.semester && `Sem ${profile.semester}`, profile.university].filter(Boolean).join(' · ') || 'Add your academic details'}
            </T>
          </View>
          <Button title="Edit" size="sm" variant="secondary" onPress={() => { setDraft(profile); setEditing(true); }} />
        </Row>
        <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
          <T variant="smallStrong">
            Level {lvl.level} · {lvl.title}
          </T>
          <T variant="small" tone="muted">
            {xp} XP total
          </T>
        </Row>
        <ProgressBar value={lvl.fraction} label="Level progress" />
      </Card>

      <Stack gap={space.sm}>
        <LinkRow icon={BarChart3} label="Progress & Knowledge DNA" hint="Mastery by topic, quiz history, study time" onPress={() => router.push('/progress')} />
        <LinkRow icon={Brain} label="Learnivo Brain (AI memory)" hint={settings.memoryEnabled ? 'On — you control every entry' : 'Off — opt-in'} onPress={() => router.push('/memory')} />
        <LinkRow icon={Cloud} label="Account & sync" hint={session ? `Signed in · ${session.user.email ?? ''}` : 'Local mode — sign in to sync'} onPress={() => router.push('/account')} />
        <LinkRow icon={Shield} label="Privacy, data & AI usage" hint="Export, delete, providers, daily limits" onPress={() => router.push('/privacy')} />
        <LinkRow icon={CircleHelp} label="Help & about" hint="How Learnivo works, fair use, feedback" onPress={() => router.push('/about')} />
      </Stack>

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
        <ToggleRow
          label="Study reminders"
          hint={remindersSupported ? 'Allows reminders you set on tasks. Off by default.' : 'Available in the Android/iOS app.'}
          value={settings.remindersEnabled}
          disabled={!remindersSupported}
          onChange={async (v) => {
            if (v && !(await requestReminderPermission())) {
              toast('Notification permission was not granted.', 'error');
              return;
            }
            getState().setSettings({ remindersEnabled: v });
          }}
        />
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
        <Input label="Branch" value={draft.branch} onChangeText={(branch) => setDraft({ ...draft, branch })} />
        <Row gap={space.md}>
          <View style={{ flex: 1 }}>
            <Input label="Year" value={draft.year} onChangeText={(year) => setDraft({ ...draft, year: year.replace(/[^0-9]/g, '').slice(0, 1) })} keyboardType="number-pad" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="Semester" value={draft.semester} onChangeText={(semester) => setDraft({ ...draft, semester: semester.replace(/[^0-9]/g, '').slice(0, 2) })} keyboardType="number-pad" />
          </View>
        </Row>
        <Input label="University / college" value={draft.university} onChangeText={(university) => setDraft({ ...draft, university })} />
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
    </Screen>
  );
}

function LinkRow({ icon: Icon, label, hint, onPress }: { icon: LucideIcon; label: string; hint?: string; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={hint} onPress={onPress} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, minHeight: 60, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: pressed ? c.cardAlt : c.card }]}>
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

function ToggleRow({ label, hint, value, onChange, disabled }: { label: string; hint?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  const { c } = useTheme();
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
      <Switch value={value} onValueChange={onChange} disabled={disabled} accessibilityLabel={label} trackColor={{ true: c.accent, false: c.cardAlt }} />
    </Row>
  );
}
