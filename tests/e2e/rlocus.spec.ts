import { expect, test, type Page } from '@playwright/test';
import { practiceSet } from '../../packages/shared/src/labPractice';
import { audit, onboard, type Finding } from './helpers';

// The root locus lab is fully offline: block the API to prove it.
test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (r) => r.abort());
});

async function both(page: Page, screen: string, findings: Finding[]) {
  await audit(page, screen, 'light', findings);
  await page.emulateMedia({ colorScheme: 'dark' });
  await audit(page, screen, 'dark', findings);
  await page.emulateMedia({ colorScheme: 'light' });
}

test('Root locus lab: three poles, complex poles, four poles, mistakes and practice', async ({ page }) => {
  const findings: Finding[] = [];
  await onboard(page);
  await page.goto('/lab');
  await page.getByTestId('labs-search').fill('root locus');
  await expect(page.getByTestId('labs-count')).toHaveText('Showing 1 of 375');
  await page.getByTestId('lab-root').click();
  await expect(page).toHaveURL(/\/lab\/rlocus$/);

  await expect(page.getByTestId('rl-answer')).toHaveText('3 branches; asymptotes at 60°, 180°, 300° from −2; breakaway at −0.8453; crosses the imaginary axis at ±2.828j when K = 48.');
  await expect(page.getByTestId('rl-summary')).toHaveText('At K = 10: closed-loop poles −0.6196 + 1.31j, −0.6196 − 1.31j, −4.761; stable.');
  await expect(page.getByTestId('rl-line-1')).toHaveText('Rule 2: on the real axis the locus lies where the number of real poles and zeros to the right is odd: left of −4; −2 to 0.');
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 1: 3 open-loop poles (0, −2, −4) and 0 zeros, so 3 branches start at the poles (K = 0); 0 end at the zeros and 3 go to infinity.');
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await page.getByTestId('lab-next').click();
  await expect(page.getByTestId('lab-note')).toHaveText('Rule 4: breakaway / break-in points from dK/ds = 0 on the real-axis locus: s = −0.8453 (K = 3.079).');
  await both(page, '/lab/rlocus three poles', findings);

  // Raising K past 48 makes the loop unstable.
  await page.getByTestId('rl-k').fill('50');
  await expect(page.getByTestId('rl-summary')).toContainText('; not stable.');

  // Complex poles: angle of departure.
  await page.getByTestId('rl-example-2').click();
  await expect(page.getByTestId('rl-line-5')).toHaveText('Rule 6: angle of departure 180° + Σ∠(p − zeros) − Σ∠(p − other poles): −45° from −1 + 1j.');
  await expect(page.getByTestId('rl-answer')).toHaveText('3 branches; asymptotes at 60°, 180°, 300° from −0.6667; crosses the imaginary axis at ±1.414j when K = 4.');
  await page.getByTestId('rl-example-4').click();
  await expect(page.getByTestId('rl-answer')).toHaveText('4 branches; asymptotes at 45°, 135°, 225°, 315° from −2.25; breakaway at −0.4258; crosses the imaginary axis at ±1.291j when K = 35.56.');
  await both(page, '/lab/rlocus four poles', findings);

  // Mistakes keep the last answer.
  await page.getByTestId('rl-zeros').fill('-1 -2 -3 -4');
  await expect(page.getByTestId('rl-error')).toContainText('Use fewer zeros than poles, so that G(s)H(s) is strictly proper.');
  await expect(page.getByTestId('rl-answer')).toHaveText('4 branches; asymptotes at 45°, 135°, 225°, 315° from −2.25; breakaway at −0.4258; crosses the imaginary axis at ±1.291j when K = 35.56.');
  await page.getByTestId('rl-zeros').fill('');
  await page.getByTestId('rl-poles').fill('0, 2j');
  await expect(page.getByTestId('rl-error')).toContainText('Write complex poles as a conjugate pair with ±, such as −1±2j.');
  await page.getByTestId('rl-example-3').click();
  await expect(page.getByTestId('rl-error')).toHaveCount(0);
  await expect(page.getByTestId('rl-answer')).toHaveText('2 branches; asymptotes at 180° from −1; crosses the imaginary axis at s = 0 when K = 3.');

  await page.getByTestId('practise-link').click();
  await expect(page.getByTestId('practice-choice')).toHaveText('1 topic chosen.');
  await page.goto('/lab/practice?topic=rlocus&seed=7');
  const set = practiceSet(7, 5, ['rlocus']);
  await page.getByTestId('practice-start').click();
  for (const q of set) {
    await expect(page.getByTestId('practice-name')).toHaveText('Root locus');
    await page.getByTestId('practice-answer').fill(q.answer);
    await page.getByTestId('practice-check').click();
    await expect(page.getByTestId('practice-verdict')).toHaveText('Correct');
    await page.getByTestId('practice-next').click();
  }
  await expect(page.getByTestId('practice-score')).toHaveText('5 of 5 correct');

  expect(findings, JSON.stringify(findings, null, 2)).toEqual([]);
});
