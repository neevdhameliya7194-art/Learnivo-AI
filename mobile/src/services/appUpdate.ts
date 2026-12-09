import Constants from 'expo-constants';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';

/**
 * Updating the app from inside the app (ADR-146).
 *
 * - Android: the website serves /app-version.json, written by `npm run release:android`. The app
 *   compares its versionCode with it and, when newer, opens the APK download (same website) so
 *   Android installs it over the current app. Nothing is installed without the student's tap and
 *   Android's own install screen.
 * - Website / installed web app: the service worker fetches a new version in the background; when it
 *   takes over, a banner offers a reload.
 */
export const SITE_URL = (process.env.EXPO_PUBLIC_SITE_URL || 'https://learnivo-ai.pages.dev').replace(/\/+$/, '');

export interface ReleaseInfo {
  version: string;
  versionCode: number;
  url: string;
  sizeBytes?: number;
  sha256?: string;
  notes: string[];
  publishedAt?: string;
}

export function installedVersion(): { version: string; versionCode: number } {
  return { version: Constants.expoConfig?.version ?? '0.0.0', versionCode: Constants.expoConfig?.android?.versionCode ?? 0 };
}

/** Accepts only a well-formed file whose download is an https file on Learnivo's own website. */
export function parseRelease(raw: unknown, site: string = SITE_URL): ReleaseInfo | null {
  const a = (raw as { android?: Record<string, unknown> } | null)?.android;
  if (!a || typeof a !== 'object') return null;
  const { version, versionCode, url, sizeBytes, sha256, notes, publishedAt } = a;
  if (typeof version !== 'string' || !/^\d+\.\d+\.\d+$/.test(version)) return null;
  if (typeof versionCode !== 'number' || !Number.isInteger(versionCode) || versionCode < 1) return null;
  if (typeof url !== 'string') return null;
  let u: URL;
  try {
    u = new URL(url, site + '/');
  } catch {
    return null;
  }
  const home = new URL(site);
  // https only, except a site served from this computer (local testing).
  const local = home.hostname === 'localhost' || home.hostname === '127.0.0.1';
  const okProtocol = u.protocol === 'https:' || (local && u.protocol === 'http:' && home.protocol === 'http:');
  if (!okProtocol || u.host !== home.host || !u.pathname.endsWith('.apk')) return null;
  return {
    version,
    versionCode,
    url: u.toString(),
    sizeBytes: typeof sizeBytes === 'number' && sizeBytes > 0 ? sizeBytes : undefined,
    sha256: typeof sha256 === 'string' && /^[0-9a-f]{64}$/.test(sha256) ? sha256 : undefined,
    notes: Array.isArray(notes) ? notes.filter((n): n is string => typeof n === 'string' && !!n.trim()).slice(0, 8).map((n) => n.trim().slice(0, 200)) : [],
    publishedAt: typeof publishedAt === 'string' ? publishedAt : undefined,
  };
}

export type UpdateStatus = 'idle' | 'checking' | 'current' | 'available' | 'error' | 'unsupported';

interface UpdateState {
  status: UpdateStatus;
  release: ReleaseInfo | null;
  checkedAt: number | null;
  /** Version code the student closed the banner for (this run of the app only). */
  dismissed: number | null;
  /** Website: a newer version has taken over; a reload shows it. */
  webReady: boolean;
}

export const useAppUpdate = create<UpdateState>(() => ({ status: 'idle', release: null, checkedAt: null, dismissed: null, webReady: false }));

const AUTO_EVERY_MS = 12 * 60 * 60 * 1000;

/** Checks for a newer Android version. `quiet` checks skip if one ran in the last 12 hours. */
export async function checkForUpdate(opts: { quiet?: boolean; fetcher?: typeof fetch } = {}): Promise<UpdateStatus> {
  if (Platform.OS !== 'android') {
    useAppUpdate.setState({ status: 'unsupported' });
    return 'unsupported';
  }
  const s = useAppUpdate.getState();
  if (s.status === 'checking') return 'checking';
  if (opts.quiet && s.checkedAt && Date.now() - s.checkedAt < AUTO_EVERY_MS) return s.status;
  useAppUpdate.setState({ status: 'checking' });
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 10_000);
  try {
    const res = await (opts.fetcher ?? fetch)(`${SITE_URL}/app-version.json?t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
    if (!res.ok) throw new Error(String(res.status));
    const release = parseRelease(await res.json());
    if (!release) throw new Error('bad file');
    const status: UpdateStatus = release.versionCode > installedVersion().versionCode ? 'available' : 'current';
    useAppUpdate.setState({ status, release, checkedAt: Date.now() });
    return status;
  } catch {
    useAppUpdate.setState({ status: 'error', checkedAt: Date.now() });
    return 'error';
  } finally {
    clearTimeout(timer);
  }
}

/** Opens the APK download; Android then shows its own install screen. */
export async function startUpdate(release: ReleaseInfo): Promise<void> {
  await Linking.openURL(release.url);
}

export function sizeLabel(bytes?: number): string {
  return bytes ? `${(bytes / 1024 / 1024).toFixed(0)} MB` : '';
}
