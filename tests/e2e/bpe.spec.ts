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

test('Byte-pair encoding lab: merges, a new word, unknown letters, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('byte-pair');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 579');
  await page.getByTestId('lab-byte-pair').click();
  await expect(page).toHaveURL(/\/lab\/bpe$/);

  await expect(page.getByTestId('bp-answer')).toHaveText('“lowest” becomes 2 tokens: low | est_');
  await expect(page.getByTestId('bp-line').nth(2)).toHaveText('Vocabulary: 11 + 10 = 21 tokens.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Merge 1: e and s stand side by side 9 times, as often as 2 other pairs, and come first. The new token is es. It is used in “lowest”.');
  await both(page, '/lab/bpe first merge', findings);
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Merge 10: w and i stand side by side 3 times, as often as 2 other pairs, and come first. The new token is wi.');
  await page.getByTestId('bp-example-1').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('“laying” becomes 4 tokens: l | a | y | ing_');
  await page.getByTestId('bp-example-2').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('“fewest” becomes 4 tokens: f | e | w | est_');
  await expect(page.getByTestId('bp-line').nth(4)).toHaveText('f never came up in training, so this tokeniser has no token for it.');
  await page.getByTestId('lab-end').click();
  await both(page, '/lab/bpe unknown letter', findings);
  await page.getByTestId('bp-example-3').click();
  await expect(page.getByTestId('bp-answer')).toHaveText('“bananas” becomes 4 tokens: ban | ana | s | _');

  // Mistakes keep the last answer.
  await page.getByTestId('bp-text').fill('low 5');
  await expect(page.getByTestId('bp-error')).toHaveText('“5” is not clear. Write words of the letters a to z, such as low or low*5. Showing the last answer that worked.');
  await expect(page.getByTestId('bp-answer')).toHaveText('“bananas” becomes 4 tokens: ban | ana | s | _');
  await page.getByTestId('bp-text').fill('ab cd');
  await expect(page.getByTestId('bp-error')).toHaveCount(0);
  await expect(page.getByTestId('bp-line').nth(2)).toHaveText('It stops after 0 merges, because no pair is seen twice any more.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bpe&seed=7');
  const set = practiceSet(7, 5, ['bpe']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Byte-pair encoding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
