import Constants from 'expo-constants';
import * as Crypto from 'expo-crypto';
import { File } from 'expo-file-system';
import * as FS from 'expo-file-system/legacy';
import * as IntentLauncher from 'expo-intent-launcher';
import { Linking, Platform } from 'react-native';
import { create } from 'zustand';

/**
 * Updating the app from inside the app (ADR-146).
 *
 * - Android: the website serves /app-version.json, written by `npm run release:android`. The app
 *   compares its versionCode with it and, when newer, downloads the APK (same website) inside the
 *   app with a progress bar, checks its size and SHA-256 against that file, then opens Android's
 *   own install screen. Android never lets an app install itself silently: the student
 *   taps Install, and the first time allows installs from Learnivo. If the in-app path fails, the
 *   student can still download it in the browser.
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

/** Learnivo's own GitHub release files. The APK is published there because it outgrew the website's 25 MiB file limit. */
export const GITHUB_RELEASES = 'https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/download/';

/** Accepts only a well-formed file whose download is an https APK on Learnivo's own website or its own GitHub releases. */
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
  const onSite = okProtocol && u.host === home.host;
  const onGitHub = u.protocol === 'https:' && u.href.startsWith(GITHUB_RELEASES) && !u.search && !u.hash;
  if (!(onSite || onGitHub) || !u.pathname.endsWith('.apk')) return null;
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

/** In-app download and install of a newer APK (Android). */
export type InstallPhase = 'idle' | 'downloading' | 'verifying' | 'ready' | 'installing' | 'failed';

export interface InstallState {
  phase: InstallPhase;
  /** 0..1 while downloading. */
  progress: number;
  /** Version code the downloaded file belongs to. */
  versionCode: number | null;
  /** Local file of a verified download, kept so "Install" can reopen Android's screen without downloading again. */
  fileUri: string | null;
  error: string | null;
}

const NO_INSTALL: InstallState = { phase: 'idle', progress: 0, versionCode: null, fileUri: null, error: null };

export const useAppUpdate = create<UpdateState & { install: InstallState }>(() => ({ status: 'idle', release: null, checkedAt: null, dismissed: null, webReady: false, install: NO_INSTALL }));

function setInstall(patch: Partial<InstallState>): void {
  useAppUpdate.setState((s) => ({ install: { ...s.install, ...patch } }));
}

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
  // A check the student asks for shows the update again even if they closed its banner earlier.
  useAppUpdate.setState(opts.quiet ? { status: 'checking' } : { status: 'checking', dismissed: null });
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

/** Opens the APK download in the browser (website, and the fallback on Android). */
export async function startUpdate(release: ReleaseInfo): Promise<void> {
  await Linking.openURL(release.url);
}

