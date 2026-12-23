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

test('TF-IDF lab: ranking, options, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('cosine idf');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 570');
  await page.getByTestId('lab-tf-idf').click();
  await expect(page).toHaveURL(/\/lab\/tfidf$/);

  await expect(page.getByTestId('tf-answer')).toHaveText('Document 4 matches best, with a cosine of 0.5545. Document 3 comes next with 0.1741.');
  await expect(page.getByTestId('tf-line').nth(2)).toHaveText('idf(array) = log₁₀(4/1) = 0.6021: it is in 1 of 4 documents.');
  await expect(page.getByTestId('tf-line').nth(3)).toHaveText('Document 4: q·d = 0.301×0.301 + 0.301×0.301 + 0.6021×0.6021 = 0.5437. |q| = 0.7374, |d| = 1.3299. cos = 0.5437/(0.7374 × 1.3299) = 0.5545.');
  await both(page, '/lab/tfidf course notes', findings);
  await page.getByTestId('tf-log').click();
  await expect(page.getByTestId('tf-answer')).toContainText('Document 3 comes next with 0.184.');
  await page.getByTestId('tf-raw').click();

  await page.getByTestId('tf-example-1').click();
  await expect(page.getByTestId('tf-answer')).toHaveText('Document 1 matches best, with a cosine of 0.7746. Document 2 comes next with 0.2926.');
  await page.getByTestId('tf-example-2').click();
  await expect(page.getByTestId('tf-line').nth(2)).toHaveText('python is in every document, so its idf is 0 and it helps nobody.');
  await both(page, '/lab/tfidf common word', findings);
  await page.getByTestId('tf-query').fill('python zebra');
  await expect(page.getByTestId('tf-answer')).toHaveText('No document matches: every word searched for is in no document or in all of them.');

  // Mistakes keep the last answer.
  await page.getByTestId('tf-query').fill('');
  await expect(page.getByTestId('tf-error')).toHaveText('Type at least one word to search for. Showing the last answer that worked.');
  await expect(page.getByTestId('tf-answer')).toContainText('No document matches');
  await page.getByTestId('tf-query').fill('classes');
  await expect(page.getByTestId('tf-error')).toHaveCount(0);
  await expect(page.getByTestId('tf-answer')).toHaveText('Document 2 matches best, with a cosine of 1. No other document matches.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=tfidf&seed=7');
  const set = practiceSet(7, 5, ['tfidf']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('TF-IDF and cosine similarity');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
