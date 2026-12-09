import { Platform } from 'react-native';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: { version: '0.2.0', android: { versionCode: 2 } } } }));
import { checkForUpdate, installedVersion, parseRelease, useAppUpdate } from '@/services/appUpdate';

const SITE = 'https://learnivo-ai.pages.dev';
const good = { android: { version: '0.2.0', versionCode: 2, url: '/download/learnivo-ai-0.2.0.apk', sizeBytes: 20_000_000, sha256: 'a'.repeat(64), notes: ['Faster website', ' ', 'Age setting'] } };

describe('parseRelease', () => {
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
