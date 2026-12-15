import { Platform } from 'react-native';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.2.0', android: { versionCode: 2 } } } }));
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  deleteAsync: jest.fn(async () => undefined),
  getInfoAsync: jest.fn(async () => ({ exists: true, size: 20_000_000 })),
  getContentUriAsync: jest.fn(async (u: string) => u.replace('file:///cache/', 'content://learnivo/cache/')),
  createDownloadResumable: jest.fn(),
  readDirectoryAsync: jest.fn(async () => ['learnivo-update-1.apk', 'learnivo-update-2.apk', 'learnivo-update-3.apk', 'other.apk', 'learnivo-update-x.apk']),
}));
jest.mock('expo-file-system', () => ({ File: class { bytes() { return Promise.resolve(new Uint8Array([1, 2, 3])); } } }));
jest.mock('expo-crypto', () => ({ CryptoDigestAlgorithm: { SHA256: 'SHA-256' }, digest: jest.fn(async () => new Uint8Array(32).fill(0xaa).buffer) }));
jest.mock('expo-intent-launcher', () => ({ startActivityAsync: jest.fn(async () => ({ resultCode: 0 })) }));
import { cancelInstall, checkForUpdate, cleanOldDownloads, downloadFraction, installedVersion, installUpdate, parseRelease, toHex, useAppUpdate, verifyDownload, type ReleaseInfo } from '@/services/appUpdate';
const mockFs = jest.requireMock('expo-file-system/legacy') as Record<string, jest.Mock> & { cacheDirectory: string };
const mockDigest = (jest.requireMock('expo-crypto') as { digest: jest.Mock }).digest;
const mockStartActivity = (jest.requireMock('expo-intent-launcher') as { startActivityAsync: jest.Mock }).startActivityAsync;

const SITE = 'https://learnivo-ai.pages.dev';
const good = { android: { version: '0.2.0', versionCode: 2, url: '/download/learnivo-ai-0.2.0.apk', sizeBytes: 20_000_000, sha256: 'a'.repeat(64), notes: ['Faster website', ' ', 'Age setting'] } };

describe('parseRelease', () => {
  it('accepts the website download address that redirects to the GitHub release file (what apps up to 0.2.13 need)', () => {
    const r = parseRelease({ android: { ...good.android, url: '/download/v0.2.16/Learnivo-AI.apk' } }, 'https://learnivo-ai.pages.dev');
    expect(r?.url).toBe('https://learnivo-ai.pages.dev/download/v0.2.16/Learnivo-AI.apk');
  });

  it('accepts a well-formed file and resolves the download on the website', () => {
    const r = parseRelease(good, SITE)!;
    expect(r.url).toBe(`${SITE}/download/learnivo-ai-0.2.0.apk`);
    expect(r.versionCode).toBe(2);
    expect(r.notes).toEqual(['Faster website', 'Age setting']);
  });

  it('rejects downloads from anywhere else, plain http, or non-APK files', () => {
    for (const url of ['https://evil.example/x.apk', 'http://learnivo-ai.pages.dev/download/x.apk', '/download/x.exe', 'javascript:alert(1)']) {
      expect(parseRelease({ android: { ...good.android, url } }, SITE)).toBeNull();
    }
  });

  it("accepts Learnivo's own GitHub release files, and no other GitHub address", () => {
    const gh = 'https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/download/v0.2.14/Learnivo-AI.apk';
    expect(parseRelease({ android: { ...good.android, url: gh } }, SITE)?.url).toBe(gh);
    for (const url of [
      'https://github.com/someone-else/Learnivo-AI/releases/download/v1/Learnivo-AI.apk',
      'https://github.com/neevdhameliya7194-art/Learnivo-AI/raw/master/x.apk',
      'http://github.com/neevdhameliya7194-art/Learnivo-AI/releases/download/v1/Learnivo-AI.apk',
      'https://github.com/neevdhameliya7194-art/Learnivo-AI/releases/download/v1/notes.txt',
      'https://github.com.evil.example/neevdhameliya7194-art/Learnivo-AI/releases/download/v1/x.apk',
    ]) {
      expect(parseRelease({ android: { ...good.android, url } }, SITE)).toBeNull();
    }
  });

  it('allows plain http only for a site on this computer', () => {
    expect(parseRelease({ android: { ...good.android, url: '/download/x.apk' } }, 'http://localhost:8090')?.url).toBe('http://localhost:8090/download/x.apk');
    expect(parseRelease({ android: { ...good.android, url: 'http://evil.example/x.apk' } }, 'http://localhost:8090')).toBeNull();
    expect(parseRelease({ android: { ...good.android, url: 'http://192.168.1.5/x.apk' } }, 'http://192.168.1.5')).toBeNull();
  });

  it('rejects malformed versions', () => {
    expect(parseRelease({ android: { ...good.android, versionCode: 0 } }, SITE)).toBeNull();
    expect(parseRelease({ android: { ...good.android, versionCode: 2.5 } }, SITE)).toBeNull();
    expect(parseRelease({ android: { ...good.android, version: 'latest' } }, SITE)).toBeNull();
    expect(parseRelease(null, SITE)).toBeNull();
    expect(parseRelease({}, SITE)).toBeNull();
  });
});

