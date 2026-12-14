import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Viterbi lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Viterbi lab: trellis, back pointers, forward probability, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('viterbi');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 262');
  await page.getByTestId('lab-hidden').click();
  await expect(page).toHaveURL(/\/lab\/viterbi$/);

  await expect(page.getByTestId('hm-answer')).toHaveText('Most likely hidden states: Hot → Cold → Hot, with probability 0.0128 (P(observations) = 0.02856).');
  await expect(page.getByTestId('hm-line').nth(2)).toHaveText('t = 2 (1), δ(Hot) = max(0.32 × 0.6, 0.02 × 0.5) × 0.2 = 0.0384, from Hot');
  await expect(page.getByTestId('hm-line').nth(6)).toHaveText('Largest δ at t = 3: Hot (0.0128). Follow the back pointers: Hot ← Cold ← Hot');
  await expect(page.getByTestId('hm-line').nth(7)).toHaveText('Forward algorithm: P(observations) = 0.0235 + 0.005066 = 0.02856');
  await expect(page.getByTestId('hm-table')).toContainText('0.064 ←Hot');
  await both(page, '/lab/viterbi ice creams', findings);

  await page.getByTestId('hm-example-1').click();
  await expect(page.getByTestId('hm-answer')).toHaveText('Most likely hidden states: Healthy → Healthy → Fever, with probability 0.01512 (P(observations) = 0.03628).');
  await page.getByTestId('hm-example-2').click();
  await expect(page.getByTestId('hm-answer')).toHaveText('Most likely hidden states: Sunny → Rainy → Rainy → Sunny → Sunny, with probability 0.0008709 (P(observations) = 0.003303).');
  await expect(page.getByTestId('hm-line').nth(8)).toHaveText('t = 5 (walk), δ(Rainy) = max(0.0009408 × 0.7, 0.002419 × 0.4) × 0.1 = 0.00009677, from Sunny');
  await page.getByTestId('hm-example-3').click();
  await expect(page.getByTestId('hm-answer')).toHaveText('Most likely hidden states: Sunny → Cloudy → Rainy → Rainy, with probability 0.002835 (P(observations) = 0.0125).');
  await both(page, '/lab/viterbi three states', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('hm-example-0').click();
  await page.getByTestId('hm-trans').fill('0.6 0.5\n0.5 0.5');
  await expect(page.getByTestId('hm-error')).toHaveText('The transition row for Hot must add up to 1. Showing the last answer that worked.');
  await expect(page.getByTestId('hm-answer')).toHaveText('Most likely hidden states: Hot → Cold → Hot, with probability 0.0128 (P(observations) = 0.02856).');
  await page.getByTestId('hm-trans').fill('0.6 0.4\n0.5 0.5');
  await page.getByTestId('hm-obs').fill('3 1 3 4');
  await expect(page.getByTestId('hm-error')).toHaveText('"4" is not one of the symbols (1, 2, 3). Showing the last answer that worked.');
  await page.getByTestId('hm-obs').fill('3 1 3 3');
  await expect(page.getByTestId('hm-error')).toHaveCount(0);
  await expect(page.getByTestId('hm-answer')).toHaveText('Most likely hidden states: Hot → Cold → Hot → Hot, with probability 0.003072 (P(observations) = 0.007845).');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=hmm&seed=7');
  const set = practiceSet(7, 5, ['hmm']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Viterbi decoding');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
