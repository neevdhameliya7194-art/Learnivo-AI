import { router } from 'expo-router';
import { Apple, ArrowRight, Cloud, CloudOff, KeyRound, Lock, LogIn, LogOut, Mail, MailCheck, RefreshCw, ShieldCheck, Sparkles, type LucideIcon } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Animated, Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { Badge, Button, Card, Row, Screen, SectionHeader, Stack, T, Toggle } from '@/components/ui/core';
import { confirm, toast } from '@/components/ui/feedback';
import { GoogleMark } from '@/components/GoogleMark';
import { SoftGlow } from '@/components/ui/Gradient';
import { FadeIn, useShake } from '@/components/ui/motion';
import { LogoMark } from '@/components/Logo';
import { EMAIL_CODE_LENGTH, sendEmailCode, sendPasswordReset, signInWithApple, signInWithEmail, signInWithGoogle, signOut, useAuth, verifyEmailCode } from '@/services/auth';
import { cloudConfigured } from '@/services/config';
import { resetSyncState, syncNow } from '@/services/sync';
import { getState, useDb } from '@/stores/db';
import { useTheme } from '@/theme/ThemeProvider';
import { GLASS_BLUR, radius, space, type } from '@/theme/tokens';
import { relativeTime } from '@/utils/format';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Account() {
  const { c, scheme } = useTheme();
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

  const title = step === 'code' ? 'Check your email' : step === 'password' ? 'Welcome back' : 'Welcome to Learnivo';
  const sub =
    step === 'code' ? null : step === 'password' ? 'Sign in with the password you set before.' : 'Sign in or create your free account. It takes a few seconds.';

  return (
    <Screen title="Sign in" back>
      <FadeIn offset={14}>
        <View style={styles.hero}>
          <View style={styles.markWrap}>
            <SoftGlow color={c.accent} size={180} opacity={0.32} style={{ left: -54, top: -54 }} />
            <View style={[styles.markWell, { backgroundColor: c.glass, borderColor: c.glassBorder }, Platform.OS === 'web' && (GLASS_BLUR as object)]}>
              {step === 'code' ? <MailCheck size={34} color={c.accent} /> : <LogoMark size={40} />}
            </View>
          </View>
          <T variant="h1" style={{ textAlign: 'center' }} accessibilityRole="header">
            {title}
          </T>
          {sub ? (
            <T variant="body" tone="muted" style={{ textAlign: 'center', maxWidth: 340 }}>
              {sub}
            </T>
          ) : (
            <T variant="body" tone="muted" style={{ textAlign: 'center', maxWidth: 340 }}>
              We sent a {EMAIL_CODE_LENGTH}-digit code to <T variant="bodyStrong">{email.trim()}</T>
            </T>
          )}
        </View>
      </FadeIn>

      {step === 'code' ? (
        <FadeIn key="code" offset={10}>
          <Stack gap={space.lg}>
            <CodeCells
              value={code}
              error={!!error}
              onChange={(digits) => {
                setCode(digits);
                if (error) setError(null);
                if (digits.length === EMAIL_CODE_LENGTH && !busy) void checkCode(digits);
              }}
            />
            {error ? (
              <T variant="small" tone="danger" style={{ textAlign: 'center' }}>
                {error}
              </T>
            ) : (
              <T variant="small" tone="faint" style={{ textAlign: 'center' }}>
                Type it here, or tap the button in the email.
              </T>
            )}
            <Button title="Verify and sign in" icon={ShieldCheck} size="lg" loading={busy === 'verify'} disabled={!!busy || code.length !== EMAIL_CODE_LENGTH} onPress={() => void checkCode(code)} testID="email-code-submit" />
            <Row gap={8} wrap style={{ justifyContent: 'center' }}>
              <Button title={cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'} variant="ghost" size="sm" disabled={!!busy || cooldown > 0} onPress={() => void sendCode()} />
              <Button title="Change email" variant="ghost" size="sm" disabled={!!busy} onPress={() => (setStep('email'), setError(null))} />
            </Row>
            <T variant="caption" tone="faint" style={{ textAlign: 'center' }}>
              No email? Check your spam folder, or resend in a minute.
            </T>
          </Stack>
        </FadeIn>
      ) : (
        <FadeIn key="email" offset={10}>
          <Stack gap={space.md}>
            {step === 'email' ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  disabled={!!busy}
                  onPress={() => void wrap('google', signInWithGoogle)}
                  testID="signin-google"
                  style={({ pressed }) => [styles.google, { borderColor: scheme === 'light' ? c.border : 'transparent' }, pressed && { transform: [{ scale: 0.98 }], opacity: 0.92 }, busy && busy !== 'google' && { opacity: 0.6 }]}
                >
                  <GoogleMark />
                  <T variant="bodyStrong" style={{ color: '#0B1325' }}>
                    {busy === 'google' ? 'Opening Google…' : 'Continue with Google'}
                  </T>
                </Pressable>
                {Platform.OS === 'ios' ? <Button title="Continue with Apple" icon={Apple} variant="secondary" size="lg" loading={busy === 'apple'} disabled={!!busy} onPress={() => void wrap('apple', signInWithApple)} /> : null}
                <Row gap={12} style={{ marginVertical: 4 }}>
                  <View style={[styles.rule, { backgroundColor: c.border }]} />
                  <T variant="caption" tone="faint">
                    or use your email
                  </T>
                  <View style={[styles.rule, { backgroundColor: c.border }]} />
                </Row>
              </>
            ) : null}
            <Field icon={Mail} label="Email" value={email} onChangeText={setEmail} placeholder="you@college.edu" autoCapitalize="none" autoComplete="email" keyboardType="email-address" textContentType="emailAddress" returnKeyType={step === 'password' ? 'next' : 'go'} onSubmitEditing={() => step === 'email' && validEmail && !busy && void sendCode()} testID="email" />
            {step === 'password' ? <Field icon={KeyRound} label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry autoComplete="current-password" textContentType="password" testID="password" /> : null}
            {error ? (
              <T variant="small" tone="danger">
                {error}
              </T>
            ) : null}
            {step === 'password' ? (
              <>
                <Button
                  title="Sign in"
                  icon={LogIn}
                  size="lg"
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
                <Row gap={8} wrap style={{ justifyContent: 'center' }}>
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
                  <Button title="Email me a code instead" variant="ghost" size="sm" disabled={!!busy} onPress={() => (setStep('email'), setError(null))} />
                </Row>
              </>
            ) : (
              <>
                <Button title="Email me a code" icon={ArrowRight} size="lg" loading={busy === 'send'} disabled={!!busy || !validEmail} onPress={() => void sendCode()} testID="email-send-code" />
                <Button title="I have a password" variant="ghost" size="sm" disabled={!!busy} onPress={() => (setStep('password'), setError(null))} testID="use-password" />
              </>
            )}
          </Stack>
        </FadeIn>
      )}

      <View style={[styles.trust, { backgroundColor: c.glass, borderColor: c.glassBorder }]}>
        {[
          { icon: Lock, text: 'No password needed' },
          { icon: Cloud, text: 'Syncs every device' },
          { icon: Sparkles, text: 'Free, no payments' },
        ].map(({ icon: Icon, text }) => (
          <View key={text} style={styles.trustItem}>
            <Icon size={18} color={c.accent} />
            <T variant="caption" tone="muted" style={{ textAlign: 'center' }}>
              {text}
            </T>
          </View>
        ))}
      </View>
      <T variant="caption" tone="faint" style={{ textAlign: 'center' }}>
        New here? Signing in creates your account. Anything you made on this device is added to it.
      </T>
    </Screen>
  );
}

