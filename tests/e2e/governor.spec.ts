import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Porter governor lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Porter governor lab: speeds, range, lift, friction, Watt comparison, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('governor');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 431');
  await page.getByTestId('lab-porter').click();
  await expect(page).toHaveURL(/\/lab\/governor$/);

  await expect(page.getByTestId('gv-answer')).toHaveText('Lowest position: h = √(250² − 150²) = 200 mm, N1 = 133.8 rpm. Highest position: h = 150 mm, N2 = 154.5 rpm. Range of speed 20.69 rpm (sensitiveness 0.1436), sleeve lift 100 mm.');
  await expect(page.getByTestId('gv-working')).toContainText('36.87');
  await expect(page.getByTestId('gv-working')).toContainText('66.88');
  await expect(page.getByTestId('gv-load-effect')).toHaveText('The central load multiplies every speed by √((m + M)/m) = 2 compared with a Watt governor of the same height, so the governor can be smaller and still run fast.');
  await both(page, '/lab/governor textbook', findings);

  await page.getByTestId('gv-example-1').click();
  await expect(page.getByTestId('gv-answer')).toContainText('With 10 N of sleeve friction the sleeve starts to rise only at 137.1 rpm and reaches the top at 158.3 rpm; falling, it leaves the top at 150.5 rpm and reaches the bottom at 130.3 rpm, so the speed can wander over 28.03 rpm (coefficient of insensitiveness 0.05098 at the bottom).');
  await both(page, '/lab/governor friction', findings);
  await page.getByTestId('gv-example-2').click();
  await expect(page.getByTestId('gv-answer')).toHaveText('Lowest position: h = √(300² − 200²) = 223.6 mm, N1 = 126.5 rpm. Highest position: h = 180 mm, N2 = 141 rpm. Range of speed 14.49 rpm (sensitiveness 0.1084), sleeve lift 87.21 mm.');
  await page.getByTestId('gv-example-3').click();
  await expect(page.getByTestId('gv-answer')).toContainText('N1 = 71.87 rpm');
  await expect(page.getByTestId('gv-load-effect')).toHaveText('With no central load this is a Watt governor: the speed depends only on the height, N² ≈ 895/h with h in metres.');
  await page.getByTestId('gv-example-4').click();
  await expect(page.getByTestId('gv-answer')).toContainText('so the speed can wander over 37.33 rpm (coefficient of insensitiveness 0.068 at the bottom).');

  // Mistakes keep the last answer.
  await page.getByTestId('gv-r2').fill('100');
  await expect(page.getByTestId('gv-error')).toHaveText('The balls fly outwards as the speed rises, so the highest-position radius must be larger than the lowest-position radius. Showing the last answer that worked.');
  await expect(page.getByTestId('gv-answer')).toContainText('N1 = 163.8 rpm');
  await page.getByTestId('gv-example-0').click();
  await page.getByTestId('gv-m').fill('4');
  await expect(page.getByTestId('gv-error')).toHaveCount(0);
  await expect(page.getByTestId('gv-answer')).toHaveText('Lowest position: h = √(250² − 150²) = 200 mm, N1 = 145.8 rpm. Highest position: h = 150 mm, N2 = 168.3 rpm. Range of speed 22.55 rpm (sensitiveness 0.1436), sleeve lift 100 mm.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=governor&seed=7');
  const set = practiceSet(7, 5, ['governor']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Porter governor');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