/** Lower-case hex of a digest. */
export function toHex(buf: ArrayBuffer): string {
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Checks a downloaded file against the published size and SHA-256. Returns an error message, or null when it matches. */
export function verifyDownload(release: Pick<ReleaseInfo, 'sizeBytes' | 'sha256'>, sizeBytes: number, sha256: string | null): string | null {
  if (release.sizeBytes && sizeBytes !== release.sizeBytes) return 'The download was incomplete. Try again.';
  if (release.sha256 && sha256 !== release.sha256) return 'The download didn’t match the published update, so it wasn’t installed. Try again.';
  return null;
}

/** Fraction downloaded, 0..1; uses the published size when the server doesn't send one. */
export function downloadFraction(written: number, expected: number, published?: number): number {
  const total = expected > 0 ? expected : published ?? 0;
  if (!total) return 0;
  return Math.max(0, Math.min(1, written / total));
}

const APK_MIME = 'application/vnd.android.package-archive';
/** Intent.FLAG_GRANT_READ_URI_PERMISSION: lets Android's installer read the file from Learnivo's storage. */
const FLAG_GRANT_READ_URI_PERMISSION = 1;

let activeDownload: { cancelAsync: () => Promise<void> } | null = null;
let cancelled = false;

/**
 * Android: downloads the update inside the app, verifies it, then opens Android's install screen.
 * The student still taps Install there (Android rule for apps outside the Play Store).
 */
export async function installUpdate(release: ReleaseInfo): Promise<void> {
  if (Platform.OS !== 'android') return startUpdate(release);
  const cur = useAppUpdate.getState().install;
  if (cur.phase === 'downloading' || cur.phase === 'verifying' || cur.phase === 'installing') return;
  if (cur.phase === 'ready' && cur.versionCode === release.versionCode && cur.fileUri) return openInstaller(cur.fileUri);
  cancelled = false;
  setInstall({ phase: 'downloading', progress: 0, versionCode: release.versionCode, fileUri: null, error: null });
  try {
    if (!FS.cacheDirectory) throw new Error('no cache');
    const fileUri = `${FS.cacheDirectory}learnivo-update-${release.versionCode}.apk`;
    await FS.deleteAsync(fileUri, { idempotent: true });
    const task = FS.createDownloadResumable(release.url, fileUri, { cache: false }, (p) => {
      setInstall({ progress: downloadFraction(p.totalBytesWritten, p.totalBytesExpectedToWrite, release.sizeBytes) });
    });
    activeDownload = { cancelAsync: () => task.cancelAsync() };
    const res = await task.downloadAsync();
    activeDownload = null;
    if (cancelled) return;
    if (!res || res.status !== 200) throw new Error('The download failed. Check your connection and try again.');
    setInstall({ phase: 'verifying', progress: 1 });
    const info = await FS.getInfoAsync(fileUri);
    let sha: string | null = null;
    if (release.sha256) {
      const bytes = await new File(fileUri).bytes();
      sha = toHex(await Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, bytes));
    }
    const bad = verifyDownload(release, info.exists ? info.size ?? 0 : 0, sha);
    if (bad) {
      await FS.deleteAsync(fileUri, { idempotent: true });
      throw new Error(bad);
    }
    setInstall({ phase: 'ready', fileUri });
    await openInstaller(fileUri);
  } catch (e) {
    activeDownload = null;
    if (cancelled) return;
    const msg = e instanceof Error && /^(The|Your)/.test(e.message) ? e.message : 'The update couldn’t be downloaded. Try again, or download it in your browser.';
    setInstall({ phase: 'failed', error: msg });
  }
}

/** Deletes downloaded update files for versions already installed (or older). Runs at start-up on Android. */
export async function cleanOldDownloads(): Promise<number> {
  if (Platform.OS !== 'android' || !FS.cacheDirectory) return 0;
  const mine = installedVersion().versionCode;
  let removed = 0;
  try {
    for (const name of await FS.readDirectoryAsync(FS.cacheDirectory)) {
      const m = /^learnivo-update-(\d+)\.apk$/.exec(name);
      if (m && Number(m[1]) <= mine) {
        await FS.deleteAsync(FS.cacheDirectory + name, { idempotent: true });
        removed++;
      }
    }
  } catch {
    // Cache cleanup is best effort.
  }
  return removed;
}

/** Stops a download in progress. */
export async function cancelInstall(): Promise<void> {
  cancelled = true;
  const d = activeDownload;
  activeDownload = null;
  setInstall(NO_INSTALL);
  if (d) await d.cancelAsync().catch(() => undefined);
}

async function openInstaller(fileUri: string): Promise<void> {
  setInstall({ phase: 'installing', error: null });
  try {
    const contentUri = await FS.getContentUriAsync(fileUri);
    // Resolves when the student leaves Android's screen. If they installed, Android restarts the app on the new version.
    await IntentLauncher.startActivityAsync('android.intent.action.VIEW', { data: contentUri, type: APK_MIME, flags: FLAG_GRANT_READ_URI_PERMISSION });
    setInstall({ phase: 'ready' });
  } catch {
    setInstall({ phase: 'failed', error: 'Android’s install screen didn’t open. Try again, or download it in your browser.' });
  }
}

export function sizeLabel(bytes?: number): string {
  return bytes ? `${(bytes / 1024 / 1024).toFixed(0)} MB` : '';
}
