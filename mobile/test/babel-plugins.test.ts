import * as Shared from '@learnivo/shared';

// The build-time import rewrites (babel-plugins.js, ADR-144) must point every name at the file
// that really defines it; a wrong mapping would break a screen only in the built app.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('fs') as { existsSync: (p: string) => boolean };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const plugins = require('../babel-plugins') as {
  sharedExportFiles: () => Map<string, { file: string; kind: string }>;
  lucideIconFiles: () => Map<string, { file: string; kind: string }>;
};

describe('import rewrites used for the website and app bundles', () => {
  const shared = plugins.sharedExportFiles();
  const runtime = Shared as Record<string, unknown>;

  it('every value the shared package exports is mapped (nothing left on the big index)', () => {
    const values = Object.keys(runtime).filter((k) => k !== '__esModule');
    expect(values.length).toBeGreaterThan(500);
    expect(values.filter((k) => !shared.has(k))).toEqual([]);
  });

  it('each mapped name comes from its file and is the same value the index exports', () => {
    const byFile = new Map<string, string[]>();
    for (const [name, { file }] of shared) byFile.set(file, [...(byFile.get(file) ?? []), name]);
    const wrong: string[] = [];
    for (const [file, names] of byFile) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require(file) as Record<string, unknown>;
      for (const n of names) if (!(n in mod) || mod[n] !== runtime[n]) wrong.push(`${n} ← ${file.split('/').pop()}`);
    }
    expect(wrong).toEqual([]);
  });

  it('icon names, including aliases, map to icon files that exist', () => {
    const icons = plugins.lucideIconFiles();
    expect(icons.size).toBeGreaterThan(1000);
    for (const name of ['Bell', 'AlarmCheck', 'Presentation', 'FileDown', 'Trash2', 'ArrowUp']) {
      const hit = icons.get(name);
      expect(hit?.kind).toBe('default');
      expect(fs.existsSync(hit!.file)).toBe(true);
    }
    expect(icons.get('AlarmCheck')?.file).toMatch(/alarm-clock-check\.mjs$/);
  });
});
