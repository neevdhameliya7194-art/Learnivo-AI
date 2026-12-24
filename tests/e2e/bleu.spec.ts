import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The BLEU score lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('BLEU lab: clipping, brevity penalty, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('bleu');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 705');
  await page.getByTestId('lab-bleu').click();
  await expect(page).toHaveURL(/\/lab\/bleu$/);

  await expect(page.getByTestId('bl-answer')).toHaveText('BLEU-4 = 0.6148 (brevity penalty 1, mean precision 0.6148).');
  await expect(page.getByTestId('lab-note')).toHaveText('p1 = 9/9 = 1.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('p2 = 6/8 = 0.75.');
  await expect(page.getByTestId('bl-grams')).toContainText('cat sat');
  await both(page, '/lab/bleu close', findings);
  await page.getByTestId('bl-example-1').click();
  await expect(page.getByTestId('bl-answer')).toHaveText('BLEU-1 = 0.2857 (brevity penalty 1, mean precision 0.2857).');
  await expect(page.getByTestId('lab-note')).toHaveText('p1 = 2/7 = 0.2857. Clipped: “the” appears 7 times but counts 2.');
  await both(page, '/lab/bleu clipped', findings);
  await page.getByTestId('bl-example-2').click();
  await page.getByTestId('lab-end').click();
  await expect(page.getByTestId('lab-note')).toHaveText('BLEU-2 = 0.1353 × 1 = 0.1353.');

  // Mistakes keep the last answer.
  await page.getByTestId('bl-n-4').click();
  await expect(page.getByTestId('bl-error')).toContainText('The translation needs at least 4 words to have a 4-word sequence.');
  await expect(page.getByTestId('bl-answer')).toContainText('BLEU-2 = 0.1353');
  await page.getByTestId('bl-example-3').click();
  await expect(page.getByTestId('bl-error')).toHaveCount(0);
  await expect(page.getByTestId('bl-answer')).toHaveText('BLEU-2 = 0, because no 2-word sequence matches a reference.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=bleu&seed=7');
  const set = practiceSet(7, 5, ['bleu']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('BLEU score');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
