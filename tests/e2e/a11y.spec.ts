import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/**
 * Accessibility checks on every main screen, in light and dark mode:
 * - axe-core automated WCAG 2.2 A/AA rules (contrast, names, roles, ARIA),
 * - touch targets at least 44×44 px (the product spec §3),
 * - no sideways scrolling at 320 px wide (WCAG 1.4.10 reflow, equal to 400% zoom on a laptop).
 * Automated checks find roughly a third of real problems; a screen-reader pass is still needed.
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Finishes onboarding; `check` runs on every onboarding step first. */
async function onboard(page: Page, check?: (step: string) => Promise<void>) {
  await page.goto('/');
  await check?.('/onboarding (welcome)');
  await page.getByTestId('get-started').click();
  for (let i = 0; i < 10 && !(await page.getByTestId('finish-onboarding').isVisible()); i++) {
    await check?.(`/onboarding (step ${i + 1})`);
    await page.getByTestId('onboarding-next').click();
  }
  await check?.('/onboarding (last step)');
  await page.getByTestId('finish-onboarding').click();
  await expect(page.getByRole('tab', { name: 'Home' })).toBeVisible();
}

/** First saved id of each kind, read from the app's local database. */
async function sampleIds(page: Page) {
  return page.evaluate(
    () =>
      new Promise<Record<string, string>>((resolve, reject) => {
        const req = indexedDB.open('learnivo');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const all = req.result.transaction('records').objectStore('records').getAll();
          all.onsuccess = () => {
            const out: Record<string, string> = {};
            for (const r of all.result as { collection: string; id: string }[]) out[r.collection] ??= r.id;
            resolve(out);
          };
        };
      }),
  );
}

async function screens(page: Page): Promise<string[]> {
  const ids = await sampleIds(page);
  return [
    '/',
    '/tutor',
    '/study',
    '/planner',
    '/profile',
    '/tools',
    '/review',
    '/progress',
    '/memory',
    '/privacy',
    '/account',
    '/exam',
    '/create',
    '/import',
    '/code',
    '/about',
    '/task',
    ids.notes && `/note/${ids.notes}`,
    ids.decks && `/deck/${ids.decks}`,
    ids.quizzes && `/quiz/${ids.quizzes}`,
    ids.documents && `/document/${ids.documents}`,
  ].filter((x): x is string => !!x);
}

/** Visible controls smaller than 44×44 px (inline text links excepted, per WCAG 2.5.8). */
async function smallTargets(page: Page) {
  return page.evaluate(() => {
    const sel = 'button, [role="button"], [role="tab"], [role="checkbox"], [role="switch"], [role="radio"], a[href], input, textarea, select, [role="link"]';
    const out: string[] = [];
    for (const el of Array.from(document.querySelectorAll<HTMLElement>(sel))) {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height || el.closest('[aria-hidden="true"]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === 'hidden' || style.display === 'none') continue;
      // Only the screen in front (React Navigation keeps other screens mounted but hidden).
      if (el.closest('[aria-hidden="true"], [inert]') || r.bottom < 0 || r.right < 0) continue;
      if (el.tagName === 'A' && el.parentElement && getComputedStyle(el).display === 'inline') continue;
      if (r.width < 44 || r.height < 44) {
        const name = el.getAttribute('aria-label') || el.innerText.trim().slice(0, 40) || el.getAttribute('placeholder') || el.tagName;
        out.push(`${name} (${Math.round(r.width)}×${Math.round(r.height)})`);
      }
    }
    return [...new Set(out)];
  });
}

type Finding = { screen: string; mode: string; kind: string; detail: string };

async function audit(page: Page, screen: string, mode: string, findings: Finding[]) {
  const axe = await new AxeBuilder({ page }).withTags(TAGS).exclude('[aria-hidden="true"]').analyze();
  for (const v of axe.violations) {
    for (const n of v.nodes.slice(0, 6)) {
      findings.push({ screen, mode, kind: `axe:${v.id} (${v.impact})`, detail: `${n.target.join(' ')} :: ${n.failureSummary?.split('\n').slice(1, 2).join(' ').trim()} :: ${n.html.slice(0, 120)}` });
    }
  }
  for (const t of await smallTargets(page)) findings.push({ screen, mode, kind: 'target<44px', detail: t });
}

for (const [mode, width] of [
  ['light', 400],
  ['dark', 400],
  ['light', 1280],
] as const) {
  const name = `${mode} mode${width > 800 ? ', desktop sidebar' : ''}`;
  test(`accessibility, ${name}`, async ({ page }, info) => {
    test.setTimeout(240_000);
    await page.setViewportSize({ width, height: 860 });
    await page.emulateMedia({ colorScheme: mode, reducedMotion: 'reduce' });
    const findings: Finding[] = [];
    await onboard(page, (step) => audit(page, step, name, findings));
    for (const screen of await screens(page)) {
      await page.goto(screen);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(400);
      await audit(page, screen, name, findings);
    }
    await info.attach('findings.json', { body: JSON.stringify(findings, null, 2), contentType: 'application/json' });
    console.log(`\n${name}: ${findings.length} findings`);
    for (const f of findings) console.log(`  [${f.screen}] ${f.kind} — ${f.detail}`);
    expect(findings).toEqual([]);
  });
}

test('no sideways scrolling at 320 px wide (reflow / 400% zoom)', async ({ page }) => {
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 320, height: 640 });
  await onboard(page);
  const overflow: string[] = [];
  for (const screen of await screens(page)) {
    await page.goto(screen);
    await page.waitForLoadState('networkidle');
    await page.waitForTimeout(300);
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    if (w > 322) overflow.push(`${screen}: ${w}px`);
  }
  console.log('overflow:', overflow);
  expect(overflow).toEqual([]);
});

test('keyboard focus is visible', async ({ page }) => {
  await onboard(page);
  const invisible: string[] = [];
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      const st = getComputedStyle(el);
      const ring = (st.outlineStyle !== 'none' && parseFloat(st.outlineWidth) > 0) || st.boxShadow !== 'none';
      return { name: el.getAttribute('aria-label') || el.innerText.trim().slice(0, 30) || el.tagName, ring };
    });
    if (r && !r.ring) invisible.push(r.name);
  }
  expect([...new Set(invisible)]).toEqual([]);
});
