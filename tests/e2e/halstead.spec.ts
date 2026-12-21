import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Halstead lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Halstead lab: three programs, a mistake that keeps the answer, and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('halstead effort');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 466');
  await page.getByTestId('lab-halstead').click();
  await expect(page).toHaveURL(/\/lab\/halstead$/);

  await expect(page.getByTestId('hs-answer')).toHaveText('V = 417.2 bits, D = 26.6, E = 11,098');
  await expect(page.getByTestId('hs-line-est')).toHaveText('Estimated length: N̂ = n1 log₂ n1 + n2 log₂ n2 = 14 × 3.807 + 10 × 3.322 = 86.52, which is 95.08% of the real length.');
  await expect(page.getByTestId('hs-line-volume')).toHaveText('Volume: V = N log₂ n = 91 × log₂ 24 = 91 × 4.585 = 417.2 bits');
  await expect(page.getByTestId('hs-line-difficulty')).toHaveText('Difficulty: D = (n1/2) × (N2/n2) = (14/2) × (38/10) = 26.6');
  await expect(page.getByTestId('hs-line-time')).toHaveText('Time to program: T = E/18 = 616.6 seconds, about 10.28 minutes');
  await expect(page.getByTestId('hs-line-bugs')).toHaveText('Delivered bugs: B = V/3000 = 0.1391');
  await both(page, '/lab/halstead sorting', findings);

  await page.getByTestId('hs-example-1').click();
  await expect(page.getByTestId('hs-answer')).toHaveText('V = 93.4 bits, D = 7.2, E = 672.5');
  await expect(page.getByTestId('hs-line-time')).toHaveText('Time to program: T = E/18 = 37.36 seconds');
  await page.getByTestId('hs-example-2').click();
  await expect(page.getByTestId('hs-answer')).toHaveText('V = 9,413 bits, D = 162.5, E = 1,529,643');
  await expect(page.getByTestId('hs-line-length')).toHaveText('Length: N = N1 + N2 = 800 + 650 = 1,450');
  await expect(page.getByTestId('hs-line-time')).toHaveText('Time to program: T = E/18 = 84,980 seconds, about 23.61 hours');
  await both(page, '/lab/halstead large', findings);

  // A mistake keeps the last answer.
  await page.getByTestId('hs-example-0').click();
  await page.getByTestId('hs-bign1').fill('9');
  await expect(page.getByTestId('hs-error')).toContainText('N1 cannot be less than n1: each distinct operator is used at least once.');
  await expect(page.getByTestId('hs-answer')).toHaveText('V = 417.2 bits, D = 26.6, E = 11,098');
  await page.getByTestId('hs-bign1').fill('60');
  await expect(page.getByTestId('hs-error')).toHaveCount(0);
  await expect(page.getByTestId('hs-answer')).toHaveText('V = 449.3 bits, D = 26.6, E = 11,952');
  await page.getByTestId('hs-n2').fill('x');
  await expect(page.getByTestId('hs-error')).toContainText('n2: "x" is not a whole number.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=halstead&seed=7');
  const set = practiceSet(7, 5, ['halstead']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Halstead metrics');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
