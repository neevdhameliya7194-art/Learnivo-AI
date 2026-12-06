import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import { Button, Screen, T } from '@/components/ui/core';
import { useAuth } from '@/services/auth';
import { supabase } from '@/services/supabase';
import { useTheme } from '@/theme/ThemeProvider';

/** OAuth / email-link landing route (learnivo://auth/callback or https://<site>/auth/callback). */
export default function AuthCallback() {
  const { c } = useTheme();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(params.error_description ?? null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const sb = supabase();
      if (!sb) return setError('Cloud accounts are not configured for this build.');
      if (params.code) {
        const { error: e } = await sb.auth.exchangeCodeForSession(params.code);
        if (e && !useAuth.getState().session) return setError(e.message);
      }
      if (!cancelled) router.replace('/account');
    })().catch((e: unknown) => setError(e instanceof Error ? e.message : 'Sign-in failed'));
    return () => {
      cancelled = true;
    };
  }, [params.code]);

  return (
    <Screen title="Signing you in">
      {error ? (
        <>
          <T tone="danger">{error}</T>
          <Button title="Back to account" onPress={() => router.replace('/account')} />
        </>
      ) : (
        <View style={{ padding: 40, alignItems: 'center' }}>
          <ActivityIndicator color={c.accent} accessibilityLabel="Signing in" />
        </View>
      )}
    </Screen>
  );
}
