import { expect, test } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { auditBoth, onboard, type Finding } from './helpers';

// The lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

test('Bigram model lab: counts, a pair never seen, smoothing, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('perplexity');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 826');
  await page.getByTestId('lab-bigram').click();
  await expect(page).toHaveURL(/\/lab\/ngramlm$/);

  await expect(page.getByTestId('ngl-answer')).toHaveText('Probability 0.125, perplexity 1.682: on average, as hard to guess as a choice among 1.682 equally likely words.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('ngl-after')).toHaveText('What comes after the?');
  await expect(page.getByTestId('lab-note')).toHaveText('the is followed by something 3 times, by voltage 1 time. P = 1 / 3 = 0.3333.');
  await auditBoth(page, '/lab/ngramlm seen pairs', findings);

  await page.getByTestId('ngl-example-1').click();
  await expect(page.getByTestId('ngl-answer')).toHaveText('The sentence gets probability 0, because flows never follows voltage in the training text. Its perplexity is infinite.');
  await page.getByTestId('ngl-example-2').click();
  await expect(page.getByTestId('ngl-answer')).toContainText('perplexity 5.723');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('voltage is followed by something 2 times, by flows 0 times. P = (0 + 1) / (2 + 1 × 9) = 0.09091.');
  await auditBoth(page, '/lab/ngramlm smoothed', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('ngl-k').fill('0');
  await expect(page.getByTestId('ngl-error')).toHaveText('k must be a number above 0 and up to 10. Showing the last answer that worked.');
  await expect(page.getByTestId('ngl-answer')).toContainText('perplexity 5.723');
  await page.getByTestId('ngl-k').fill('0.5');
  await page.getByTestId('ngl-test').fill('the magnet rises');
  await expect(page.getByTestId('ngl-error')).toHaveCount(0);
  await expect(page.getByTestId('ngl-unknown')).toContainText('Not in the training text: magnet.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=ngramlm&seed=7');
  const set = practiceSet(7, 5, ['ngramlm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Bigram language model');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
