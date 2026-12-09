import { audit, onboard, sampleIds, type Finding } from './helpers';
import { expect, test, type Page } from '@playwright/test';

/**
 * Accessibility checks on every main screen, in light and dark mode:
 * - axe-core automated WCAG 2.2 A/AA rules (contrast, names, roles, ARIA),
 * - touch targets at least 44×44 px (the product spec §3),
 * - no sideways scrolling at 320 px wide (WCAG 1.4.10 reflow, equal to 400% zoom on a laptop).
 * Automated checks find roughly a third of real problems; a screen-reader pass is still needed.
 */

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
    '/mock',
    '/mindmap',
    '/syllabus',
    '/timetable',
    '/feedback',
    ids.notes && `/note/${ids.notes}`,
    ids.decks && `/deck/${ids.decks}`,
    ids.quizzes && `/quiz/${ids.quizzes}`,
    ids.documents && `/document/${ids.documents}`,
  ].filter((x): x is string => !!x);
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
