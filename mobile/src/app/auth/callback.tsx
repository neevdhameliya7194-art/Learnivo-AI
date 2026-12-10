import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, Input, Screen, T } from '@/components/ui/core';
import { isEmailLinkType, isMissingCodeVerifier, updatePassword, useAuth, verifyEmailLink } from '@/services/auth';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/theme/ThemeProvider';

type Phase =
  | { kind: 'working' }
  | { kind: 'error'; message: string }
  /** Email confirmed, but the link was opened somewhere the app can't sign in automatically. */
  | { kind: 'confirmed_sign_in' }
  /** Password-reset link verified; the student now chooses a new password. */
  | { kind: 'new_password' }
  | { kind: 'password_saved' }
  /** Already signed in: ask before an email link switches accounts (security review 2026-12-10). */
  | { kind: 'confirm_switch'; current: string };

/** Never show text from the link itself: anyone can put words in a link (security review 2026-12-10). */
const LINK_FAILED = 'Sign-in didn’t finish. The link may have expired or was already used. Request a new one from Account & sync.';

function maskEmail(email: string | undefined): string {
  if (!email) return 'another account';
  const [name, domain] = email.split('@');
  return `${(name ?? '').slice(0, 2)}•••@${domain ?? ''}`;
}

/**
 * Landing route for sign-in links (learnivo://auth/callback or https://<site>/auth/callback).
 * - Email links carry `token_hash` + `type` and work on any device (see supabase/templates).
 * - Google sign-in returns a PKCE `code`, which must be opened in the same browser/app.
 */
export default function AuthCallback() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ code?: string; token_hash?: string; type?: string; error_description?: string }>();
  const [phase, setPhase] = useState<Phase>(params.error_description ? { kind: 'error', message: LINK_FAILED } : { kind: 'working' });
  const [switchOk, setSwitchOk] = useState(false);
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (params.error_description) return;
    let cancelled = false;
    (async () => {
      const sb = supabase();
      if (!sb) return setPhase({ kind: 'error', message: 'Cloud accounts are not configured for this build.' });
      if (params.token_hash && isEmailLinkType(params.type)) {
        // A link someone else sent could sign this device into their account; ask first.
        const current = useAuth.getState().session;
        if (current && !switchOk) return setPhase({ kind: 'confirm_switch', current: maskEmail(current.user.email) });
        await verifyEmailLink(params.token_hash, params.type);
        if (cancelled) return;
        if (params.type === 'recovery') return setPhase({ kind: 'new_password' });
        return router.replace('/account');
      }
      if (params.code) {
        const { error: e } = await sb.auth.exchangeCodeForSession(params.code);
        if (e && !useAuth.getState().session) {
          // Older email links (and links opened in another browser) can't finish here,
          // but Supabase has already confirmed the address by this point.
          if (isMissingCodeVerifier(e.message)) return setPhase({ kind: 'confirmed_sign_in' });
          return setPhase({ kind: 'error', message: e.message });
        }
      }
      if (!cancelled) router.replace('/account');
    })().catch((e: unknown) => {
      const message = e instanceof Error ? e.message : 'Sign-in failed';
      setPhase({ kind: 'error', message: /expired|invalid/i.test(message) ? 'This link has expired or was already used. Request a new one from Account & sync.' : message.slice(0, 200) });
    });
    return () => {
      cancelled = true;
    };
  }, [params.code, params.token_hash, params.type, params.error_description, switchOk]);

  if (phase.kind === 'new_password' || phase.kind === 'password_saved') {
    return (
      <Screen title="Choose a new password">
        {phase.kind === 'password_saved' ? (
          <>
            <T>Your password has been changed and you are signed in.</T>
            <Button title="Continue" onPress={() => router.replace('/account')} />
          </>
        ) : (
          <>
            <Input label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint="At least 8 characters." error={formError} />
            <Button
              title="Save new password"
              loading={saving}
              disabled={password.length < 8}
              onPress={async () => {
                setSaving(true);
                setFormError(null);
                try {
                  await updatePassword(password);
                  setPhase({ kind: 'password_saved' });
                } catch (e: unknown) {
                  setFormError(e instanceof Error ? e.message : 'Could not save the new password.');
                } finally {
                  setSaving(false);
                }
              }}
            />
          </>
        )}
      </Screen>
    );
  }

  return (
    <Screen title="Signing you in">
      {phase.kind === 'error' ? (
        <>
          <T tone="danger">{phase.message}</T>
          <Button title="Back to account" onPress={() => router.replace('/account')} />
        </>
      ) : phase.kind === 'confirm_switch' ? (
        <>
          <T>
            You’re signed in as {phase.current}. This link signs this device in to an account from an email. Only continue if you asked for this email yourself.
          </T>
          <Button title="Keep my current account" onPress={() => router.replace('/account')} testID="keep-account" />
          <Button
            title="Continue with the link"
            variant="secondary"
            onPress={() => {
              setPhase({ kind: 'working' });
              setSwitchOk(true);
            }}
            testID="switch-account"
          />
        </>
      ) : phase.kind === 'confirmed_sign_in' ? (
        <>
          <T>Your email is confirmed. Sign in with your email and password to continue.</T>
          <Button title="Sign in" onPress={() => router.replace('/account')} />
        </>
      ) : (
        <View style={{ padding: 40, alignItems: 'center' }}>
          <ActivityIndicator color={c.accent} accessibilityLabel="Signing in" />
        </View>
      )}
    </Screen>
  );
}
