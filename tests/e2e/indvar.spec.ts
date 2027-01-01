import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('induction variables lab: listings, rounds, a chain, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('induction variables');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 823');
  await page.getByTestId('lab-strength').click();
  await expect(page).toHaveURL(/\/lab\/indvar$/);

  await expect(page.getByTestId('iv-answer')).toHaveText('10 multiplications become additions: the loop takes 30 cycles instead of 50.');
  await expect(page.getByTestId('iv-before')).toContainText('t = 4 * i');
  await expect(page.getByTestId('iv-after')).toContainText('t = t + 4');
  await expect(page.getByTestId('iv-noi')).toContainText('while t <= 36:');
  await expect(page.getByTestId('lab-note')).toHaveText('i = 0. t starts at 0. u starts at 100.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('i = 1. t = 0 + 4 = 4. u = 100 + 4 = 104.');
  await both(page, '/lab/indvar addresses', findings);
  await page.getByTestId('iv-example-1').click();
  await expect(page.getByTestId('iv-forms')).toHaveText('j = 3·i + 2, so it changes by 3 each round. k = 6·i + 3, so it changes by 6 each round.');
  await both(page, '/lab/indvar chain', findings);
  await page.getByTestId('iv-example-2').click();
  await expect(page.getByTestId('iv-after')).toContainText('b = b − 4');
  await expect(page.getByTestId('iv-answer')).toHaveText('12 multiplications become additions: the loop takes 18 cycles instead of 48.');
  await both(page, '/lab/indvar twos', findings);
  // Mistakes keep the last answer.
  await page.getByTestId('iv-code').fill('t = i*i');
  await expect(page.getByTestId('iv-error')).toHaveText('“t = i*i” should look like t = 4*i + 2. Showing the last answer that worked.');
  await expect(page.getByTestId('iv-answer')).toContainText('18 cycles instead of 48');
  await page.getByTestId('iv-code').fill('t = i');
  await expect(page.getByTestId('iv-error')).toHaveCount(0);
  await expect(page.getByTestId('iv-answer')).toHaveText('There is no multiplication to remove: the loop would take 12 cycles instead of 6, so leave it as it is.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=indvar&seed=7');
  const set = practiceSet(7, 5, ['indvar']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Induction variables');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
