import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// This lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Convolutional code lab: encoding, trellis, repair, failure, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('convolutional');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 665');
  await page.getByTestId('lab-convolutional').click();
  await expect(page).toHaveURL(/\/lab\/convcode$/);

  await expect(page.getByTestId('cv-answer')).toHaveText('Decoded 1011, which is the message. The decoder repaired 2 wrong bits.');
  await expect(page.getByTestId('cv-line').nth(3)).toHaveText('Message 1011 plus 2 zeros to empty the register: sent 11 10 00 01 01 11.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Step 1: 11 arrives. Fewest wrong bits so far: 00 has 2, 10 has 0.');
  await both(page, '/lab/convcode step 1', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toContainText('00 → 10 → 01 → 10 → 11 → 01 → 00. The bits on this path are 101100');
  await both(page, '/lab/convcode end', findings);

  await page.getByTestId('cv-example-2').click();
  await expect(page.getByTestId('cv-answer')).toContainText('3 wrong bits were too many here');
  await page.getByTestId('cv-example-3').click();
  await expect(page.getByTestId('cv-answer')).toHaveText('Decoded 11010, which is the message. The decoder repaired 2 wrong bits.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/convcode eight states', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('cv-gens').fill('6 4');
  await expect(page.getByTestId('cv-error')).toHaveText('These generators share a common factor, so a few channel errors could spoil the message without end. Try 7 5. Showing the last answer that worked.');
  await expect(page.getByTestId('cv-answer')).toContainText('Decoded 11010');
  await page.getByTestId('cv-gens').fill('7 5');
  await page.getByTestId('cv-flips').fill('99');
  await expect(page.getByTestId('cv-error')).toHaveText('The wrong positions must be whole numbers from 1 to 14, the number of bits sent. Showing the last answer that worked.');
  // Playwright empties a field with a separate Delete key. On a busy computer the field can lose the focus before it arrives.
  await expect(async () => {
    await page.getByTestId('cv-flips').fill('');
    await expect(page.getByTestId('cv-flips')).toHaveValue('', { timeout: 1000 });
  }).toPass();
  await expect(page.getByTestId('cv-error')).toHaveCount(0);
  await expect(page.getByTestId('cv-answer')).toHaveText('Decoded 11010, which is the message. Nothing was damaged on the way.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=convcode&seed=7');
  const set = practiceSet(7, 5, ['convcode']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Convolutional code');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