describe('checkForUpdate', () => {
  it('a check the student asks for brings back a banner they closed; the automatic check does not', async () => {
    useAppUpdate.setState({ status: 'idle', checkedAt: null, dismissed: 999 });
    expect(await checkForUpdate({ quiet: true, fetcher: respond({ android: { ...good.android, versionCode: 999 } }) })).toBe('available');
    expect(useAppUpdate.getState().dismissed).toBe(999);
    useAppUpdate.setState({ status: 'idle' });
    expect(await checkForUpdate({ fetcher: respond({ android: { ...good.android, versionCode: 999 } }) })).toBe('available');
    expect(useAppUpdate.getState().dismissed).toBeNull();
  });

  const os = Platform.OS;
  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    useAppUpdate.setState({ status: 'idle', release: null, checkedAt: null });
  });
  afterAll(() => Object.defineProperty(Platform, 'OS', { value: os, configurable: true }));

  const respond = (body: unknown, ok = true) => jest.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body }) as unknown as Response);

  it('reports a newer version as available', async () => {
    expect(await checkForUpdate({ fetcher: respond({ android: { ...good.android, versionCode: 999 } }) })).toBe('available');
    expect(useAppUpdate.getState().release?.versionCode).toBe(999);
  });

  it('reports the same or an older version as current', async () => {
    expect(await checkForUpdate({ fetcher: respond({ android: { ...good.android, versionCode: installedVersion().versionCode } }) })).toBe('current');
  });

  it('turns network problems and bad files into a calm error', async () => {
    expect(await checkForUpdate({ fetcher: respond({}, false) })).toBe('error');
    expect(await checkForUpdate({ fetcher: respond({ android: { ...good.android, url: 'https://evil.example/x.apk' } }) })).toBe('error');
  });

  it('skips a quiet check made soon after the last one', async () => {
    const f = respond({ android: { ...good.android, versionCode: 999 } });
    await checkForUpdate({ fetcher: f });
    await checkForUpdate({ quiet: true, fetcher: f });
    expect(f).toHaveBeenCalledTimes(1);
  });

  it('does nothing off Android', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const f = respond(good);
    expect(await checkForUpdate({ fetcher: f })).toBe('unsupported');
    expect(f).not.toHaveBeenCalled();
  });
});

describe('download helpers', () => {
  it('formats a digest as lower-case hex', () => {
    expect(toHex(new Uint8Array([0, 15, 171, 255]).buffer)).toBe('000fabff');
  });

  it('accepts a file matching the published size and checksum, and names what is wrong otherwise', () => {
    const r = { sizeBytes: 100, sha256: 'ab'.repeat(32) };
    expect(verifyDownload(r, 100, 'ab'.repeat(32))).toBeNull();
    expect(verifyDownload(r, 99, 'ab'.repeat(32))).toMatch(/incomplete/);
    expect(verifyDownload(r, 100, 'cd'.repeat(32))).toMatch(/didn’t match/);
    expect(verifyDownload({}, 5, null)).toBeNull();
  });

  it('reports progress between 0 and 1, falling back to the published size', () => {
    expect(downloadFraction(50, 100)).toBe(0.5);
    expect(downloadFraction(50, -1, 200)).toBe(0.25);
    expect(downloadFraction(500, 100)).toBe(1);
    expect(downloadFraction(10, 0)).toBe(0);
  });
});

