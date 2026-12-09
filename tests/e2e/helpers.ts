import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Shared by the browser tests: onboarding, local-database lookups and the accessibility audit. */

export const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Finishes onboarding; `check` runs on every onboarding step first. */
export async function onboard(page: Page, check?: (step: string) => Promise<void>) {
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
export async function sampleIds(page: Page) {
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

/** Visible controls smaller than 44×44 px (inline text links excepted, per WCAG 2.5.8). */
export async function smallTargets(page: Page) {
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
      // Links inside a sentence: <a>, or React Native Web's inline <span role="link"> (Markdown and note links).
      if ((el.tagName === 'A' || el.getAttribute('role') === 'link') && el.parentElement && getComputedStyle(el).display === 'inline') continue;
      // Mind-map boxes shrink with the map's zoom; the Outline view offers the same actions
      // at full size (the "equivalent control" exception in WCAG 2.5.8).
      if (el.closest('[data-testid^="mind-node-"]')) continue;
      if (r.width < 44 || r.height < 44) {
        const name = el.getAttribute('aria-label') || el.innerText.trim().slice(0, 40) || el.getAttribute('placeholder') || el.tagName;
        out.push(`${name} (${Math.round(r.width)}×${Math.round(r.height)})`);
      }
    }
    return [...new Set(out)];
  });
}

export type Finding = { screen: string; mode: string; kind: string; detail: string };

export async function audit(page: Page, screen: string, mode: string, findings: Finding[]) {
  // Let colour fades (light/dark switch) and entrance animations finish, so contrast is measured on final colours.
  await page.evaluate(() => Promise.race([Promise.all(document.getAnimations().map((a) => a.finished.catch(() => null))), new Promise((r) => setTimeout(r, 1500))]));
  // JavaScript-driven entrances (fade, slide, springs) take up to about 0.7 s when motion is allowed.
  const reduced = await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  await page.waitForTimeout(reduced ? 120 : 800);
  const axe = await new AxeBuilder({ page }).withTags(TAGS).exclude('[aria-hidden="true"]').analyze();
  for (const v of axe.violations) {
    for (const n of v.nodes.slice(0, 6)) {
      findings.push({ screen, mode, kind: `axe:${v.id} (${v.impact})`, detail: `${n.target.join(' ')} :: ${n.failureSummary?.split('\n').slice(1, 2).join(' ').trim()} :: ${n.html.slice(0, 120)}` });
    }
  }
  for (const t of await smallTargets(page)) findings.push({ screen, mode, kind: 'target<44px', detail: t });
}

/** Waits until the labelled sample content (including its quiz) is saved on the device. */
export async function waitForSample(page: Page) {
  await expect.poll(async () => (await sampleIds(page)).quizzes ?? null, { timeout: 15_000 }).not.toBeNull();
}
