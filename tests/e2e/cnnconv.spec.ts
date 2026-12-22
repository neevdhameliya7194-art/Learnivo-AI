import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The CNN lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('CNN lab: output size, sliding window, ReLU, pooling, parameters, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('pooling');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 544');
  await page.getByTestId('lab-cnn').click();
  await expect(page).toHaveURL(/\/lab\/cnnconv$/);

  await expect(page.getByTestId('cn-answer')).toHaveText('A 5 × 5 input with a 3 × 3 kernel, stride 1 and padding 0 gives a 3 × 3 feature map (⌊(5 + 0 − 3) / 1⌋ + 1 = 3). A layer of 16 such filters over 3 input channels has 448 trainable parameters.');
  await expect(page.getByTestId('lab-note')).toHaveText('Output row 1, column 1: the window starts at row 1, column 1 of the input. 1 + 0 + (−3) + 0 + 0 + (−2) + 1 + 0 + (−1) = −4.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('= −2.');
  await expect(page.getByTestId('cn-params')).toHaveText('Parameters: (3·3·3 weights + 1 bias) × 16 filters = 448.');
  await both(page, '/lab/cnnconv valid', findings);

  await page.getByTestId('cn-example-1').click();
  await expect(page.getByTestId('cn-answer')).toHaveText('A 5 × 5 input with a 3 × 3 kernel, stride 1 and padding 1 gives a 5 × 5 feature map (⌊(5 + 2 − 3) / 1⌋ + 1 = 5); 2 × 2 max pooling makes it 2 × 2. A layer of 8 such filters over 1 input channel has 80 trainable parameters.');
  await expect(page.getByTestId('lab-note')).toContainText('of the padded input.');
  await expect(page.getByTestId('lab-note')).toContainText('= −3, and ReLU makes it 0.');
  await expect(page.getByTestId('cn-pooled')).toBeVisible();
  await both(page, '/lab/cnnconv same and pool', findings);
  await page.getByTestId('cn-example-2').click();
  await expect(page.getByTestId('cn-answer')).toHaveText('A 4 × 4 input with a 2 × 2 kernel, stride 2 and padding 0 gives a 2 × 2 feature map (⌊(4 + 0 − 2) / 2⌋ + 1 = 2). A layer of 128 such filters over 64 input channels has 32896 trainable parameters.');
  await page.getByTestId('cn-example-3').click();
  await expect(page.getByTestId('cn-answer')).toContainText('2 × 2 average pooling makes it 1 × 1');

  // Mistakes keep the last answer.
  await page.getByTestId('cn-pad').fill('5');
  await expect(page.getByTestId('cn-error')).toContainText('The padding is a whole number from 0 to 2.');
  await expect(page.getByTestId('cn-answer')).toContainText('average pooling');
  await page.getByTestId('cn-example-0').click();
  await page.getByTestId('cn-stride').fill('2');
  await expect(page.getByTestId('cn-error')).toHaveCount(0);
  await expect(page.getByTestId('cn-answer')).toHaveText('A 5 × 5 input with a 3 × 3 kernel, stride 2 and padding 0 gives a 2 × 2 feature map (⌊(5 + 0 − 3) / 2⌋ + 1 = 2). A layer of 16 such filters over 3 input channels has 448 trainable parameters.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=cnn&seed=7');
  const set = practiceSet(7, 5, ['cnn']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('CNN convolution layer');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
