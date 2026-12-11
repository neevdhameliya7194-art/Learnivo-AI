import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';
import { audit, onboard, sampleIds, waitForSample, type Finding } from './helpers';

// Motion, slide tables and mind-map pictures (ADR-142, ADR-143). No AI is needed.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
  page.on('dialog', (d) => void d.accept());
});

async function perfectQuiz(page: Page) {
  const { quizzes } = await sampleIds(page);
  await page.goto(`/quiz/${quizzes}`);
  await page.getByTestId('start-quiz').click();
  for (const choice of [2, 1, 2, 1, 1]) {
    await page.getByTestId(`option-${choice}`).click();
    await page.getByTestId('check-answer').click();
    await page.getByTestId('next-question').click();
  }
  await expect(page.getByText('5 of 5 correct')).toBeVisible();
}

test.describe('with motion allowed', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('screens fade in, a perfect quiz gets a short celebration, and everything settles fully visible', async ({ page }) => {
    const findings: Finding[] = [];
    await onboard(page);
    await waitForSample(page);
    await perfectQuiz(page);
    // The burst plays, is hidden from screen readers, never blocks taps, and goes away by itself.
    const burst = page.getByTestId('celebrate');
    await expect(burst).toBeAttached();
    expect(await burst.getAttribute('aria-hidden')).toBe('true');
    await expect(page.getByRole('button', { name: 'Retake' })).toBeEnabled();
    await expect(burst).toHaveCount(0, { timeout: 4000 });

    // After the entrance animation the screen is fully shown, so colour contrast checks pass.
    await page.goto('/progress');
    await page.waitForTimeout(800);
    await audit(page, '/progress (after motion)', 'light', findings);

    // The website's finishing touches are in place.
    const css = await page.evaluate(() => document.getElementById('lv-global-style')?.textContent ?? '');
    expect(css).toContain(':focus-visible');
    expect(css).toContain('scroll-behavior: smooth');
    expect(findings).toEqual([]);
  });

  test('the tab highlight glides, numbers count up, a wrong answer shakes and a ticked task springs before moving to Done', async ({ page }) => {
    await onboard(page);
    await waitForSample(page);
    await page.goto('/');
    // Counted-up numbers land on their real values.
    // (The sample deck has cards due, so the count ends above zero.)
    await expect(page.getByTestId('due-card')).toContainText(/^[1-9]\d*\s*cards? due/);

    // One highlight glides from Home to Planner and settles centred under it.
    const glide = page.getByTestId('tab-glide');
    const start = (await glide.boundingBox())!.x;
    const target = (await page.getByRole('tab', { name: 'Planner' }).boundingBox())!;
    // It starts on touch-down, before the finger lifts and the new screen is drawn (a browser-run
    // transition on the website, so drawing the screen can't pause it).
    expect(await glide.evaluate((el) => getComputedStyle(el).transitionProperty)).toContain('transform');
    await page.mouse.move(target.x + target.width / 2, target.y + target.height / 2);
    await page.mouse.down();
    await expect.poll(async () => (await glide.boundingBox())!.x - start).toBeGreaterThan(150);
    expect(new URL(page.url()).pathname).toBe('/');
    await page.mouse.up();
    await expect(page).toHaveURL(/\/planner$/);
    await expect.poll(async () => (await glide.boundingBox())!.x - start).toBeGreaterThan(150);
    await expect
      .poll(async () => {
        const b = (await glide.boundingBox())!;
        return Math.abs(b.x + b.width / 2 - (target.x + target.width / 2));
      })
      .toBeLessThan(3);

    // Ticking a task: the box fills and springs, then the task moves to Done.
    const box = page.locator('[role="checkbox"][aria-checked="false"]').first();
    const label = (await box.getAttribute('aria-label'))!;
    const peak = await box.evaluate(async (el) => {
      const inner = el.firstElementChild as HTMLElement;
      (el as HTMLElement).click();
      let max = 1;
      for (let i = 0; i < 12; i++) {
        await new Promise((r) => setTimeout(r, 25));
        const m = /scale\(([\d.]+)\)/.exec(inner.style.transform);
        if (m) max = Math.max(max, Number(m[1]));
      }
      return max;
    });
    expect(peak).toBeGreaterThan(1.1);
    await expect(page.getByRole('checkbox', { name: label.replace(/ done$/, ' not done') })).toBeVisible();

    // A wrong answer shakes the options sideways; the explanation still appears.
    const { quizzes } = await sampleIds(page);
    await page.goto(`/quiz/${quizzes}`);
    await page.getByTestId('start-quiz').click();
    await page.getByTestId('option-0').click();
    const sway = await page.evaluate(async () => {
      const opt = document.querySelector('[data-testid="option-0"]') as HTMLElement;
      (document.querySelector('[data-testid="check-answer"]') as HTMLElement).click();
      let max = 0;
      for (let i = 0; i < 14; i++) {
        await new Promise((r) => setTimeout(r, 20));
        for (let el: HTMLElement | null = opt; el; el = el.parentElement) {
          const m = /translateX\((-?[\d.]+)px\)/.exec(el.style.transform);
          if (m) max = Math.max(max, Math.abs(Number(m[1])));
        }
      }
      return max;
    });
    expect(sway).toBeGreaterThan(2);
    await expect(page.getByText('Not quite')).toBeVisible();
  });

  test('Profile → Reduce motion turns the celebration and screen animations off', async ({ page }) => {
    await onboard(page);
    await waitForSample(page);
    await page.goto('/profile');
    await page.getByRole('switch', { name: 'Reduce motion' }).click();
    await perfectQuiz(page);
    await expect(page.getByTestId('celebrate')).toHaveCount(0);
    const css = await page.evaluate(() => document.getElementById('lv-global-style')?.textContent ?? '');
    expect(css).toContain('transition: none !important');
  });
});

