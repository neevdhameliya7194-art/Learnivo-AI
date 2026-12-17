import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The disk access lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Disk access lab: capacity, latency, transfer, random against contiguous, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('rotational');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 347');
  await page.getByTestId('lab-hard').click();
  await expect(page).toHaveURL(/\/lab\/diskaccess$/);

  await expect(page.getByTestId('da-answer')).toHaveText('The disk holds 2 GiB. At 7200 rpm one rotation takes 8.333 ms, so the average rotational latency is 4.167 ms; one 8-sector block takes 0.2604 ms to transfer, and a random access 5 + 4.167 + 0.2604 + 0.5 = 9.927 ms. 100 blocks read at random take 992.7 ms, but stored one after another 35.71 ms.');
  await expect(page.getByTestId('da-bits')).toHaveText('A sector address needs 10 cylinder + 4 head + 8 sector bits = 22 bits.');
  await expect(page.getByTestId('da-working')).toContainText('15.73 MB/s');
  await both(page, '/lab/diskaccess 7200 rpm', findings);

  await page.getByTestId('da-example-1').click();
  await expect(page.getByTestId('da-answer')).toHaveText('The disk holds 1 GiB. At 6000 rpm one rotation takes 10 ms, so the average rotational latency is 5 ms; one 1-sector block takes 0.1563 ms to transfer, and a random access 10 + 5 + 0.1563 = 15.16 ms. Reading 1 block takes 15.16 ms.');
  await page.getByTestId('da-example-2').click();
  await expect(page.getByTestId('da-answer')).toContainText('a random access 4 + 2 + 4 = 10 ms. 20 blocks read at random take 200 ms, but stored one after another 86 ms.');
  await page.getByTestId('da-example-3').click();
  await expect(page.getByTestId('da-answer')).toHaveText('The disk holds 32 MiB. At 3600 rpm one rotation takes 16.67 ms, so the average rotational latency is 8.333 ms; one 2-sector block takes 1.042 ms to transfer, and a random access 30 + 8.333 + 1.042 + 1 = 40.38 ms. 50 blocks read at random take 2019 ms, but stored one after another 91.42 ms.');
  await both(page, '/lab/diskaccess slow disk', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('da-block').fill('40');
  await expect(page.getByTestId('da-error')).toContainText('A block of 40 sectors is longer than a track of 32; use at most 32.');
  await expect(page.getByTestId('da-answer')).toContainText('The disk holds 32 MiB.');
  await page.getByTestId('da-example-0').click();
  await page.getByTestId('da-rpm').fill('5400');
  await expect(page.getByTestId('da-error')).toHaveCount(0);
  await expect(page.getByTestId('da-answer')).toHaveText('The disk holds 2 GiB. At 5400 rpm one rotation takes 11.11 ms, so the average rotational latency is 5.556 ms; one 8-sector block takes 0.3472 ms to transfer, and a random access 5 + 5.556 + 0.3472 + 0.5 = 11.4 ms. 100 blocks read at random take 1140 ms, but stored one after another 45.78 ms.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=diskacc&seed=7');
  const set = practiceSet(7, 5, ['diskacc']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Disk capacity and access time');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
