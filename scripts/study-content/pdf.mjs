#!/usr/bin/env node
// Prints each chapter study pack to mobile/public/study/pdf/<chapter>.pdf from the app's own print page
// (/study-print), so the PDF matches what the app shows. Needs the web build served (default http://localhost:4180).
//   node scripts/study-content/pdf.mjs [--base=http://localhost:4180] [--only=a,b]
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const arg = (k) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3);
const BASE = arg('base') || 'http://localhost:4180';
const ONLY = arg('only')?.split(',');
const root = path.resolve(import.meta.dirname, '../../mobile/public/study');
const ids = ONLY ?? Object.keys(JSON.parse(fs.readFileSync(path.join(root, 'index.json'), 'utf8')));
fs.mkdirSync(path.join(root, 'pdf'), { recursive: true });

// Newest installed Chromium (the one matching this Playwright version may be missing).
const pwDir = path.join(process.env.LOCALAPPDATA ?? '', 'ms-playwright');
const exe = fs
  .readdirSync(pwDir)
  .filter((d) => /^chromium-\d+$/.test(d))
  .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]))
  .map((d) => path.join(pwDir, d, 'chrome-win64', 'chrome.exe'))
  .find((p) => fs.existsSync(p));
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ colorScheme: 'light', viewport: { width: 820, height: 1100 } });
let ok = 0;
for (const id of ids) for (const kind of ['notes', 'cards', 'map']) {
  const [exam, chapter] = id.includes('/') ? id.split('/') : ['', id];
  await page.setViewportSize(kind === 'map' ? { width: 1120, height: 790 } : { width: 820, height: 1100 });
  await page.goto(`${BASE}/study-print?chapter=${encodeURIComponent(chapter)}&exam=${exam}&kind=${kind}`);
  await page.getByTestId(`study-print-${kind}`).waitFor({ timeout: 30_000 });
  await page.waitForTimeout(400);
  // Pictures from the study files must be loaded before printing.
  await page.waitForLoadState('networkidle').catch(() => undefined);
  await page.waitForFunction(() => [...document.images].every((i) => i.complete), null, { timeout: 30_000 }).catch(() => undefined);
  // The app scrolls inside a full-height view; let the page grow instead so every page prints.
  await page.evaluate(() => {
    let el = document.querySelector('[data-testid^="study-print-"]');
    while (el && el !== document.documentElement) {
      Object.assign(el.style, { height: 'auto', maxHeight: 'none', overflow: 'visible' });
      el = el.parentElement;
    }
    Object.assign(document.documentElement.style, { height: 'auto', overflow: 'visible' });
    for (const b of document.querySelectorAll('[data-testid="print-block"]')) b.style.breakInside = 'avoid';
  });
  const out = path.join(root, 'pdf', `${id}-${kind}.pdf`);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  await page.pdf({ path: out, format: 'A4', landscape: kind === 'map', printBackground: true, margin: { top: '12mm', bottom: '14mm', left: '10mm', right: '10mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font-size:8px;width:100%;text-align:center;color:#64748B">Learnivo study pack · page <span class="pageNumber"></span> of <span class="totalPages"></span></div>' });
  const dist = path.resolve(root, '../../dist/study/pdf');
  if (fs.existsSync(path.dirname(dist))) {
    fs.mkdirSync(dist, { recursive: true });
    fs.mkdirSync(path.dirname(path.join(dist, `${id}-${kind}.pdf`)), { recursive: true });
    fs.copyFileSync(out, path.join(dist, `${id}-${kind}.pdf`));
  }
  ok++;
  console.log(id, kind, Math.round(fs.statSync(out).size / 1024), 'KB');
}
await browser.close();
console.log('printed', ok, 'of', ids.length);