test('the browser’s reduced-motion setting is respected without touching the app setting', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await onboard(page);
  await waitForSample(page);
  await perfectQuiz(page);
  await expect(page.getByTestId('celebrate')).toHaveCount(0);
});

test('slide tables: typed in the editor, checked, previewed, kept after reload, and in the .pptx as a real table', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/slides');
  await page.getByRole('button', { name: 'Blank presentation' }).click();
  await expect(page).toHaveURL(/\/slides\/[^/]+$/);
  await page.getByTestId('slides-title').fill('Transport layer');
  await page.getByTestId('slides-slide-title').fill('TCP or UDP?');

  // A mistake is explained and does not change the slide.
  await page.getByTestId('slides-table').fill('| Feature | TCP | UDP |\n| Connection | Yes | No | extra |');
  await expect(page.getByText('A row has 4 cells but the header has 3.')).toBeVisible();
  await expect(page.getByTestId('slides-preview-table')).toHaveCount(0);

  await page.getByTestId('slides-table').fill('| Feature | TCP | UDP |\n|---|---|---|\n| Connection | Yes | No |\n| Order kept | Yes | No |');
  await expect(page.getByTestId('slides-preview-table')).toContainText('Order kept');
  await expect(page.getByTestId('slides-preview')).toHaveAttribute('aria-label', /Table with 3 columns \(Feature, TCP, UDP\) and 2 rows/);
  await audit(page, '/slides/[id] (table)', 'light', findings);

  await page.waitForTimeout(1200);
  await page.reload();
  await expect(page.getByTestId('slides-preview-table')).toContainText('Connection');
  await expect(page.getByTestId('slides-table')).toHaveValue('| Feature | TCP | UDP |\n| --- | --- | --- |\n| Connection | Yes | No |\n| Order kept | Yes | No |');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('slides-export-pptx').click()]);
  const zip = unzipSync(new Uint8Array(readFileSync((await download.path())!)));
  const slide2 = strFromU8(zip['ppt/slides/slide2.xml']!);
  expect(slide2).toContain('<a:tbl>');
  expect(slide2.match(/<a:tc>/g)).toHaveLength(9);
  expect(slide2).toContain('Order kept');

  // Clearing the box removes the table again.
  await page.getByTestId('slides-table').fill('');
  await expect(page.getByTestId('slides-preview-table')).toHaveCount(0);
  expect(findings).toEqual([]);
});

test('mind map: save as a PNG picture from the website', async ({ page }) => {
  await onboard(page);
  await waitForSample(page);
  await page.goto('/mindmap');
  await page.getByRole('button', { name: /Deadlocks — quick notes/ }).click();
  await expect(page.getByTestId(/^mind-node-/).first()).toBeVisible();
  const [png] = await Promise.all([page.waitForEvent('download'), page.getByTestId('mindmap-export-png').click()]);
  expect(png.suggestedFilename()).toBe('Deadlocks-quick-notes.png');
  const bytes = readFileSync((await png.path())!);
  // PNG signature, and a real picture (twice the map's size for sharpness).
  expect([...bytes.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const width = bytes.readUInt32BE(16);
  const height = bytes.readUInt32BE(20);
  expect(width).toBeGreaterThan(400);
  expect(height).toBeGreaterThan(100);
  expect(bytes.length).toBeGreaterThan(5000);
  await expect(page.getByText('Picture saved')).toBeVisible();
});
