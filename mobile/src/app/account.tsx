import { router } from 'expo-router';
import { Apple, CheckCircle2, Cloud, CloudOff, KeyRound, LogIn, LogOut, Mail, RefreshCw } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';
import { Badge, Button, Card, Input, Row, Screen, SectionHeader, Stack, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { GradientFill } from '@/components/ui/Gradient';
import { useHeroSkin } from '@/components/ui/PageHero';
import { FadeIn } from '@/components/ui/motion';
import { LogoMark } from '@/components/Logo';
import { EMAIL_CODE_LENGTH, sendEmailCode, sendPasswordReset, signInWithApple, signInWithEmail, signInWithGoogle, signOut, useAuth, verifyEmailCode } from '@/services/auth';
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
  // 'email' → type your email; 'code' → type the code we sent; 'password' → older accounts with a password.
  const [step, setStep] = useState<'email' | 'code' | 'password'>('email');
  const [code, setCode] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const askFirst = useDb((s) => !!s.settings.askBeforeAddingDeviceWork);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const hero = useHeroSkin();
  const [error, setError] = useState<string | null>(null);
  const [clearOnSignOut, setClearOnSignOut] = useState(true);

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = setTimeout(() => setCooldown((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [cooldown]);

  const wrap = async (key: string, fn: () => Promise<unknown>) => {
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
            Last sync: {lastSyncAt ? relativeTime(lastSyncAt) : 'not yet'} · Documents sync only when you switch sync on for them (up to 5 MB of text).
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
        <Card>
          <Row style={{ justifyContent: 'space-between' }}>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Ask before adding this device’s work</T>
              <T variant="caption" tone="faint">
                Off: when you sign in, work you did on this device without an account is added to it automatically.
              </T>
            </View>
            <Toggle value={askFirst} onValueChange={(v) => getState().setSettings({ askBeforeAddingDeviceWork: v })} label="Ask before adding this device’s work to an account" />
          </Row>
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
            <Toggle value={clearOnSignOut} onValueChange={setClearOnSignOut} label="Remove my data from this device on sign out" />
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
  const sendCode = () =>
    wrap('send', async () => {
      await sendEmailCode(email.trim());
      setCode('');
      setStep('code');
      setCooldown(60);
    });
  const checkCode = (value: string) =>
    wrap('verify', async () => {
      await verifyEmailCode(email.trim(), value);
      toast('Signed in', 'success');
    });

  return (
    <Screen title="Sign in" subtitle="Free, and optional: sync your study library across devices" back>
      <FadeIn offset={12}>
        <View style={{ borderRadius: 24, padding: 20, gap: 12, overflow: 'hidden', backgroundColor: hero.base, borderWidth: 1, borderColor: hero.border }}>
          <GradientFill colors={[...hero.colors]} glows={hero.glows} />
          <Row>
            <LogoMark size={32} />
            <T variant="h2" style={{ color: hero.text, flex: 1 }}>
              One account, every device
            </T>
          </Row>
          {['Your notes, cards and progress on phone and web', 'The AI tutor, free with fair daily limits', 'No password needed, and no payment details ever'].map((line) => (
            <Row key={line} gap={10}>
              <CheckCircle2 size={18} color={hero.accent} />
              <T variant="small" style={{ color: hero.muted, flex: 1 }}>
                {line}
              </T>
            </Row>
          ))}
        </View>
      </FadeIn>
      <Stack>
        <Button title="Continue with Google" icon={LogIn} loading={busy === 'google'} disabled={!!busy} onPress={() => void wrap('google', signInWithGoogle)} testID="signin-google" />
        {Platform.OS === 'ios' ? <Button title="Continue with Apple" icon={Apple} variant="secondary" loading={busy === 'apple'} disabled={!!busy} onPress={() => void wrap('apple', signInWithApple)} /> : null}
      </Stack>
      <SectionHeader title="Or with your email" />
      {step === 'code' ? (
        <Stack>
          <T variant="body">
            We sent a {EMAIL_CODE_LENGTH}-digit code to <T variant="bodyStrong">{email.trim()}</T>. Type it here, or tap the button in the email.
          </T>
          <Input
            label="Code"
            value={code}
            onChangeText={(v) => {
              const digits = v.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH);
              setCode(digits);
              if (digits.length === EMAIL_CODE_LENGTH && !busy) void checkCode(digits);
            }}
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            autoFocus
            testID="email-code"
          />
          {error ? (
            <T variant="small" tone="danger">
              {error}
            </T>
          ) : null}
          <Button title="Sign in" icon={Mail} loading={busy === 'verify'} disabled={!!busy || code.length !== EMAIL_CODE_LENGTH} onPress={() => void checkCode(code)} testID="email-code-submit" />
          <Row gap={8} wrap>
            <Button title={cooldown > 0 ? `Send a new code (${cooldown}s)` : 'Send a new code'} variant="ghost" size="sm" disabled={!!busy || cooldown > 0} onPress={() => void sendCode()} />
            <Button title="Use a different email" variant="ghost" size="sm" disabled={!!busy} onPress={() => (setStep('email'), setError(null))} />
          </Row>
          <T variant="caption" tone="faint">
            No email? Check spam, or wait a minute and send a new code.
          </T>
        </Stack>
      ) : (
        <Stack>
          <Input label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" testID="email" />
          {step === 'password' ? (
            <Input label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" textContentType="password" testID="password" />
          ) : null}
          {error ? (
            <T variant="small" tone="danger">
              {error}
            </T>
          ) : null}
          {step === 'password' ? (
            <>
              <Button
                title="Sign in"
                icon={KeyRound}
                loading={busy === 'email'}
                disabled={!!busy || !validEmail || !password}
                onPress={() =>
                  void wrap('email', async () => {
                    await signInWithEmail(email.trim(), password);
                    setPassword('');
                    toast('Signed in', 'success');
                  })
                }
                testID="password-signin"
              />
              <Row gap={8} wrap>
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
                <Button title="Use a code instead" variant="ghost" size="sm" disabled={!!busy} onPress={() => (setStep('email'), setError(null))} />
              </Row>
            </>
          ) : (
            <>
              <Button title="Continue with email" icon={Mail} variant="secondary" loading={busy === 'send'} disabled={!!busy || !validEmail} onPress={() => void sendCode()} testID="email-send-code" />
              <T variant="caption" tone="faint">
                We email you a code. New here? This creates your free account. No password needed.
              </T>
              <Button title="Sign in with a password" variant="ghost" size="sm" disabled={!!busy} onPress={() => (setStep('password'), setError(null))} testID="use-password" />
            </>
          )}
        </Stack>
      )}
      <T variant="caption" tone="faint">
        Your work on this device is added to your account when you sign in. Learnivo stays free, with no payment details, ever.
      </T>
    </Screen>
  );
}
