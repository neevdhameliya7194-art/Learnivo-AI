/**
 * Account flows (email, Google, Apple) via Supabase Auth. Everything is optional:
 * without cloud configuration the app runs in local demo/offline mode.
 */
import type { Session } from '@supabase/supabase-js';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { SITE_URL } from './appUpdate';
import { supabase } from './supabase';

interface AuthState {
  session: Session | null;
  initialized: boolean;
}

export const useAuth = create<AuthState>(() => ({ session: null, initialized: false }));

let started = false;
export async function initAuth(): Promise<void> {
  if (started) return;
  started = true;
  const sb = supabase();
  if (!sb) {
    useAuth.setState({ initialized: true });
    return;
  }
  const { data } = await sb.auth.getSession();
  useAuth.setState({ session: data.session, initialized: true });
  sb.auth.onAuthStateChange((_event, session) => useAuth.setState({ session }));
}

export async function getAccessToken(): Promise<string | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data } = await sb.auth.getSession();
  return data.session?.access_token ?? null;
}

function requireClient() {
  const sb = supabase();
  if (!sb) throw new Error('Cloud accounts are not configured for this build. You can keep using Learnivo in local mode.');
  return sb;
}

export async function signUpWithEmail(email: string, password: string): Promise<{ needsConfirmation: boolean }> {
  const sb = requireClient();
  const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: redirectUrl() } });
  if (error) throw new Error(error.message);
  return { needsConfirmation: !data.session };
}

export async function signInWithEmail(email: string, password: string): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) throw new Error(error.message);
}

/** Length of the code in sign-in emails (supabase/config.jsonc auth.email.otp_length). */
export const EMAIL_CODE_LENGTH = 6;

/**
 * One step for new and returning students: email a sign-in code (the email also has a button that
 * signs in). New addresses get a free account automatically; there is no separate sign-up.
 */
export async function sendEmailCode(email: string): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.auth.signInWithOtp({ email, options: { shouldCreateUser: true, emailRedirectTo: redirectUrl() } });
  if (error) throw new Error(/rate|seconds|too many/i.test(error.message) ? 'Please wait a minute before asking for another code.' : error.message);
}

export async function verifyEmailCode(email: string, code: string): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.auth.verifyOtp({ email, token: code, type: 'email' });
  if (error) throw new Error(/expired|invalid|not found/i.test(error.message) ? 'That code is wrong or has expired. Use the code from the newest email, or send a new one.' : error.message);
}

export async function sendPasswordReset(email: string): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: redirectUrl() });
  if (error) throw new Error(error.message);
}

/** Link types our email templates send (see supabase/templates). */
export type EmailLinkType = 'signup' | 'recovery' | 'magiclink' | 'email_change' | 'invite' | 'email';
const EMAIL_LINK_TYPES: readonly EmailLinkType[] = ['signup', 'recovery', 'magiclink', 'email_change', 'invite', 'email'];
export function isEmailLinkType(v: unknown): v is EmailLinkType {
  return typeof v === 'string' && (EMAIL_LINK_TYPES as readonly string[]).includes(v);
}

/**
 * Verifies an email link (`token_hash` + `type`) and signs in. Unlike the PKCE `code`
 * flow, this works when the link is opened on a different device or browser than the
 * one that requested it (e.g. signed up on a laptop, opened the email on a phone).
 */
export async function verifyEmailLink(tokenHash: string, type: EmailLinkType): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error) throw new Error(error.message);
}

/** True when an auth error means the PKCE key for a `code` link lives in another browser/device. */
export function isMissingCodeVerifier(message: string): boolean {
  return /code verifier/i.test(message);
}

export async function updatePassword(password: string): Promise<void> {
  const sb = requireClient();
  const { error } = await sb.auth.updateUser({ password });
  if (error) throw new Error(error.message);
}

/**
 * Where email links (confirm, reset password) land. Always the https website, never the
 * learnivo:// app link: any app on a phone can claim a custom scheme and catch the link
 * (security review 2026-12-10). On Android the website's /auth/callback is a verified App Link
 * (app.json intentFilters + public/.well-known/assetlinks.json), so the link opens the app
 * itself; on a computer it opens the website.
 */
function redirectUrl(): string {
  if (Platform.OS === 'web') return Linking.createURL('auth/callback');
  return `${SITE_URL}/auth/callback`;
}

/**
 * Google via Supabase OAuth (PKCE). Native uses an in-app browser auth session.
 * Resolves false when the student closes the browser without signing in.
 */
export async function signInWithGoogle(): Promise<boolean> {
  const sb = requireClient();
  // Google returns to the app's own address. That is safe here: the code is useless without the
  // PKCE verifier that only this app holds. (An https address would leave the student on the
  // website inside the sign-in browser.)
  const redirectTo = Platform.OS === 'web' ? redirectUrl() : Linking.createURL('auth/callback');
  if (Platform.OS === 'web') {
    const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
    if (error) throw new Error(error.message);
    return true; // the page now redirects to Google
  }
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo, skipBrowserRedirect: true } });
  if (error || !data.url) throw new Error(error?.message ?? 'Could not start Google sign-in.');
  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success') return false;
  const code = new URL(result.url).searchParams.get('code');
  if (!code) throw new Error('Google sign-in did not return a code.');
  const { error: exErr } = await sb.auth.exchangeCodeForSession(code);
  if (exErr) throw new Error(exErr.message);
  return true;
}

/** Sign in with Apple (iOS only; needs Apple Developer membership + Supabase Apple provider). */
export async function signInWithApple(): Promise<void> {
  const sb = requireClient();
  if (Platform.OS !== 'ios') throw new Error('Sign in with Apple is available on iPhone. Use Google or email here.');
  const AppleAuthentication = await import('expo-apple-authentication');
  const credential = await AppleAuthentication.signInAsync({
    requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
  });
  if (!credential.identityToken) throw new Error('Apple did not return an identity token.');
  const { error } = await sb.auth.signInWithIdToken({ provider: 'apple', token: credential.identityToken });
  if (error) throw new Error(error.message);
}

export async function signOut(): Promise<void> {
  const sb = supabase();
  if (sb) await sb.auth.signOut();
  useAuth.setState({ session: null });
  // Photos for the doubt scanner live only in memory; drop them so the next account never sees them.
  await import('./doubt').then((m) => m.forgetPhotos()).catch(() => undefined);
}