/** A text box with an icon on the left, in the glass style. */
function Field({ icon: Icon, label, style, ...rest }: TextInputProps & { icon: LucideIcon; label: string }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <T variant="smallStrong">{label}</T>
      <View style={[styles.field, { backgroundColor: c.bgElevated, borderColor: focused ? c.accent : c.border }, focused && { boxShadow: `0 0 0 3px ${c.accentSoft}` }]}>
        <Icon size={18} color={focused ? c.accent : c.textFaint} />
        <TextInput
          placeholderTextColor={c.textFaint}
          accessibilityLabel={label}
          maxFontSizeMultiplier={1.6}
          {...rest}
          onFocus={(e) => (setFocused(true), rest.onFocus?.(e))}
          onBlur={(e) => (setFocused(false), rest.onBlur?.(e))}
          style={[styles.fieldInput, type.body, { color: c.text }, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object), style]}
        />
      </View>
    </View>
  );
}

/**
 * The email code as separate boxes, one per digit. One real (invisible) text box sits on top, so
 * typing, pasting and the phone's "fill code from SMS/email" all work as usual.
 */
function CodeCells({ value, error, onChange }: { value: string; error: boolean; onChange: (digits: string) => void }) {
  const { c } = useTheme();
  const [focused, setFocused] = useState(true);
  const { shake, style: shakeStyle } = useShake();
  useEffect(() => {
    if (error) shake();
  }, [error, shake]);
  const cells = Array.from({ length: EMAIL_CODE_LENGTH }, (_, i) => value[i] ?? '');
  const active = Math.min(value.length, EMAIL_CODE_LENGTH - 1);
  return (
    <Animated.View style={[styles.cells, shakeStyle]}>
      {cells.map((d, i) => {
        const on = focused && i === active && value.length < EMAIL_CODE_LENGTH;
        return (
          <View key={i} style={[styles.cell, { backgroundColor: c.bgElevated, borderColor: error ? c.danger : on ? c.accent : d ? c.glassBorder : c.border }, on && { boxShadow: `0 0 0 3px ${c.accentSoft}` }]}>
            <T variant="h2" style={{ color: c.text }}>
              {d}
            </T>
          </View>
        );
      })}
      <TextInput
        value={value}
        onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, EMAIL_CODE_LENGTH))}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={EMAIL_CODE_LENGTH}
        autoFocus
        caretHidden
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        accessibilityLabel={`${EMAIL_CODE_LENGTH}-digit code`}
        testID="email-code"
        style={[StyleSheet.absoluteFill, styles.cellInput, Platform.OS === 'web' && ({ outlineStyle: 'none' } as object)]}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', gap: 10, paddingTop: 8, paddingBottom: 4 },
  markWrap: { width: 72, height: 72, marginBottom: 8 },
  markWell: { width: 72, height: 72, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  google: { minHeight: 54, borderRadius: 999, backgroundColor: '#FFFFFF', borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth },
  field: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 52, borderRadius: radius.lg, borderWidth: 1, paddingHorizontal: 14 },
  fieldInput: { flex: 1, minHeight: 50, paddingVertical: 0 },
  cells: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  cell: { width: 48, height: 58, borderRadius: 14, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  cellInput: { opacity: 0.011, color: 'transparent', fontSize: 1, borderWidth: 0 },
  trust: { flexDirection: 'row', borderRadius: 20, borderWidth: 1, paddingVertical: 14, paddingHorizontal: 8 },
  trustItem: { flex: 1, alignItems: 'center', gap: 6, paddingHorizontal: 4 },
});
