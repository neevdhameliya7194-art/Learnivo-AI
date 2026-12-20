import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The link budget lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Link budget lab: free-space loss, received power, margin, a failing link, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('friis');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 431');
  await page.getByTestId('lab-wireless').click();
  await expect(page).toHaveURL(/\/lab\/linkbudget$/);

  await expect(page.getByTestId('lb-answer')).toHaveText('Free-space path loss at 2400 MHz over 1 km is 100.05 dB (λ = 0.1249 m). Received power Pr = 20 + 6 + 6 − 100.05 − 2 = −70.05 dBm (98.81 pW). That is above the sensitivity −85 dBm with a fade margin of 14.95 dB, so the link closes; with no margin left it would reach 5.59 km.');
  await expect(page.getByTestId('lb-working')).toContainText('26 dBm');
  await both(page, '/lab/linkbudget wifi', findings);

  await page.getByTestId('lb-example-1').click();
  await expect(page.getByTestId('lb-answer')).toHaveText('Free-space path loss at 2400 MHz over 5 km is 114.03 dB (λ = 0.1249 m). Received power Pr = 20 + 0 + 0 − 114.03 − 0 = −94.03 dBm (395.2 fW). That is 9.03 dB below the sensitivity −85 dBm, so the link fails; it would close only up to 1.768 km.');
  await both(page, '/lab/linkbudget failing', findings);
  await page.getByTestId('lb-example-2').click();
  await expect(page.getByTestId('lb-answer')).toContainText('= −80.53 dBm (8.846 pW)');
  await page.getByTestId('lb-example-3').click();
  await expect(page.getByTestId('lb-answer')).toContainText('fade margin of 22.74 dB, so the link closes; with no margin left it would reach 411.3 km.');

  // Mistakes keep the last answer.
  await page.getByTestId('lb-example-0').click();
  await page.getByTestId('lb-f').fill('0');
  await expect(page.getByTestId('lb-error')).toHaveText('The frequency is a number of MHz above 0, up to 1,000,000 (2.4 GHz = 2400 MHz). Showing the last answer that worked.');
  await expect(page.getByTestId('lb-answer')).toContainText('= −70.05 dBm');
  await page.getByTestId('lb-f').fill('2400');
  await page.getByTestId('lb-d').fill('2');
  await expect(page.getByTestId('lb-error')).toHaveCount(0);
  await expect(page.getByTestId('lb-answer')).toContainText('over 2 km is 106.07 dB');
  await expect(page.getByTestId('lb-answer')).toContainText('fade margin of 8.93 dB');
  await page.getByTestId('lb-sens').fill('-200');
  await expect(page.getByTestId('lb-error')).toHaveText('Receiver sensitivity is a number of dBm from −160 to 20, such as −85. Showing the last answer that worked.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=linkbudget&seed=7');
  const set = practiceSet(7, 5, ['linkbudget']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Wireless link budget');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
