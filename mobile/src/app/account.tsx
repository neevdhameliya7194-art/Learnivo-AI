import { router } from 'expo-router';
import { Apple, Cloud, CloudOff, LogIn, LogOut, Mail, RefreshCw, UserPlus } from 'lucide-react-native';
import { useState } from 'react';
import { Platform, Switch, View } from 'react-native';
import { Badge, Button, Card, Input, Row, Screen, SectionHeader, Segmented, Stack, T } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { sendPasswordReset, signInWithApple, signInWithEmail, signInWithGoogle, signOut, signUpWithEmail, useAuth } from '@/services/auth';
import { cloudConfigured } from '@/services/config';
import { resetSyncState, syncNow } from '@/services/sync';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { relativeTime } from '@/utils/format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Account() {
  const { c } = useTheme();
  const session = useAuth((s) => s.session);
  const lastSyncAt = useDb((s) => s.settings.lastSyncAt);
  const pending = useDb((s) => s.outbox.length);
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [clearOnSignOut, setClearOnSignOut] = useState(true);

  const wrap = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong');
    } finally {
      setBusy(null);
    }
  };

  if (!cloudConfigured()) {
    return (
      <Screen title="Account & sync" back>
        <Card>
          <Row>
            <CloudOff size={22} color={c.textMuted} />
            <T variant="h3">Local mode</T>
          </Row>
          <T variant="body" tone="muted">
            Cloud accounts aren’t switched on in this build yet, so everything you create is saved privately on this device and works offline. Sign-in with Google, Apple or email and cross-device sync will appear here once the Learnivo cloud is connected.
          </T>
          <T variant="caption" tone="faint">
            For the project owner: add the Supabase URL and publishable key to mobile/.env (see docs/SETUP.md).
          </T>
        </Card>
        <Button title="Privacy & data controls" variant="secondary" onPress={() => router.push('/privacy')} />
      </Screen>
    );
  }

  if (session) {
    return (
      <Screen title="Account & sync" back>
        <Card accent>
          <Row>
            <Cloud size={22} color={c.accent} />
            <View style={{ flex: 1 }}>
              <T variant="h3">Signed in</T>
              <T variant="small" tone="muted">
                {session.user.email ?? 'Apple / Google account'}
              </T>
            </View>
            <Badge label={pending ? `${pending} to sync` : 'Up to date'} tone={pending ? 'warning' : 'accent'} />
          </Row>
          <T variant="caption" tone="faint">
            Last sync: {lastSyncAt ? relativeTime(lastSyncAt) : 'not yet'} · Documents stay on this device only.
          </T>
          <Button
            title="Sync now"
            icon={RefreshCw}
            variant="secondary"
            loading={busy === 'sync'}
            onPress={() =>
              void wrap('sync', async () => {
                const r = await syncNow();
                toast(`Synced: ${r.pushed} up, ${r.pulled} down${r.conflicts ? `, ${r.conflicts} conflict copies kept` : ''}${r.failed ? `, ${r.failed} will retry` : ''}`, r.failed ? 'error' : 'success');
              })
            }
          />
        </Card>
        {error ? (
          <T variant="small" tone="danger">
            {error}
          </T>
        ) : null}
        <SectionHeader title="Sign out" />
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Remove my data from this device</T>
              <T variant="caption" tone="faint">
                Recommended on shared devices. Synced data stays safe in your account.
              </T>
            </View>
            <Switch value={clearOnSignOut} onValueChange={setClearOnSignOut} accessibilityLabel="Remove my data from this device on sign out" trackColor={{ true: c.accent, false: c.cardAlt }} />
          </Row>
          <Button
            title="Sign out"
            icon={LogOut}
            variant="danger"
            loading={busy === 'signout'}
            onPress={() =>
              void wrap('signout', async () => {
                if (pending) {
                  try {
                    await syncNow();
                  } catch {
                    /* handled below */
                  }
                }
                const left = getState().outbox.length;
                if (left && clearOnSignOut && !(await confirm('Unsynced changes', `${left} change(s) haven’t reached the cloud yet and will be lost if you remove data now.`, 'Sign out anyway', true))) return;
                await signOut();
                if (clearOnSignOut) {
                  await getState().resetAll();
                  resetSyncState();
                  router.replace('/onboarding');
                } else router.back();
                toast('Signed out');
              })
            }
          />
        </Card>
        <Button title="Delete account…" variant="ghost" onPress={() => router.push('/privacy')} />
      </Screen>
    );
  }

  const validEmail = EMAIL_RE.test(email.trim());

  return (
    <Screen title="Account & sync" subtitle="Optional — sync your study library across devices" back>
      <Card>
        <T variant="small" tone="muted">
          Your current local work is kept and uploaded to your account the first time you sign in. Learnivo stays free — no payment details, ever.
        </T>
      </Card>
      <Stack>
        <Button title="Continue with Google" icon={LogIn} variant="secondary" loading={busy === 'google'} disabled={!!busy} onPress={() => void wrap('google', signInWithGoogle)} />
        {Platform.OS === 'ios' ? <Button title="Continue with Apple" icon={Apple} variant="secondary" loading={busy === 'apple'} disabled={!!busy} onPress={() => void wrap('apple', signInWithApple)} /> : null}
      </Stack>
      <SectionHeader title="Email" />
      <Stack>
        <Segmented value={mode} onChange={setMode} options={[{ value: 'signin', label: 'Sign in' }, { value: 'signup', label: 'Create account' }]} />
        <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" testID="email" />
        <Input
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          textContentType={mode === 'signup' ? 'newPassword' : 'password'}
          hint={mode === 'signup' ? 'At least 8 characters.' : undefined}
          testID="password"
        />
        {error ? (
          <T variant="small" tone="danger">
            {error}
          </T>
        ) : null}
        <Button
          title={mode === 'signin' ? 'Sign in' : 'Create account'}
          icon={mode === 'signin' ? Mail : UserPlus}
          loading={busy === 'email'}
          disabled={!!busy || !validEmail || password.length < (mode === 'signup' ? 8 : 1)}
          onPress={() =>
            void wrap('email', async () => {
              if (mode === 'signin') {
                await signInWithEmail(email.trim(), password);
                toast('Signed in — syncing', 'success');
              } else {
                const r = await signUpWithEmail(email.trim(), password);
                toast(r.needsConfirmation ? 'Check your inbox to confirm your email, then sign in.' : 'Account created', 'success');
              }
              setPassword('');
            })
          }
        />
        {mode === 'signin' ? (
          <Button
            title="Forgot password?"
            variant="ghost"
            size="sm"
            disabled={!validEmail || !!busy}
            onPress={() =>
              void wrap('reset', async () => {
                await sendPasswordReset(email.trim());
                toast('If that email has an account, a reset link is on its way.');
              })
            }
          />
        ) : null}
      </Stack>
    </Screen>
  );
}
