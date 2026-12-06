import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * Where the Learnivo API runs. Override with EXPO_PUBLIC_API_URL in mobile/.env.
 * During local development on a phone (Expo Go), the dev machine's LAN IP is
 * derived from the Metro host so the phone can reach the local Worker.
 */
export function apiBaseUrl(): string {
  const fromEnv = process.env.EXPO_PUBLIC_API_URL;
  // `npm run dev` sets this when port 8787 is taken by another program.
  const port = process.env.EXPO_PUBLIC_API_PORT || '8787';
  if (fromEnv) return fromEnv.replace(/\/+$/, '');
  if (Platform.OS === 'web') {
    const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
    return `http://${host || 'localhost'}:${port}`;
  }
  const hostUri = Constants.expoConfig?.hostUri ?? '';
  const host = hostUri.split(':')[0];
  return `http://${host || 'localhost'}:${port}`;
}

/** Public values only. The anon/publishable key is safe in the app *because* RLS protects every table. */
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
export const cloudConfigured = (): boolean => !!SUPABASE_URL && !!SUPABASE_ANON_KEY;

/**
 * Private study groups are built and tested but stay hidden until the owner approves turning a
 * community feature on (the product spec §9 M9). Set EXPO_PUBLIC_GROUPS=1 for a build that shows them.
 */
export const groupsEnabled = (): boolean => process.env.EXPO_PUBLIC_GROUPS === '1' && cloudConfigured();
