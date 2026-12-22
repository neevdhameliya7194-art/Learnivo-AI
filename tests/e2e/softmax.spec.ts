import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The softmax lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Softmax lab: probabilities, loss, gradient, temperature, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('softmax');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 532');
  await page.getByTestId('lab-softmax').click();
  await expect(page).toHaveURL(/\/lab\/softmax$/);

  const FIRST = 'Class 1 wins with p = 0.659. That is the true class, so the cross-entropy loss is 0.417.';
  await expect(page.getByTestId('sm-answer')).toHaveText(FIRST);
  await expect(page.getByTestId('sm-line').nth(1)).toHaveText('Exponentials: 1 + 0.3679 + 0.1496 = 1.517');
  await expect(page.getByTestId('sm-line').nth(4)).toHaveText('p3 = 0.1496 ÷ 1.517 = 0.09857');
  await expect(page.getByTestId('sm-line').nth(6)).toHaveText('Gradient ∂loss/∂z = (p − y): −0.341, 0.2424, 0.09857 (they add to 0)');
  await both(page, '/lab/softmax textbook', findings);

  await page.getByTestId('sm-example-1').click();
  await expect(page.getByTestId('sm-answer')).toHaveText('Class 2 wins with p = 0.761. The true class 1 gets p = 0.1698, so the cross-entropy loss is 1.773.');
  await expect(page.getByTestId('sm-line').nth(6)).toHaveText('Loss = −ln p1 = −ln 0.1698 = 1.773 nats (2.558 bits)');
  await both(page, '/lab/softmax wrong guess', findings);
  await page.getByTestId('sm-example-2').click();
  await expect(page.getByTestId('sm-answer')).toHaveText('Class 1 wins with p = 0.3996. That is the true class, so the cross-entropy loss is 0.9173.');
  await expect(page.getByTestId('sm-line').nth(0)).toHaveText('Subtract the largest logit, 2, then divide by T = 5: 0, −0.2, −0.38 (this does not change the answer, it only stops e^z overflowing)');
  await page.getByTestId('sm-example-3').click();
  await expect(page.getByTestId('sm-line').nth(6)).toHaveText('Gradient ∂loss/∂z = (p − y) ÷ T: −0.03383, 0.03346, 0.0003717 (they add to 0)');

  // Mistakes keep the last answer.
  await page.getByTestId('sm-example-0').click();
  await page.getByTestId('sm-target').fill('3');
  await expect(page.getByTestId('sm-answer')).toHaveText('Class 1 wins with p = 0.659. The true class 3 gets p = 0.09857, so the cross-entropy loss is 2.317.');
  await page.getByTestId('sm-target').fill('4');
  await expect(page.getByTestId('sm-error')).toContainText('Enter the true class as a whole number from 1 to 3. Showing the last answer that worked.');
  await expect(page.getByTestId('sm-answer')).toHaveText('Class 1 wins with p = 0.659. The true class 3 gets p = 0.09857, so the cross-entropy loss is 2.317.');
  await page.getByTestId('sm-target').fill('1');
  await expect(page.getByTestId('sm-error')).toHaveCount(0);
  await expect(page.getByTestId('sm-answer')).toHaveText(FIRST);

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=softmax&seed=7');
  const set = practiceSet(7, 5, ['softmax']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Softmax and cross-entropy');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
