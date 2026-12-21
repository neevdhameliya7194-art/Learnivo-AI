import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The residue theorem lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Residue theorem lab: simple and repeated poles, inside or outside, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('residue');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 474');
  await page.getByTestId('lab-residue').click();
  await expect(page).toHaveURL(/\/lab\/residue$/);

  await expect(page.getByTestId('rs-function')).toHaveText('f(z) = (1) / (z − 1) (z − 3), round |z| = 2 anticlockwise.');
  await expect(page.getByTestId('rs-answer')).toHaveText('1 of 2 poles inside; its residue is −0.5, so ∮ f(z) dz = 2πi × (−0.5) = −πi ≈ −3.142i.');
  await expect(page.getByTestId('lab-note')).toHaveText('Pole 1 of 2: z = 1 is a simple pole: Res = lim (z − a) f(z) = N(a) ÷ (the other factors at a) = −0.5. |1| = 1 < 2, so it is inside and counts.');
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toContainText('|3| = 3 > 2, so it is outside and does not count.');
  await both(page, '/lab/residue simple poles', findings);

  await page.getByTestId('rs-example-1').click();
  await expect(page.getByTestId('rs-function')).toHaveText('f(z) = (z) / (z − 1)² (z + 2), round |z − 1| = 1 anticlockwise.');
  await expect(page.getByTestId('rs-answer')).toHaveText('1 of 2 poles inside; its residue is 0.2222, so ∮ f(z) dz = 2πi × 0.2222 = 0.4444πi ≈ 1.396i.');
  await expect(page.getByTestId('rs-sums')).toHaveText('Sum of residues inside: 0.2222. Sum over all poles: 0, as it must be when the denominator’s degree is at least 2 more than the numerator’s.');

  await page.getByTestId('rs-example-2').click();
  await expect(page.getByTestId('rs-answer')).toHaveText('1 of 2 poles inside; its residue is −0.5i, so ∮ f(z) dz = 2πi × (−0.5i) = π ≈ 3.142.');
  await both(page, '/lab/residue complex poles', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rs-radius').fill('2');
  await expect(page.getByTestId('rs-error')).toContainText('The pole −i lies on the circle, so the integral is not defined.');
  await expect(page.getByTestId('rs-answer')).toContainText('= π ≈ 3.142.');
  await page.getByTestId('rs-radius').fill('3');
  await expect(page.getByTestId('rs-error')).toHaveCount(0);
  await expect(page.getByTestId('rs-answer')).toHaveText('2 of 2 poles inside; their residues add to 0, so ∮ f(z) dz = 0.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=residue&seed=7');
  const set = practiceSet(7, 5, ['residue']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Residue theorem');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
