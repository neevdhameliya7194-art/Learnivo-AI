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

test('Chomsky hierarchy lab: the four types, making a word, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('chomsky unrestricted');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 563');
  await page.getByTestId('lab-chomsky').click();
  await expect(page).toHaveURL(/\/lab\/chomsky$/);

  await expect(page.getByTestId('ch-answer')).toHaveText('Type 1: context-sensitive grammar.');
  await expect(page.getByTestId('ch-word-line')).toHaveText('aabbcc is made in 7 steps; no derivation is shorter.');
  await expect(page.getByTestId('ch-step')).toHaveCount(8);
  await expect(page.getByTestId('ch-step').nth(1)).toHaveText('⇒ aSBC   by S → aSBC');
  await both(page, '/lab/chomsky type 1', findings);
  await page.getByTestId('ch-example-1').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Type 2: context-free grammar.');
  await page.getByTestId('ch-example-2').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Type 3: regular grammar.');
  await both(page, '/lab/chomsky type 3', findings);
  await page.getByTestId('ch-example-3').click();
  await expect(page.getByTestId('ch-reason')).toHaveText('Every rule is linear, but S → aA has its variable at the right end and A → Sb at the left end. A regular grammar must keep to one side.');
  await page.getByTestId('ch-example-4').click();
  await expect(page.getByTestId('ch-answer')).toHaveText('Type 0: unrestricted grammar.');
  await both(page, '/lab/chomsky type 0', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ch-rules').fill('a -> b');
  await expect(page.getByTestId('ch-error')).toHaveText('The left side of “a -> b” needs at least one capital letter (a variable). Showing the last answer that worked.');
  await expect(page.getByTestId('ch-answer')).toHaveText('Type 0: unrestricted grammar.');
  await page.getByTestId('ch-rules').fill('S -> aS | b');
  await page.getByTestId('ch-word').fill('ba');
  await expect(page.getByTestId('ch-error')).toHaveCount(0);
  await expect(page.getByTestId('ch-word-line')).toHaveText('ba cannot be made: every possible form was tried.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=chomsky&seed=7');
  const set = practiceSet(7, 5, ['chomsky']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Chomsky hierarchy');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