describe('installUpdate (Android)', () => {
  const os = Platform.OS;
  const release: ReleaseInfo = { version: '0.3.0', versionCode: 999, url: 'https://learnivo-ai.pages.dev/download/x.apk', sizeBytes: 20_000_000, sha256: 'aa'.repeat(32), notes: [] };
  const download = (status = 200) =>
    mockFs.createDownloadResumable.mockImplementation((_u: string, uri: string, _o: unknown, cb: (p: { totalBytesWritten: number; totalBytesExpectedToWrite: number }) => void) => ({
      downloadAsync: async () => {
        cb({ totalBytesWritten: 10_000_000, totalBytesExpectedToWrite: 20_000_000 });
        expect(useAppUpdate.getState().install.progress).toBe(0.5);
        return { status, uri };
      },
      cancelAsync: jest.fn(async () => undefined),
    }));
  beforeEach(() => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    useAppUpdate.setState({ install: { phase: 'idle', progress: 0, versionCode: null, fileUri: null, error: null } });
    jest.clearAllMocks();
  });
  afterAll(() => Object.defineProperty(Platform, 'OS', { value: os, configurable: true }));

  it('downloads inside the app, verifies, then opens Android’s install screen with read access', async () => {
    download();
    await installUpdate(release);
    expect(mockFs.createDownloadResumable.mock.calls[0]![1]).toBe('file:///cache/learnivo-update-999.apk');
    expect(mockStartActivity).toHaveBeenCalledWith('android.intent.action.VIEW', {
      data: 'content://learnivo/cache/learnivo-update-999.apk',
      type: 'application/vnd.android.package-archive',
      flags: 1,
    });
    expect(useAppUpdate.getState().install).toMatchObject({ phase: 'ready', fileUri: 'file:///cache/learnivo-update-999.apk' });
  });

  it('reopens the install screen without downloading again', async () => {
    download();
    await installUpdate(release);
    await installUpdate(release);
    expect(mockFs.createDownloadResumable).toHaveBeenCalledTimes(1);
    expect(mockStartActivity).toHaveBeenCalledTimes(2);
  });

  it('refuses a file whose checksum differs, deletes it and never opens the installer', async () => {
    download();
    mockDigest.mockResolvedValueOnce(new Uint8Array(32).fill(0xbb).buffer);
    await installUpdate(release);
    expect(mockStartActivity).not.toHaveBeenCalled();
    expect(useAppUpdate.getState().install).toMatchObject({ phase: 'failed', error: expect.stringMatching(/didn’t match/) });
    expect(mockFs.deleteAsync).toHaveBeenLastCalledWith('file:///cache/learnivo-update-999.apk', { idempotent: true });
  });

  it('turns a failed download into a calm error', async () => {
    download(404);
    await installUpdate(release);
    expect(useAppUpdate.getState().install).toMatchObject({ phase: 'failed', error: expect.stringMatching(/download failed/) });
    expect(mockStartActivity).not.toHaveBeenCalled();
  });

  it('cancel stops the download and resets', async () => {
    let finish: (v: { status: number; uri: string }) => void = () => undefined;
    const cancelAsync = jest.fn(async () => finish({ status: 200, uri: 'x' }));
    mockFs.createDownloadResumable.mockImplementation(() => ({ downloadAsync: () => new Promise((r) => (finish = r)), cancelAsync }));
    const p = installUpdate(release);
    await new Promise((r) => setTimeout(r, 0));
    expect(useAppUpdate.getState().install.phase).toBe('downloading');
    await cancelInstall();
    await p;
    expect(cancelAsync).toHaveBeenCalled();
    expect(useAppUpdate.getState().install.phase).toBe('idle');
    expect(mockStartActivity).not.toHaveBeenCalled();
  });
});

describe('cleanOldDownloads', () => {
  const os = Platform.OS;
  afterAll(() => Object.defineProperty(Platform, 'OS', { value: os, configurable: true }));
  it('removes update files for the installed version and older, and nothing else', async () => {
    Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true });
    mockFs.deleteAsync.mockClear();
    expect(await cleanOldDownloads()).toBe(2);
    expect(mockFs.deleteAsync.mock.calls.map((c) => c[0])).toEqual(['file:///cache/learnivo-update-1.apk', 'file:///cache/learnivo-update-2.apk']);
  });
});
