import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The Fisher's linear discriminant lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test("Fisher's linear discriminant lab: direction, threshold, misclassification, mistakes and practice", async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('fisher discriminant');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 805');
  await page.getByTestId('lab-fisher’s').click();
  await expect(page).toHaveURL(/\/lab\/fisherlda$/);

  await expect(page.getByTestId('lda-answer')).toHaveText(
    'Project onto (0.9196, 0.393): a score above 7.442 means class B, below means class A; 10 of 10 training points are classified correctly. The new point (5, 5) scores 6.563, so it is class A.',
  );
  await expect(page.getByTestId('lda-ratio')).toHaveText(
    'Fisher ratio J = 3.131. The direction is 23.14° above the x axis; the decision boundary is the line at right angles to it through the midpoint of the two means.',
  );
  await expect(page.getByTestId('lda-line-2')).toHaveText('Within-class scatter Sw = SA + SB = [[13.2, −2.2], [−2.2, 26.4]], determinant 343.6.');
  await expect(page.getByTestId('lda-line-3')).toHaveText('w = Sw⁻¹ (mA − mB) = (1/343.6) [[26.4, 2.2], [2.2, 13.2]] (−5.4, −4) = (−0.4405, −0.1882).');
  await expect(page.getByTestId('lda-table')).toContainText('12.34');
  await both(page, '/lab/fisherlda tutorial set', findings);

  // A direction past 90° and overlapping classes with one point on the wrong side.
  await page.getByTestId('lda-example-1').click();
  await expect(page.getByTestId('lda-line-4')).toHaveText('Unit direction (0.6656, −0.7463), 131.7° above the x axis. Projected means: A −0.6902, B 0.7258; threshold halfway = 0.01783.');
  await page.getByTestId('lda-example-2').click();
  await expect(page.getByTestId('lda-answer')).toHaveText(
    'Project onto (0.9871, 0.1604): a score above 5.258 means class B, below means class A; 8 of 9 training points are classified correctly. The new point (5, 4.5) scores 5.657, so it is class B.',
  );
  await expect(page.getByTestId('lda-table')).toContainText('A ✗');
  await both(page, '/lab/fisherlda overlapping', findings);
  await page.getByTestId('lda-example-3').click();
  await expect(page.getByTestId('lda-answer')).toHaveText(
    'Project onto (0, 1): a score above 2.5 means class B, below means class A; 8 of 8 training points are classified correctly. The new point (0.5, 2) scores 2, so it is class A.',
  );

  // Mistakes keep the last answer.
  await page.getByTestId('lda-a').fill('1, 2');
  await expect(page.getByTestId('lda-error')).toHaveText('Class A needs at least 2 points as x, y separated by semicolons, such as 1, 2; 3, 3. Showing the last answer that worked.');
  await expect(page.getByTestId('lda-answer')).toContainText('The new point (0.5, 2) scores 2, so it is class A.');
  await page.getByTestId('lda-a').fill('0, 0; 1, 1');
  await page.getByTestId('lda-b').fill('3, 3; 4, 4');
  await expect(page.getByTestId('lda-error')).toContainText('The within-class scatter matrix Sw is singular');
  await page.getByTestId('lda-test').fill('7');
  await expect(page.getByTestId('lda-error')).toContainText('Type the new point as two numbers, x, y, or leave it empty.');
  await page.getByTestId('lda-b').fill('3, 3; 4, 5');
  await page.getByTestId('lda-test').fill('');
  await expect(page.getByTestId('lda-error')).toHaveCount(0);
  await expect(page.getByTestId('lda-answer')).toContainText('4 of 4 training points are classified correctly.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=fisherlda&seed=7');
  const set = practiceSet(7, 5, ['fisherlda']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText("Fisher's linear discriminant");
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
